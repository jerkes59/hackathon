const BankManager = require('./BankManager');
const FinancialHealthScorer = require('./FinancialHealthScorer');

class EnhancedBankManager {
  constructor() {
    this.bankManager = new BankManager();
    this.financialHealthScorer = new FinancialHealthScorer();
  }

  async getAllBankData(user_client_id, team_client_id, team_secret) {
      try {
      console.log('🔄 Получение данных из всех банков...');
      
      const bankAccounts = await this.bankManager.getAllAccounts(
        user_client_id, 
        team_client_id, 
        team_secret
      );
      
      // Получаем транзакции для анализа
      const transactions = await this.getRecentTransactions(
        user_client_id, 
        team_client_id, 
        team_secret,
        bankAccounts
      );

        console.log('🏦 ДИАГНОСТИКА ПРОДУКТОВ:');
        bankAccounts.forEach(bank => {
            console.log(`\n📊 ${bank.bank}:`);
            bank.accounts.forEach(account => {
                const productType = account.rawData?.productType || account.type || 'unknown';
                const balance = parseFloat(account.currentBalance || 0);
                console.log(`   ${account.name} | ${productType} | ${balance} RUB`);
            });
        });

      // Анализируем финансовые метрики
      const financialMetrics = await this.analyzeFinancialMetrics(
        bankAccounts, 
        transactions
      );
      
      // Обогащаем данными для финансового скоринга
      const enrichedData = await this.enrichWithFinancialMetrics(
        bankAccounts, 
        financialMetrics
      );
      // Подготавливаем данные для скоринга
      const scoringData = {
        banks: enrichedData,
        analytics: financialMetrics,
        summary: this.calculateSummary(enrichedData, financialMetrics),
        transactions: transactions
      };   
        const result = {
            banks: enrichedData,
            summary: this.calculateSummary(enrichedData, financialMetrics),
            transactions: this.formatTransactionsForDisplay(transactions),
            analytics: financialMetrics,
            healthScore: this.financialHealthScorer.calculateScore(scoringData)
      };
    
      
      console.log('✅ Данные успешно обработаны');
      return result;
      
    } catch (error) {
      console.error('❌ Ошибка в EnhancedBankManager:', error);
      throw error;
    }
  }

  async getRecentTransactions(user_client_id, team_client_id, team_secret, bankAccounts) {
    const allTransactions = [];
    
    // Для каждого банка и счета получаем транзакции
    for (const bank of bankAccounts) {
      try {
        console.log(`📊 Получаем транзакции для ${bank.bank}...`);
        
        const bankInstance = this.createBankInstance(bank.bankCode, team_client_id, team_secret);
        
        for (const account of bank.accounts) {
          try {
            const transactions = await bankInstance.getAccountTransactions(
              account.id, 
              user_client_id, 
              bank.consent.consent_id
            );
            
            // Обогащаем транзакции информацией о банке и счете
            const enrichedTransactions = transactions.map(tx => ({
              ...tx,
              bank: bank.bank,
              bankCode: bank.bankCode,
              accountId: account.id,
              accountName: account.name
            }));
            
            allTransactions.push(...enrichedTransactions);
            
          } catch (error) {
            console.warn(`⚠️ Не удалось получить транзакции для счета ${account.id}:`, error.message);
          }
        }
      } catch (error) {
        console.error(`❌ Ошибка получения транзакций для ${bank.bank}:`, error.message);
      }
    }
    
    return allTransactions;
  }

  async analyzeFinancialMetrics(bankAccounts, transactions) {
    console.log('📈 Анализ финансовых метрик...');
    
    const analyzer = new TransactionAnalyzer();
    const metrics = analyzer.analyzeTransactions(transactions);
    
    // Дополняем метриками по счетам
    const accountMetrics = this.calculateAccountMetrics(bankAccounts);
    
    return {
      ...metrics,
      ...accountMetrics,
      analysisPeriod: 'LAST_30_DAYS', // или динамически рассчитывать
      timestamp: new Date().toISOString()
    };
  }

