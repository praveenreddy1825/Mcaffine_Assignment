import React from 'react';

export default function Pagination({
  pagination,
  onPageChange,
  onLimitChange,
  isLoading,
}) {
  if (!pagination) return null;

  const {
    currentPage = 1,
    pageSize = 20,
    totalRecords = 0,
    totalPages = 1,
    hasNextPage = false,
    hasPreviousPage = false,
  } = pagination;

  const startRecord = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, totalRecords);

  return (
    <div className="pagination-bar">
      <div className="pagination-info">
        Showing <strong>{startRecord}</strong> to <strong>{endRecord}</strong> of{' '}
        <strong>{totalRecords}</strong> events &bull; Page <strong>{currentPage}</strong> of{' '}
        <strong>{totalPages || 1}</strong>
      </div>

      <div className="pagination-controls">
        <label htmlFor="per-page-select" style={{ fontSize: '0.8125rem', color: '#64748b' }}>
          Per page:
        </label>
        <select
          id="per-page-select"
          className="form-select"
          style={{ width: 'auto', height: '34px', padding: '0 0.5rem' }}
          value={pageSize}
          onChange={(e) => onLimitChange(parseInt(e.target.value, 10))}
          disabled={isLoading}
        >
          <option value={10}>10</option>
          <option value={20}>20</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>

        <button
          type="button"
          className="page-btn"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!hasPreviousPage || isLoading}
          title="Go to previous page"
        >
          &larr; Prev
        </button>

        <button
          type="button"
          className="page-btn"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!hasNextPage || isLoading}
          title="Go to next page"
        >
          Next &rarr;
        </button>
      </div>
    </div>
  );
}
