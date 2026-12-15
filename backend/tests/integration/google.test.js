const test = require('node:test');
const assert = require('node:assert/strict');
const { build } = require('../../src/main');
const { GoogleTokenVerifier } = require('../../src/infrastructure/auth/GoogleTokenVerifier');

test('Google → сесія → профіль → вихід', async (t) => {
  const googleClientId = 'test.apps.googleusercontent.com';
  const googleVerifier = new GoogleTokenVerifier({ clientId: googleClientId });
  const user = { id: 7, googleSub: 'abc', email: 'user@example.org', role: 'tenant' };
  googleVerifier.client.verifyIdToken = async ({ idToken, audience }) => {
    assert.equal(audience, googleClientId);
    if (idToken === 'invalid-token') throw new Error('invalid');
    return { getPayload: () => ({
      email: user.email, sub: user.googleSub, email_verified: idToken === 'verified-token',
    }) };
  };
  const userRepository = {
    upsertFromGoogle: async ({ sub }) => sub === user.googleSub ? user : null,
    findById: async (id) => id === user.id ? user : null,
  };
  const { app, database } = build({ googleClientId, jwtSecret: 'x'.repeat(48), isProd: true },
    { googleVerifier, userRepository });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => { server.close(); await database.close(); });
  await require('node:events').once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/auth/';
  const post = (path, data, headers) => fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data),
  });
  assert.deepEqual(await (await fetch(base + 'config')).json(), { googleClientId });
  assert.equal((await fetch(base + 'me')).status, 401);
  assert.equal((await post('google', {})).status, 400);
  for (const idToken of ['invalid-token', 'unverified-token']) {
    assert.equal((await post('google', { idToken })).status, 401);
  }
  const login = { idToken: 'verified-token', session: 'cookie' };
  assert.equal((await post('google', login, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  const response = await post('google', login);
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/);
  const headers = { cookie: cookie.split(';')[0] };
  const profile = { id: 7, email: user.email, role: user.role };
  assert.deepEqual(await response.json(), { user: profile });
  assert.deepEqual(await (await fetch(base + 'me', { headers })).json(), profile);
  user.isBlacklisted = true;
  assert.equal((await fetch(base + 'me', { headers })).status, 403);
  const logout = await post('logout', {}, headers);
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /^rebi_session=;.*1970/);
});
