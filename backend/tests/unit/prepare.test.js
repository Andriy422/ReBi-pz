const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prepare } = require('../../src/infrastructure/db/prepare');

function fixture(missing = [], failures = []) {
  const attempts = [];
  const db = {
    async query(sql, [steps] = []) {
      if (!steps) return { rowCount: 0 };
      return { rows: steps.filter((name) => name !== 'station_district_backfill' && !missing.includes(name))
        .map((step) => ({ step })) };
    },
    async transaction(run) {
      const statements = [];
      attempts.push(statements);
      return run({ query: async (sql) => {
        statements.push(sql);
        if (!sql.startsWith('SET LOCAL') && failures.length) {
          throw Object.assign(new Error('mock database failure'), { code: failures.shift() });
        }
      } });
    },
  };
  return { db, attempts };
}

test('Startup skips schema changes on an up-to-date database', async () => {
  const { db, attempts } = fixture();
  await prepare(db);
  assert.equal(attempts.length, 0);
});

test('A timeout retries only the affected migration in a new transaction', async () => {
  const { db, attempts } = fixture(['booking_messages.read_at', 'booking_messages.client_id'], ['57014']);
  await prepare(db);
  assert.equal(attempts.length, 3);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.match(attempts[0][0], /SET LOCAL lock_timeout/);
  assert.match(attempts[0][1], /SET LOCAL statement_timeout/);
  assert.match(attempts[0][2], /read_at/);
  assert.match(attempts[2][2], /client_id/);
});

test('A permission error identifies the exact step and fails without retry', async () => {
  const { db, attempts } = fixture(['booking_message_request'], ['42501']);
  await assert.rejects(prepare(db), { code: '42501', step: 'booking_message_request' });
  assert.equal(attempts.length, 1);
});
