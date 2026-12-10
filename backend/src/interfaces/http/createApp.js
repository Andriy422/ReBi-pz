const express = require('express');
const cors = require('cors');
const { createRoutes } = require('./routes');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

function createApp(controllers) {
  const app = express();
    app.set('trust proxy', 1); // за nginx, щоб ліміти рахувалися по справжньому IP
  app.use(helmet());
  app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
  
    app.use((req, res) => res.status(404).json({ error: 'Не знайдено' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status < 500 ? err.message : 'Помилка сервера' });
  });

  app.get('/', (req, res) => res.send('ReBi API Працює!'));
  app.use('/api', createRoutes(controllers));

  // єдиний обробник помилок
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Помилка сервера' });
  });

  return app;
}

module.exports = { createApp };
