// INTERFACES: усі маршрути API (/api/...).
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { authenticate, requireRole, deviceAuth } = require('../middleware/auth');
const { uploadPhotos, uploadDocument } = require('../upload');

function createRoutes(c) {
  const router = express.Router();
  const auth = authenticate(c.authDeps);
  const landlord = [auth, requireRole('landlord')];
  const admin = [auth, requireRole('admin')];

  const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });
  const writeLimiter = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });

  // --- публічні ---
  router.get('/health', c.health.check);
  router.get('/vehicles', c.vehicle.list); // маркери на карті
  router.get('/models/popular', c.model.popular);
  router.get('/models', c.model.popular); // псевдонім
  router.get('/stations', c.catalog.stations);
  router.get('/accessories', c.catalog.accessories);
  router.get('/catalog', c.catalog.search);
  router.get('/catalog/:id', c.catalog.card);
  router.post('/quote', c.catalog.quote);

  // --- авторизація та профіль ---
  router.post('/auth/google', authLimiter, c.auth.google);
  router.post('/auth/dev-login', authLimiter, c.auth.dev); // 404, якщо DEV_AUTH вимкнено
  router.get('/auth/me', auth, c.auth.me);
  router.patch('/users/me', auth, c.auth.update);
  router.post('/users/me/become-landlord', auth, c.auth.landlord);

  // --- бронювання (орендар) ---
  router.post('/bookings', auth, writeLimiter, c.booking.create);
  router.get('/bookings/my', auth, c.booking.mine);
  router.get('/bookings/:id', auth, c.booking.get);
  router.post('/bookings/:id/cancel', auth, c.booking.cancel);
  router.post('/bookings/:id/extend', auth, c.booking.extend);
  router.post('/bookings/:id/complete', auth, c.booking.complete);
  router.post('/bookings/:id/reviews', auth, c.booking.review);

  // --- орендодавець ---
  router.get('/landlord/vehicles', ...landlord, c.landlord.listVehicles);
  router.post('/landlord/vehicles', ...landlord, writeLimiter, c.landlord.createVehicle);
  router.get('/landlord/vehicles/:id', ...landlord, c.landlord.getVehicle);
  router.put('/landlord/vehicles/:id', ...landlord, c.landlord.updateVehicle);
  router.patch('/landlord/vehicles/:id/status', ...landlord, c.landlord.setStatus);
  router.put('/landlord/vehicles/:id/tariffs', ...landlord, c.landlord.updateTariffs);
  router.post('/landlord/vehicles/:id/photos', ...landlord, writeLimiter, uploadPhotos, c.landlord.addPhotos);
  router.delete('/landlord/vehicles/:id/photos/:photoId', ...landlord, c.landlord.removePhoto);
  router.post('/landlord/vehicles/:id/documents', ...landlord, writeLimiter, uploadDocument, c.landlord.addDocument);

  router.get('/landlord/stations', ...landlord, c.landlord.listStations);
  router.post('/landlord/stations', ...landlord, c.landlord.createStation);
  router.put('/landlord/stations/:id', ...landlord, c.landlord.updateStation);

  router.get('/landlord/bookings', ...landlord, c.booking.forLandlord);
  router.post('/landlord/bookings/:id/confirm', ...landlord, c.booking.confirm);
  router.post('/landlord/bookings/:id/deposit/release', ...landlord, c.booking.releaseDeposit);
  router.post('/landlord/bookings/:id/deposit/capture', ...landlord, c.booking.captureDeposit);
  router.get('/landlord/calendar', ...landlord, c.landlord.calendar);
  router.get('/landlord/analytics', ...landlord, c.landlord.analytics);

  // --- адміністратор ---
  router.get('/admin/moderation/queue', ...admin, c.admin.queue);
  router.post('/admin/vehicles/:id/approve', ...admin, c.admin.approve);
  router.post('/admin/vehicles/:id/reject', ...admin, c.admin.reject);
  router.post('/admin/vehicles/:id/block', ...admin, c.admin.block);
  router.post('/admin/vehicles/:id/unblock', ...admin, c.admin.unblock);
  router.get('/admin/vehicles/:id/documents', ...admin, c.admin.documents);
  router.get('/admin/documents/:id/file', ...admin, c.admin.documentFile);
  router.get('/admin/users', ...admin, c.admin.users);
  router.post('/admin/users/:id/blacklist', ...admin, c.admin.blacklist);
  router.get('/admin/accessories', ...admin, c.admin.accessories);
  router.post('/admin/accessories', ...admin, c.admin.createAccessory);
  router.put('/admin/accessories/:id', ...admin, c.admin.updateAccessory);

  // --- IoT ---
  router.post('/iot/telemetry', deviceAuth(c.iotApiKey), c.iot.telemetry);

  return router;
}

module.exports = { createRoutes };
