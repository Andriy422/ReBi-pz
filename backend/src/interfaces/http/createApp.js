// INTERFACES: збирає Express-застосунок: безпека, логування, маршрути, обробка помилок.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const pinoHttp = require('pino-http');
const { createRoutes } = require('./routes');
const { AppError } = require('../../domain/errors');

const UNIQUE_MESSAGES = {
  users_phone_key: 'Цей номер телефону вже використовується',
  users_email_key: 'Цей email вже використовується',
  vehicles_gps_device_id_key: 'Цей GPS-пристрій уже привʼязано до іншого транспорту',
  accessories_code_key: 'Аксесуар з таким кодом уже існує',
  reviews_booking_id_author_id_key: 'Ви вже залишили відгук за цією орендою',
};

// Переклад помилок PostgreSQL та бібліотек у зрозумілі HTTP-відповіді
function mapError(err) {
  if (err instanceof AppError) return { status: err.status, message: err.message, details: err.details };
  if (err.type === 'entity.parse.failed') return { status: 400, message: 'Некоректний JSON' };
  if (err.type === 'entity.too.large') return { status: 413, message: 'Запит завеликий' };
  if (err.name === 'MulterError') {
    return err.code === 'LIMIT_FILE_SIZE'
      ? { status: 413, message: 'Файл завеликий' }
      : { status: 400, message: 'Некоректне завантаження файлів' };
  }
  switch (err.code) {
    case '23P01':
      return { status: 409, message: 'Транспорт уже заброньовано на цей період' };
    case '23505':
      return { status: 409, message: UNIQUE_MESSAGES[err.constraint] || 'Такий запис уже існує' };
    case '23503':
      return { status: 400, message: 'Повʼязаний запис не існує або використовується' };
    case '23514': {
      const m = String(err.message || '');
      if (/blacklisted/i.test(m)) return { status: 403, message: 'Ваш акаунт заблоковано' };
      if (/not available/i.test(m)) return { status: 409, message: 'Транспорт недоступний для бронювання' };
      return { status: 400, message: 'Порушено обмеження даних' };
    }
    case '22P02':
    case '22003':
    case '22007':
    case '22008':
      return { status: 400, message: 'Некоректні дані' };
    case '40001':
    case '40P01':
      return { status: 503, message: 'Тимчасова помилка, повторіть запит' };
    default:
      return null;
  }
}

function createApp({ controllers, config, logger }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // за nginx: ліміти рахуються по справжньому IP

  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      // лише потрібне: без заголовків і query (там можуть бути персональні дані)
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url.split('?')[0] }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    })
  );
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // фото віддаються фронтенду з іншого origin
  app.use(cors({ origin: config.corsOrigins || true }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));

  app.use(
    '/uploads',
    express.static(controllers.uploadsPublicDir, {
      index: false,
      dotfiles: 'deny',
      maxAge: '7d',
      setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
    })
  );

  app.get('/', (req, res) => res.send('ReBi API Працює!'));
  app.use('/api', createRoutes(controllers));
  app.use((req, res) => res.status(404).json({ error: 'Не знайдено' }));

  // єдиний обробник помилок
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const mapped = mapError(err);
    if (mapped) {
      const body = { error: mapped.message };
      if (mapped.details) body.details = mapped.details;
      return res.status(mapped.status).json(body);
    }
    req.log.error({ err }, 'unhandled error');
    return res.status(500).json({ error: 'Помилка сервера' });
  });

  return app;
}

module.exports = { createApp, mapError };
