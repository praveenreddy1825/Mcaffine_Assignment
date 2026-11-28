import React from 'react';

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'product', label: 'Product' },
  { value: 'collection', label: 'Collection' },
  { value: 'discount', label: 'Discount' },
  { value: 'theme', label: 'Theme' },
  { value: 'settings', label: 'Settings' },
  { value: 'other', label: 'Other' },
];

const ACTIONS = [
  { value: '', label: 'All Actions' },
  { value: 'created', label: 'Created' },
  { value: 'updated', label: 'Updated' },
  { value: 'deleted', label: 'Deleted' },
];

const SOURCES = [
  { value: '', label: 'All Sources' },
  { value: 'webhook', label: 'Webhook' },
  { value: 'simulated', label: 'Simulated' },
  { value: 'external', label: 'External' },
];

export default function FilterToolbar({
  filters,
  onFilterChange,
  onResetFilters,
  onSearchSubmit,
}) {
  const hasActiveFilters = Boolean(
    filters.search ||
    filters.storeDomain ||
    filters.eventCategory ||
    filters.action ||
    filters.source ||
    filters.startDate ||
    filters.endDate
  );

  const handleInputChange = (field, value) => {
    onFilterChange({ ...filters, [field]: value });
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSearchSubmit();
    }
  };

  return (
    <div className="filter-card">
      {/* Row 1: Search, Store, Category, Action */}
      <div className="filter-grid">
        {/* Search */}
        <div className="input-group">
          <label className="input-label" htmlFor="filter-search">
            Search Resource
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="filter-search"
              type="text"
              className="form-input"
              placeholder="Search by title or GID..."
              value={filters.search || ''}
              onChange={(e) => handleInputChange('search', e.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => handleInputChange('search', '')}
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  fontSize: '14px',
                }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Store Domain */}
        <div className="input-group">
          <label className="input-label" htmlFor="filter-store">
            Store Domain
          </label>
          <input
            id="filter-store"
            type="text"
            className="form-input"
            placeholder="e.g. praveen-1kdgsjem.myshopify.com"
            value={filters.storeDomain || ''}
            onChange={(e) => handleInputChange('storeDomain', e.target.value)}
          />
        </div>

        {/* Category */}
        <div className="input-group">
          <label className="input-label" htmlFor="filter-category">
            Category
          </label>
          <select
            id="filter-category"
            className="form-select"
            value={filters.eventCategory || ''}
            onChange={(e) => handleInputChange('eventCategory', e.target.value)}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        {/* Action */}
        <div className="input-group">
          <label className="input-label" htmlFor="filter-action">
            Action
          </label>
          <select
            id="filter-action"
            className="form-select"
            value={filters.action || ''}
            onChange={(e) => handleInputChange('action', e.target.value)}
          >
            {ACTIONS.map((act) => (
              <option key={act.value} value={act.value}>
                {act.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 2: Source, Start Date, End Date, Reset */}
      <div className="filter-row-secondary">
        {/* Source */}
        <div className="input-group">
          <label className="input-label" htmlFor="filter-source">
            Source Origin
          </label>
          <select
            id="filter-source"
            className="form-select"
            value={filters.source || ''}
            onChange={(e) => handleInputChange('source', e.target.value)}
          >
            {SOURCES.map((src) => (
              <option key={src.value} value={src.value}>
                {src.label}
              </option>
            ))}
          </select>
        </div>

        {/* Start Date */}
        <div className="input-group">
          <label className="input-label" htmlFor="filter-start-date">
            From Date (UTC)
          </label>
          <input
            id="filter-start-date"
            type="date"
            className="form-input"
            value={filters.startDate ? filters.startDate.split('T')[0] : ''}
            onChange={(e) => {
              const val = e.target.value ? `${e.target.value}T00:00:00.000Z` : '';
              handleInputChange('startDate', val);
            }}
          />
        </div>

        {/* End Date */}
        <div className="input-group">
          <label className="input-label" htmlFor="filter-end-date">
            To Date (UTC)
          </label>
          <input
            id="filter-end-date"
            type="date"
            className="form-input"
            value={filters.endDate ? filters.endDate.split('T')[0] : ''}
            onChange={(e) => {
              const val = e.target.value ? `${e.target.value}T23:59:59.999Z` : '';
              handleInputChange('endDate', val);
            }}
          />
        </div>

        {/* Reset Action */}
        <div style={{ display: 'flex', gap: '0.5rem', alignSelf: 'flex-end' }}>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn-reset"
              onClick={onResetFilters}
              title="Clear all filters and search"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 6h18"></path>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
              Clear Filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
