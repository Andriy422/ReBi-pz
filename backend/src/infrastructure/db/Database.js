// INFRASTRUCTURE: підключення до Postgres.
const { Pool } = require('pg');

class Database {
  constructor(connectionString) {
    this.pool = new Pool({ connectionString });
  }

  query(text, params) {
    return this.pool.query(text, params);
  }

  async ping() {
    await this.pool.query('SELECT 1');
  }

    async transaction(fn) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close() {
    await this.pool.end();
  }
}

module.exports = { Database };
