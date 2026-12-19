const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

function escape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function blockHtml({ tag, text, items, url }) {
  if (tag === 'img') return `<img src="${escape(url)}" alt="${escape(text)}" width="600" style="max-width:100%">`;
  if (tag === 'a') return `<p><a href="${escape(url)}">${escape(text)}</a></p>`;
  if (tag === 'ul') return '<ul>' + items.map((i) => `<li>${escape(i)}</li>`).join('') + '</ul>';
  return `<${tag}>${escape(text)}</${tag}>`;
}

function render(template, tags, info, content) {
  const head = tags
    .map(([tag, attrs, text]) => {
      const attributes = Object.entries(attrs)
        .map(([key, value]) => ` ${key}="${escape(value)}"`)
        .join('');
      const body = tag === 'script' ? text : escape(text);
      return `<${tag}${attributes}>` + (text === undefined ? '' : body + `</${tag}>`);
    })
    .join('\n');
  const links =
    '<nav><a href="/">ReBi</a> · <a href="/catalog">Каталог</a> · <a href="/blog">Блог</a> · <a href="/rental-terms">Умови оренди</a></nav>';
  const main = `<main class="page">${links}<h1>${escape(info.heading)}</h1><p>${escape(info.description)}</p>${content}</main>`;
  return template
    .replace(/<title>.*?<\/title>|<meta name="description"[^>]*>/g, '')
    .replace('</head>', () => head + '</head>')
    .replace('<div id="root"></div>', () => `<div id="root">${main}</div>`);
}

