import React, { useState, useEffect } from 'react';
import { BankCard, HealthScore, AccountsList, SpendingChart } from './components';

const FinancialDashboard = () => {
  const [bankData, setBankData] = useState(null);
  const [selectedBank, setSelectedBank] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadBankData();
  }, []);

  const loadBankData = async () => {
    try {
      const response = await fetch('/api/bank-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_client_id: 'team236-1',
          team_client_id: 'team236', 
          team_secret: 'your_secret'
        })
      });
      
      const data = await response.json();
      setBankData(data);
    } catch (error) {
      console.error('Error loading bank data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Загрузка данных...</div>;
  if (!bankData) return <div>Ошибка загрузки данных</div>;

  const filteredData = selectedBank === 'all' 
    ? bankData 
    : bankData.banks.find(bank => bank.bankCode === selectedBank);

  return (
    <div className="financial-dashboard">
      {/* Заголовок с переключением банков */}
      <div className="bank-selector">
        <button 
          className={selectedBank === 'all' ? 'active' : ''}
          onClick={() => setSelectedBank('all')}
        >
          Все банки
        </button>
        {bankData.banks.map(bank => (
          <button
            key={bank.bankCode}
            className={selectedBank === bank.bankCode ? 'active' : ''}
            onClick={() => setSelectedBank(bank.bankCode)}
          >
            {bank.bank}
          </button>
        ))}
      </div>

      {/* Общий скоринг финансового здоровья */}
      {selectedBank === 'all' && (
        <HealthScore score={bankData.healthScore} />
      )}

      {/* Суммарная информация */}
      <div className="summary-cards">
        <div className="card">
          <h3>Общий баланс</h3>
          <div className="amount">
            {filteredData.summary.totalBalance.toLocaleString('ru-RU')} ₽
          </div>
        </div>
        
        <div className="card">
          <h3>Количество счетов</h3>
          <div className="amount">{filteredData.summary.totalAccounts}</div>
        </div>
        
        <div className="card">
          <h3>Месячный cash flow</h3>
          <div className={`amount ${filteredData.summary.netCashFlow >= 0 ? 'positive' : 'negative'}`}>
            {filteredData.summary.netCashFlow.toLocaleString('ru-RU')} ₽
          </div>
        </div>
      </div>

      {/* Список счетов */}
      <AccountsList accounts={filteredData.accounts} />

      {/* Визуализация расходов */}
      <SpendingChart transactions={filteredData.transactions} />
    </div>
  );
};