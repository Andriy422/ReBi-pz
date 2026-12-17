const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { build } = require('../../src/main');
const { JwtTokenService } = require('../../src/infrastructure/auth/JwtTokenService');

test('Booking chat protects history, tracks unread messages and retries safely', {
  skip: !process.env.TEST_DATABASE_URL && 'TEST_DATABASE_URL не задано',
}, async (t) => {
  const jwtSecret = randomUUID();
  const jwt = new JwtTokenService({ secret: jwtSecret });
  const { app, database } = build({
    jwtSecret, databaseUrl: { connectionString: process.env.TEST_DATABASE_URL, max: 1, idleTimeoutMillis: 0 },
  }, { userRepository: { findById: async (id) => ({ id, role: id === 2 ? 'landlord' : 'tenant' }) } });
  t.after(() => database.close());
  await database.query(`
    CREATE TEMP TABLE users (id bigint PRIMARY KEY, full_name text);
    CREATE TEMP TABLE vehicles (id bigint PRIMARY KEY, title_ua text, brand text, model text);
    CREATE TEMP TABLE bookings (id bigint PRIMARY KEY, vehicle_id bigint, tenant_id bigint, landlord_id bigint,
      status text, expires_at timestamptz, created_at timestamptz DEFAULT now());
    CREATE TEMP TABLE booking_messages (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      booking_id bigint, sender_id bigint, body text, sent_at timestamptz DEFAULT now(), read_at timestamptz,
      client_id uuid, UNIQUE(booking_id,sender_id,client_id));
    INSERT INTO users VALUES (1,'Орендар'), (2,'Власник'), (3,'Інший');
    INSERT INTO vehicles VALUES (1,NULL,'Bike','A');
    INSERT INTO bookings VALUES (9,1,1,2,'active',NULL), (10,1,1,2,'pending',now()-interval '1 hour');
  `);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  async function call(id, path, body, expected = 200) {
    const headers = { 'Content-Type': 'application/json' };
    if (id) headers.authorization = 'Bearer ' + jwt.sign({ id });
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json();
    assert.equal(response.status, expected, JSON.stringify(json));
    return json;
  }
  const path = 'bookings/9/messages';
  const message = { body: ' Привіт! ', clientId: randomUUID() };
  await call(null, 'chats', null, 401);
  assert.deepEqual(await call(3, 'chats'), []);
  assert.equal((await call(1, 'chats')).length, 1);
  await call(3, path, null, 404);
  await call(3, path, message, 404);
  await call(1, 'bookings/10/messages', message, 404);
  await call(2, path, { body: '   ' }, 400);
  const sent = await call(1, path, message);
  assert.equal((await call(1, path, message)).id, sent.id);
  assert.equal((await call(2, 'chats'))[0].body, 'Привіт!');
  assert.equal((await call(1, 'chats/unread')).count, 0);
  const read = { ids: [sent.id] };
  for (const id of [1, 3]) assert.equal((await call(id, path + '/read', read)).updated, 0);
  assert.equal((await call(2, 'chats/unread')).count, 1);
  assert.equal((await call(2, path + '/read', read)).updated, 1);
  assert.equal((await call(2, 'chats/unread')).count, 0);
  const reply = await call(2, path, { body: 'Вітаю!' });
  assert.equal((await call(1, path + '?before=' + reply.id)).messages.length, 1);
  await database.query("UPDATE pg_temp.bookings SET status='completed' WHERE id=9");
  await call(1, path, message, 404);
  const history = await call(1, path);
  assert.equal(history.canSend, false);
  assert.deepEqual(history.messages.map((m) => m.mine), [true, false]);
});
