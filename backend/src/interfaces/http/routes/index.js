const express = require('express');

function createRoutes({ vehicleController, healthController, modelController, catalogController }) {
  const router = express.Router();
  router.get('/health', healthController.check);
  router.get('/vehicles', vehicleController.list);
  router.get('/models/popular', modelController.popular);
  router.get('/catalog', catalogController.list);
  router.get('/catalog/:id', catalogController.get);
  return router;
}

module.exports = { createRoutes };
