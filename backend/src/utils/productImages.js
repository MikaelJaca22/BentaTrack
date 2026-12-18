import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

// Product photos live in backend/public/products and are served by app.js at
// /media/products. Images are never looked up automatically by product name:
// the API only returns the image_url stored on the product row (the seeded
// catalogue path, or an imageUrl explicitly supplied on create/update).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MEDIA_DIR = path.resolve(__dirname, '../../public/products');

export const PRODUCT_MEDIA_PREFIX = '/media/products';

const UPLOAD_SUBDIR = 'uploads';

// Uploaded photos are only accepted as these image types. The MIME type alone
// is client-controlled, so each format also checks the file's magic bytes.
export const PRODUCT_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const UPLOAD_FORMATS = [
  {
    mime: 'image/png',
    matches: (b) =>
      b.length > 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a &&
      b[6] === 0x1a &&
      b[7] === 0x0a,
  },
  {
    mime: 'image/jpeg',
    matches: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    mime: 'image/webp',
    matches: (b) =>
      b.length > 12 &&
      b.toString('ascii', 0, 4) === 'RIFF' &&
      b.toString('ascii', 8, 12) === 'WEBP',
  },
];

// Persist an uploaded product photo under /media/products/uploads and return
// its public URL. Returns null when the bytes are not a supported image, so
// arbitrary content can never be written into the public folder. The photo is
// always re-encoded as a transparent-background PNG (see removeBackground).
export async function saveProductImage(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return null;
  const mime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  const format = UPLOAD_FORMATS.find((f) => f.mime === mime && f.matches(buffer));
  if (!format) return null;

  let decoded;
  try {
    decoded = await sharp(buffer, { limitInputPixels: 40_000_000 })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
  } catch {
    // Magic bytes matched but the rest of the file is corrupt or unreadable.
    return null;
  }
  const { data, info } = decoded;
  removeBackground(data, info.width, info.height);
  const png = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  })
    .png()
    .toBuffer();

  const dir = path.join(MEDIA_DIR, UPLOAD_SUBDIR);
  fs.mkdirSync(dir, { recursive: true });
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.png`;
  fs.writeFileSync(path.join(dir, filename), png);
  return `${PRODUCT_MEDIA_PREFIX}/${UPLOAD_SUBDIR}/${filename}`;
}

// Euclidean RGB distance below which a pixel is treated as backdrop.
const BG_TOLERANCE = 48;

// Remove a plain backdrop from decoded RGBA pixels in place. The dominant
// border color is flood-filled inward from the image edges, so white areas
// inside the product (labels, highlights) stay opaque because they are not
// connected to the border. Edge pixels get partial alpha to soften the cutout.
function removeBackground(rgba, width, height) {
  if (!width || !height) return;
  const pixelCount = width * height;
  const border = [];
  for (let x = 0; x < width; x++) {
    border.push(x, (height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    border.push(y * width, y * width + width - 1);
  }

  // Images that are already cutouts (transparent border) are kept as-is.
  let opaqueBorder = 0;
  for (const p of border) if (rgba[p * 4 + 3] > 16) opaqueBorder++;
  if (opaqueBorder < border.length * 0.5) return;

  // Dominant backdrop color = median of the opaque border pixels.
  const rs = [];
  const gs = [];
  const bs = [];
  for (const p of border) {
    const i = p * 4;
    if (rgba[i + 3] <= 16) continue;
    rs.push(rgba[i]);
    gs.push(rgba[i + 1]);
    bs.push(rgba[i + 2]);
  }
  const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];
  const bgR = median(rs);
  const bgG = median(gs);
  const bgB = median(bs);
  const distance = (i) => {
    const dr = rgba[i] - bgR;
    const dg = rgba[i + 1] - bgG;
    const db = rgba[i + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const removed = new Uint8Array(pixelCount);
  const queue = [];
  const enqueue = (p) => {
    if (removed[p] || distance(p * 4) > BG_TOLERANCE) return;
    removed[p] = 1;
    queue.push(p);
  };
  for (const p of border) enqueue(p);
  for (let head = 0; head < queue.length; head++) {
    const p = queue[head];
    rgba[p * 4 + 3] = 0;
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) enqueue(p - 1);
    if (x < width - 1) enqueue(p + 1);
    if (y > 0) enqueue(p - width);
    if (y < height - 1) enqueue(p + width);
  }

  // Feather the remaining fringe next to the cutout instead of leaving a hard
  // backdrop-colored halo around the product.
  const soft = BG_TOLERANCE * 1.6;
  for (let p = 0; p < pixelCount; p++) {
    if (removed[p]) continue;
    const i = p * 4;
    if (rgba[i + 3] === 0) continue;
    const x = p % width;
    const y = (p - x) / width;
    const touchesCutout =
      (x > 0 && removed[p - 1]) ||
      (x < width - 1 && removed[p + 1]) ||
      (y > 0 && removed[p - width]) ||
      (y < height - 1 && removed[p + width]);
    if (!touchesCutout) continue;
    const d = distance(i);
    if (d < soft) {
      rgba[i + 3] = Math.round(rgba[i + 3] * ((d - BG_TOLERANCE) / (soft - BG_TOLERANCE)));
    }
  }
}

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
