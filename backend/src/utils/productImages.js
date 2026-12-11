import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Generated product photos live in backend/public/products and are served by
// app.js at /media/products. The manifest maps catalogue names to files so
// products created before the image column existed still get their photo.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_FILE = path.resolve(__dirname, '../../public/products/manifest.json');

export const PRODUCT_MEDIA_PREFIX = '/media/products';

function normalizeName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

const STOP_WORDS = new Set(['the', 'and', 'with', 'pack', 'pc', 'pcs', 'per', 'for', 'sa', 'na']);

// Word tokens for fuzzy matching: lowercase alphanumerics, minus stopwords
// and bare sizes/numbers (e.g. "20g", "500ml", "1l" never identify a product).
function tokenize(text) {
  return new Set(
    String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .split(' ')
      .filter(
        (t) =>
          t &&
          !STOP_WORDS.has(t) &&
          !/^\d+$/.test(t) &&
          !/^\d+(ml|g|kg|mg|l|oz)$/.test(t),
      ),
  );
}

const imageByName = new Map();
const imageByFileStem = new Map();
const catalogue = [];
try {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  for (const item of manifest.products || []) {
    if (item?.name && item?.file) {
      const url = `${PRODUCT_MEDIA_PREFIX}/${item.file}`;
      imageByName.set(normalizeName(item.name), url);
      imageByFileStem.set(item.file.replace(/\.[^.]+$/, ''), url);
      catalogue.push({
        url,
        nameTokens: tokenize(item.name),
        titleTokens: tokenize(item.source_title),
      });
    }
  }
} catch {
  // A missing manifest must not stop the API from booting. Products simply
  // fall back to having no image.
}

// Look up a generated image by product name (manifest fallback).
export function generatedImageUrl(name) {
  return imageByName.get(normalizeName(name)) || null;
}

// Automatically pick a catalogue image for a newly added product from its
// name (plus category as a weak hint), scoring manifest name/title token
// overlap. Returns null when nothing matches confidently (score < 4, or no
// shared name token) so unrelated products keep the neutral fallback icon
// instead of a wrong photo.
export function autoImageUrl({ name, category } = {}) {
  const nameTokens = tokenize(name);
  if (!nameTokens.size) return null;
  const categoryTokens = tokenize(category);
  let bestUrl = null;
  let bestScore = 0;
  for (const item of catalogue) {
    let score = 0;
    let nameOverlap = 0;
    let categoryOverlap = 0;
    for (const t of nameTokens) {
      if (item.nameTokens.has(t)) {
        score += 2;
        nameOverlap++;
      }
      if (item.titleTokens.has(t)) score += 1;
    }
    for (const t of categoryTokens) {
      if (item.nameTokens.has(t)) {
        score += 1;
        categoryOverlap++;
      }
      if (item.titleTokens.has(t)) {
        score += 1;
        categoryOverlap++;
      }
    }
    if ((nameOverlap > 0 || categoryOverlap > 0) && score > bestScore) {
      bestScore = score;
      bestUrl = item.url;
    }
  }
  return bestScore >= 4 ? bestUrl : null;
}

const FETCH_TIMEOUT_MS = 10000;
const MAX_AUTO_IMAGE_BYTES = 5 * 1024 * 1024;
const AUTO_FETCH_HEADERS = { 'User-Agent': 'BentaTrack/1.0 (product-image-autofetch)' };

function extensionFor(mime, url) {
  const m = String(mime || '');
  if (m.includes('png')) return '.png';
  if (m.includes('webp')) return '.webp';
  if (m.includes('gif')) return '.gif';
  if (m.includes('avif')) return '.avif';
  if (m.includes('jpeg') || m.includes('jpg')) return '.jpg';
  const match = String(url || '').split('?')[0].match(/\.(png|jpe?g|webp|gif|avif)$/i);
  return match ? '.' + match[1].toLowerCase() : '.jpg';
}

// Record an auto-fetched image in the in-memory maps and manifest.json (so
// later products with the same name reuse it, including after a restart).
function recordAutoImage({ name, file, sourceUrl, sourceTitle }) {
  try {
    const stem = file.replace(/\.[^.]+$/, '');
    if (imageByFileStem.has(stem)) return;
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
    const url = `${PRODUCT_MEDIA_PREFIX}/${file}`;
    imageByFileStem.set(stem, url);
    if (name) imageByName.set(normalizeName(name), url);
    catalogue.push({
      url,
      nameTokens: tokenize(name),
      titleTokens: tokenize(sourceTitle),
    });
    manifest.products = [
      ...(manifest.products || []),
      {
        name,
        file,
        source_url: sourceUrl,
        source_title: sourceTitle,
        placeholder: false,
        note: 'Auto-fetched when the product was added (Wikimedia Commons / Open Food Facts).',
      },
    ];
    fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + '\n');
  } catch {
    // The downloaded file and the product row already carry the image; a
    // manifest write failure (e.g. read-only media folder) must not fail
    // product creation.
  }
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: AUTO_FETCH_HEADERS,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) return null;
  return res.json();
}

