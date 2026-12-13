const test = require('node:test');
const assert = require('node:assert');
const { LoginWithGoogle } = require('../../src/application/use-cases/LoginWithGoogle');
const { JwtTokenService } = require('../../src/infrastructure/auth/JwtTokenService');
const { authenticate, requireRole } = require('../../src/interfaces/http/middleware/auth');

const profile = { sub: 'g1', email: 'a@b.c', fullName: 'A' };
const make = (user, verify = async () => profile, enabled = true) =>
  new LoginWithGoogle({
    googleVerifier: { enabled, verify },
    userRepository: { upsertFromGoogle: async () => user },
    tokenService: { sign: () => 'jwt' },
  });

test('успішний вхід повертає токен', async () => {
  const res = await make({ id: 1, googleSub: 'g1' }).execute({ idToken: 'x' });
  assert.strictEqual(res.token, 'jwt');
});

test('недійсний токен Google → 401; без idToken → 400; вимкнений вхід → 503', async () => {
  await assert.rejects(make({}, async () => { throw new Error('bad'); }).execute({ idToken: 'x' }), { status: 401 });
  await assert.rejects(make({}).execute({}), { status: 400 });
  await assert.rejects(make({}, undefined, false).execute({ idToken: 'x' }), { status: 503 });
});

test('чорний список / видалений / чужий акаунт Google', async () => {
  await assert.rejects(make({ id: 1, googleSub: 'g1', isBlacklisted: true }).execute({ idToken: 'x' }), { status: 403 });
  await assert.rejects(make({ id: 1, googleSub: 'g1', deletedAt: new Date() }).execute({ idToken: 'x' }), { status: 403 });
  await assert.rejects(make({ id: 1, googleSub: 'OTHER' }).execute({ idToken: 'x' }), { status: 409 });
});

test('JWT: підпис, перевірка, чужий секрет, прострочений токен', async () => {
  const svc = new JwtTokenService({ secret: 's'.repeat(40) });
  const token = svc.sign({ id: 42 });
  assert.deepStrictEqual(svc.verify(token), { id: 42 });
  assert.throws(() => new JwtTokenService({ secret: 'z'.repeat(40) }).verify(token));
  const expired = new JwtTokenService({ secret: 's'.repeat(40), expiresIn: -10 }).sign({ id: 1 });
  assert.throws(() => svc.verify(expired));
});

const run = (mw, req) => new Promise((resolve) => mw(req, {}, (err) => resolve(err)));

test('middleware authenticate: токен, ролі, чорний список', async () => {
  const svc = new JwtTokenService({ secret: 's'.repeat(40) });
  const users = { 1: { id: 1, role: 'tenant' }, 2: { id: 2, role: 'tenant', isBlacklisted: true } };
  const mw = authenticate({ tokenService: svc, userRepository: { findById: async (id) => users[id] || null } });

  assert.strictEqual((await run(mw, { headers: {} })).status, 401);
  assert.strictEqual((await run(mw, { headers: { authorization: 'Bearer garbage' } })).status, 401);
  assert.strictEqual((await run(mw, { headers: { authorization: `Bearer ${svc.sign({ id: 2 })}` } })).status, 403);
  assert.strictEqual((await run(mw, { headers: { authorization: `Bearer ${svc.sign({ id: 99 })}` } })).status, 403);

  const req = { headers: { authorization: `Bearer ${svc.sign({ id: 1 })}` } };
  assert.strictEqual(await run(mw, req), undefined);
  assert.strictEqual(req.user.id, 1);

  assert.strictEqual((await run(requireRole('admin'), req)).status, 403);
  assert.strictEqual(await run(requireRole('tenant', 'admin'), req), undefined);
});
