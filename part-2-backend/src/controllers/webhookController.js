const WebhookEvent = require('../models/WebhookEvent');
const MasterLog = require('../models/MasterLog');
const eventNormalizer = require('../services/eventNormalizer');
const { verifyShopifyHmac } = require('../utils/hmac');
const config = require('../config/env');



// Controller for Webhook Ingestion
// Preserves Part 2 endpoint while adding Part 3 MasterLog multi-store event ingestion.


// POST /api/webhooks/products-update (Part 2 required endpoint)
async function handleProductUpdateWebhook(req, res) {
  try {
    const hmacHeader = req.headers['x-shopify-hmac-sha256'];
    const topic = req.headers['x-shopify-topic'] || 'products/update';
    const shopDomain = req.headers['x-shopify-shop-domain'] || config.shopify.shopDomain;
    const apiVersion = req.headers['x-shopify-api-version'] || config.shopify.apiVersion;
    const deliveryId = req.headers['x-shopify-webhook-id'] || req.headers['x-shopify-delivery-id'];

    const secret = process.env.SHOPIFY_WEBHOOK_SECRET || config.shopify.clientSecret;
    const isValid = verifyShopifyHmac(req.rawBody, hmacHeader, secret);

    if (!isValid) {
      console.warn(`[Webhook Warning] Rejected invalid HMAC signature from ${shopDomain}`);
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_SIGNATURE',
          message: 'HMAC signature verification failed.',
        },
      });
    }

    const payload = req.body;
    if (!payload || typeof payload !== 'object' || !payload.id) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Webhook payload missing required product data.',
        },
      });
    }

    const effectiveDeliveryId = deliveryId || `synthetic_${payload.id}_${new Date(payload.updated_at || Date.now()).getTime()}`;

    // Idempotency Check
    const existingEvent = await WebhookEvent.findOne({ deliveryId: effectiveDeliveryId }).catch(() => null);
    if (existingEvent) {
      console.log(`[Webhook Idempotency] Duplicate delivery detected: ${effectiveDeliveryId}. Acknowledging with 200 OK.`);
      return res.status(200).json({
        success: true,
        message: 'Duplicate webhook delivery already processed.',
        deliveryId: effectiveDeliveryId,
      });
    }

    const productId = String(payload.admin_graphql_api_id || payload.id);
    const title = payload.title || 'Untitled Product';
    const vendor = payload.vendor || '';
    const status = payload.status ? payload.status.toUpperCase() : 'ACTIVE';
    const productType = payload.product_type || '';
    const tags = typeof payload.tags === 'string' ? payload.tags.split(',').map((t) => t.trim()) : (Array.isArray(payload.tags) ? payload.tags : []);
    const variantsCount = Array.isArray(payload.variants) ? payload.variants.length : 0;
    const shopifyUpdatedAt = payload.updated_at ? new Date(payload.updated_at) : new Date();

    try {
      await WebhookEvent.create({
        deliveryId: effectiveDeliveryId,
        topic,
        shopDomain,
        apiVersion,
        productId,
        title,
        vendor,
        status,
        productType,
        tags,
        variantsCount,
        shopifyUpdatedAt,
        receivedAt: new Date(),
        rawPayload: payload,
      });
      console.log(`[Webhook Processed] Persisted Part 2 product update for "${title}" (${productId})`);
    } catch (dbErr) {
      if (dbErr.code === 11000) {
        return res.status(200).json({
          success: true,
          message: 'Duplicate webhook delivery acknowledged.',
          deliveryId: effectiveDeliveryId,
        });
      }
      console.error('[Webhook DB Error]', dbErr.message);
    }

    // Also persist into Part 3 Centralized MasterLog
    try {
      const normalizedData = eventNormalizer.normalizeShopifyEvent({
        topic,
        storeDomain: shopDomain,
        deliveryId: effectiveDeliveryId,
        payload,
        source: 'webhook',
      });
      await MasterLog.create(normalizedData);
    } catch (mErr) {
      if (mErr.code !== 11000) {
        console.error('[MasterLog Ingestion Warning]', mErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Webhook received and processed successfully.',
      deliveryId: effectiveDeliveryId,
      productId,
    });
  } catch (err) {
    console.error('[Webhook Fatal Error]', err.message);
    return res.status(500).json({
      success: false,
      error: {
        code: 'WEBHOOK_PROCESSING_ERROR',
        message: 'Internal error processing webhook.',
      },
    });
  }
}

// POST /api/webhooks/shopify (Part 3 Multi-Topic Centralized Master Ingestion Endpoint)
// Supports products/update, collections/update, discounts/update across stores
async function handleCentralizedWebhook(req, res) {
  try {
    const hmacHeader = req.headers['x-shopify-hmac-sha256'];
    const topic = req.headers['x-shopify-topic'] || 'products/update';
    const shopDomain = req.headers['x-shopify-shop-domain'] || config.shopify.shopDomain;
    const deliveryId = req.headers['x-shopify-webhook-id'] || req.headers['x-shopify-delivery-id'];

    // HMAC verification
    const secret = process.env.SHOPIFY_WEBHOOK_SECRET || config.shopify.clientSecret;
    const isValid = verifyShopifyHmac(req.rawBody, hmacHeader, secret);

    if (!isValid) {
      console.warn(`[MasterLog Webhook] Rejected invalid HMAC from ${shopDomain}`);
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_SIGNATURE',
          message: 'HMAC signature verification failed.',
        },
      });
    }

    // Validate payload
    const payload = req.body;
    if (!payload || typeof payload !== 'object' || Object.keys(payload).length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Webhook payload cannot be empty.',
        },
      });
    }

    const effectiveDeliveryId = deliveryId || `synthetic_${shopDomain}_${topic}_${Date.now()}`;

    // Idempotency Check on MasterLog collection
    const existingLog = await MasterLog.findOne({ deliveryId: effectiveDeliveryId });
    if (existingLog) {
      console.log(`[MasterLog Idempotency] Duplicate delivery ${effectiveDeliveryId} from ${shopDomain}. Acknowledging with 200 OK.`);
      return res.status(200).json({
        success: true,
        message: 'Duplicate event already logged.',
        deliveryId: effectiveDeliveryId,
      });
    }

    // Normalize Event using EventNormalizerService
    const normalizedEvent = eventNormalizer.normalizeShopifyEvent({
      topic,
      storeDomain: shopDomain,
      deliveryId: effectiveDeliveryId,
      payload,
      source: 'webhook',
    });

    // Persist to MongoDB MasterLog collection
    try {
      const savedLog = await MasterLog.create(normalizedEvent);
      console.log(
        `[MasterLog Ingested] Store: ${savedLog.storeDomain} | Category: ${savedLog.eventCategory} | Action: ${savedLog.action} | Resource: "${savedLog.resourceTitle}" (${savedLog.resourceId})`
      );

      return res.status(200).json({
        success: true,
        message: 'Master log event ingested successfully.',
        eventId: savedLog._id,
        deliveryId: savedLog.deliveryId,
      });
    } catch (dbErr) {
      if (dbErr.code === 11000) {
        console.log(`[MasterLog Idempotency] Concurrent duplicate race caught for ${effectiveDeliveryId}`);
        return res.status(200).json({
          success: true,
          message: 'Duplicate event acknowledged.',
          deliveryId: effectiveDeliveryId,
        });
      }
      throw dbErr;
    }
  } catch (err) {
    console.error('[MasterLog Error]', err.message);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INGESTION_ERROR',
        message: 'Internal server error while ingesting master log.',
      },
    });
  }
}

module.exports = {
  handleProductUpdateWebhook,
  handleCentralizedWebhook,
};
