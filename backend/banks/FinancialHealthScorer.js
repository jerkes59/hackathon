class FinancialHealthScorer {
    calculateScore(bankData) {
      console.log('📊 Расчет финансового здоровья...');

      // Извлекаем данные из нового формата
      const banks = bankData.banks || [];
      const analytics = bankData.analytics || {};
      const summary = bankData.summary || {};

      const metrics = this.calculateAllMetrics(banks, analytics, summary);
    
    const scores = {
      // 1. Ликвидность и подушка безопасности (25%)
      liquidity: this.calculateLiquidityScore(metrics),
      
      // 2. Долговая нагрузка (30%)
      debt: this.calculateDebtScore(metrics),
      
      // 3. Сбережения и инвестиции (25%)
      savings: this.calculateSavingsScore(metrics),
      
      // 4. Качество расходов (20%)
      spending: this.calculateSpendingScore(metrics)
    };
    
    // Взвешенная сумма
    const totalScore = 
      scores.liquidity * 0.25 +
      scores.debt * 0.30 +
      scores.savings * 0.25 +
      scores.spending * 0.20;
    
    return {
      overall: Math.round(totalScore),
      categoryScores: scores,
      metrics: metrics,
      recommendations: this.generateRecommendations(scores, metrics)
    };
  }

  calculateLiquidityScore(metrics) {
    // Подушка безопасности (3-6 месяцев расходов)
    const emergencyFundMonths = metrics.liquidAssets / metrics.monthlyExpenses;
    
    let score = 0;
    if (emergencyFundMonths >= 6) score = 100;
    else if (emergencyFundMonths >= 3) score = 80;
    else if (emergencyFundMonths >= 1) score = 50;
    else score = 20;
    
    return score;
  }

  calculateDebtScore(metrics) {
    // Debt-to-Income ratio
    const dti = metrics.totalDebtPayments / metrics.monthlyIncome;
    
    let score = 0;
    if (dti < 0.2) score = 100;
    else if (dti < 0.35) score = 75;
    else if (dti < 0.5) score = 40;
    else score = 10;
    
    return score;
  }

  calculateSavingsScore(metrics) {
    // Норма сбережений
    const savingsRate = metrics.monthlySavings / metrics.monthlyIncome;
    
    let score = 0;
    if (savingsRate >= 0.2) score = 100;
    else if (savingsRate >= 0.15) score = 80;
    else if (savingsRate >= 0.1) score = 60;
    else if (savingsRate >= 0.05) score = 40;
    else score = 20;
    
    return score;
  }

  calculateSpendingScore(metrics) {
    // Доля обязательных расходов
    const essentialSpendingRatio = metrics.essentialExpenses / metrics.monthlyExpenses;
    
    let score = 0;
    if (essentialSpendingRatio < 0.5) score = 100;
    else if (essentialSpendingRatio < 0.6) score = 80;
    else if (essentialSpendingRatio < 0.7) score = 60;
    else score = 30;
    
    return score;
  }

    calculateAllMetrics(banks, analytics, summary) {
    // Используем данные из summary и analytics
    const productAnalysis = this.analyzeBankProducts(banks);
    return {
        liquidAssets: summary.liquidAssets || 0,
        monthlyIncome: analytics.monthlyIncome || 0,
        monthlyExpenses: analytics.monthlyExpenses || 0,
        monthlySavings: analytics.monthlySavings || 0,
        essentialExpenses: this.calculateEssentialExpenses(analytics),

        // Долговая нагрузка (на основе продуктов loan)
        totalDebtPayments: productAnalysis.monthlyDebtPayments,
        totalDebtBalance: productAnalysis.totalDebtBalance,
        debtStructure: productAnalysis.debtStructure,

        // Инвестиции и сбережения (deposit продукты)
        hasInvestments: productAnalysis.hasInvestments,
        investmentBalance: productAnalysis.investmentBalance,
        depositCount: productAnalysis.depositCount,

        // Карты
        hasCreditCards: productAnalysis.hasCreditCards,
        creditCardBalance: productAnalysis.creditCardBalance,

        // Общие метрики
        totalBalance: summary.totalBalance || 0,
        emergencyFundMonths: summary.emergencyFundMonths || 0,
        savingsRate: summary.savingsRate || 0
    };
  }

  analyzeBankProducts(banks) {
     const analysis = {
          monthlyDebtPayments: 0,
          totalDebtBalance: 0,
          debtStructure: { mortgage: 0, carLoan: 0, consumerLoan: 0, creditCard: 0 },
          hasInvestments: false,
          investmentBalance: 0,
          depositCount: 0,
          hasCreditCards: false,
          creditCardBalance: 0
     };

     banks.forEach(bank => {
          bank.accounts.forEach(account => {
            const balance = parseFloat(account.currentBalance || 0);
            const productType = account.rawData?.productType || account.type;
        
            console.log(`🔍 Анализ продукта: ${account.name} | Тип: ${productType} | Баланс: ${balance}`);
        
            switch (productType) {
              case 'loan':
                this.analyzeLoanProduct(account, balance, analysis);
                break;
            
              case 'deposit':
                this.analyzeDepositProduct(account, balance, analysis);
                break;
            
              case 'card':
                this.analyzeCardProduct(account, balance, analysis);
                break;
            
              case 'account':
                // Расчетные счета уже в liquidAssets
                break;
            }
          });
     });

        return analysis;
    }

    analyzeLoanProduct(account, balance, analysis) {
        // Кредиты - отрицательный баланс означает долг
        const debtAmount = Math.abs(Math.min(0, balance));

        if (debtAmount > 0) {
            analysis.totalDebtBalance += debtAmount;
            analysis.monthlyDebtPayments += this.estimateLoanPayment(account, debtAmount);

            // Классифицируем тип кредита
            const loanType = this.classifyLoanType(account);
            analysis.debtStructure[loanType] += debtAmount;

            console.log(`   💳 Кредит: ${account.name} | Тип: ${loanType} | Долг: ${debtAmount}`);
        }
    }

    analyzeDepositProduct(account, balance, analysis) {
        // Депозиты - положительный баланс означает инвестиции
        if (balance > 0) {
            analysis.hasInvestments = true;
            analysis.investmentBalance += balance;
            analysis.depositCount++;

            console.log(`   💰 Депозит: ${account.name} | Баланс: ${balance}`);
        }
    }

    analyzeCardProduct(account, balance, analysis) {
        // Определяем тип карты по балансу и названию
        if (this.isCreditCard(account, balance)) {
            const debtAmount = Math.abs(Math.min(0, balance));
            if (debtAmount > 0) {
                analysis.hasCreditCards = true;
                analysis.creditCardBalance += debtAmount;
                analysis.totalDebtBalance += debtAmount;
                analysis.monthlyDebtPayments += this.estimateCreditCardPayment(debtAmount);
                analysis.debtStructure.creditCard += debtAmount;

                console.log(`   💳 Кредитная карта: ${account.name} | Долг: ${debtAmount}`);
            }
        } else {
            console.log(`   💳 Дебетовая карта: ${account.name} | Баланс: ${balance}`);
        }
    }

    estimateLoanPayment(account, debtAmount) {
        // Оценка ежемесячного платежа по кредиту
        // Можно улучшить, если в данных есть срок кредита
        const accountName = (account.name || '').toLowerCase();

        // Разные ставки для разных типов кредитов
        let monthlyRate = 0.02; // 2% в месяц по умолчанию

        if (accountName.includes('ипотек')) monthlyRate = 0.008;  // 0.8% для ипотеки
        if (accountName.includes('авто')) monthlyRate = 0.015;    // 1.5% для автокредита

        return debtAmount * monthlyRate;
    }

    estimateCreditCardPayment(debtAmount) {
        // Минимальный платеж по кредитной карте (обычно 5-8%)
        return debtAmount * 0.05;
    }

    classifyLoanType(account) {
        const name = (account.name || '').toLowerCase();
        const description = (account.rawData?.description || '').toLowerCase();

        if (name.includes('ипотек') || description.includes('ипотек')) {
            return 'mortgage';
        } else if (name.includes('авто') || description.includes('авто')) {
            return 'carLoan';
        } else {
            return 'consumerLoan';
        }
    }

    isCreditCard(account, balance) {
        const name = (account.name || '').toLowerCase();

        // Если в названии явно указано "кредит"
        if (name.includes('кредит') || name.includes('credit')) {
            return true;
        }

        // Если баланс отрицательный - это кредитная карта
        if (balance < 0) {
            return true;
        }

        // По умолчанию считаем дебетовой
        return false;
    }

  calculateEssentialExpenses(analytics) {
    if (!analytics.spendingByCategory) return 0;
    
    const essentialCategories = ['housing', 'utilities', 'food', 'transportation', 'healthcare', 'debts'];
    let essentialExpenses = 0;
    
    essentialCategories.forEach(category => {
      if (analytics.spendingByCategory[category]) {
        essentialExpenses += analytics.spendingByCategory[category];
      }
    });
    
    return essentialExpenses;
  }

  calculateDebtPayments(analytics) {
    // Пока используем расходы на долги из категорий
    return analytics.spendingByCategory?.debts || 0;
  }

  generateRecommendations(scores, metrics) {
    const recommendations = [];
    
    if (scores.liquidity < 70) {
      recommendations.push({
        category: 'liquidity',
        priority: 'high',
        message: 'Рекомендуем создать подушку безопасности на 3-6 месяцев расходов',
        action: 'Увеличить сбережения на счетах до востребования'
      });
    }
    
    if (scores.debt < 60) {
      recommendations.push({
        category: 'debt', 
        priority: 'high',
        message: 'Высокая долговая нагрузка',
        action: 'Рассмотреть рефинансирование кредитов'
      });
    }
    
    if (scores.savings < 50) {
      recommendations.push({
        category: 'savings',
        priority: 'medium',
        message: 'Низкая норма сбережений',
        action: 'Начните откладывать минимум 10% от дохода'
      });
    }
    
    return recommendations;
  }
}
module.exports = FinancialHealthScorer;