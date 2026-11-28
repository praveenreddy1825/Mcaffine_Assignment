const express = require('express');
const {
  handleProductUpdateWebhook,
  handleCentralizedWebhook,
} = require('../controllers/webhookController');
const { simulateDeploymentEvent } = require('../controllers/simulationController');

const router = express.Router();

// POST /api/webhooks/products-update
router.post('/products-update', handleProductUpdateWebhook);

// centralized multi-topic webhook endpoint
router.post('/shopify', handleCentralizedWebhook);

// development simulation endpoint
router.post('/simulate-deployment', simulateDeploymentEvent);

module.exports = router;
