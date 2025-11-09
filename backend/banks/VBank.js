const BankBase = require('./BankBase');

class VBank extends BankBase {
    constructor(team_client_id, team_secret) {
        super('VBank', 'https://vbank.open.bankingapi.ru', team_client_id, team_secret);
    }
}

module.exports = VBank;