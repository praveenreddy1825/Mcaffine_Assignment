const mongoose = require('mongoose');
const config = require('./env');

let isConnected = false;

async function connectDB() {
  if (isConnected) return;

  try {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    console.log(`[MongoDB] Connected successfully to ${config.mongoUri}`);
  } catch (err) {
    console.warn(`[MongoDB Warning] Could not connect to MongoDB at ${config.mongoUri}: ${err.message}`);
    console.warn('[MongoDB Warning] Webhook events will attempt to log in-memory or reconnect when DB is up.');
  }
}

module.exports = {
  connectDB,
  isConnected: () => isConnected,
};
