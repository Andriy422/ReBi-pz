// Конфігурація з змінних оточення. Падає одразу, якщо чогось критичного немає.
const path = require('path');

function loadConfig(env = process.env) {
  const isProd = env.NODE_ENV === 'production';
  const required = (key) => {
    if (!env[key]) throw new Error(`${key} не задано`);
    return env[key];
  };
  const num = (key, fallback) => (env[key] === undefined || env[key] === '' ? fallback : Number(env[key]));

  const config = {
    env: env.NODE_ENV || 'development',
    isProd,
    port: num('PORT', 5000),
    databaseUrl: required('DATABASE_URL'),
    jwtSecret: required('JWT_SECRET'),
    jwtExpiresIn: env.JWT_EXPIRES_IN || '12h',
    googleClientId: env.GOOGLE_CLIENT_ID?.trim() || '',
    // Вхід без Google для локальної розробки. У production примусово вимкнено.
    devAuth: env.DEV_AUTH === 'true' && !isProd,
    corsOrigins: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(',').map((s) => s.trim()) : null,
    uploadDir: env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'),
    iotApiKey: env.IOT_API_KEY || '',
    smtpUrl: env.SMTP_URL || '',
    mailFrom: env.MAIL_FROM || 'ReBi <no-reply@rebi.local>',
    bookingConfirmTtlMin: num('BOOKING_CONFIRM_TTL_MIN', 120),
    // Потужність мотора (Вт), понад яку потрібне посвідчення водія. Уточніть значення!
    licensePowerThresholdW: num('LICENSE_POWER_THRESHOLD_W', 250),
    maxRentalDays: 366,
    expireJobIntervalMs: num('EXPIRE_JOB_INTERVAL_MS', 60_000),
  };

  if (isProd) {
    if (config.jwtSecret.length < 32) throw new Error('JWT_SECRET має бути не коротшим за 32 символи');
    if (!config.googleClientId) throw new Error('GOOGLE_CLIENT_ID обовʼязковий у production');
  }
  return config;
}

module.exports = { loadConfig };
