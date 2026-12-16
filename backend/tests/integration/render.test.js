const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { build } = require('../../src/main');
const { loadConfig } = require('../../src/config');

test('Render serves the SPA alongside the API and preserves missing file errors', async (t) => {
  const env = { DATABASE_URL: 'postgres://localhost/test', JWT_SECRET: 'x'.repeat(40), PORT: '10000' };
  assert.equal(loadConfig(env).frontendDir, undefined);
  const config = loadConfig({ ...env, RENDER: 'true' });
  assert.equal(config.frontendDir, path.resolve(__dirname, '../../../frontend/dist'));
  assert.equal(config.port, 10000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rebi-render-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  config.uploadDir = path.join(dir, 'uploads');
  config.frontendDir = path.join(dir, 'dist');
  fs.mkdirSync(path.join(config.frontendDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(config.frontendDir, 'index.html'), '<main>ReBi</main>');
  fs.writeFileSync(path.join(config.frontendDir, 'assets/app.js'), 'true');
  const { app, database } = build(config);
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => { server.close(); await database.close(); });
  await once(server, 'listening');
  const get = (url) => fetch('http://127.0.0.1:' + server.address().port + url);
  for (const route of ['/', '/catalog/1', '/account?tab=fleet', '/login', '/list']) {
    const res = await get(route);
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '<main>ReBi</main>');
    assert.match(res.headers.get('content-security-policy'), /https:\/\/accounts\.google\.com\/gsi\/client/);
    assert.equal(res.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
  }
  assert.equal(await (await get('/assets/app.js')).text(), 'true');
  assert.deepEqual(await (await get('/api/auth/config')).json(), { googleClientId: null });
  for (const route of ['/assets/missing', '/api/unknown', '/uploads/missing', '/unknown.js', '/.env']) {
    assert.equal((await get(route)).status, 404, route);
  }
});
