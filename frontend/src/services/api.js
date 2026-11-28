/**
 * Dedicated API Service for Master Logs
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Fetch paginated, filtered, and searched Master Logs
 * @param {Object} params
 * @param {number} [params.page=1]
 * @param {number} [params.limit=20]
 * @param {string} [params.storeDomain]
 * @param {string} [params.eventCategory]
 * @param {string} [params.action]
 * @param {string} [params.source]
 * @param {string} [params.startDate]
 * @param {string} [params.endDate]
 * @param {string} [params.search]
 */
export async function getLogs(params = {}) {
  const query = new URLSearchParams();

  if (params.page) query.append('page', params.page);
  if (params.limit) query.append('limit', params.limit);
  if (params.storeDomain && params.storeDomain.trim()) query.append('storeDomain', params.storeDomain.trim());
  if (params.eventCategory && params.eventCategory.trim()) query.append('eventCategory', params.eventCategory.trim());
  if (params.action && params.action.trim()) query.append('action', params.action.trim());
  if (params.source && params.source.trim()) query.append('source', params.source.trim());
  if (params.startDate && params.startDate.trim()) query.append('startDate', params.startDate.trim());
  if (params.endDate && params.endDate.trim()) query.append('endDate', params.endDate.trim());
  if (params.search && params.search.trim()) query.append('search', params.search.trim());

  const url = `${API_BASE_URL}/logs?${query.toString()}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
    },
  });

  const data = await res.json();

  if (!res.ok || !data.success) {
    const errorMsg = data?.error?.message || `HTTP ${res.status}: Failed to fetch logs`;
    const err = new Error(errorMsg);
    err.code = data?.error?.code || 'FETCH_ERROR';
    err.status = res.status;
    throw err;
  }

  return data;
}

/**
 * Fetching a single log
 * @param {string} id
 */
export async function getLogById(id) {
  if (!id) throw new Error('Log ID is required');

  const url = `${API_BASE_URL}/logs/${encodeURIComponent(id)}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
    },
  });

  const data = await res.json();

  if (!res.ok || !data.success) {
    const errorMsg = data?.error?.message || `HTTP ${res.status}: Failed to fetch log details`;
    const err = new Error(errorMsg);
    err.code = data?.error?.code || 'FETCH_ERROR';
    err.status = res.status;
    throw err;
  }

  return data.log;
}

/**
 * Getting category totals
 */
export async function getCategoryTotals(storeDomain = '') {
  const categories = ['product', 'collection', 'discount', 'theme'];
  const results = {
    total: 0,
    product: 0,
    collection: 0,
    discount: 0,
    theme: 0,
  };

  try {
    // 1. Total logs
    const totalQuery = { limit: 1 };
    if (storeDomain) totalQuery.storeDomain = storeDomain;
    const allRes = await getLogs(totalQuery);
    results.total = allRes?.pagination?.totalRecords || 0;

    // 2. Parallel queries
    const catPromises = categories.map((cat) => {
      const catQuery = { limit: 1, eventCategory: cat };
      if (storeDomain) catQuery.storeDomain = storeDomain;
      return getLogs(catQuery)
        .then((res) => ({ category: cat, count: res?.pagination?.totalRecords || 0 }))
        .catch(() => ({ category: cat, count: 0 }));
    });

    const catCounts = await Promise.all(catPromises);
    for (const item of catCounts) {
      results[item.category] = item.count;
    }

    return { success: true, data: results };
  } catch (err) {
    return { success: false, error: err.message, data: results };
  }
}
