// Client config. Currency set by one constant.
// The "BentaTrack" brand name is rendered separately above this tagline,
// so SYSTEM_TITLE is the tagline only.
export const SYSTEM_TITLE = 'General Retail Sales & Supply Coordination System';

export const CURRENCY_SYMBOL = '₱';

export function formatMoney(amount) {
  const n = Number(amount || 0);
  return `${CURRENCY_SYMBOL}${n.toFixed(2)}`;
}

// Parse an API date/timestamp for display. Date-only values ("YYYY-MM-DD",
// e.g. the reports' daily rows) are read as local calendar dates so the
// formatted day never shifts with the timezone. Timestamps are ISO 8601 UTC
// (older API responses used SQLite's zone-less UTC format, which is parsed
// as UTC instead of letting JavaScript treat it as local time) and render
// in the device's local time, so a supplier acceptance shows the actual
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

// Date only, e.g. "Dec 11, 2026" (report tables/exports, report ranges).
// Empty values render as "—".
export function formatDate(value) {
  if (!value) return '—';
  const d = parseDateValue(value);
  if (!d) return String(value);
  try {
    return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return d.toLocaleDateString();
  }
}

// Short date for chart axes and bar labels, e.g. "Dec 11".
export function formatDateShort(value) {
  if (!value) return '—';
  const d = parseDateValue(value);
  if (!d) return String(value);
  try {
    return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
  } catch {
    return d.toLocaleDateString();
  }
}

// Full date + time, e.g. "Dec 11, 2026, 5:42 PM". Seconds are never shown.
export function formatDateTime(value) {
  if (!value) return '—';
  const d = parseDateValue(value);
  if (!d) return String(value);
  try {
    return d.toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return d.toLocaleString();
  }
}

import Constants from 'expo-constants';

// In Expo Go the dev server's host is the computer running the backend, so
// derive the API address from it. This keeps the app working when the
// computer's LAN IP changes (DHCP), instead of hardcoding an IP in .env.
function devServerHost() {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    Constants.manifest2?.extra?.expoClient?.hostUri ||
    Constants.manifest?.debuggerHost;
  if (!hostUri) return null;
  // hostUri looks like "192.168.1.14:8081" or "exp://192.168.1.14:8081".
  const host = String(hostUri)
    .replace(/^[a-z]+:\/\//i, '')
    .split('/')[0]
    .split(':')[0];
  return host && host !== 'localhost' && host !== '127.0.0.1' ? host : null;
}

// Resolve the backend URL. EXPO_PUBLIC_API_URL (e.g. in .env) wins when set;
// otherwise use the Expo dev-server host with the backend port.
function resolveBaseUrl() {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  const host = devServerHost();
  if (host) return `http://${host}:4000/api`;
  return 'http://localhost:4000/api';
}

export const API_URL = resolveBaseUrl();

// Static product photos are served from the API origin, not under /api.
// Catalogue photos also ship bundled in the app (assets/products), which
// ProductImage prefers; this resolver covers everything else.
export const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

// Resolve a media path returned by the API into a URL React Native can load.
export function assetUrl(path) {
  if (!path) return null;
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:')) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}
