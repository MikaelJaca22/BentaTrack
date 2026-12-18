// Single client config constant for currency. Philippine peso.
// The "BentaTrack" brand name is rendered separately above this tagline,
// so SYSTEM_TITLE is the tagline only.
export const SYSTEM_TITLE = 'General Retail Sales & Supply Coordination System';

export const CURRENCY_SYMBOL = '₱';

export function formatMoney(amount) {
  const n = Number(amount || 0);
  return `${CURRENCY_SYMBOL}${n.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Parse an API date/timestamp for display. Date-only values ("YYYY-MM-DD",
// e.g. the reports' daily rows) are read as local calendar dates so the
// formatted day never shifts with the timezone. Timestamps are ISO 8601 UTC
// (older API responses used SQLite's zone-less UTC format, which is parsed
// as UTC instead of letting the browser treat it as local time) and render
// in the viewer's local time, so a supplier acceptance shows the actual
// local time it happened, not UTC. Returns null for empty/invalid values.
function parseDateValue(value) {
  if (!value) return null;
  const raw = String(value).trim();
  const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(raw)
    ? `${raw.replace(' ', 'T')}Z`
    : raw;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Date only, e.g. "Dec 11, 2026" (report tables/exports, chart tooltips,
// report date ranges). Empty values render as "—".
export function formatDate(value) {
  if (!value) return '—';
  const d = parseDateValue(value);
  if (!d) return String(value);
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

// Short date for chart axes and bar labels, e.g. "Dec 11".
export function formatDateShort(value) {
  if (!value) return '—';
  const d = parseDateValue(value);
  if (!d) return String(value);
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}

// Full date + time, e.g. "Dec 11, 2026, 5:42 PM". Seconds are never shown.
export function formatDateTime(value) {
  if (!value) return '—';
  const d = parseDateValue(value);
  if (!d) return String(value);
  return d.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// Static product photos are served from the API origin, not under /api.
export const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

// Resolve a media path returned by the API into a URL the browser can load.
// Object URLs from local file previews (blob:) are already loadable as-is.
export function assetUrl(path) {
  if (!path) return null;
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}