// First bitmap photo from Wikimedia Commons for the query (free-licensed
// images; good for fresh/generic goods like produce that packaged-product
// databases may not cover).
async function commonsImage(query) {
  const api =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search' +
    `&gsrsearch=${encodeURIComponent(query + ' filetype:bitmap')}&gsrnamespace=6&gsrlimit=5` +
    '&prop=imageinfo&iiprop=url%7Csize%7Cmime&iiurlwidth=800';
  const data = await fetchJson(api).catch(() => null);
  const pages = Object.values(data?.query?.pages || {}).sort(
    (a, b) => (a.index || 0) - (b.index || 0),
  );
  const queryTokens = tokenize(query);
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const url = info?.thumburl || info?.url;
    if (!url || !String(info?.mime || '').startsWith('image/')) continue;
    // Relevance guard: the file title must actually overlap the query
    // (prefix-aware), otherwise Commons' fuzzy search can return unrelated
    // images for nonsense names.
    const titleTokens = tokenize(String(page.title || '').replace(/^File:/, ''));
    const overlaps = [...queryTokens].some((t) =>
      [...titleTokens].some((pt) => tokenMatches(pt, t)),
    );
    if (overlaps) {
      return { url, mime: info.mime, title: String(page.title || '').replace(/^File:/, '') };
    }
  }
  return null;
}

function tokenMatches(a, b) {
  return a === b || (a.length >= 5 && b.length >= 5 && (a.startsWith(b) || b.startsWith(a)));
}

// Best Open Food Facts hit by product-name token overlap (prefix-aware, so
// e.g. "carottes" matches "carrot"). Returns null when nothing overlaps.
async function openFoodFactsImage(query, queryTokens) {
  const api = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=10`;
  const data = await fetchJson(api).catch(() => null);
  let best = null;
  let bestScore = 0;
  for (const p of data?.products || []) {
    if (!p.image_url) continue;
    const tokens = tokenize([p.product_name, p.product_name_en, p.generic_name].filter(Boolean).join(' '));
    let score = 0;
    for (const t of queryTokens) {
      if ([...tokens].some((pt) => tokenMatches(pt, t))) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return bestScore > 0 && best
    ? { url: best.image_url, mime: null, title: best.product_name || '' }
    : null;
}

// Automatic image for a newly added product: catalogue match first, then a
// fetched photo (Wikimedia Commons, then Open Food Facts) downloaded into
// the media folder and recorded in the manifest so it persists in the
// system. Returns null (fallback icon) when nothing suitable is found or
// fetching fails — product creation never fails because of the image.
export async function autoImageUrlAsync({ name, category } = {}) {
  const local = autoImageUrl({ name, category });
  if (local) return local;
  const query = [name, category].filter(Boolean).join(' ').trim();
  if (!query) return null;

  let found = null;
  try {
    found = await commonsImage(query);
  } catch {
    found = null;
  }
  if (!found) {
    try {
      found = await openFoodFactsImage(query, tokenize(name));
    } catch {
      found = null;
    }
  }
  if (!found?.url) return null;

  try {
    const res = await fetch(found.url, {
      headers: AUTO_FETCH_HEADERS,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > MAX_AUTO_IMAGE_BYTES) return null;
    const mime = found.mime || res.headers.get('content-type') || '';
    const slug = [...tokenize(name)].join('-').slice(0, 60) || 'product';
    const file = `auto-${slug}${extensionFor(mime, found.url)}`;
    const full = path.join(path.dirname(MANIFEST_FILE), file);
    if (!fs.existsSync(full)) fs.writeFileSync(full, buf);
    recordAutoImage({ name, file, sourceUrl: found.url, sourceTitle: found.title });
    return `${PRODUCT_MEDIA_PREFIX}/${file}`;
  } catch {
    return null;
  }
}

// Resolve the stored image column, falling back to the generated manifest.
export function resolveProductImage(row) {
  if (!row) return null;
  if (row.image_url) {
    // Catalogue photos are now transparent-background PNGs. Databases seeded
    // before that change store the previous .jpg path for the same file
    // stem; serve the PNG instead of pointing at a deleted JPEG.
    const stem = String(row.image_url).split('/').pop()?.replace(/\.[^.]+$/, '');
    return (stem && imageByFileStem.get(stem)) || row.image_url;
  }
  return (
    generatedImageUrl(row.name ?? row.product_name_snapshot) ||
    autoImageUrl({
      name: row.name ?? row.product_name_snapshot,
      category: row.category,
    })
  );
}

// Accept a full URL, an absolute media path, or a bare filename from the
// generated product folder. Empty values clear the image.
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
