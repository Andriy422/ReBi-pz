// INFRASTRUCTURE: підключення до Postgres.
const { Pool, types } = require('pg');

// BIGINT (id, лічильники) і NUMERIC (гроші) повертаємо як числа, а не рядки.
types.setTypeParser(20, (v) => Number(v));
types.setTypeParser(1700, (v) => Number(v));

class Database {
  constructor(connection, { logger } = {}) {
    const options = typeof connection === 'string' ? { connectionString: connection } : connection;
    this.pool = new Pool({ max: 10, idleTimeoutMillis: 30_000, ...options });
    this.pool.on('error', (err) => (logger ? logger.error({ err }, 'pg pool error') : console.error(err)));
  }

  query(text, params) {
    return this.pool.query(text, params);
  }

  /**
   * Виконує fn(client) в одній транзакції.
   * actorId потрапляє в app.current_user_id: за ним тригер пише, хто змінив статус броні.
   */
  async transaction(fn, { actorId } = {}) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      if (actorId) await client.query("SELECT set_config('app.current_user_id', $1, true)", [String(actorId)]);
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        /* зʼєднання вже недійсне */
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async ping() {
    await this.pool.query('SELECT 1');
  }

  async close() {
    await this.pool.end();
  }
}

module.exports = { Database };