function publicPages(app, { frontendDir, catalogRepository, services }) {
  // Only the combined Render server loads the same pure modules as Vite.
  const shared = Promise.all([
    import('../../../../frontend/src/domain/seo.js'),
    import('../../../../frontend/src/domain/services.js'),
    import('../../../../frontend/src/domain/catalog/rates.js'),
  ]);
  const site = new URL(process.env.SITE_URL || 'https://rebi.onrender.com');
  if (!['https:', 'http:'].includes(site.protocol)) throw new Error('Invalid SITE_URL');
  const { origin } = site;
  const oldHost = process.env.REDIRECT_FROM_HOST;
  if (oldHost && oldHost !== site.hostname) {
    app.get('*', (req, res, next) =>
      req.hostname === oldHost ? res.redirect(301, origin + req.originalUrl) : next(),
    );
  }
  const index = fs
    .readFileSync(path.join(frontendDir, 'index.html'), 'utf8')
    .replace('<head>', () => `<head><meta name="site-origin" content="${escape(origin)}">`);
  const verification = process.env.GOOGLE_SITE_VERIFICATION;
  const template =
    verification && /^[a-zA-Z0-9_-]+$/.test(verification)
      ? index.replace('</head>', `<meta name="google-site-verification" content="${verification}"></head>`)
      : index;
  const file = path.join(frontendDir, 'blog-posts.json');
  const defaults = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  async function articles() {
    const { rows } = await services.database.query(
      'SELECT slug,title,excerpt,body,published_at AS date FROM articles WHERE visible ORDER BY published_at DESC',
    );
    return [...rows, ...defaults.filter((post) => !rows.some((r) => r.slug === post.slug))];
  }

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  });
  app.get('/sitemap.xml', async (req, res, next) => {
    try {
      const [{ pages, pageSize, catalogPath }] = await shared;
      const [vehicles, posts] = await Promise.all([catalogRepository.publicPages(), articles()]);
      const routes = new Map([...pages.keys()].map((route) => [route, null]));
      for (let i = 2; i <= Math.ceil(vehicles.length / pageSize); i++) routes.set(catalogPath(i), null);
      for (const v of vehicles) routes.set('/catalog/' + v.id, v.modified);
      for (const p of posts) routes.set('/blog/' + encodeURIComponent(p.slug), null);
      const urls = [...routes]
        .map(([route, modified]) => {
          const last =
            modified && Number.isFinite(Date.parse(modified))
              ? `<lastmod>${new Date(modified).toISOString()}</lastmod>`
              : '';
          return `<url><loc>${escape(origin + route)}</loc>${last}</url>`;
        })
        .join('\n');
      res
        .type('application/xml')
        .set('Cache-Control', 'public, max-age=300')
        .send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`,
        );
    } catch (err) {
      next(err);
    }
  });
  app.get('/index.html', (req, res) => res.redirect(301, '/'));
  app.get('/blog-posts.json', (req, res, next) => {
    res.set('X-Robots-Tag', 'noindex');
    next();
  });
  // Vite fingerprints these resources. Negotiate only known, precompressed files.
  const assetDir = path.join(frontendDir, 'assets');
  const compressed = new Set(
    fs.existsSync(assetDir) ? fs.readdirSync(assetDir).filter((name) => name.endsWith('.br')) : [],
  );
  app.get(/^\/assets\/([\w.-]+\.(?:js|css))$/, (req, res, next) => {
    const asset = req.params[0];
    if (!compressed.has(asset + '.br')) return next();
    res.vary('Accept-Encoding');
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    if (req.acceptsEncodings('br', 'identity') !== 'br') return next();
    res.type(path.extname(asset)).set('Content-Encoding', 'br');
    return res.sendFile(asset + '.br', { root: assetDir });
  });
  app.use(express.static(frontendDir, { index: false, redirect: false }));
  app.get(/^(?!\/(?:api|uploads|assets)(?:\/|$)).*/, async (req, res, next) => {
    if (!req.accepts('html') || req.path.includes('/.') || path.extname(req.path)) return next();
    const route = req.path.replace(/\/+$/, '') || '/';
    res.set('Cache-Control', 'no-cache');
    try {
      const [
        { pageInfo, headTags, pageSize, catalogPath, catalogPage, isVehiclePath, articleBlocks },
        categories,
        { rateLabel },
      ] = await shared;
      const page = route === '/catalog' ? catalogPage(new URL(req.originalUrl, origin).searchParams) : 1;
      let info = pageInfo(route, page);
      let content = '';
      const card = (v) =>
        `<article><h2><a href="/catalog/${v.id}">${escape(v.name)}</a></h2><p>${escape(rateLabel(v, true))}</p><a href="/catalog/${v.id}#booking">До бронювання</a></article>`;
      if (route === '/catalog' && page !== null) {
        const vehicles = await catalogRepository.publicPages();
        const count = Math.max(1, Math.ceil(vehicles.length / pageSize));
        if (page > count) info = null;
        else {
          content = vehicles
            .slice((page - 1) * pageSize, page * pageSize)
            .map(card)
            .join('');
          for (let i = 1; i <= count; i++) content += ` <a href="${catalogPath(i)}">${i}</a>`;
        }
      } else if (info?.service) {
        const category = info.service;
        const vehicles = (await catalogRepository.publicPages()).filter((v) =>
          categories.matchesService(category, v),
        );
        if (category.owner) content += '<a href="/list">Додати оголошення</a>';
        content += vehicles.slice(0, 6).map(card).join('') || '<p>Зараз немає відповідних оголошень.</p>';
        content +=
          '<h2>Питання та відповіді</h2>' +
          category.faq.map(([q, , a]) => `<h3>${escape(q)}</h3><p>${escape(a)}</p>`).join('');
      } else if (isVehiclePath(route)) {
        const [v] = await catalogRepository.publicPages(route.split('/')[2]);
        if (v) {
          info = pageInfo(route, 1, v);
          content = `<nav><a href="/">ReBi</a> / <a href="/catalog">Каталог</a> / ${escape(v.name)}</nav>`;
          content += (v.photos || [])
            .map(
              (url, i) =>
                `<img src="${escape(url)}" alt="${escape(v.name)} — фото ${i + 1}" width="480" style="max-width:100%"${i ? ' loading="lazy"' : ' fetchpriority="high"'}>`,
            )
            .join('');
          content += `<p>${escape(v.description || '')}</p>`;
          if (v.station) content += `<p>Місце отримання — ${escape(v.station)}</p>`;
          const specs = [
            [v.rangeKm, 'км'],
            [v.maxSpeedKmh, 'км/год'],
            [v.powerW, 'Вт'],
            [v.batteryWh, 'Вт·год'],
            [v.maxLoadKg, 'кг навантаження'],
          ];
          content +=
            '<p>' +
            specs
              .filter(([n]) => n)
              .map(([n, u]) => escape(n) + ' ' + u)
              .join(' · ') +
            '</p>';
        }
      } else if (route === '/blog' || route.startsWith('/blog/')) {
        const posts = await articles();
        if (route === '/blog') {
          content = posts
            .map((p) => `<p><a href="/blog/${encodeURIComponent(p.slug)}">${escape(p.title)}</a></p>`)
            .join('');
        } else {
          const post = posts.find((p) => '/blog/' + encodeURIComponent(p.slug) === route);
          if (post) {
            info = pageInfo(route, 1, post);
            content = articleBlocks(post.body).map(blockHtml).join('');
          }
        }
      }
      if (info) {
        content +=
          '<nav>' +
          categories.services.map((s) => `<a href="${s.path}">${escape(s.title[0])}</a>`).join(' · ') +
          '</nav>';
        return res.type('html').send(render(template, headTags(origin, info), info, content));
      }
      const known = /^\/(account|login|list|booking\/\d+|legal\/(offer|privacy|rules))$/.test(route);
      res
        .status(known ? 200 : 404)
        .set('X-Robots-Tag', 'noindex')
        .type('html')
        .send(template.replace('</head>', '<meta name="robots" content="noindex"></head>'));
    } catch (err) {
      next(err);
    }
  });
}

module.exports = { publicPages };