  calculateAccountMetrics(bankAccounts) {
    let totalBalance = 0;
    let liquidAssets = 0;
    const accountsByType = {
      checking: 0,
      savings: 0,
      credit: 0,
      investment: 0
    };
    
    bankAccounts.forEach(bank => {
      bank.accounts.forEach(account => {
        const balance = parseFloat(account.currentBalance || 0);
        totalBalance += balance;
        
        // Считаем ликвидные активы (текущие и сберегательные счета)
        if (account.type && account.type.toLowerCase().includes('checking') || 
            account.type && account.type.toLowerCase().includes('savings')) {
          liquidAssets += balance;
        }
        
        // Классифицируем счета по типам
        const accType = account.type ? account.type.toLowerCase() : 'checking';
        if (accType.includes('checking')) accountsByType.checking += balance;
        else if (accType.includes('saving')) accountsByType.savings += balance;
        else if (accType.includes('credit')) accountsByType.credit += balance;
        else if (accType.includes('investment')) accountsByType.investment += balance;
        else accountsByType.checking += balance; // по умолчанию
      });
    });
    
    return {
      totalBalance,
      liquidAssets,
      accountsByType,
      accountDiversification: this.calculateDiversification(accountsByType, totalBalance)
    };
  }

  calculateDiversification(accountsByType, totalBalance) {
    if (totalBalance === 0) return { checking: 0, savings: 0, credit: 0, investment: 0 };
    
    return {
      checking: (accountsByType.checking / totalBalance) * 100,
      savings: (accountsByType.savings / totalBalance) * 100,
      credit: (accountsByType.credit / totalBalance) * 100,
      investment: (accountsByType.investment / totalBalance) * 100
    };
  }

  calculateSummary(enrichedData, financialMetrics) {
    const { monthlyIncome, monthlyExpenses, monthlySavings } = financialMetrics;
    const { totalBalance, liquidAssets, totalAccounts } = this.calculateTotalMetrics(enrichedData);
    
    const netCashFlow = monthlyIncome - monthlyExpenses;
    const savingsRate = monthlyIncome > 0 ? (monthlySavings / monthlyIncome) * 100 : 0;
    
    return {
      totalBalance,
      totalAccounts,
      liquidAssets,
      monthlyIncome,
      monthlyExpenses,
      monthlySavings,
      netCashFlow,
      savingsRate: Math.round(savingsRate),
      essentialExpensesRatio: this.calculateEssentialExpensesRatio(financialMetrics),
      emergencyFundMonths: monthlyExpenses > 0 ? liquidAssets / monthlyExpenses : 0
    };
  }

  calculateTotalMetrics(enrichedData) {
    let totalBalance = 0;
    let liquidAssets = 0;
    let totalAccounts = 0;
    
    enrichedData.forEach(bank => {
      bank.accounts.forEach(account => {
        const balance = parseFloat(account.currentBalance || 0);
        totalBalance += balance;
        totalAccounts++;
        
        // Считаем только ликвидные счета
        if (!account.type || 
            account.type.toLowerCase().includes('checking') || 
            account.type.toLowerCase().includes('savings') ||
            account.type.toLowerCase().includes('current')) {
          liquidAssets += balance;
        }
      });
    });
    
    return { totalBalance, liquidAssets, totalAccounts };
  }

  calculateEssentialExpensesRatio(financialMetrics) {
    const { monthlyExpenses, spendingByCategory } = financialMetrics;
    
    if (monthlyExpenses === 0) return 0;
    
    const essentialCategories = ['housing', 'utilities', 'food', 'transportation', 'healthcare', 'debts'];
    let essentialExpenses = 0;
    
    essentialCategories.forEach(category => {
      if (spendingByCategory[category]) {
        essentialExpenses += spendingByCategory[category];
      }
    });
    
    return (essentialExpenses / monthlyExpenses) * 100;
  }

