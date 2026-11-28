const app = require('./app');
const config = require('./config/env');
const { connectDB } = require('./config/db');

const PORT = config.port || 5000;

// Connect to MongoDB
connectDB();

app.listen(PORT, () => {
  console.log(`[Shopify Backend Server] Running on http://localhost:${PORT}`);
  console.log(`[Shopify Backend Server] Connected to store: ${config.shopify.shopDomain}`);
  console.log(`[Shopify Backend Server] API Version: ${config.shopify.apiVersion}`);
  console.log(`[Shopify Webhook Ready] Listening on POST /api/webhooks/products-update`);
});
