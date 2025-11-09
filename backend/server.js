const express = require('express');
const cors = require('cors');
const AuthManager = require('./auth/AuthManager');
const BankManager = require('./banks/BankManager');
const EnhancedBankManager = require('./banks/EnhancedBankManager'); // Новый менеджер

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const authManager = new AuthManager();
const bankManager = new BankManager();
const enhancedBankManager = new EnhancedBankManager(); // Новый экземпляр

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Мультибанковский агрегатор работает',
    timestamp: new Date().toISOString()
  });
});

// Аутентификация
app.post('/api/auth/login', async (req, res) => {
  const { client_id, client_secret } = req.body;
  
  if (!client_id || !client_secret) {
    return res.status(400).json({ 
      success: false, 
      error: 'Укажите client_id и client_secret' 
    });
  }

  try {
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (authResult.success) {
      res.json({ 
        success: true, 
        user: authResult.user
      });
    } else {
      res.status(401).json({ 
        success: false, 
        error: authResult.error 
      });
    }
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: 'Ошибка сервера' 
    });
  }
});

// ==================== СУЩЕСТВУЮЩИЕ ЭНДПОЙНТЫ ====================

// Получение счетов (базовая версия)
app.get('/api/accounts', async (req, res) => {
  try {
    const { client_id, client_secret } = req.headers;
    
    if (!client_id || !client_secret) {
      return res.status(401).json({ 
        success: false,
        error: 'Укажите client_id и client_secret в headers' 
      });
    }

    // Аутентифицируем пользователя чтобы получить team_client_id
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (!authResult.success) {
      return res.status(401).json({ 
        success: false,
        error: authResult.error 
      });
    }

    const user = authResult.user;
    
    console.log(`🔄 Запрос счетов для ${user.client_id}...`);
    
    const allAccounts = await bankManager.getAllAccounts(
      user.client_id,        // user_client_id
      user.team_client_id,   // team_client_id  
      client_secret          // secret
    );
    
    res.json({
      success: true,
      user: user.client_id,
      team: user.team_client_id,
      data: allAccounts,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Ошибка:', error);
    res.status(500).json({ 
      success: false,
      error: 'Ошибка получения данных',
      details: error.message 
    });
  }
});

// ==================== НОВЫЕ ЭНДПОЙНТЫ ДЛЯ REACT ====================

// 1. Полная финансовая дашборд (основной эндпоинт)
app.post('/api/dashboard', async (req, res) => {
  try {
    const { client_id, client_secret } = req.body;
    
    if (!client_id || !client_secret) {
      return res.status(400).json({ 
        success: false,
        error: 'Укажите client_id и client_secret в теле запроса' 
      });
    }

    console.log(`📊 Запрос дашборда для ${client_id}...`);

    // Аутентифицируем пользователя
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (!authResult.success) {
      return res.status(401).json({ 
        success: false,
        error: authResult.error 
      });
    }

    const user = authResult.user;
    
    // Получаем полные данные через EnhancedBankManager
    const dashboardData = await enhancedBankManager.getAllBankData(
      user.client_id,
      user.team_client_id,
      client_secret
    );

    res.json({
      success: true,
      user: {
        client_id: user.client_id,
        displayName: user.displayName,
        team_client_id: user.team_client_id
      },
      ...dashboardData,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Ошибка дашборда:', error);
    res.status(500).json({ 
      success: false,
      error: 'Ошибка получения данных дашборда',
      details: error.message 
    });
  }
});

// 2. Отдельный эндпоинт для финансового скоринга
app.post('/api/health-score', async (req, res) => {
  try {
    const { client_id, client_secret } = req.body;
    
    if (!client_id || !client_secret) {
      return res.status(400).json({ 
        success: false,
        error: 'Укажите client_id и client_secret' 
      });
    }

    // Аутентифицируем пользователя
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (!authResult.success) {
      return res.status(401).json({ 
        success: false,
        error: authResult.error 
      });
    }

    const user = authResult.user;
    
    // Получаем данные для скоринга
    const bankData = await enhancedBankManager.getAllBankData(
      user.client_id,
      user.team_client_id,
      client_secret
    );

    // Возвращаем только скоринг
    res.json({
      success: true,
      user: user.client_id,
      healthScore: bankData.healthScore,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Ошибка скоринга:', error);
    res.status(500).json({ 
      success: false,
      error: 'Ошибка расчета финансового здоровья',
      details: error.message 
    });
  }
});

// 3. Транзакции по конкретному банку
app.post('/api/transactions/:bankCode', async (req, res) => {
  try {
    const { bankCode } = req.params;
    const { client_id, client_secret, account_id } = req.body;
    
    if (!client_id || !client_secret) {
      return res.status(400).json({ 
        success: false,
        error: 'Укажите client_id и client_secret' 
      });
    }

    // Аутентифицируем пользователя
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (!authResult.success) {
      return res.status(401).json({ 
        success: false,
        error: authResult.error 
      });
    }

    const user = authResult.user;
    
    // Получаем все данные
    const bankData = await enhancedBankManager.getAllBankData(
      user.client_id,
      user.team_client_id,
      client_secret
    );

    // Фильтруем транзакции по банку
    const bankTransactions = bankData.transactions.filter(
      tx => tx.bankCode === bankCode
    );

    // Если указан account_id, фильтруем по счету
    const filteredTransactions = account_id 
      ? bankTransactions.filter(tx => tx.accountId === account_id)
      : bankTransactions;

    res.json({
      success: true,
      bank: bankCode,
      account_id: account_id || 'all',
      transactions: filteredTransactions,
      count: filteredTransactions.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Ошибка транзакций:', error);
    res.status(500).json({ 
      success: false,
      error: 'Ошибка получения транзакций',
      details: error.message 
    });
  }
});

// 4. Аналитика расходов по категориям
app.post('/api/analytics/spending', async (req, res) => {
  try {
    const { client_id, client_secret, period = '30d' } = req.body;
    
    if (!client_id || !client_secret) {
      return res.status(400).json({ 
        success: false,
        error: 'Укажите client_id и client_secret' 
      });
    }

    // Аутентифицируем пользователя
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (!authResult.success) {
      return res.status(401).json({ 
        success: false,
        error: authResult.error 
      });
    }

    const user = authResult.user;
    
    // Получаем все данные
    const bankData = await enhancedBankManager.getAllBankData(
      user.client_id,
      user.team_client_id,
      client_secret
    );

    const analytics = {
      spendingByCategory: bankData.analytics.spendingByCategory,
      monthlyExpenses: bankData.analytics.monthlyExpenses,
      largestExpenses: bankData.analytics.largestExpenses,
      recurringPayments: bankData.analytics.recurringPayments,
      spendingTrend: bankData.analytics.spendingTrend,
      period: bankData.analytics.analysisPeriod
    };

    res.json({
      success: true,
      user: user.client_id,
      analytics: analytics,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Ошибка аналитики:', error);
    res.status(500).json({ 
      success: false,
      error: 'Ошибка получения аналитики расходов',
      details: error.message 
    });
  }
});

// 5. Сравнение банков
app.post('/api/banks/comparison', async (req, res) => {
  try {
    const { client_id, client_secret } = req.body;
    
    if (!client_id || !client_secret) {
      return res.status(400).json({ 
        success: false,
        error: 'Укажите client_id и client_secret' 
      });
    }

    // Аутентифицируем пользователя
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (!authResult.success) {
      return res.status(401).json({ 
        success: false,
        error: authResult.error 
      });
    }

    const user = authResult.user;
    
    // Получаем все данные
    const bankData = await enhancedBankManager.getAllBankData(
      user.client_id,
      user.team_client_id,
      client_secret
    );

    // Формируем данные для сравнения банков
    const bankComparison = bankData.banks.map(bank => ({
      bank: bank.bank,
      bankCode: bank.bankCode,
      totalBalance: bank.totalBalance,
      accountCount: bank.accountCount,
      averageBalance: bank.metrics.averageBalance,
      largestAccount: bank.metrics.largestAccount ? {
        name: bank.metrics.largestAccount.name,
        balance: bank.metrics.largestAccount.currentBalance
      } : null
    }));

    res.json({
      success: true,
      user: user.client_id,
      comparison: bankComparison,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Ошибка сравнения банков:', error);
    res.status(500).json({ 
      success: false,
      error: 'Ошибка сравнения банков',
      details: error.message 
    });
  }
});

// 6. Рекомендации по улучшению финансов
app.post('/api/recommendations', async (req, res) => {
  try {
    const { client_id, client_secret } = req.body;
    
    if (!client_id || !client_secret) {
      return res.status(400).json({ 
        success: false,
        error: 'Укажите client_id и client_secret' 
      });
    }

    // Аутентифицируем пользователя
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (!authResult.success) {
      return res.status(401).json({ 
        success: false,
        error: authResult.error 
      });
    }

    const user = authResult.user;
    
    // Получаем все данные
    const bankData = await enhancedBankManager.getAllBankData(
      user.client_id,
      user.team_client_id,
      client_secret
    );

    // Возвращаем рекомендации из скоринга
    res.json({
      success: true,
      user: user.client_id,
      recommendations: bankData.healthScore.recommendations,
      priority: {
        high: bankData.healthScore.recommendations.filter(r => r.priority === 'high'),
        medium: bankData.healthScore.recommendations.filter(r => r.priority === 'medium'),
        low: bankData.healthScore.recommendations.filter(r => r.priority === 'low')
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Ошибка рекомендаций:', error);
    res.status(500).json({ 
      success: false,
      error: 'Ошибка получения рекомендаций',
      details: error.message 
    });
  }
});

// 7. Быстрый статус (легковесный запрос)
app.post('/api/quick-status', async (req, res) => {
  try {
    const { client_id, client_secret } = req.body;
    
    if (!client_id || !client_secret) {
      return res.status(400).json({ 
        success: false,
        error: 'Укажите client_id и client_secret' 
      });
    }

    // Аутентифицируем пользователя
    const authResult = await authManager.authenticateUser(client_id, client_secret);
    if (!authResult.success) {
      return res.status(401).json({ 
        success: false,
        error: authResult.error 
      });
    }

    const user = authResult.user;
    
    // Используем базовый менеджер для быстрого ответа
    const basicAccounts = await bankManager.getAllAccounts(
      user.client_id,
      user.team_client_id,
      client_secret
    );

    // Быстрый расчет основных метрик
    let totalBalance = 0;
    let accountCount = 0;

    basicAccounts.forEach(bank => {
      bank.accounts.forEach(account => {
        totalBalance += parseFloat(account.currentBalance || 0);
        accountCount++;
      });
    });

    res.json({
      success: true,
      user: user.client_id,
      status: {
        totalBalance,
        accountCount,
        bankCount: basicAccounts.length,
        hasData: totalBalance > 0
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Ошибка быстрого статуса:', error);
    res.status(500).json({ 
      success: false,
      error: 'Ошибка получения статуса',
      details: error.message 
    });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Бэкенд запущен на http://localhost:${PORT}`);
  console.log(`🏦 Готов к работе с любыми client_id!`);
  console.log(`📊 Доступные эндпоинты:`);
  console.log(`   POST /api/dashboard - Полная финансовая дашборд`);
  console.log(`   POST /api/health-score - Финансовый скоринг`);
  console.log(`   POST /api/transactions/:bankCode - Транзакции по банку`);
  console.log(`   POST /api/analytics/spending - Аналитика расходов`);
  console.log(`   POST /api/banks/comparison - Сравнение банков`);
  console.log(`   POST /api/recommendations - Рекомендации`);
  console.log(`   POST /api/quick-status - Быстрый статус`);
});