  enrichWithFinancialMetrics(bankAccounts, financialMetrics) {
    return bankAccounts.map(bank => {
      const bankBalance = bank.accounts.reduce((sum, acc) => {
        return sum + parseFloat(acc.currentBalance || 0);
      }, 0);
      
      return {
        ...bank,
        totalBalance: bankBalance,
        accountCount: bank.accounts.length,
        metrics: {
          monthlyIncome: financialMetrics.monthlyIncome,
          monthlyExpenses: financialMetrics.monthlyExpenses,
          largestAccount: this.findLargestAccount(bank.accounts),
          averageBalance: bankBalance / bank.accounts.length
        }
      };
    });
  }

  findLargestAccount(accounts) {
    if (accounts.length === 0) return null;
    
    return accounts.reduce((largest, current) => {
      const currentBalance = parseFloat(current.currentBalance || 0);
      const largestBalance = parseFloat(largest.currentBalance || 0);
      return currentBalance > largestBalance ? current : largest;
    });
  }

  formatTransactionsForDisplay(transactions) {
    return transactions
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 50) // Последние 50 транзакций
      .map(tx => ({
        id: tx.id || tx.transactionId,
        date: tx.date || tx.bookingDateTime,
        amount: parseFloat(tx.amount || 0),
        description: tx.description || tx.transactionInformation,
        category: tx.category || this.categorizeTransaction(tx),
        bank: tx.bank,
        account: tx.accountName,
        type: tx.creditDebitIndicator === 'Credit' ? 'income' : 'expense'
      }));
  }

  categorizeTransaction(transaction) {
    // Базовая категоризация на основе описания
    const desc = (transaction.description || '').toLowerCase();
    
    if (desc.includes('зарплата') || desc.includes('salary')) return 'salary';
    if (desc.includes('аренд') || desc.includes('жиль') || desc.includes('rent')) return 'housing';
    if (desc.includes('коммунал') || desc.includes('электр') || desc.includes('water') || desc.includes('gas')) return 'utilities';
    if (desc.includes('продукты') || desc.includes('еда') || desc.includes('food') || desc.includes('grocery')) return 'food';
    if (desc.includes('транспорт') || desc.includes('бензин') || desc.includes('transport') || desc.includes('fuel')) return 'transportation';
    if (desc.includes('развлечен') || desc.includes('ресторан') || desc.includes('entertainment') || desc.includes('restaurant')) return 'entertainment';
    if (desc.includes('здоров') || desc.includes('врач') || desc.includes('health') || desc.includes('medical')) return 'healthcare';
    
    return 'other';
  }

  createBankInstance(bankCode, team_client_id, team_secret) {
    // Создаем экземпляр банка для получения транзакций
    // Это упрощенная реализация - нужно адаптировать под вашу структуру
    const BankClass = require(`./${bankCode.charAt(0).toUpperCase() + bankCode.slice(1)}`);
    return new BankClass(team_client_id, team_secret);
  }
}

// TransactionAnalyzer для глубокого анализа транзакций
class TransactionAnalyzer {
  analyzeTransactions(transactions) {
    if (!transactions || transactions.length === 0) {
      return this.getEmptyMetrics();
    }
    
    const last30Days = this.filterLast30Days(transactions);
    const last90Days = this.filterLast90Days(transactions);
    
    return {
      // Основные метрики
      monthlyIncome: this.calculateMonthlyIncome(last30Days),
      monthlyExpenses: this.calculateMonthlyExpenses(last30Days),
      monthlySavings: this.calculateMonthlySavings(last30Days),
      
      // Детальная аналитика
      spendingByCategory: this.calculateSpendingByCategory(last30Days),
      incomeByCategory: this.calculateIncomeByCategory(last30Days),
      largestExpenses: this.findLargestExpenses(last30Days),
      recurringPayments: this.identifyRecurringPayments(last90Days),
      
      // Тренды
      spendingTrend: this.calculateSpendingTrend(last90Days),
      incomeTrend: this.calculateIncomeTrend(last90Days),
      
      // Статистика
      transactionCount: {
        total: transactions.length,
        last30Days: last30Days.length,
        income: last30Days.filter(t => t.creditDebitIndicator === 'Credit').length,
        expenses: last30Days.filter(t => t.creditDebitIndicator === 'Debit').length
      }
    };
  }

