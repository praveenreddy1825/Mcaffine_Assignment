/**
 *Commands to verify..
 *   node part-2-backend/scripts/simulateDeployment.js
 *   node part-2-backend/scripts/simulateDeployment.js --store praveen-1kdgsjem.myshopify.com --actor "dev:praveen" --desc "Hotfix release"
 */
//CLI Tool: Simulate Shopify Theme / CI/CD Deployment Event

const mongoose = require('mongoose');
const crypto = require('crypto');
const path = require('path');
const config = require('../src/config/env');
const MasterLog = require('../src/models/MasterLog');

// CLI arg parser
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].substring(2);
      const val = args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true;
      options[key] = val;
    }
  }
  return options;
}

async function run() {
  const options = parseArgs();
  const storeDomain = (options.store || config.shopify.shopDomain || 'praveen-1kdgsjem.myshopify.com').toLowerCase();
  const actor = options.actor || 'github-actions[bot]';
  const themeId = options.themeId || '191018106993';
  const themeName = options.themeName || 'Production Theme (OS 2.0 - Multipurpose Listing Section)';
  const description = options.desc || 'CI/CD Automated Deployment: multipurpose-listing.liquid & theme assets';
  const commitHash = options.commit || crypto.randomBytes(3).toString('hex');
  const action = options.action || 'updated';

  try {
    await mongoose.connect(config.mongoUri);

    const occurredAt = new Date();
    const receivedAt = new Date();
    const uniqueSuffix = crypto.randomBytes(4).toString('hex');
    const deliveryId = `sim-deploy-${Date.now()}-${uniqueSuffix}`;

    const simulatedLog = new MasterLog({
      storeDomain,
      eventCategory: 'theme',
      action,
      resourceId: `gid://shopify/Theme/${themeId}`,
      resourceTitle: themeName,
      actor,
      source: 'simulated',
      occurredAt,
      receivedAt,
      deliveryId,
      payload: {
        themeId,
        themeName,
        commitHash,
        branch: 'main',
        description,
        filesChanged: [
          'sections/multipurpose-listing.liquid',
          'assets/multipurpose-listing.css',
          'assets/multipurpose-listing.js',
          'templates/index.json',
        ],
        pipeline: 'GitHub Actions / Shopify CLI Theme Push',
        simulationNotice: 'Simulated prototype deployment event. Not an authentic Shopify webhook.',
      },
    });

    await simulatedLog.save();
    console.log(`Simulated deployment event created successfully (ID: ${simulatedLog._id}, Delivery ID: ${simulatedLog.deliveryId})`);
  } catch (err) {
    console.error(`Failed to create simulated deployment event: ${err.message}`);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

run();
