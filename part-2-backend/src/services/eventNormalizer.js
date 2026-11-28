
class EventNormalizerService {

  normalizeShopifyEvent({ topic, storeDomain, deliveryId, payload, source = 'webhook' }) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Payload must be a non-empty object');
    }

    const normalizedTopic = (topic || '').toLowerCase().trim();
    let eventCategory = 'other';
    let action = 'updated';

    // Category
    if (normalizedTopic.startsWith('products/')) {
      eventCategory = 'product';
    } else if (normalizedTopic.startsWith('collections/')) {
      eventCategory = 'collection';
    } else if (normalizedTopic.startsWith('discounts/')) {
      eventCategory = 'discount';
    }

    // Action (type of request)
    if (normalizedTopic.includes('create')) {
      action = 'created';
    } else if (normalizedTopic.includes('delete')) {
      action = 'deleted';
    } else {
      action = 'updated';
    }

    // 3. Extract Resource ID & Title
    const resourceId = String(
      payload.admin_graphql_api_id || payload.id || 'N/A'
    );
    const resourceTitle =
      payload.title || payload.name || payload.code || '';

    
    let actor = 'Unknown';
    if (payload.user_name || payload.user_id) {
      actor = payload.user_name || `Staff ID: ${payload.user_id}`;
    } else if (payload.app_id) {
      actor = `App ID: ${payload.app_id}`;
    }

    // Timestamp
    let occurredAt = new Date();
    if (payload.updated_at) {
      occurredAt = new Date(payload.updated_at);
    } else if (payload.created_at) {
      occurredAt = new Date(payload.created_at);
    }

    // current time if invalid date
    if (isNaN(occurredAt.getTime())) {
      occurredAt = new Date();
    }

    // Clean Payload for Storage
    const cleanPayload = {
      id: payload.id,
      title: payload.title || payload.name || payload.code || undefined,
      handle: payload.handle || undefined,
      status: payload.status || undefined,
      vendor: payload.vendor || undefined,
      updated_at: payload.updated_at || undefined,
      variants_count: Array.isArray(payload.variants) ? payload.variants.length : undefined,
    };

    return {
      storeDomain: storeDomain.toLowerCase().trim(),
      eventCategory,
      action,
      resourceId,
      resourceTitle,
      actor,
      source,
      occurredAt,
      receivedAt: new Date(),
      deliveryId,
      payload: cleanPayload,
    };
  }
}

module.exports = new EventNormalizerService();
