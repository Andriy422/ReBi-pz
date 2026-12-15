// INTERFACES: автентифікація (JWT) і перевірка ролей.
const crypto = require('crypto');
const { AppError, unauthorized, forbidden } = require('../../../domain/errors');

function authenticate({ tokenService, userRepository }) {
  return async (req, res, next) => {
    try {
      const header = req.headers.authorization;
      const token = header ? /^Bearer (\S+)$/.exec(header)?.[1] : req.cookies?.rebi_session;
      if (!token) throw unauthorized();

      let payload;
      try {
        payload = tokenService.verify(token);
      } catch {
        throw unauthorized('Недійсний або прострочений токен');
      }

      const user = await userRepository.findById(payload.id);
      if (!user || user.deletedAt || user.isBlacklisted) throw forbidden('Доступ заборонено');

      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user && req.user.role) ? next() : next(forbidden());

// Ключ пристроїв IoT (заголовок x-device-key); порівняння сталого часу
function deviceAuth(apiKey) {
  const expected = crypto.createHash('sha256').update(apiKey || '').digest();
  return (req, res, next) => {
    if (!apiKey) return next(new AppError(503, 'Прийом телеметрії вимкнено'));
    const given = crypto.createHash('sha256').update(String(req.headers['x-device-key'] || '')).digest();
    return crypto.timingSafeEqual(expected, given) ? next() : next(unauthorized('Невірний ключ пристрою'));
  };
}

module.exports = { authenticate, requireRole, deviceAuth };
