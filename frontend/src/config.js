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

// API timestamps are ISO 8601 UTC. Render them in the viewer's local time so a
// supplier acceptance shows the actual local time it happened, not UTC.
// Pass { withSeconds: false } to omit the seconds (used by the Linked
// Suppliers column).
export function formatDateTime(value, { withSeconds = true } = {}) {
  if (!value) return '—';
  let raw = String(value);
  // Older API responses used SQLite's zone-less UTC format; parse it as UTC
  // instead of letting the browser treat it as local time.
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)) {
    raw = `${raw.replace(' ', 'T')}Z`;
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : null),
    hour12: true,
  });
}

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// Static product photos are served from the API origin, not under /api.
export const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

// Resolve a media path returned by the API into a URL the browser can load.
export function assetUrl(path) {
  if (!path) return null;
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:')) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}
