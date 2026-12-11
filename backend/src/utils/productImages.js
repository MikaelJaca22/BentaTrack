import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Product photos live in backend/public/products and are served by app.js at
// /media/products. Images are never looked up automatically by product name:
// the API only returns the image_url stored on the product row (the seeded
// catalogue path, or an imageUrl explicitly supplied on create/update).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MEDIA_DIR = path.resolve(__dirname, '../../public/products');

export const PRODUCT_MEDIA_PREFIX = '/media/products';

// A local media URL is only usable while its file is still on disk. External
// URLs and non-media absolute paths are returned as-is.
export function isMediaFileAvailable(url) {
  if (!url || !String(url).startsWith(`${PRODUCT_MEDIA_PREFIX}/`)) return true;
  const file = String(url).slice(PRODUCT_MEDIA_PREFIX.length + 1);
  return fs.existsSync(path.join(MEDIA_DIR, file));
}

// Resolve the stored image_url, or null when the product has no image (the
// clients then show their neutral fallback icon). Databases seeded before
// the transparent PNGs existed store a .jpg path for a file that now only
// exists as .png, so fall back to that PNG counterpart.
export function resolveProductImage(row) {
  if (!row?.image_url) return null;
  const stored = normalizeImageUrl(row.image_url);
  if (!stored) return null;
  if (!stored.startsWith(`${PRODUCT_MEDIA_PREFIX}/`)) return stored;
  if (isMediaFileAvailable(stored)) return stored;
  if (/\.jpe?g$/i.test(stored)) {
    const pngUrl = stored.replace(/\.jpe?g$/i, '.png');
    if (isMediaFileAvailable(pngUrl)) return pngUrl;
  }
  return null;
}

// Accept a full URL, an absolute media path, or a bare filename from the
// product folder. Empty values clear the image.
export function normalizeImageUrl(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:')) return raw;
  if (raw.startsWith('/')) return raw;
  if (raw.includes('/')) return `/${raw}`;
  return `${PRODUCT_MEDIA_PREFIX}/${raw}`;
}
