const axios = require('axios');

class BankBase {
    constructor(bankName, baseURL, team_client_id, team_secret) {
        this.bankName = bankName;
        this.baseURL = baseURL;
        this.team_client_id = team_client_id;  // team236 (для токена)
        this.team_secret = team_secret;
        this.accessToken = null;
        this.tokenExpires = null;
    }

    async getAccessToken() {
        try {
            if (this.accessToken && this.tokenExpires > Date.now()) {
                return this.accessToken;
            }

            console.log(`🔄 Получаем токен для ${this.bankName}...`);

            const response = await axios.post(`${this.baseURL}/auth/bank-token`, null, {
                params: {
                    client_id: this.team_client_id,  // team236
                    client_secret: this.team_secret
                },
                timeout: 10000
            });

            this.accessToken = response.data.access_token;
            this.tokenExpires = Date.now() + (response.data.expires_in * 1000);

            console.log(`✅ Токен получен для ${this.bankName}`);
            return this.accessToken;

        } catch (error) {
            console.error(`❌ Ошибка получения токена:`, {
                message: error.message,
                status: error.response?.status,
                data: error.response?.data
            });
            throw error;
        }
    }

    async createAccountConsent(user_client_id, permissions = ['ReadAccountsDetail', 'ReadBalances', 'ReadTransactionsDetail']) {
        try {
            const token = await this.getAccessToken();

            const consentData = {
                client_id: user_client_id,
                permissions: permissions,
                reason: "Агрегация счетов для HackAPI",
                requesting_bank: this.team_client_id,
                requesting_bank_name: "Hackathon Aggregator"
            };

            console.log(`📝 ${this.bankName} - создаем согласие:`, consentData);

            const response = await axios.post(`${this.baseURL}/account-consents/request`, consentData, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'X-Requesting-Bank': this.team_client_id,
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            });

            console.log(`✅ ${this.bankName} - согласие создано:`, response.data);
            return response.data;

        } catch (error) {
            console.error(`❌ ${this.bankName} - ошибка создания согласия:`, {
                status: error.response?.status,
                data: error.response?.data,
                message: error.message
            });

            if (error.response?.status === 403) {
                throw new Error(`Доступ запрещен (403). Неверные права доступа.`);
            } else if (error.response?.status === 422) {
                throw new Error(`Неверный формат запроса (422). Проверьте данные согласия.`);
            }
            throw error;
        }
    }

    async getAccountsWithConsent(user_client_id, consent_id) {
        try {
            const token = await this.getAccessToken();

            console.log(`🔍 ${this.bankName} - запрашиваем счета...`);
            console.log(`   Client ID: ${user_client_id}`);
            console.log(`   Consent ID: ${consent_id}`);

            const response = await axios.get(`${this.baseURL}/accounts?client_id=${user_client_id}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'X-Requesting-Bank': this.team_client_id,
                    'X-Consent-Id': consent_id
                },
                timeout: 10000
            });

            console.log(`✅ ${this.bankName} - ответ получен:`, response.data);
            return this.formatAccounts(response.data);

        } catch (error) {
            console.error(`❌ ${this.bankName} - ошибка получения счетов:`, {
                status: error.response?.status,
                data: error.response?.data,
                message: error.message
            });

            if (error.response?.status === 403) {
                throw new Error(`Доступ запрещен (403). Возможно неверное согласие или недостаточно прав. Детали: ${error.response?.data?.detail || 'нет деталей'}`);
            } else if (error.response?.status === 404) {
                throw new Error(`Ресурс не найден (404). Возможно неверный URL или клиент не существует.`);
            } else if (error.response?.status === 401) {
                throw new Error(`Неавторизован (401). Токен невалиден или истек.`);
            }
            throw error;
        }
    }

    async getAccountBalances(accountId, user_client_id, consent_id) {
        try {
            const token = await this.getAccessToken();

            console.log(`🔍 ${this.bankName} - запрашиваем балансы для счета ${accountId}...`);

            const response = await axios.get(`${this.baseURL}/accounts/${accountId}/balances?client_id=${user_client_id}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'X-Requesting-Bank': this.team_client_id,
                    'X-Consent-Id': consent_id
                },
                timeout: 10000
            });

            console.log(`✅ ${this.bankName} - балансы получены для счета ${accountId}:`, response.data);
            return response.data;

        } catch (error) {
            console.error(`❌ ${this.bankName} - ошибка получения балансов:`, {
                status: error.response?.status,
                data: error.response?.data,
                message: error.message
            });

            // Для балансов 404 может быть нормальным
            if (error.response?.status === 404) {
                console.warn(`⚠️ ${this.bankName} - балансы не найдены для счета ${accountId}, возвращаем 0`);
                return {
                    data: [{
                        type: 'current',
                        amount: '0.00',
                        currency: 'RUB',
                        creditDebitIndicator: 'Credit'
                    }]
                };
            }
            throw error;
        }
    }

    // Улучшенный formatAccounts
    formatAccounts(accountsData) {
        console.log(`📊 ${this.bankName} - форматируем данные:`, accountsData);

        let accounts = [];

        // Пробуем разные возможные форматы
        if (Array.isArray(accountsData)) {
            accounts = accountsData;
        } else if (accountsData && Array.isArray(accountsData.accounts)) {
            accounts = accountsData.accounts;
        } else if (accountsData && accountsData.data && Array.isArray(accountsData.data)) {
            accounts = accountsData.data;
        } else if (accountsData && accountsData.data && Array.isArray(accountsData.data.accounts)) {
            accounts = accountsData.data.accounts;
        } else if (accountsData && accountsData.accounts && Array.isArray(accountsData.accounts.data)) {
            accounts = accountsData.accounts.data;
        } else if (accountsData && accountsData.data && accountsData.data.account && Array.isArray(accountsData.data.account)) {
            accounts = accountsData.data.account;
        } else {
            console.warn(`⚠️ ${this.bankName} - неизвестный формат данных`);
            console.log(`🔍 Структура данных:`, JSON.stringify(accountsData, null, 2));
            return [];
        }

        console.log(`📊 ${this.bankName} - обработано счетов: ${accounts.length}`);

        const formattedAccounts = accounts.map((account, index) => ({
            id: account.accountId || account.id || `acc-${index}-${Date.now()}`,
            name: account.nickname || account.name || account.accountName || `Счет ${index + 1}`,
            number: (account.account && account.account[0] && account.account[0].identification) || account.number || account.accountNumber || 'N/A',
            currency: account.currency || account.currencyCode || account.currencyName || 'RUB',
            type: account.accountType || account.type || account.product || 'current',
            status: account.status || account.accountStatus || 'active',
            openedDate: account.openingDate || account.opened_date || account.openedDate || account.creationDate,
            rawData: account
        }));

        console.log(`📊 ${this.bankName} - отформатировано счетов: ${formattedAccounts.length}`);
        console.log(`📊 ${this.bankName} - пример счета:`, formattedAccounts[0]);
        return formattedAccounts;
    }
}
module.exports = BankBase;