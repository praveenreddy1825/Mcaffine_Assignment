const fs = require('fs');
const path = require('path');

// Lightweight, zero-dependency environment variable parser.


function loadEnv(envPath) {
  const targetPath = envPath || path.resolve(__dirname, '../../.env');
  if (!fs.existsSync(targetPath)) return;

  const content = fs.readFileSync(targetPath, 'utf8');
  const lines = content.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const firstEq = trimmed.indexOf('=');
    if (firstEq === -1) continue;

    const key = trimmed.substring(0, firstEq).trim();
    let val = trimmed.substring(firstEq + 1).trim();

    // Strip surrounding quotes if present
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.substring(1, val.length - 1);
    }

    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

// loading backend .env
loadEnv();

function getRequiredEnv(key) {
  const value = process.env[key];
  if (!value) {
    console.warn(`[Config Warning] Missing environment variable: ${key}`);
  }
  return value || '';
}

module.exports = {
  loadEnv,
  port: parseInt(process.env.PORT || '5000', 10),
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/shopify_master_logs',
  shopify: {
    shopDomain: getRequiredEnv('SHOPIFY_SHOP_DOMAIN'),
    clientId: getRequiredEnv('SHOPIFY_CLIENT_ID'),
    clientSecret: getRequiredEnv('SHOPIFY_CLIENT_SECRET'),
    apiVersion: process.env.SHOPIFY_API_VERSION || '2026-10',
  },
};
