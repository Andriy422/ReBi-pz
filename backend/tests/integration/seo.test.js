const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { build } = require('../../src/main');
const { loadConfig } = require('../../src/config');

test('public HTML, social previews and sitemap use the same public URLs', async (t) => {
  const origin = 'https://example.org';
  const saved = { ...process.env };
  t.after(() => {
    for (const key of ['SITE_URL', 'REDIRECT_FROM_HOST', 'GOOGLE_SITE_VERIFICATION']) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  process.env.SITE_URL = origin + '/';
  process.env.GOOGLE_SITE_VERIFICATION = 'test-verification';
  process.env.REDIRECT_FROM_HOST = 'old.example.org';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rebi-seo-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { posts } = await import('../../../frontend/src/domain/entities/defaultPosts.js');
  const { services } = await import('../../../frontend/src/domain/services.js');
  fs.copyFileSync(path.resolve(__dirname, '../../../frontend/index.html'), path.join(dir, 'index.html'));
  fs.writeFileSync(path.join(dir, 'blog-posts.json'), JSON.stringify(posts));
  const assets = path.join(dir, 'assets');
  fs.mkdirSync(assets);
  fs.writeFileSync(path.join(assets, 'sample.js'), 'true');
  fs.writeFileSync(path.join(assets, 'sample.js.br'), require('node:zlib').brotliCompressSync('true'));
  const config = loadConfig({ DATABASE_URL: 'postgres://localhost/test', JWT_SECRET: 'x'.repeat(40) });
  const { app, database } = build({ ...config, frontendDir: dir, uploadDir: path.join(dir, 'uploads') });
  const vehicles = Array.from({ length: 35 }, (_, i) => ({
    id: 35 - i,
    name: 'Bike </script>',
    type: i % 2 ? 'ebike' : 'emoped',
    station: 'Пункт А',
    description_ua: 'Опис моделі',
    photos: ['/uploads/test.webp'],
    price_week: '1234.00',
    range_km: 60,
    power_watts: 250,
    max_speed_kmh: 25,
    modified: new Date('2026-10-01'),
  }));
  database.query = async (sql, [id] = []) => {
    if (sql.includes('FROM articles WHERE visible'))
      return {
        rows: [
          {
            slug: 'legacy',
            title: 'Старий формат',
            excerpt: 'Огляд',
            body: ['Текст', '[bad](javascript:alert)', '<script>'],
          },
        ],
      };
    return { rows: vehicles.filter((v) => !id || v.id === Number(id)) };
  };
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    await database.close();
  });
  await once(server, 'listening');
  const get = (route, options) => fetch('http://127.0.0.1:' + server.address().port + route, options);
  for (const encoding of ['br', 'identity']) {
    const response = await get('/assets/sample.js', { headers: { 'Accept-Encoding': encoding } });
    assert.equal(response.headers.get('content-encoding'), encoding === 'br' ? 'br' : null);
    assert.equal(await response.text(), 'true');
  }
  const sitemap = await (await get('/sitemap.xml')).text();
  assert.match(sitemap, /<lastmod>2026-10-01T00:00:00.000Z<\/lastmod>/);
  assert.match(sitemap, /catalog\?page=4</);
  assert.doesNotMatch(sitemap, /page=1|page=5|account|login|booking|legal/);
  assert.ok((await (await get('/robots.txt')).text()).includes(origin + '/sitemap.xml'));
  const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].slice(origin.length));
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(paths.filter((p) => p.startsWith('/blog/')).length, 14);
  for (const s of services) assert.ok(paths.includes(s.path));
  const titles = new Set();
  const descriptions = new Set();
  for (const route of paths) {
    const res = await get(route);
    assert.equal(res.status, 200, route);
    const html = await res.text();
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(!titles.has(title), title);
    titles.add(title);
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(!descriptions.has(description), route);
    descriptions.add(description);
    for (const tag of [
      '<title>',
      'name="description"',
      'rel="canonical"',
      'application/ld+json',
      ...['title', 'description', 'url', 'image', 'type', 'locale'].map((key) => 'property="og:' + key + '"'),
      ...['title', 'description', 'image', 'card'].map((key) => 'name="twitter:' + key + '"'),
    ]) {
      assert.equal(html.split(tag).length - 1, 1, route + ' ' + tag);
    }
    assert.ok(html.includes('property="og:url" content="' + origin + route + '"'));
    assert.ok(html.includes('property="og:title" content="' + title + '"'));
    assert.ok(html.includes('property="og:description" content="' + description + '"'));
    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.ok(html.includes('rel="canonical" href="' + origin + route + '"'));
    assert.match(html, /google-site-verification" content="test-verification/);
    assert.match(html, /twitter:card" content="summary_large_image/);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])['@graph'];
    assert.ok(graph.some((n) => n['@type'] === 'WebSite'));
    if (services.some((s) => s.path === route)) {
      assert.match(html, /1234 грн\/тиждень/);
      assert.ok(graph.some((n) => n['@type'] === 'Service'));
    }
    if (route === '/catalog/1') {
      assert.match(html, /og:image" content="https:\/\/example.org\/uploads\/test.webp/);
      for (const value of ['Пункт А', 'Опис моделі', '250 Вт', 'Bike &lt;/script&gt;'])
        assert.ok(html.includes(value));
    }
    if (route === '/catalog?page=4') assert.match(html, /href="\/catalog\/1"/);
    if (route === '/blog/legacy') assert.doesNotMatch(html, /href="javascript:|<script>/);
    if (route === '/blog/tarify-orendy') {
      assert.ok(graph.some((n) => n['@type'] === 'Article'));
      for (const tag of ['h2', 'h3', 'ul', 'img']) assert.ok(html.includes('<' + tag));
    }
  }
  for (const page of ['0', '-1', 'abc', '5', '2&page=3', '01', '1.0', '1e0', '0x2', ''])
    assert.equal((await get('/catalog?page=' + page)).status, 404);
  for (const url of ['/catalog/01', '/catalog/1e0', '/catalog/9007199254740992']) {
    const invalid = await get(url);
    assert.equal(invalid.status, 404);
    assert.equal(invalid.headers.get('x-robots-tag'), 'noindex');
  }
  for (const url of ['/?page[toString]=bad', '/catalog?page[]=2', '/catalog/1?sort=priceAsc&page=2']) {
    const html = await (await get(url)).text();
    assert.ok(html.includes('rel="canonical" href="' + origin + url.split('?')[0] + '"'), url);
  }
  const redirect = await get('/catalog?page=2', {
    headers: { 'X-Forwarded-Host': 'old.example.org' },
    redirect: 'manual',
  });
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get('location'), origin + '/catalog?page=2');
});