  filterLast30Days(transactions) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    return transactions.filter(tx => {
      const txDate = new Date(tx.date || tx.bookingDateTime);
      return txDate >= thirtyDaysAgo;
    });
  }

  filterLast90Days(transactions) {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    
    return transactions.filter(tx => {
      const txDate = new Date(tx.date || tx.bookingDateTime);
      return txDate >= ninetyDaysAgo;
    });
  }

  calculateMonthlyIncome(transactions) {
    const incomeTransactions = transactions.filter(tx => 
      tx.creditDebitIndicator === 'Credit'
    );
    
    return incomeTransactions.reduce((sum, tx) => {
      return sum + Math.abs(parseFloat(tx.amount || 0));
    }, 0);
  }

  calculateMonthlyExpenses(transactions) {
    const expenseTransactions = transactions.filter(tx => 
      tx.creditDebitIndicator === 'Debit'
    );
    
    return expenseTransactions.reduce((sum, tx) => {
      return sum + Math.abs(parseFloat(tx.amount || 0));
    }, 0);
  }

  calculateMonthlySavings(transactions) {
    const income = this.calculateMonthlyIncome(transactions);
    const expenses = this.calculateMonthlyExpenses(transactions);
    return income - expenses;
  }

  calculateSpendingByCategory(transactions) {
    const categories = {};
    const expenseTransactions = transactions.filter(tx => 
      tx.creditDebitIndicator === 'Debit'
    );
    
    expenseTransactions.forEach(tx => {
      const category = tx.category || this.categorizeTransaction(tx);
      const amount = Math.abs(parseFloat(tx.amount || 0));
      
      categories[category] = (categories[category] || 0) + amount;
    });
    
    return categories;
  }

  calculateIncomeByCategory(transactions) {
    const categories = {};
    const incomeTransactions = transactions.filter(tx => 
      tx.creditDebitIndicator === 'Credit'
    );
    
    incomeTransactions.forEach(tx => {
      const category = tx.category || this.categorizeIncome(tx);
      const amount = Math.abs(parseFloat(tx.amount || 0));
      
      categories[category] = (categories[category] || 0) + amount;
    });
    
    return categories;
  }

    calculateBankSummary(bank) {
        if (!bank || !bank.accounts) return { totalBalance: 0, totalAccounts: 0 };

        const totalBalance = bank.accounts.reduce((sum, account) => {
            return sum + parseFloat(account.currentBalance || 0);
        }, 0);

        const totalAccounts = bank.accounts.length;

        return {
            totalBalance,
            totalAccounts,
            liquidAssets: totalBalance,
            netCashFlow: 0,
            emergencyFundMonths: 0
        };
    }

  categorizeIncome(transaction) {
    const desc = (transaction.description || '').toLowerCase();
    
    if (desc.includes('зарплата') || desc.includes('salary')) return 'salary';
    if (desc.includes('перевод') || desc.includes('transfer')) return 'transfer';
    if (desc.includes('дивиденд') || desc.includes('dividend')) return 'investment';
    if (desc.includes('возврат') || desc.includes('refund')) return 'refund';
    
    return 'other_income';
  }

  findLargestExpenses(transactions, limit = 5) {
    const expenses = transactions
      .filter(tx => tx.creditDebitIndicator === 'Debit')
      .map(tx => ({
        ...tx,
        amount: Math.abs(parseFloat(tx.amount || 0))
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, limit);
    
    return expenses;
  }

  identifyRecurringPayments(transactions) {
    // Простая идентификация регулярных платежей по одинаковым суммам и описаниям
    const paymentPatterns = {};
    
    transactions.forEach(tx => {
      if (tx.creditDebitIndicator === 'Debit') {
        const key = `${tx.description}_${Math.abs(parseFloat(tx.amount || 0))}`;
        paymentPatterns[key] = (paymentPatterns[key] || 0) + 1;
      }
    });
    
    return Object.entries(paymentPatterns)
      .filter(([_, count]) => count >= 2) // Платеж повторялся хотя бы 2 раза
      .map(([pattern, count]) => {
        const [description, amount] = pattern.split('_');
        return { description, amount: parseFloat(amount), frequency: count };
      });
  }

  calculateSpendingTrend(transactions) {
    // Анализ тренда расходов за 90 дней
    const dailySpending = {};
    
    transactions
      .filter(tx => tx.creditDebitIndicator === 'Debit')
      .forEach(tx => {
        const date = new Date(tx.date || tx.bookingDateTime).toDateString();
        const amount = Math.abs(parseFloat(tx.amount || 0));
        dailySpending[date] = (dailySpending[date] || 0) + amount;
      });
    
    const spendingValues = Object.values(dailySpending);
    if (spendingValues.length < 2) return 'stable';
    
    const avgSpending = spendingValues.reduce((a, b) => a + b) / spendingValues.length;
    const recentAvg = spendingValues.slice(-7).reduce((a, b) => a + b) / Math.min(7, spendingValues.slice(-7).length);
    
    if (recentAvg > avgSpending * 1.1) return 'increasing';
    if (recentAvg < avgSpending * 0.9) return 'decreasing';
    return 'stable';
  }

  calculateIncomeTrend(transactions) {
    // Аналогично spendingTrend, но для доходов
    const dailyIncome = {};
    
    transactions
      .filter(tx => tx.creditDebitIndicator === 'Credit')
      .forEach(tx => {
        const date = new Date(tx.date || tx.bookingDateTime).toDateString();
        const amount = Math.abs(parseFloat(tx.amount || 0));
        dailyIncome[date] = (dailyIncome[date] || 0) + amount;
      });
    
    const incomeValues = Object.values(dailyIncome);
    if (incomeValues.length < 2) return 'stable';
    
    const avgIncome = incomeValues.reduce((a, b) => a + b) / incomeValues.length;
    const recentAvg = incomeValues.slice(-7).reduce((a, b) => a + b) / Math.min(7, incomeValues.slice(-7).length);
    
    if (recentAvg > avgIncome * 1.1) return 'increasing';
    if (recentAvg < avgIncome * 0.9) return 'decreasing';
    return 'stable';
  }

  getEmptyMetrics() {
    return {
      monthlyIncome: 0,
      monthlyExpenses: 0,
      monthlySavings: 0,
      spendingByCategory: {},
      incomeByCategory: {},
      largestExpenses: [],
      recurringPayments: [],
      spendingTrend: 'stable',
      incomeTrend: 'stable',
      transactionCount: {
        total: 0,
        last30Days: 0,
        income: 0,
        expenses: 0
      }
    };
  }

  categorizeTransaction(transaction) {
    // Та же логика категоризации, что и в основном классе
    const desc = (transaction.description || '').toLowerCase();
    
    if (desc.includes('зарплата') || desc.includes('salary')) return 'salary';
    if (desc.includes('аренд') || desc.includes('жиль') || desc.includes('rent')) return 'housing';
    if (desc.includes('коммунал') || desc.includes('электр') || desc.includes('water') || desc.includes('gas')) return 'utilities';
    if (desc.includes('продукты') || desc.includes('еда') || desc.includes('food') || desc.includes('grocery')) return 'food';
    if (desc.includes('транспорт') || desc.includes('бензин') || desc.includes('transport') || desc.includes('fuel')) return 'transportation';
    if (desc.includes('развлечен') || desc.includes('ресторан') || desc.includes('entertainment') || desc.includes('restaurant')) return 'entertainment';
    if (desc.includes('здоров') || desc.includes('врач') || desc.includes('health') || desc.includes('medical')) return 'healthcare';
    if (desc.includes('кредит') || desc.includes('займ') || desc.includes('loan') || desc.includes('credit')) return 'debts';
    
    return 'other';
  }
}

module.exports = EnhancedBankManager;