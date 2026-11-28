import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Header from './components/Header';
import SummaryCards from './components/SummaryCards';
import FilterToolbar from './components/FilterToolbar';
import LogsTable from './components/LogsTable';
import Pagination from './components/Pagination';
import LogDetailModal from './components/LogDetailModal';
import { getLogs, getCategoryTotals } from './services/api';
import './styles/dashboard.css';

export default function App() {
  // Main Data States
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 20,
    totalRecords: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  // UI & Loading States
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedLogId, setSelectedLogId] = useState(null);

  // Summary Metrics State (Derived from server metadata)
  const [totals, setTotals] = useState({
    total: 0,
    product: 0,
    collection: 0,
    discount: 0,
  });

  // Query & Filter States
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [filters, setFilters] = useState({
    search: '',
    storeDomain: '',
    eventCategory: '',
    action: '',
    source: '',
    startDate: '',
    endDate: '',
  });

  // Count active filters for badge display
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.search) count++;
    if (filters.storeDomain) count++;
    if (filters.eventCategory) count++;
    if (filters.action) count++;
    if (filters.source) count++;
    if (filters.startDate) count++;
    if (filters.endDate) count++;
    return count;
  }, [filters]);

  /**
   * Fetch logs from backend GET /api/logs
   */
  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = {
        page,
        limit,
        ...filters,
      };

      const response = await getLogs(params);
      setLogs(response.logs || []);
      setPagination(response.pagination || {});
    } catch (err) {
      console.error('Failed to load logs:', err);
      setError(err);
      setLogs([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, filters]);

  /**
   * Fetch summary metrics derived from backend metadata
   */
  const loadTotals = useCallback(async () => {
    try {
      const res = await getCategoryTotals(filters.storeDomain);
      if (res.success) {
        setTotals(res.data);
      }
    } catch (err) {
      console.warn('Failed to fetch category totals:', err);
    }
  }, [filters.storeDomain]);

  // Load logs whenever pagination or filters change
  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Load category totals on mount and when storeDomain changes
  useEffect(() => {
    loadTotals();
  }, [loadTotals]);

  // Handle filter changes (resets to page 1)
  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
    setPage(1);
  };

  // Reset all filters
  const handleResetFilters = () => {
    setFilters({
      search: '',
      storeDomain: '',
      eventCategory: '',
      action: '',
      source: '',
      startDate: '',
      endDate: '',
    });
    setPage(1);
  };

  // Full Refresh (Logs + Totals)
  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([loadLogs(), loadTotals()]);
    setIsRefreshing(false);
  };

  return (
    <div className="app-container">
      <Header
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing || isLoading}
      />

      <main className="main-content">
        {/* Metric Summary Cards */}
        <SummaryCards
          totals={totals}
          isLoading={isLoading && !isRefreshing}
          activeFilterCount={activeFilterCount}
        />

        {/* Filter & Search Controls */}
        <FilterToolbar
          filters={filters}
          onFilterChange={handleFilterChange}
          onResetFilters={handleResetFilters}
          onSearchSubmit={() => setPage(1)}
        />

        {/* Master Logs Table */}
        <LogsTable
          logs={logs}
          isLoading={isLoading}
          error={error}
          onSelectLog={(id) => setSelectedLogId(id)}
          onRetry={loadLogs}
        />

        {/* Pagination Bar */}
        {!isLoading && !error && logs.length > 0 && (
          <Pagination
            pagination={pagination}
            onPageChange={(newPage) => setPage(newPage)}
            onLimitChange={(newLimit) => {
              setLimit(newLimit);
              setPage(1);
            }}
            isLoading={isLoading}
          />
        )}
      </main>

      {/* Slide-over Detail Modal */}
      {selectedLogId && (
        <LogDetailModal
          logId={selectedLogId}
          onClose={() => setSelectedLogId(null)}
        />
      )}
    </div>
  );
}
