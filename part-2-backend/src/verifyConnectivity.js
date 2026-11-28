const { getValidAccessToken } = require('./services/shopifyAuth');
const { fetchProducts } = require('./services/shopifyService');

/**
 * Utility script to verify live Shopify Admin GraphQL API connectivity.
 * Usage: node src/verifyConnectivity.js
 */
async function verifyConnectivity() {
  try {
    await getValidAccessToken();
    const result = await fetchProducts(1);

    if (result && result.products) {
      console.log('Shopify API connection verified successfully.');
    } else {
      console.warn('Shopify API responded, but returned unexpected product structure.');
    }
  } catch (err) {
    console.error('Shopify API connection failed:', err.message);
    process.exit(1);
  }
}

verifyConnectivity();
