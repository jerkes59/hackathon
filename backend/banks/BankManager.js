const VBank = require('./VBank');
const ABank = require('./ABank');
const SBank = require('./SBank');

class BankManager {
  constructor() {
    this.banks = new Map();
    this.consents = new Map();
    this.setupBankConfigs();
  }

    setupBankConfigs() {
    this.bankConfigs = [
      { 
        code: 'vbank', 
        class: VBank,
        displayName: 'VBank',
        baseURL: 'https://vbank.open.bankingapi.ru'
      },
      { 
        code: 'abank', 
        class: ABank,
        displayName: 'ABank', 
        baseURL: 'https://abank.open.bankingapi.ru'
      },
//     { 
//       code: 'sbank', 
//       class: SBank,
//       displayName: 'SBank',
//       baseURL: 'https://sbank.open.bankingapi.ru'
//     }
    ];
  }

    async getAllAccounts(user_client_id, team_client_id, team_secret) {
        const allAccounts = [];

        for (const bankConfig of this.bankConfigs) {
            try {
                console.log(`\n=== 🔄 ОБРАБАТЫВАЕМ ${bankConfig.displayName} ===`);

                const bank = new bankConfig.class(team_client_id, team_secret);
                bank.displayName = bankConfig.displayName;
                bank.baseURL = bankConfig.baseURL;

                // Создаем согласие
                const consent = await this.setupBankConsent(bank, user_client_id, team_client_id);
                console.log(`✅ Согласие:`, consent);

                // Получаем счета
                const accounts = await bank.getAccountsWithConsent(user_client_id, consent.consent_id);
                console.log(`📊 Сырые данные:`, accounts);
                console.log(`📊 Тип:`, typeof accounts);
                console.log(`📊 Количество:`, Array.isArray(accounts) ? accounts.length : 'не массив');

                // Обогащаем балансами
                const accountsWithBalances = await this.enrichAccountsWithBalances(
                    bank, accounts, user_client_id, consent.consent_id
                );

                allAccounts.push({
                    bank: bankConfig.displayName,
                    bankCode: bankConfig.code,
                    accounts: accountsWithBalances,
                    consent: consent
                });

                console.log(`✅ ${bankConfig.displayName}: ${accountsWithBalances.length} счетов`);

            } catch (error) {
                console.error(`❌ ${bankConfig.displayName}:`, error.message);
                allAccounts.push({
                    bank: bankConfig.displayName,
                    bankCode: bankConfig.code,
                    accounts: [],
                    error: error.message
                });
            }
        }

        return allAccounts;
    }

  async setupBankConsent(bank, user_client_id, team_client_id) {
    const consentKey = `${bank.bankName}_${team_client_id}_${user_client_id}`;
    
    if (this.consents.has(consentKey)) {
      const existingConsent = this.consents.get(consentKey);
      if (Date.now() - existingConsent.createdAt < 23 * 60 * 60 * 1000) {
        return existingConsent;
      }
    }
    
    console.log(`📝 Создаем согласие...`);
    const consent = await bank.createAccountConsent(user_client_id);
    
    this.consents.set(consentKey, {
      ...consent,
      createdAt: Date.now(),
      bankName: bank.bankName,
      user_client_id: user_client_id,
      team_client_id: team_client_id
    });
    
    return consent;
  }

    async enrichAccountsWithBalances(bank, accounts, user_client_id, consent_id) {
        const enrichedAccounts = [];

        for (const account of accounts) {
            try {
                console.log(`💰 Запрашиваем балансы для "${account.name}"...`);
                const balances = await bank.getAccountBalances(account.id, user_client_id, consent_id);

                console.log(`💰 Получены балансы:`, balances);
                const currentBalance = this.extractCurrentBalance(balances);
                console.log(`💰 Извлеченный баланс: ${currentBalance}`);

                enrichedAccounts.push({
                    ...account,
                    balances: balances.data || balances,
                    currentBalance: currentBalance
                });

            } catch (error) {
                console.warn(`⚠️ Не удалось получить балансы для счета ${account.id}:`, error.message);
                enrichedAccounts.push({
                    ...account,
                    balances: [],
                    currentBalance: '0.00'
                });
            }
        }

        return enrichedAccounts;
    }

    extractCurrentBalance(balances) {
        console.log(`💰 Извлекаем балансы:`, balances);

        if (!balances) return '0.00';

        // Пробуем разные форматы балансов
        let balanceArray = [];

        if (balances.data && Array.isArray(balances.data)) {
            balanceArray = balances.data;
        } else if (balances.data && balances.data.balance && Array.isArray(balances.data.balance)) {
            balanceArray = balances.data.balance;
        } else if (balances.balance && Array.isArray(balances.balance)) {
            balanceArray = balances.balance;
        } else if (Array.isArray(balances)) {
            balanceArray = balances;
        }

        console.log(`💰 Найдено балансов: ${balanceArray.length}`);

        // Ищем текущий баланс
        const currentBalance = balanceArray.find(balance =>
            balance.type === 'current' ||
            balance.creditDebitIndicator === 'Credit' ||
            balance.accountType === 'ClosingAvailable' ||
            balance.type === 'InterimAvailable'  // ← добавляем этот тип
        );

        if (currentBalance) {
            console.log(`💰 Текущий баланс:`, currentBalance);

            // Обрабатываем amount как объект или строку
            if (currentBalance.amount && typeof currentBalance.amount === 'object') {
                // amount это объект {amount: '1644776.57', currency: 'RUB'}
                return currentBalance.amount.amount || '0.00';
            } else {
                // amount это строка
                return currentBalance.amount || '0.00';
            }
        }

        // Если не нашли, берем первый доступный
        if (balanceArray.length > 0) {
            const firstBalance = balanceArray[0];
            console.log(`💰 Используем первый баланс:`, firstBalance);

            if (firstBalance.amount && typeof firstBalance.amount === 'object') {
                return firstBalance.amount.amount || '0.00';
            } else {
                return firstBalance.amount || '0.00';
            }
        }

        console.log(`💰 Балансы не найдены, используем 0.00`);
        return '0.00';
    }
}

module.exports = BankManager;