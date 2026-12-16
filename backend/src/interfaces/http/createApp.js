const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { createRoutes } = require('./routes');

function createApp(controllers) {
  const app = express();
  app.set('trust proxy', 1); // за nginx, щоб ліміти рахувалися по справжньому IP
  const { frontendDir } = controllers;
  const gsi = 'https://accounts.google.com/gsi/';
  app.use(helmet(frontendDir ? {
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", gsi + 'client'],
        frameSrc: ["'self'", gsi],
        connectSrc: ["'self'", gsi],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org', 'https://*.googleusercontent.com',
          ...(controllers.services.storage?.publicPrefix ? [controllers.services.storage.publicPrefix] : [])],
      },
    },
  } : {}));
  if (controllers.services.storage) app.use('/uploads', express.static(controllers.services.storage.publicDir));
  app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : false }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));

  // маршрути — ПЕРЕД 404 та обробником помилок (Express виконує middleware за порядком реєстрації)
  app.use('/api', createRoutes(controllers));

  if (frontendDir) {
    const index = path.join(frontendDir, 'index.html');
    fs.accessSync(index, fs.constants.R_OK);
    app.use(express.static(frontendDir, { index: false, redirect: false }));
    // React Router обробляє прямі переходи. API та файли зберігають справжній статус 404.
    app.get(/^(?!\/(?:api|uploads|assets)(?:\/|$)).*/, (req, res, next) => {
      if (!req.accepts('html') || req.path.includes('/.') || path.extname(req.path)) return next();
      res.sendFile(index, { headers: { 'Cache-Control': 'no-cache' } });
    });
  } else {
    app.get('/', (req, res) => res.send('ReBi API Працює!'));
  }

  // 404 для всього, що не знайшли вище
  app.use((req, res) => res.status(404).json({ error: 'Не знайдено' }));

  // єдиний обробник помилок — завжди останній
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const mapped = mapError(err);
    if (mapped) return res.status(mapped.status).json({ error: mapped.message });
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status < 500 ? err.message : 'Помилка сервера' });
  });

  return app;
}

function mapError(err) {
  if (err.name === 'AppError') return err;
  if (err.code === '23505' && err.constraint === 'one_outstanding_handover') return { status: 409, message: 'Спершу підтвердьте повернення транспорту за попередньою орендою' };
  if (err.code === '23505' && err.constraint === 'users_phone_key') return { status: 409, message: 'Цей номер телефону вже використовується' };
  if (err.code === '23514' && /blacklisted/i.test(err.message)) return { status: 403, message: 'Доступ заборонено' };
  if (err.constraint === 'one_outstanding_handover') return { status: 409, message: 'Спершу підтвердіть повернення попередньої оренди' };
  if (err.code === '23P01') return { status: 409, message: 'Цей час уже зайнято. Виберіть інший період.' };
  if (['23514', '23505', '23503'].includes(err.code)) return { status: 409, message: 'Зміна недоступна. Перевірте дані.' };
  if (err.code === '22P02' || err.name === 'MulterError') return { status: 400, message: 'Перевірте значення та розмір файлів' };
  return null;
}
module.exports = { createApp, mapError };
