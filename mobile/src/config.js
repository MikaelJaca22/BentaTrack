// Client config. Currency set by one constant.
// The "BentaTrack" brand name is rendered separately above this tagline,
// so SYSTEM_TITLE is the tagline only.
export const SYSTEM_TITLE = 'General Retail Sales & Supply Coordination System';

export const CURRENCY_SYMBOL = '₱';

export function formatMoney(amount) {
  const n = Number(amount || 0);
  return `${CURRENCY_SYMBOL}${n.toFixed(2)}`;
}

// API timestamps are ISO 8601 UTC. Render them in the device's local time so a
// supplier acceptance shows the actual local time it happened, not UTC.
// Pass { withSeconds: false } to omit the seconds (used by the Linked
// Suppliers column).
export function formatDateTime(value, { withSeconds = true } = {}) {
  if (!value) return '—';
  let raw = String(value);
  // Older API responses used SQLite's zone-less UTC format; parse it as UTC
  // instead of letting JavaScript treat it as local time.
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)) {
    raw = `${raw.replace(' ', 'T')}Z`;
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(value);
  try {
    return d.toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      ...(withSeconds ? { second: '2-digit' } : null),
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
export const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

// Resolve a media path returned by the API into a URL React Native can load.
export function assetUrl(path) {
  if (!path) return null;
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:')) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}
