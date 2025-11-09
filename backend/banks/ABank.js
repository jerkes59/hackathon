const BankBase = require('./BankBase');

class ABank extends BankBase {
    constructor(team_client_id, team_secret) {
        super('ABank', 'https://abank.open.bankingapi.ru', team_client_id, team_secret);
    }
}

module.exports = ABank;