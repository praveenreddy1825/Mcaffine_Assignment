const crypto = require('crypto');
const MasterLog = require('../models/MasterLog');
const config = require('../config/env');


//Controller for Development-Only Simulated Deployment Events
//Generateing an audit log for CI/CD or Theme Code Deployments
async function simulateDeploymentEvent(req, res, next) {
  try {
    // Guard against production exposure
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SIMULATION !== 'true') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'SIMULATION_FORBIDDEN',
          message: 'Simulated deployment endpoints are restricted in production environments.',
        },
      });
    }

    const {
      storeDomain = config.shopify.shopDomain || 'praveen-1kdgsjem.myshopify.com',
      themeId = '191018106993',
      themeName = 'Production Theme (OS 2.0 - Multipurpose Listing Section)',
      action = 'updated',
      actor = 'github-actions[bot]',
      commitHash = 'c8cf29e',
      branch = 'main',
      description = 'Automated deployment of multipurpose-listing.liquid, assets, and index.json template',
      filesChanged = [
        'sections/multipurpose-listing.liquid',
        'assets/multipurpose-listing.css',
        'assets/multipurpose-listing.js',
        'templates/index.json',
      ],
    } = req.body || {};

    const occurredAt = new Date();
    const receivedAt = new Date();
    const uniqueSuffix = crypto.randomBytes(4).toString('hex');
    const deliveryId = `sim-deploy-${Date.now()}-${uniqueSuffix}`;

    // 2. Building MasterLog event
    const simulatedLog = new MasterLog({
      storeDomain: String(storeDomain).trim().toLowerCase(),
      eventCategory: 'theme',
      action: ['created', 'updated', 'deleted'].includes(action) ? action : 'updated',
      resourceId: `gid://shopify/Theme/${themeId}`,
      resourceTitle: themeName,
      actor: actor && String(actor).trim() ? String(actor).trim() : 'Unknown',
      source: 'simulated', // NEVER 'webhook'
      occurredAt,
      receivedAt,
      deliveryId,
      payload: {
        themeId,
        themeName,
        action,
        commitHash,
        branch,
        description,
        filesChanged,
        pipeline: 'GitHub Actions / Shopify CLI Theme Push',
        simulationNotice: 'Simulated prototype deployment event. Not an authentic Shopify webhook.',
      },
    });

    await simulatedLog.save();

    return res.status(201).json({
      success: true,
      message: 'Simulated theme deployment event recorded successfully.',
      event: {
        id: simulatedLog._id,
        storeDomain: simulatedLog.storeDomain,
        eventCategory: simulatedLog.eventCategory,
        action: simulatedLog.action,
        resourceId: simulatedLog.resourceId,
        resourceTitle: simulatedLog.resourceTitle,
        actor: simulatedLog.actor,
        source: simulatedLog.source,
        occurredAt: simulatedLog.occurredAt,
        deliveryId: simulatedLog.deliveryId,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  simulateDeploymentEvent,
};
