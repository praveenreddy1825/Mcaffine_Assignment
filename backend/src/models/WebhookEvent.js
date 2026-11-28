const mongoose = require('mongoose');

const WebhookEventSchema = new mongoose.Schema(
  {
    deliveryId: {
      type: String,
      required: true,
      unique: true, // Guarantees database-level idempotency
      index: true,
    },
    topic: {
      type: String,
      required: true,
      index: true,
      default: 'products/update',
    },
    shopDomain: {
      type: String,
      required: true,
      index: true,
    },
    apiVersion: {
      type: String,
      default: '2026-10',
    },
    productId: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    vendor: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      default: 'ACTIVE',
    },
    productType: {
      type: String,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    variantsCount: {
      type: Number,
      default: 0,
    },
    shopifyUpdatedAt: {
      type: Date,
      default: null,
    },
    receivedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    rawPayload: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('WebhookEvent', WebhookEventSchema);
