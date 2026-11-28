import React from 'react';
import { CategoryBadge, ActionBadge, ActorBadge, SourceBadge } from './StatusBadge';
import { formatToIST, formatRelativeTime } from '../utils/dateFormatter';

export default function LogsTable({
  logs,
  isLoading,
  error,
  onSelectLog,
  onRetry,
}) {
  if (isLoading) {
    return (
      <div className="table-card">
        <div className="table-header-bar">
          <div>
            <h2 className="table-title">Activity Stream</h2>
            <p className="table-subtitle">Fetching latest normalized events...</p>
          </div>
        </div>
        <div style={{ padding: '1rem 0' }}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="table-card">
        <div className="state-container">
          <svg className="state-icon" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <h3 className="state-title">Unable to Load Master Logs</h3>
          <p className="state-desc">{error.message || 'An error occurred while fetching log records from the server.'}</p>
          <button type="button" className="state-btn" onClick={onRetry}>
            Retry Request
          </button>
        </div>
      </div>
    );
  }

  if (!logs || logs.length === 0) {
    return (
      <div className="table-card">
        <div className="state-container">
          <svg className="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
            <line x1="8" y1="21" x2="16" y2="21"></line>
            <line x1="12" y1="17" x2="12" y2="21"></line>
          </svg>
          <h3 className="state-title">No Master Logs Found</h3>
          <p className="state-desc">
            No events match the selected criteria or no webhooks have been received yet. Try clearing filters or creating/updating a product in Shopify.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="table-card">
      <div className="table-header-bar">
        <div>
          <h2 className="table-title">Activity Stream</h2>
          <p className="table-subtitle">Click any event row to inspect full payload and technical metadata</p>
        </div>
      </div>

      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Event / Resource</th>
              <th>Store Domain</th>
              <th>Category</th>
              <th>Action</th>
              <th>Actor</th>
              <th>Source</th>
              <th>Timestamp (IST)</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => {
              const occurredDate = log.occurredAt || log.receivedAt;
              return (
                <tr
                  key={log._id}
                  className="table-row-clickable"
                  onClick={() => onSelectLog(log._id)}
                  title="Click to view full event JSON and metadata"
                >
                  <td>
                    <span className="row-resource-title">
                      {log.resourceTitle || 'Untitled Event'}
                    </span>
                    <span className="row-resource-id" title={log.resourceId || log._id}>
                      {log.resourceId || log._id}
                    </span>
                  </td>
                  <td>
                    <span className="row-store-domain">
                      {log.storeDomain || '—'}
                    </span>
                  </td>
                  <td>
                    <CategoryBadge category={log.eventCategory} />
                  </td>
                  <td>
                    <ActionBadge action={log.action} />
                  </td>
                  <td>
                    <ActorBadge actor={log.actor} />
                  </td>
                  <td>
                    <SourceBadge source={log.source} />
                  </td>
                  <td>
                    <div className="row-timestamp-ist">
                      {formatToIST(occurredDate)}
                    </div>
                    <span className="row-timestamp-rel">
                      {formatRelativeTime(occurredDate)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
