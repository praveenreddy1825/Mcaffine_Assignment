import React, { useState, useEffect } from 'react';
import { getLogById } from '../services/api';
import { CategoryBadge, ActionBadge, ActorBadge, SourceBadge } from './StatusBadge';
import { formatToIST, formatToUTC, calculateLatency } from '../utils/dateFormatter';

export default function LogDetailModal({ logId, onClose }) {
  const [log, setLog] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (!logId) return;

    setIsLoading(true);
    setError(null);

    getLogById(logId)
      .then((data) => {
        if (isMounted) setLog(data);
      })
      .catch((err) => {
        if (isMounted) setError(err);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [logId]);

  if (!logId) return null;

  const handleCopyPayload = () => {
    if (!log?.payload) return;
    navigator.clipboard.writeText(JSON.stringify(log.payload, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const latency = log ? calculateLatency(log.occurredAt, log.receivedAt) : null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="drawer-header">
          <div>
            <h3 className="drawer-title">Event Technical Details</h3>
            <p className="drawer-subtitle">
              ID: {logId}
            </p>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} title="Close panel">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="drawer-body">
          {isLoading && (
            <div style={{ padding: '2rem 0' }}>
              <div className="skeleton-row" style={{ height: '80px' }} />
              <div className="skeleton-row" style={{ height: '120px' }} />
              <div className="skeleton-row" style={{ height: '160px' }} />
            </div>
          )}

          {error && (
            <div className="state-container" style={{ padding: '2rem 1rem' }}>
              <h4 className="state-title" style={{ color: '#ef4444' }}>Failed to Load Event</h4>
              <p className="state-desc">{error.message || 'Event not found or server error'}</p>
            </div>
          )}

          {!isLoading && log && (
            <>
              {/* Overview Section */}
              <div className="detail-section">
                <span className="section-label">Resource Summary</span>
                <div className="detail-grid">
                  <div className="detail-item-full">
                    <span className="detail-item-title">Resource Title</span>
                    <div className="detail-item-val" style={{ fontSize: '1rem', color: '#1e293b' }}>
                      {log.resourceTitle || 'Untitled Event'}
                    </div>
                  </div>

                  <div>
                    <span className="detail-item-title">Category</span>
                    <div style={{ marginTop: '0.25rem' }}>
                      <CategoryBadge category={log.eventCategory} />
                    </div>
                  </div>

                  <div>
                    <span className="detail-item-title">Action</span>
                    <div style={{ marginTop: '0.25rem' }}>
                      <ActionBadge action={log.action} />
                    </div>
                  </div>

                  <div className="detail-item-full">
                    <span className="detail-item-title">Resource Identifier</span>
                    <div className="detail-item-val" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8125rem' }}>
                      {log.resourceId || '—'}
                    </div>
                  </div>

                  <div className="detail-item-full">
                    <span className="detail-item-title">Store Domain</span>
                    <div className="detail-item-val" style={{ fontFamily: 'var(--font-mono)' }}>
                      {log.storeDomain || '—'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Attribution Section */}
              <div className="detail-section">
                <span className="section-label">Attribution & Origin</span>
                <div className="detail-grid">
                  <div>
                    <span className="detail-item-title">Actor</span>
                    <div style={{ marginTop: '0.25rem' }}>
                      <ActorBadge actor={log.actor} />
                    </div>
                  </div>

                  <div>
                    <span className="detail-item-title">Source</span>
                    <div style={{ marginTop: '0.25rem' }}>
                      <SourceBadge source={log.source} />
                    </div>
                  </div>

                  <div className="detail-item-full">
                    <span className="detail-item-title">Webhook Delivery ID</span>
                    <div className="detail-item-val" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8125rem' }}>
                      {log.deliveryId || 'None (Simulated / External)'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Timestamps Section */}
              <div className="detail-section">
                <span className="section-label">Audit Timestamps (IST & UTC)</span>
                <div className="detail-grid">
                  <div className="detail-item-full">
                    <span className="detail-item-title">Occurred At (Source Event Time)</span>
                    <div className="detail-item-val" style={{ color: '#047857' }}>
                      {formatToIST(log.occurredAt)}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
                      UTC: {formatToUTC(log.occurredAt)}
                    </span>
                  </div>

                  <div className="detail-item-full">
                    <span className="detail-item-title">Received At (Server Receipt Time)</span>
                    <div className="detail-item-val">
                      {formatToIST(log.receivedAt)}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
                      UTC: {formatToUTC(log.receivedAt)}
                    </span>
                  </div>

                  {latency && (
                    <div className="detail-item-full">
                      <span className="detail-item-title">Ingestion Latency</span>
                      <div className="detail-item-val" style={{ color: '#4f46e5' }}>
                        {latency}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Payload Section */}
              <div className="detail-section">
                <span className="section-label">Normalized Payload</span>
                <div className="payload-container">
                  <div className="payload-header">
                    <span>Raw Source Payload Snapshot</span>
                    <button type="button" className="btn-copy" onClick={handleCopyPayload}>
                      {copied ? '✓ Copied' : 'Copy JSON'}
                    </button>
                  </div>
                  <pre className="payload-pre">
                    {log.payload ? JSON.stringify(log.payload, null, 2) : '// No payload attached'}
                  </pre>
                </div>
              </div>

              {/* Attribution Disclaimer */}
              <div className="notice-box">
                <strong>Attribution Notice:</strong> Shopify webhooks provide current resource snapshots and omit the originating staff actor ID on most resource topics. In accordance with strict audit requirements, actor information is recorded honestly as <em>"Unknown"</em> rather than fabricated.
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
