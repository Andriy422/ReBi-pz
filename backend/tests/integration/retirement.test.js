const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Database } = require('../../src/infrastructure/db/Database');
const { PgLandlordRepository } = require('../../src/infrastructure/repositories/PgLandlordRepository');

test('Retirement requires ownership, preserves history and cannot be reversed', {
  skip: !process.env.TEST_DATABASE_URL && 'TEST_DATABASE_URL не задано',
}, async (t) => {
  // Keep both temporary tables and every transaction on the same connection.
  const database = new Database({ connectionString: process.env.TEST_DATABASE_URL, max: 1 });
  t.after(() => database.close());
  await database.query(`
    CREATE TEMP TABLE vehicles (id int PRIMARY KEY, owner_id int, status text);
    CREATE TEMP TABLE bookings (vehicle_id int, status text);
    INSERT INTO vehicles VALUES (1, 2, 'free');
    INSERT INTO bookings VALUES (1, 'pending');
  `);
  const repo = new PgLandlordRepository({ database });
  await assert.rejects(repo.setStatus(3, 1, 'retired'), { status: 404 });
  await assert.rejects(repo.setStatus(2, 1, 'retired'), { status: 409 });
  await database.query("UPDATE bookings SET status = 'active'");
  await assert.rejects(repo.setStatus(2, 1, 'retired'), { status: 409 });
  await database.query("UPDATE bookings SET status = 'completed'");
  await repo.setStatus(2, 1, 'maintenance');
  await repo.setStatus(2, 1, 'retired');
  await assert.rejects(repo.setStatus(2, 1, 'free'), { status: 404 });
  const result = await database.query(`
    SELECT v.status, b.status AS booking FROM vehicles v JOIN bookings b ON b.vehicle_id = v.id
  `);
  assert.deepEqual(result.rows, [{ status: 'retired', booking: 'completed' }]);
});
