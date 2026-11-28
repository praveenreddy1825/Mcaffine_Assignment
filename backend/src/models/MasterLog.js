const mongoose = require('mongoose');

/**
 *Activity Monitoring Schema
 * Storing normalized audit logs across multiple Shopify stores and event sources.

 */
const MasterLogSchema = new mongoose.Schema(
  {
    storeDomain: {
      type: String,
      required: true,
      index: true,
      trim: true,
      lowercase: true,
    },
    eventCategory: {
      type: String,
      required: true,
      enum: ['product', 'collection', 'discount', 'theme', 'settings', 'other'],
      index: true,
    },
    action: {
      type: String,
      required: true,
      enum: ['created', 'updated', 'deleted'],
      index: true,
    },
    resourceId: {
      type: String,
      required: true,
      index: true,
    },
    resourceTitle: {
      type: String,
      default: '',
      trim: true,
    },
    actor: {
      type: String,
      default: 'Unknown',
    },
    source: {
      type: String,
      required: true,
      enum: ['webhook', 'simulated', 'external'],
      default: 'webhook',
    },
    occurredAt: {
      type: Date,
      required: true,
      index: true,
    },
    receivedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    deliveryId: {
      type: String,
      required: true,
      unique: true, // Idempotency protection per webhook delivery
      index: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for rapid multi-tenant audit querying & filtering
MasterLogSchema.index({ storeDomain: 1, occurredAt: -1 });
MasterLogSchema.index({ eventCategory: 1, action: 1 });
MasterLogSchema.index({ storeDomain: 1, eventCategory: 1 });

module.exports = mongoose.model('MasterLog', MasterLogSchema);
