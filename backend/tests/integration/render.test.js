const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { build } = require('../../src/main');
const { loadConfig } = require('../../src/config');

test('Render serves the SPA alongside the API and preserves missing file errors', async (t) => {
  // This test covers the fallback host even if the developer configured a custom domain.
  const { SITE_URL, REDIRECT_FROM_HOST } = process.env;
  delete process.env.SITE_URL;
  delete process.env.REDIRECT_FROM_HOST;
  t.after(() => {
    if (SITE_URL !== undefined) process.env.SITE_URL = SITE_URL;
    if (REDIRECT_FROM_HOST !== undefined) process.env.REDIRECT_FROM_HOST = REDIRECT_FROM_HOST;
  });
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
  const template = '<html><head><title>ReBi</title><meta name="description" content="ReBi"></head><body><div id="root"></div></body></html>';
  fs.writeFileSync(path.join(config.frontendDir, 'index.html'), template);
  fs.writeFileSync(path.join(config.frontendDir, 'blog-posts.json'), JSON.stringify([
    { slug: 'test-post', title: 'Поради', excerpt: 'Опис', body: ['Текст статті'] },
  ]));
  fs.writeFileSync(path.join(config.frontendDir, 'assets/app.js'), 'true');
  const { app, database } = build(config);
  database.query = async (sql, args) => {
    if (sql.includes('FROM articles WHERE visible')) return { rows: [] };
    assert.match(sql, /v.moderation_status IN/);
    assert.match(sql, /NOT v.is_blocked/);
    assert.match(sql, /retired/);
    const item = { id: 1, name: 'Bike <test> & "$&"', type: 'ebike', range_km: 50, max_speed_kmh: 25 };
    return { rows: args[0] === '999' ? [] : [item] };
  };
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => { server.close(); await database.close(); });
  await once(server, 'listening');
  const get = (url) => fetch('http://127.0.0.1:' + server.address().port + url);
  for (const route of ['/', '/catalog/1', '/account?tab=fleet', '/login', '/list']) {
    const res = await get(route);
    assert.equal(res.status, 200);
    const html = await res.text();
    if (route === '/' || route === '/catalog/1') {
      assert.match(html, /<h1>/);
      assert.ok(html.includes('href="https://rebi.onrender.com' + route + '"'));
      if (route === '/catalog/1') assert.ok(html.includes('Bike &lt;test&gt; &amp; &quot;$&amp;&quot;'));
    } else {
      assert.equal(res.headers.get('x-robots-tag'), 'noindex');
    }
    assert.match(res.headers.get('content-security-policy'), /https:\/\/accounts\.google\.com\/gsi\/client/);
    assert.equal(res.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
  }
  assert.match(await (await get('/robots.txt')).text(), /Sitemap: https:\/\/rebi.onrender.com\/sitemap.xml/);
  const sitemap = await (await get('/sitemap.xml')).text();
  for (const route of ['/', '/catalog', '/catalog/1', '/blog', '/blog/test-post', '/rental-terms']) {
    assert.ok(sitemap.includes('<loc>https://rebi.onrender.com' + route + '</loc>'));
  }
  assert.doesNotMatch(sitemap, /account|booking|login|\/list<|legal/);
  assert.match(await (await get('/blog/test-post')).text(), /Текст статті/);
  assert.match(await (await get('/catalog?district=abc')).text(), /href="https:\/\/rebi.onrender.com\/catalog"/);
  for (const route of ['/catalog/999', '/blog/unknown', '/bad-link']) {
    const missing = await get(route);
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('x-robots-tag'), 'noindex');
  }
  assert.equal(await (await get('/assets/app.js')).text(), 'true');
  assert.deepEqual(await (await get('/api/auth/config')).json(), { googleClientId: null });
  for (const route of ['/assets/missing', '/api/unknown', '/uploads/missing', '/unknown.js', '/.env']) {
    assert.equal((await get(route)).status, 404, route);
  }
});
