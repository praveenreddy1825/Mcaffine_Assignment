/**
 * Date and Time Formatter for Centralized Master Logs
 * Formats timestamps in IST (Asia/Kolkata) with UTC fallback and relative time.
 */

const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Format ISO UTC string into full IST display
 * e.g., "27 Nov 2026, 11:30:15 PM IST"
 */
export function formatToIST(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);

  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(d);

    return `${formatted} IST`;
  } catch (err) {
    return d.toLocaleString();
  }
}

/**
 * Format date into ISO UTC string for technical precision
 */
export function formatToUTC(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);
  return d.toISOString();
}

/**
 * Relative time helper (e.g. "3 mins ago", "2 hours ago")
 */
export function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

/**
 * Calculate ingestion latency in milliseconds
 */
export function calculateLatency(occurredAt, receivedAt) {
  if (!occurredAt || !receivedAt) return null;
  const occ = new Date(occurredAt).getTime();
  const rec = new Date(receivedAt).getTime();
  if (isNaN(occ) || isNaN(rec)) return null;
  const latency = rec - occ;
  return latency >= 0 ? `${latency} ms` : '—';
}
