const BankBase = require('./BankBase');

class SBank extends BankBase {
    constructor(team_client_id, team_secret) {
        super('SBank', 'https://sbank.open.bankingapi.ru', team_client_id, team_secret);
    }
}

module.exports = SBank;