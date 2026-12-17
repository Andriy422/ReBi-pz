const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

const origin = 'https://rebi.onrender.com';
const pages = new Map([
  ['/', ['Оренда електровелосипедів та електромопедів у Львові',
    'Орендуйте електровелосипед або електромопед у Львові напряму у власника. Порівняйте ціни, виберіть місце отримання й забронюйте транспорт онлайн.']],
  ['/catalog', ['Каталог електротранспорту у Львові',
    'Порівняйте електровелосипеди та електромопеди за ціною, запасом ходу й потужністю. Перевірте доступність на потрібний час.']],
  ['/blog', ['Блог ReBi про електротранспорт',
    'Маршрути Львовом, вибір електротранспорту та поради для поїздок містом.']],
  ['/rental-terms', ['Умови оренди електротранспорту у Львові',
    'Вимоги до водія, скасування бронювання й тарифи на довгострокову оренду.']],
]);

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function render(template, route, [heading, description], content = '') {
  const links = '<nav><a href="/">ReBi</a> · <a href="/catalog">Каталог</a> · <a href="/blog">Блог</a> · <a href="/rental-terms">Умови оренди</a></nav>';
  const main = `<main class="section">${links}<h1>${escape(heading)}</h1><p>${escape(description)}</p>${content}</main>`;
  return template
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(heading)} | ReBi</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${escape(description)}">`)
    .replace('</head>', () => `<link rel="canonical" href="${origin}${escape(route)}"></head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${main}</div>`);
}

function publicPages(app, { frontendDir, catalogRepository, services }) {
  const index = fs.readFileSync(path.join(frontendDir, 'index.html'), 'utf8');
  const verification = process.env.GOOGLE_SITE_VERIFICATION;
  const template = verification && /^[a-zA-Z0-9_-]+$/.test(verification)
    ? index.replace('</head>', `<meta name="google-site-verification" content="${verification}"></head>`)
    : index;
  const file = path.join(frontendDir, 'blog-posts.json');
  const defaults = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  async function articles() {
    const { rows } = await services.database.query('SELECT slug,title,excerpt,body FROM articles WHERE visible ORDER BY published_at DESC');
    return [...rows, ...defaults.filter((post) => !rows.some((r) => r.slug === post.slug))];
  }

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  });
  app.get('/sitemap.xml', async (req, res, next) => {
    try {
      const [vehicles, posts] = await Promise.all([catalogRepository.publicPages(), articles()]);
      const routes = [...pages.keys(), ...vehicles.map((v) => '/catalog/' + v.id),
        ...posts.map((p) => '/blog/' + encodeURIComponent(p.slug))];
      const urls = routes.map((route) => `<url><loc>${origin}${escape(route)}</loc></url>`).join('\n');
      res.type('application/xml').set('Cache-Control', 'public, max-age=300').send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
    } catch (err) { next(err); }
  });
  app.get('/index.html', (req, res) => res.redirect(301, '/'));
  app.get('/blog-posts.json', (req, res, next) => {
    res.set('X-Robots-Tag', 'noindex');
    next();
  });
  app.use(express.static(frontendDir, { index: false, redirect: false }));
  app.get(/^(?!\/(?:api|uploads|assets)(?:\/|$)).*/, async (req, res, next) => {
    if (!req.accepts('html') || req.path.includes('/.') || path.extname(req.path)) return next();
    const route = req.path.replace(/\/+$/, '') || '/';
    res.set('Cache-Control', 'no-cache');
    try {
      let meta = pages.get(route);
      let content = '';
      if (route === '/catalog') {
        const vehicles = await catalogRepository.publicPages();
        content = vehicles.slice(0, 30).map((v) => `<p><a href="/catalog/${v.id}">${escape(v.name)}</a></p>`).join('');
      } else if (/^\/catalog\/[1-9]\d{0,15}$/.test(route)) {
        const [v] = await catalogRepository.publicPages(route.split('/')[2]);
        if (v) {
          const type = v.type === 'ebike' ? 'Електровелосипед' : 'Електромопед';
          meta = [`${v.name} в оренду у Львові`, `${type} із запасом ходу ${v.range_km} км і швидкістю до ${v.max_speed_kmh} км/год. Перевірте тарифи й доступні дати.`];
        }
      } else if (route === '/blog' || route.startsWith('/blog/')) {
        const posts = await articles();
        if (route === '/blog') {
          content = posts.map((p) => `<p><a href="/blog/${encodeURIComponent(p.slug)}">${escape(p.title)}</a></p>`).join('');
        } else {
          const post = posts.find((p) => '/blog/' + encodeURIComponent(p.slug) === route);
          if (post) {
            meta = [post.title, post.excerpt];
            content = post.body.map((line) => `<p>${escape(line)}</p>`).join('');
          }
        }
      }
      if (meta) return res.type('html').send(render(template, route, meta, content));
      const known = /^\/(account|login|list|booking\/\d+|legal\/(offer|privacy|rules))$/.test(route);
      res.status(known ? 200 : 404).set('X-Robots-Tag', 'noindex').type('html').send(template);
    } catch (err) { next(err); }
  });
}

module.exports = { publicPages };
