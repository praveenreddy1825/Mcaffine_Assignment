import React from 'react';

export function CategoryBadge({ category }) {
  const cat = (category || 'other').toLowerCase();
  const classMap = {
    product: 'badge-product',
    collection: 'badge-collection',
    discount: 'badge-discount',
    theme: 'badge-theme',
    settings: 'badge-settings',
    other: 'badge-other',
  };

  const className = classMap[cat] || 'badge-other';

  return (
    <span className={`badge ${className}`}>
      {cat}
    </span>
  );
}

export function ActionBadge({ action }) {
  const act = (action || '').toLowerCase();
  const classMap = {
    created: 'badge-created',
    updated: 'badge-updated',
    deleted: 'badge-deleted',
  };

  const className = classMap[act] || 'badge-other';

  return (
    <span className={`badge ${className}`}>
      {act || 'unknown'}
    </span>
  );
}

export function ActorBadge({ actor }) {
  const isUnknown = !actor || actor.trim().toLowerCase() === 'unknown';

  if (isUnknown) {
    return (
      <span className="badge badge-actor-unknown" title="Shopify webhook omitted actor details; no actor identity fabricated">
        Unknown
      </span>
    );
  }

  return (
    <span className="badge badge-actor-known" title={`Actor identity: ${actor}`}>
      {actor}
    </span>
  );
}

export function SourceBadge({ source }) {
  const src = (source || 'external').toLowerCase();
  return (
    <span className="badge badge-other" style={{ fontSize: '0.625rem', padding: '0.15rem 0.45rem' }}>
      {src}
    </span>
  );
}
