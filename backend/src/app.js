const express = require('express');
const cors = require('cors');
const productRoutes = require('./routes/productRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const logRoutes = require('./routes/logRoutes');

const app = express();

app.use(cors());

// Configure express
app.use(
  express.json({
    limit: '2mb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Product Routes
app.use('/api/products', productRoutes);

// Webhook Routes
app.use('/api/webhooks', webhookRoutes);

// Master Logs Routes
app.use('/api/logs', logRoutes);

// Error Handling Middleware
app.use((err, req, res, next) => {
  console.error(`[Error] ${req.method} ${req.url}:`, err.message);

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    error: {
      message: err.message || 'Internal Server Error',
      code: err.code || 'SERVER_ERROR',
    },
  });
});

module.exports = app;
