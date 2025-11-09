import React, { useState, useEffect } from 'react'
import './App.css'

function App() {
    const [user, setUser] = useState(null)
    const [bankData, setBankData] = useState(null)
    const [loading, setLoading] = useState(false)
    const [selectedBank, setSelectedBank] = useState('all')
    const [activeTab, setActiveTab] = useState('overview')
    const [loginForm, setLoginForm] = useState({
        client_id: 'team236-1',
        client_secret: 'your_secret' // замените на ваш реальный секрет
    })

    const handleLogin = async (e) => {
        e.preventDefault()
        console.log('🔄 Начало входа...', loginForm)
        setLoading(true)

        try {
            console.log('📡 Отправляем запрос на /api/auth/login')

            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(loginForm)
            })

            console.log('📡 Ответ получен, статус:', response.status)

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const result = await response.json()
            console.log('📡 Данные ответа:', result)

            if (result.success) {
                console.log('✅ Вход успешен')
                setUser(result.user)
                localStorage.setItem('user', JSON.stringify(result.user))
                localStorage.setItem('credentials', JSON.stringify(loginForm))
                // Автоматически загружаем данные после входа
                await loadBankData()
            } else {
                console.log('❌ Ошибка входа:', result.error)
                alert('Ошибка: ' + result.error)
            }
        } catch (error) {
            console.error('💥 Ошибка подключения:', error)
            alert('Ошибка подключения к серверу: ' + error.message)
        }

        console.log('🔄 Завершение входа')
        setLoading(false)
    }

    const handleLogout = () => {
        setUser(null)
        setBankData(null)
        localStorage.removeItem('user')
        localStorage.removeItem('credentials')
    }

    const loadBankData = async () => {
        if (!user) return
        setLoading(true)
        try {
            const credentials = JSON.parse(localStorage.getItem('credentials'))

            console.log('📡 Загружаем банковские данные через /api/dashboard...')

            const response = await fetch('/api/dashboard', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    client_id: credentials.client_id,
                    client_secret: credentials.client_secret
                })
            })
            console.log('📡 Ответ от /api/dashboard, статус:', response.status)

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const result = await response.json()
            console.log('📡 Данные дашборда получены:', result)

            if (result.success) {
                setBankData(result)
            } else {
                alert('Ошибка загрузки данных: ' + result.error)
            }
        } catch (error) {
            console.error('❌ Ошибка загрузки данных:', error)
            alert('Ошибка загрузки данных из банков: ' + error.message)
        }
        setLoading(false)
    }

    useEffect(() => {
        const savedUser = localStorage.getItem('user')
        const savedCredentials = localStorage.getItem('credentials')

        if (savedUser && savedCredentials) {
            const userData = JSON.parse(savedUser)
            const credentials = JSON.parse(savedCredentials)
            setUser(userData)
            setLoginForm(credentials)
        }
    }, [])

    // Фильтрация данных для выбранного банка
    const getFilteredData = () => {
        if (!bankData) return null

        if (selectedBank === 'all') {
            return bankData
        }

        const bank = bankData.banks?.find(b => b.bankCode === selectedBank)
        if (!bank) return bankData

        // Создаем фильтрованную версию данных для одного банка
        return {
            ...bankData,
            banks: [bank],
            summary: calculateBankSummary(bank)
        }
    }

    const calculateBankSummary = (bank) => {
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
    };

    const filteredData = getFilteredData()

    // Вспомогательная функция для получения названия категории
    const getCategoryLabel = (category) => {
        const categories = {
            'salary': 'Зарплата',
            'housing': 'Жилье',
            'utilities': 'Коммунальные',
            'food': 'Еда',
            'transportation': 'Транспорт',
            'entertainment': 'Развлечения',
            'healthcare': 'Здоровье',
            'debts': 'Долги',
            'other': 'Прочее',
            'transfer': 'Переводы',
            'investment': 'Инвестиции',
            'refund': 'Возвраты',
            'other_income': 'Другие доходы'
        }
        return categories[category] || category
    }

    if (!user) {
        return (
            <div className="login-container">
                <div className="login-form">
                    <h1>🏦 Мультибанковский агрегатор</h1>
                    <p>Введите client_id и client_secret для доступа к финансовым данным</p>

                    <form onSubmit={handleLogin}>
                        <div className="form-group">
                            <label>Client ID:</label>
                            <input
                                type="text"
                                value={loginForm.client_id}
                                onChange={(e) => setLoginForm({ ...loginForm, client_id: e.target.value })}
                                placeholder="team236-1"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Client Secret:</label>
                            <input
                                type="password"
                                value={loginForm.client_secret}
                                onChange={(e) => setLoginForm({ ...loginForm, client_secret: e.target.value })}
                                placeholder="Ваш секретный ключ"
                                required
                            />
                        </div>

                        <button type="submit" disabled={loading} className="login-button">
                            {loading ? 'Вход...' : 'Войти в систему'}
                        </button>
                    </form>
                </div>
            </div>
        )
    }

    return (
        <div className="app">
            <header className="app-header">
                <div className="header-left">
                    <h1>🏦 Финансовый агрегатор</h1>
                    <p className="user-info">
                        {user.displayName} ({user.client_id})
                    </p>
                </div>
                <div className="header-buttons">
                    <button
                        onClick={loadBankData}
                        disabled={loading}
                        className="load-button"
                    >
                        {loading ? '🔄 Загрузка...' : '📊 Обновить данные'}
                    </button>
                    <button onClick={handleLogout} className="logout-button">
                        🚪 Выйти
                    </button>
                </div>
            </header>

            {bankData && (
                <>
                    {/* Навигация по банкам */}
                    <div className="bank-navigation">
                        <button
                            onClick={() => setSelectedBank('all')}
                            className={`bank-tab ${selectedBank === 'all' ? 'active' : ''}`}
                        >
                            📊 Все банки
                            <span className="account-count">
                                {bankData.banks?.reduce((sum, bank) => sum + (bank.accounts?.length || 0), 0)}
                            </span>
                        </button>

                        {bankData.banks?.map(bank => (
                            <button
                                key={bank.bankCode}
                                onClick={() => setSelectedBank(bank.bankCode)}
                                className={`bank-tab ${selectedBank === bank.bankCode ? 'active' : ''} ${bank.error ? 'error' : ''}`}
                            >
                                {bank.bank}
                                {bank.error ? ' ⚠️' : ` (${bank.accounts?.length || 0})`}
                            </button>
                        ))}
                    </div>

                    {/* Навигация по разделам */}
                    <div className="content-navigation">
                        <button
                            className={activeTab === 'overview' ? 'active' : ''}
                            onClick={() => setActiveTab('overview')}
                        >
                            📈 Обзор
                        </button>
                        <button
                            className={activeTab === 'accounts' ? 'active' : ''}
                            onClick={() => setActiveTab('accounts')}
                        >
                            💳 Счета
                        </button>
                        <button
                            className={activeTab === 'transactions' ? 'active' : ''}
                            onClick={() => setActiveTab('transactions')}
                        >
                            🔄 Транзакции
                        </button>
                        <button
                            className={activeTab === 'analytics' ? 'active' : ''}
                            onClick={() => setActiveTab('analytics')}
                        >
                            📊 Аналитика
                        </button>
                    </div>

                    <main className="main-content">
                        {/* Обзор финансового здоровья */}
                        {activeTab === 'overview' && filteredData && (
                            <div className="overview-tab">
                                <div className="health-score-section">
                                    <h2>💰 Финансовое здоровье</h2>
                                    <div className="score-card">
                                        <div className="score-circle">
                                            <span className="score-value">
                                                {filteredData.healthScore?.overall || 0}
                                            </span>
                                            <span className="score-label">из 100</span>
                                        </div>
                                        <div className="score-details">
                                            <h3>Рекомендации:</h3>
                                            <ul>
                                                {(filteredData.healthScore?.recommendations || []).map((rec, index) => (
                                                    <li key={index} className={`priority-${rec.priority}`}>
                                                        <strong>{rec.message}</strong>
                                                        <br />
                                                        {rec.action}
                                                    </li>
                                                ))}
                                                {(!filteredData.healthScore?.recommendations || filteredData.healthScore.recommendations.length === 0) && (
                                                    <li>Отличные финансовые показатели! Продолжайте в том же духе.</li>
                                                )}
                                            </ul>
                                        </div>
                                    </div>
                                </div>

                                <div className="summary-cards">
                                    <div className="summary-card">
                                        <h3>💰 Общий баланс</h3>
                                        <div className="amount large">
                                            {filteredData.summary?.totalBalance?.toLocaleString('ru-RU')} ₽
                                        </div>
                                    </div>

                                    <div className="summary-card">
                                        <h3>📊 Количество счетов</h3>
                                        <div className="amount">{filteredData.summary?.totalAccounts}</div>
                                    </div>

                                    <div className="summary-card">
                                        <h3>💸 Cash Flow</h3>
                                        <div className={`amount ${(filteredData.summary?.netCashFlow || 0) >= 0 ? 'positive' : 'negative'}`}>
                                            {filteredData.summary?.netCashFlow?.toLocaleString('ru-RU')} ₽
                                        </div>
                                    </div>

                                    <div className="summary-card">
                                        <h3>🛡️ Подушка безопасности</h3>
                                        <div className="amount">
                                            {Math.round(filteredData.summary?.emergencyFundMonths || 0)} мес.
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Счета */}
                        {activeTab === 'accounts' && filteredData && (
                            <div className="accounts-tab">
                                <h2>💳 Счета</h2>
                                <div className="accounts-grid">
                                    {filteredData.banks?.map(bank => (
                                        <div key={bank.bankCode} className="bank-section">
                                            <h3 className="bank-name">
                                                {bank.bank}
                                                {bank.error && <span className="error-badge"> ⚠️ Ошибка: {bank.error}</span>}
                                            </h3>

                                            {bank.accounts && bank.accounts.length > 0 ? (
                                                <div className="accounts-list">
                                                    {bank.accounts.map(account => (
                                                        <div key={account.id} className="account-card">
                                                            <div className="account-header">
                                                                <h4>{account.name}</h4>
                                                                <span className={`account-balance ${parseFloat(account.currentBalance || 0) >= 0 ? 'positive' : 'negative'}`}>
                                                                    {parseFloat(account.currentBalance || 0).toLocaleString('ru-RU')} {account.currency}
                                                                </span>
                                                            </div>
                                                            <div className="account-details">
                                                                <p><strong>ID:</strong> {account.id}</p>
                                                                <p><strong>Тип:</strong> {account.type}</p>
                                                                <p><strong>Статус:</strong> {account.status}</p>
                                                                <p><strong>Валюта:</strong> {account.currency}</p>
                                                                {account.openedDate && (
                                                                    <p><strong>Открыт:</strong> {new Date(account.openedDate).toLocaleDateString('ru-RU')}</p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                !bank.error && <p className="no-accounts">Нет доступных счетов</p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Транзакции */}
                        {activeTab === 'transactions' && filteredData && (
                            <div className="transactions-tab">
                                <h2>🔄 Последние транзакции</h2>
                                <div className="transactions-list">
                                    {filteredData.transactions?.slice(0, 20).map((transaction, index) => (
                                        <div key={transaction.id || index} className="transaction-card">
                                            <div className="transaction-main">
                                                <div className="transaction-info">
                                                    <h4>{transaction.description}</h4>
                                                    <span className="transaction-date">
                                                        {new Date(transaction.date).toLocaleDateString('ru-RU')}
                                                    </span>
                                                    <span className="transaction-bank">{transaction.bank}</span>
                                                </div>
                                                <div className={`transaction-amount ${transaction.type === 'income' ? 'income' : 'expense'}`}>
                                                    {transaction.type === 'income' ? '+' : '-'}
                                                    {Math.abs(transaction.amount).toLocaleString('ru-RU')} ₽
                                                </div>
                                            </div>
                                            <div className="transaction-meta">
                                                <span className={`transaction-category category-${transaction.category}`}>
                                                    {getCategoryLabel(transaction.category)}
                                                </span>
                                                <span className="transaction-account">{transaction.account}</span>
                                            </div>
                                        </div>
                                    ))}

                                    {(!filteredData.transactions || filteredData.transactions.length === 0) && (
                                        <p className="no-data">Нет данных о транзакциях</p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Аналитика */}
                        {activeTab === 'analytics' && filteredData && (
                            <div className="analytics-tab">
                                <h2>📊 Финансовая аналитика</h2>

                                <div className="analytics-grid">
                                    <div className="analytics-card">
                                        <h3>📈 Доходы и расходы</h3>
                                        <div className="metrics">
                                            <div className="metric">
                                                <span className="metric-label">Доходы:</span>
                                                <span className="metric-value positive">
                                                    +{(filteredData.analytics?.monthlyIncome || 0).toLocaleString('ru-RU')} ₽
                                                </span>
                                            </div>
                                            <div className="metric">
                                                <span className="metric-label">Расходы:</span>
                                                <span className="metric-value negative">
                                                    -{(filteredData.analytics?.monthlyExpenses || 0).toLocaleString('ru-RU')} ₽
                                                </span>
                                            </div>
                                            <div className="metric">
                                                <span className="metric-label">Сбережения:</span>
                                                <span className="metric-value">
                                                    {(filteredData.analytics?.monthlySavings || 0).toLocaleString('ru-RU')} ₽
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="analytics-card">
                                        <h3>🏷️ Расходы по категориям</h3>
                                        <div className="categories">
                                            {Object.entries(filteredData.analytics?.spendingByCategory || {}).map(([category, amount]) => (
                                                <div key={category} className="category">
                                                    <span className="category-name">{getCategoryLabel(category)}</span>
                                                    <span className="category-amount">
                                                        {amount.toLocaleString('ru-RU')} ₽
                                                    </span>
                                                </div>
                                            ))}
                                            {(!filteredData.analytics?.spendingByCategory || Object.keys(filteredData.analytics.spendingByCategory).length === 0) && (
                                                <p className="no-data">Нет данных о расходах</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </main>

                    <footer className="app-footer">
                        <div className="footer-stats">
                            <span>✅ Банков подключено: {bankData.banks?.filter(bank => !bank.error).length}</span>
                            <span>💳 Всего счетов: {bankData.banks?.reduce((sum, bank) => sum + (bank.accounts?.length || 0), 0)}</span>
                            <span>🔄 Транзакций: {bankData.transactions?.length || 0}</span>
                        </div>
                        <div className="last-update">
                            Последнее обновление: {new Date().toLocaleString('ru-RU')}
                        </div>
                    </footer>
                </>
            )}

            {!bankData && !loading && (
                <div className="welcome-message">
                    <h2>Добро пожаловать, {user.displayName}! 👋</h2>
                    <p>Нажмите "📊 Обновить данные" для загрузки финансовой информации из всех банков</p>
                    <div className="features-list">
                        <h3>Доступные возможности:</h3>
                        <ul>
                            <li>📈 Обзор финансового здоровья</li>
                            <li>💳 Управление счетами из разных банков</li>
                            <li>🔄 Анализ транзакций и расходов</li>
                            <li>📊 Детальная финансовая аналитика</li>
                            <li>🎯 Персональные рекомендации</li>
                        </ul>
                    </div>
                </div>
            )}

            {loading && (
                <div className="loading-overlay">
                    <div className="loading-spinner"></div>
                    <p>Загрузка финансовых данных...</p>
                </div>
            )}
        </div>
    )
}

export default App