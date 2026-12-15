const express = require('express');

const cookieParser = require('cookie-parser');

const { rentalRoutes } = require('./rentals');

function createRoutes({
  services,
  authController,
  authenticateUser,
  vehicleController,
  healthController,
  modelController,
  catalogController,
}) {
  const router = express.Router();
  router.get('/health', healthController.check);
  router.get('/vehicles', vehicleController.list);
  router.get('/models/popular', modelController.popular);
  router.get('/catalog', catalogController.list);
  router.get('/catalog/:id', catalogController.get);
  router.use(cookieParser(), (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (
      req.method === 'POST' &&
      ((!req.is('application/json') && !(req.is('multipart/form-data') && req.get('X-ReBi') === 'upload')) ||
        (req.get('Sec-Fetch-Site') && req.get('Sec-Fetch-Site') !== 'same-origin'))
    ) {
      return res.status(403).json({ error: 'Недозволений запит' });
    }
    next();
  });
  router.get('/auth/config', authController.config);
  router.post('/auth/google', authController.google);
  router.get('/auth/me', authenticateUser, authController.me);
  router.post('/auth/logout', authController.logout);
  router.post('/auth/profile', authenticateUser, authController.update);
  router.post('/auth/landlord', authenticateUser, authController.landlord);
  rentalRoutes(router, services, authenticateUser);
  return router;
}

module.exports = { createRoutes };
