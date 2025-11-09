const VBank = require('../banks/VBank');

class AuthManager {
  constructor() {}

  async authenticateUser(client_id, client_secret) {
    try {
      console.log(`🔐 Аутентификация: ${client_id}`);
      
      // Извлекаем client_id команды из client_id пользователя
      // team236-1 → team236
      if (!client_id.includes('-')) {
        throw new Error('Client ID должен быть в формате teamXXX-Y');
      }
      
      const teamClientId = client_id.split('-')[0];
      console.log(`🏢 Используем client_id команды: ${teamClientId}`);
      
      // Аутентифицируемся используя client_id команды
      const testBank = new VBank(teamClientId, client_secret);
      const token = await testBank.getAccessToken();
      
      console.log(`✅ Аутентификация успешна`);
      
      return { 
        success: true, 
        user: {
          client_id: client_id,           // team236-1 (для данных)
          team_client_id: teamClientId,   // team236 (для банковского токена)
          displayName: this.generateDisplayName(client_id)
        }
      };
      
    } catch (error) {
      console.log(`❌ Ошибка аутентификации:`, error.message);
      return { 
        success: false, 
        error: 'Неверные учетные данные',
        details: error.response?.data || error.message
      };
    }
  }

  generateDisplayName(client_id) {
    if (client_id.startsWith('team')) {
      const parts = client_id.split('-');
      if (parts.length > 1) {
        return `Команда ${parts[0].replace('team', '')} - Клиент ${parts[1]}`;
      }
      return `Команда ${client_id.replace('team', '')}`;
    }
    return `Пользователь ${client_id}`;
  }
}

module.exports = AuthManager;