import React from 'react';

export default function SummaryCards({ totals, isLoading, activeFilterCount }) {
  const { total = 0, product = 0, collection = 0, discount = 0, theme = 0 } = totals || {};

  return (
    <div>
      <div className="metrics-grid">
        {/* Total Events */}
        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Total Store Events</span>
            <div className="metric-icon-box" style={{ backgroundColor: '#f0fdf4', color: '#008060' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
            </div>
          </div>
          <div className="metric-value">
            {isLoading ? '...' : total.toLocaleString()}
          </div>
          <p className="metric-subtext">All recorded events across stores</p>
        </div>

        {/* Product Events */}
        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Product Events</span>
            <div className="metric-icon-box" style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <path d="M16 10a4 4 0 0 1-8 0"></path>
              </svg>
            </div>
          </div>
          <div className="metric-value">
            {isLoading ? '...' : product.toLocaleString()}
          </div>
          <p className="metric-subtext">Creations, updates & mutations</p>
        </div>

        {/* Collection Events */}
        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Collection Events</span>
            <div className="metric-icon-box" style={{ backgroundColor: '#faf5ff', color: '#7c3aed' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                <polyline points="2 17 12 22 22 17"></polyline>
                <polyline points="2 12 12 17 22 12"></polyline>
              </svg>
            </div>
          </div>
          <div className="metric-value">
            {isLoading ? '...' : collection.toLocaleString()}
          </div>
          <p className="metric-subtext">Category and smart collections</p>
        </div>

        {/* Discount Events */}
        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Discount Events</span>
            <div className="metric-icon-box" style={{ backgroundColor: '#f0fdfa', color: '#0d9488' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="19" y1="5" x2="5" y2="19"></line>
                <circle cx="6.5" cy="6.5" r="2.5"></circle>
                <circle cx="17.5" cy="17.5" r="2.5"></circle>
              </svg>
            </div>
          </div>
          <div className="metric-value">
            {isLoading ? '...' : discount.toLocaleString()}
          </div>
          <p className="metric-subtext">Automatic and code discounts</p>
        </div>

        {/* Theme / Deployments */}
        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Theme Deployments</span>
            <div className="metric-icon-box" style={{ backgroundColor: '#f0f9ff', color: '#0284c7' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="16 18 22 12 16 6"></polyline>
                <polyline points="8 6 2 12 8 18"></polyline>
              </svg>
            </div>
          </div>
          <div className="metric-value">
            {isLoading ? '...' : theme.toLocaleString()}
          </div>
          <p className="metric-subtext">Simulated releases & code updates</p>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <div style={{ margin: '-0.5rem 0 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', fontSize: '0.75rem' }}>
          <span style={{ color: '#008060', fontWeight: 600 }}>
            {activeFilterCount} active filter{activeFilterCount > 1 ? 's' : ''} applied to table
          </span>
        </div>
      )}
    </div>
  );
}
