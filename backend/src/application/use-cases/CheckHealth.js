// APPLICATION: перевірка стану сервісу та БД.
class CheckHealth {
  constructor({ database }) {
    this.database = database;
  }

  async execute() {
    try {
      await this.database.ping();
      return { status: 'ok', db: 'up' };
    } catch {
      return { status: 'degraded', db: 'down' };
    }
  }
}
module.exports = { CheckHealth };
