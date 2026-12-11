import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Generated product photos live in backend/public/products and are served by
// app.js at /media/products. The manifest maps catalogue names to files so
// products created before the image column existed still get their photo.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MEDIA_DIR = path.resolve(__dirname, '../../public/products');
const MANIFEST_FILE = path.join(MEDIA_DIR, 'manifest.json');

export const PRODUCT_MEDIA_PREFIX = '/media/products';

// A cached image URL is only usable while its file is still on disk. This
// matters after media files are cleaned up or removed: the server process can
// still hold the old map entry and would otherwise give the frontend a URL
// that 404s (the browser then shows the neutral fallback icon).
export function isMediaFileAvailable(url) {
  if (!url || !String(url).startsWith(`${PRODUCT_MEDIA_PREFIX}/`)) return true;
  const file = String(url).slice(PRODUCT_MEDIA_PREFIX.length + 1);
  return fs.existsSync(path.join(MEDIA_DIR, file));
}

function normalizeName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

const STOP_WORDS = new Set([
  'the', 'and', 'with', 'pack', 'pc', 'pcs', 'per', 'for', 'sa', 'na', 'ng', 'mga',
  'of', 'in', 'on', 'to', 'x',
]);

// Singularise simple English plurals so "Onions" matches "Onion" in both the
// catalogue matcher and the online lookup.
function singular(word) {
  if (word.length <= 3) return word;
  if (word === 'chillies' || word === 'chilies') return 'chili';
  if (word === 'leaves') return 'leaf';
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
  if (/(ches|shes|sses|xes|zes|oes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

// Word tokens for fuzzy matching: lowercase alphanumerics, minus stopwords
// and bare sizes/numbers (e.g. "20g", "500ml", "1l" never identify a product).
function splitTokens(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(
      (t) =>
        t.length > 1 &&
        !STOP_WORDS.has(t) &&
        !/^\d+$/.test(t) &&
        !/^\d+(ml|g|kg|mg|l|oz)$/.test(t),
    );
}

function tokenize(text) {
  return new Set(splitTokens(text).map(singular).filter((t) => t.length > 1));
}

// Common Filipino store terms mapped to the English name used by the image
// sources, so "Sibuyas", "Bawang" and "Kangkong" find the same photos as
// "Onion", "Garlic" and "Water spinach".
const TERM_ALIASES = {
  sibuyas: 'onion',
  bawang: 'garlic',
  luya: 'ginger',
  kamatis: 'tomato',
  patatas: 'potato',
  repolyo: 'cabbage',
  pechay: 'bok choy',
  petsay: 'bok choy',
  kangkong: 'water spinach',
  talong: 'eggplant',
  ampalaya: 'bitter melon',
  sayote: 'chayote',
  kalabasa: 'squash',
  pipino: 'cucumber',
  sili: 'chili',
  siling: 'chili',
  labuyo: 'chili',
  paminta: 'black pepper',
  tanglad: 'lemongrass',
  laurel: 'bay leaf',
  malunggay: 'moringa',
  alugbati: 'malabar spinach',
  kamote: 'sweet potato',
  mustasa: 'mustard greens',
  labanos: 'radish',
  mais: 'corn',
  niyog: 'coconut',
  gata: 'coconut milk',
  ubas: 'grape',
  mansanas: 'apple',
  bayabas: 'guava',
  mangga: 'mango',
  saging: 'banana',
  pinya: 'pineapple',
  pakwan: 'watermelon',
  suha: 'pomelo',
  dalandan: 'orange',
  kalamansi: 'calamansi',
  dayap: 'lime',
  asin: 'salt',
  asukal: 'sugar',
  suka: 'vinegar',
  toyo: 'soy sauce',
  patis: 'fish sauce',
  bagoong: 'shrimp paste',
  mantika: 'cooking oil',
  mantekilya: 'butter',
  gatas: 'milk',
  itlog: 'egg',
  bigas: 'rice',
  harina: 'flour',
  tinapay: 'bread',
  kape: 'coffee',
  tsaa: 'tea',
  tubig: 'water',
  munggo: 'mung bean',
  monggo: 'mung bean',
  sitaw: 'string bean',
};

// A product's name after translating Filipino terms and expanding aliases.
// Alias lookup happens before singularising so Tagalog words ending in "s"
// (sibuyas, patatas, gatas, mais) are not clipped into different words.
function canonicalTokens(text) {
  const out = new Set();
  for (const token of splitTokens(text)) {
    const alias = TERM_ALIASES[token] || singular(token);
    for (const part of tokenize(alias)) out.add(part);
  }
  return out;
}

// Well-known grocery brands. A branded name is looked up in Open Food Facts
// first (pack shots), while generic names go to Wikipedia/Commons first
// (actual fruit/vegetable/ingredient photos).
const BRAND_PHRASES = [
  '555', 'alaska', 'angel', 'argentina', 'ariel', 'ajax', 'baygon', 'beef o', 'bear brand',
  'best foods', 'biogesic', 'bioflu', 'century', 'champion', 'chippy', 'close up', 'coca cola',
  'coke', 'colgate', 'cream o', 'del monte', 'domex', 'dole', 'downy', 'fita', 'head shoulders',
  'heinz', 'hunts', 'jack n jill', 'jolly', 'joy', 'knorr', 'lady choice', 'lucky me', 'maggi',
  'mama sita', 'mega', 'milo', 'mr clean', 'neozep', 'nescafe', 'nestle', 'nova', 'oreo',
  'palmolive', 'pampers', 'pancit canton', 'pantene', 'pepsi', 'piattos', 'pringles', 'purefoods',
  'rebisco', 'rejoice', 'royal', 'safeguard', 'silk', 'silver swan', 'skyflakes', 'sprite',
  'sunkist', 'sunsilk', 'surf', 'tide', 'ufc', 'zonrox',
];

function brandPhrasesIn(text) {
  const padded = ` ${text} `;
  return BRAND_PHRASES.filter((p) => padded.includes(` ${p} `));
}

function stripBrandPhrases(text) {
  let out = ` ${text} `;
  for (const phrase of BRAND_PHRASES) out = out.split(` ${phrase} `).join(' ');
  return out.trim().replace(/\s+/g, ' ');
}

// Food terms that should use a real ingredient/produce photo (Wikipedia or
// Commons) before packaged-product databases. Kept to edible staples so a
// cleaning product named "Lemon" is not treated as fruit.
const FRESH_TERMS = new Set([
  'onion', 'garlic', 'ginger', 'tomato', 'potato', 'carrot', 'cabbage', 'bok', 'choy',
  'spinach', 'eggplant', 'aubergine', 'melon', 'gourd', 'okra', 'chayote', 'squash',
  'pumpkin', 'cucumber', 'pepper', 'chili', 'chilli', 'calamansi', 'lemon', 'lime',
  'orange', 'pomelo', 'banana', 'mango', 'apple', 'pear', 'grape', 'papaya', 'pineapple',
  'watermelon', 'avocado', 'guava', 'strawberry', 'coconut', 'corn', 'radish', 'turnip',
  'beet', 'broccoli', 'cauliflower', 'lettuce', 'celery', 'mushroom', 'bean', 'mung',
  'munggo', 'sitaw', 'mustard', 'moringa', 'malunggay', 'alugbati', 'kamote', 'scallion',
  'leek', 'shallot', 'lemongrass', 'bay', 'laurel', 'peppercorn', 'salt', 'sugar',
  'vinegar', 'soy', 'sauce', 'fish', 'shrimp', 'prawn', 'oyster', 'bagoong', 'patis',
  'ketchup', 'catsup', 'mayonnaise', 'mayo', 'butter', 'oil', 'milk', 'egg', 'cheese',
  'yogurt', 'rice', 'flour', 'pork', 'beef', 'chicken', 'meat', 'liempo', 'belly', 'rib',
  'liver', 'squid', 'crab', 'hotdog', 'tocino', 'longganisa', 'sausage', 'bacon', 'ham',
]);

const FRESH_CATEGORIES = new Set([
  'vegetable', 'veg', 'veggie', 'gulay', 'fruit', 'prutas', 'condiment', 'spice',
  'aromatic', 'herb', 'pampalasa', 'seasoning', 'produce', 'fresh', 'meat', 'seafood',
  'poultry', 'dairy', 'egg', 'rice', 'grain', 'grocery', 'sari', 'palengke',
]);

const NON_FOOD_CATEGORIES = new Set([
  'electronic', 'gadget', 'appliance', 'clothing', 'apparel', 'shoe', 'bag', 'household',
  'cleaning', 'detergent', 'toiletry', 'cosmetic', 'hardware', 'stationery', 'school',
  'medicine', 'drug', 'vitamin', 'cellphone', 'sim', 'load', 'pet', 'animal', 'feed',
  'toy', 'battery', 'candle', 'tissue', 'diaper', 'sanitary',
]);

function isFreshProduct(nameTokens, categoryTokens) {
  if ([...categoryTokens].some((t) => NON_FOOD_CATEGORIES.has(t))) return false;
  if ([...categoryTokens].some((t) => FRESH_CATEGORIES.has(t))) return true;
  return [...nameTokens].some((t) => FRESH_TERMS.has(t));
}

// Some Wikipedia lead images show the plant/flower or an old botanical
// illustration rather than the edible product. For these names Wikimedia
// Commons is searched first with a food-specific query.
const COMMONS_QUERY_OVERRIDES = {
  'water spinach': 'water spinach harvested stems and leaves',
  'bitter melon': 'ampalaya bitter melon',
  ginger: 'ginger rhizome',
  'black pepper': 'black peppercorns dried',
  peppercorn: 'black peppercorns dried',
  lemongrass: 'lemongrass stalks',
  moringa: 'moringa leaves',
  'malabar spinach': 'malabar spinach leaves',
  'bay leaf': 'dried bay leaves',
};

// Match hints against the whole canonical phrase too, so "ground black
// pepper" and "fresh ginger" use the same food-specific search.
function commonsOverrideFor(text) {
  const padded = ` ${text} `;
  for (const [term, query] of Object.entries(COMMONS_QUERY_OVERRIDES)) {
    if (padded.includes(` ${term} `)) return query;
  }
  return null;
}

// Some exact article titles describe the live animal rather than the food
// sold in a store; use the "as food" article for those.
const WIKI_QUERY_OVERRIDES = {
  chicken: 'chicken as food',
  egg: 'egg as food',
  fish: 'fish as food',
  shrimp: 'shrimp and prawn as food',
  prawn: 'shrimp and prawn as food',
  crab: 'crab as food',
  squid: 'squid as food',
};

const imageByName = new Map();
const imageByFileStem = new Map();
const imageByQuery = new Map();
const catalogue = [];
try {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  for (const item of manifest.products || []) {
    if (item?.name && item?.file) {
      const url = `${PRODUCT_MEDIA_PREFIX}/${item.file}`;
      imageByName.set(normalizeName(item.name), url);
      imageByFileStem.set(item.file.replace(/\.[^.]+$/, ''), url);
      const queryKey = [...canonicalTokens(item.name)].sort().join(' ');
      if (queryKey) imageByQuery.set(queryKey, url);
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

const QUERY_TIMEOUT_MS = 8000;
const DOWNLOAD_TIMEOUT_MS = 10000;
const MAX_AUTO_IMAGE_BYTES = 6 * 1024 * 1024;
const AUTO_FETCH_HEADERS = {
  'User-Agent':
    'BentaTrack/1.0 (https://github.com/MikaelJaca22/BentaTrack; automatic product images)',
};

function tokenMatches(a, b) {
  return a === b || (a.length >= 5 && b.length >= 5 && (a.startsWith(b) || b.startsWith(a)));
}

function overlapCount(queryTokens, text) {
  const tokens = tokenize(text);
  let count = 0;
  for (const q of queryTokens) {
    if ([...tokens].some((t) => tokenMatches(t, q))) count++;
  }
  return count;
}

// Bad lead images: logos, flags, maps, diagrams and old artwork. Product
// tiles should show a photo, not a botanical drawing or a company logo.
function isUnusableImage(url, title = '') {
  return /logo|wordmark|emblem|coat[ _-]?of[ _-]?arms|\bflag\b|\bmap\b|\bicon\b|seal|screenshot|symbol|diagram|illustration|drawing|engraving|lithograph|woodcut|botanical|herbarium|tacuinum|wellcome|medizinal|koehler|köhler/i.test(
    `${url} ${title}`,
  );
}

const GOOD_PHOTO_WORDS =
  /\b(fruit|fruits|vegetable|vegetables|root|roots|rhizome|rhizomes|bulb|bulbs|clove|cloves|leaf|leaves|stem|stems|stalk|stalks|pod|pods|seed|seeds|peppercorn|peppercorns|dried|fresh|raw|harvested|market|basket|bunch|sliced|whole|bottle|bottles|can|cans|jar|jars|pack|package|box|sachet|tin|container|carton|pouch)\b/gi;

const BAD_PHOTO_WORDS =
  /\b(plant|plants|tree|garden|farm|field|flower|flowers|blossom|blossoms|bud|buds|seedling|damage|disease|rust|rot)\b/gi;

function isCompanyPage(title = '') {
  return /(\((company|brand|business|record label|film|album|song|band|disambiguation)\)|\b(inc|ltd|corporation|company|records|film|album|song|band|prison|disambiguation)\b)/i.test(
    title,
  );
}

async function fetchJson(url, timeoutMs = QUERY_TIMEOUT_MS) {
  const res = await fetch(url, {
    headers: AUTO_FETCH_HEADERS,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return null;
  return res.json();
}

// Exact-title lookup (follows redirects). This is the most reliable path for
// generic goods: "Carrot" -> carrot article photo, "Water spinach" ->
// Ipomoea aquatica photo, "Fish sauce" -> fish sauce bottle photo.
async function wikipediaSummary(title) {
  if (!title) return null;
  const api =
    'https://en.wikipedia.org/api/rest_v1/page/summary/' +
    encodeURIComponent(title.replace(/ /g, '_'));
  const data = await fetchJson(api).catch(() => null);
  if (!data || data.type === 'disambiguation') return null;
  // Use the thumbnail exactly as returned: Wikimedia rejects arbitrary
  // upsized widths with a 400, and the standard 330px summary image is
  // already larger than the app's product tiles.
  const raw =
    data.thumbnail?.source ||
    (Number(data.originalimage?.width || 0) <= 1600 ? data.originalimage?.source : null);
  if (!raw || isUnusableImage(raw, data.title)) return null;
  if (/disambiguation/i.test(String(data.description || ''))) return null;
  return {
    url: raw,
    mime: null,
    title: data.title || title,
    source: 'Wikipedia',
  };
}

// Search fallback when there is no exact article: score candidates by title
// and short-description overlap and reject company/logo pages. For a short
// generic food query, Wikipedia's first photo-bearing result is the main
// article (e.g. "mango" -> Mango), so trust it instead of letting a dish or
// incidental article win on word matches.
async function wikipediaSearch(query, queryTokens, preferTopResult) {
  const api =
    'https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search' +
    `&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&gsrnamespace=0&redirects=1` +
    '&prop=pageimages%7Cpageprops%7Cdescription&piprop=thumbnail&pithumbsize=800';
  const data = await fetchJson(api).catch(() => null);
  const pages = Object.values(data?.query?.pages || {}).sort(
    (a, b) => (a.index || 0) - (b.index || 0),
  );

  const candidates = [];
  for (const page of pages) {
    if (page.pageprops?.disambiguation) continue;
    const raw = page.thumbnail?.source;
    const title = String(page.title || '');
    if (!raw || isUnusableImage(raw, title) || isCompanyPage(title)) continue;
    candidates.push({ raw, title, description: String(page.description || '') });
  }
  if (!candidates.length) return null;

  const toResult = (c) => ({
    url: c.raw,
    mime: null,
    title: c.title,
    description: c.description,
    source: 'Wikipedia',
  });

  if (preferTopResult) return toResult(candidates[0]);

  let best = null;
  let bestScore = 0;
  for (const c of candidates) {
    const score = overlapCount(queryTokens, c.title) * 2 + overlapCount(queryTokens, c.description);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best ? toResult(best) : null;
}

// Wikipedia source for non-produce products: the exact article photo first
// (e.g. Coca-Cola's bottle), then a scored search.
async function wikipediaImage(query, queryTokens, preferTopResult) {
  const summary = await wikipediaSummary(query).catch(() => null);
  if (summary) return summary;
  return wikipediaSearch(query, queryTokens, preferTopResult).catch(() => null);
}

// First bitmap photo from Wikimedia Commons for the query (free-licensed
// photos; good for fresh/generic goods that packaged-product databases may
// not cover). Requires the file title to actually overlap the product name.
async function commonsImage(query, queryTokens) {
  const api =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search' +
    `&gsrsearch=${encodeURIComponent(query + ' filetype:bitmap')}&gsrnamespace=6&gsrlimit=10` +
    '&prop=imageinfo&iiprop=url%7Csize%7Cmime&iiurlwidth=800';
  const data = await fetchJson(api).catch(() => null);
  const pages = Object.values(data?.query?.pages || {}).sort(
    (a, b) => (a.index || 0) - (b.index || 0),
  );

  let best = null;
  let bestScore = 0;
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const url = info?.thumburl || info?.url;
    const title = String(page.title || '').replace(/^File:/, '');
    if (!url || !String(info?.mime || '').startsWith('image/') || isUnusableImage(url, title)) {
      continue;
    }
    const good = (title.match(GOOD_PHOTO_WORDS) || []).length;
    const bad = (title.match(BAD_PHOTO_WORDS) || []).length;
    const score = overlapCount(queryTokens, title) * 2 + Math.min(good, 3) - Math.min(bad, 2);
    if (score > bestScore) {
      bestScore = score;
      best = { url, mime: info.mime, title, source: 'Wikimedia Commons' };
    }
  }
  return best;
}

// Best Open Food Facts hit by product-name/brand token overlap (prefix-aware,
// so e.g. "carottes" matches "carrot"). For a branded product the hit must
// actually carry that brand, so "Del Monte Tomato Sauce" prefers a Del Monte
// pack over a generic tomato sauce. Returns null when nothing qualifies.
async function openFoodFactsImage(query, queryTokens, requiredBrandTokens = new Set()) {
  const api = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    query,
  )}&search_simple=1&action=process&json=1&page_size=10`;
  const data = await fetchJson(api).catch(() => null);

  let best = null;
  let bestScore = 0;
  for (const p of data?.products || []) {
    const url = p.image_front_url || p.image_url;
    if (!url || isUnusableImage(url)) continue;

    const text = [p.product_name, p.product_name_en, p.generic_name, p.brands]
      .filter(Boolean)
      .join(' ');
    const tokens = tokenize(text);
    if (
      requiredBrandTokens.size &&
      ![...requiredBrandTokens].every((brand) =>
        [...tokens].some((token) => tokenMatches(token, brand)),
      )
    ) {
      continue;
    }

    let score = 0;
    for (const q of queryTokens) {
      if ([...tokens].some((token) => tokenMatches(token, q))) {
        score += requiredBrandTokens.has(q) ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = {
        url,
        mime: null,
        title: p.product_name || p.product_name_en || query,
        source: 'Open Food Facts',
      };
    }
  }
  return best;
}

function detectImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png', ext: '.png' };
  }
  const head = buf.subarray(0, 12).toString('ascii');
  if (head.startsWith('GIF87a') || head.startsWith('GIF89a')) {
    return { mime: 'image/gif', ext: '.gif' };
  }
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') {
    return { mime: 'image/webp', ext: '.webp' };
  }
  return null;
}

function extensionFor(mime, url) {
  const m = String(mime || '');
  if (m.includes('png')) return '.png';
  if (m.includes('webp')) return '.webp';
  if (m.includes('gif')) return '.gif';
  if (m.includes('jpeg') || m.includes('jpg')) return '.jpg';
  const match = String(url || '').split('?')[0].match(/\.(png|jpe?g|webp|gif)$/i);
  return match ? '.' + match[1].toLowerCase().replace('jpeg', 'jpg') : '.jpg';
}

// Record an auto-fetched image in the in-memory maps and manifest.json (so
// later products with the same name reuse it, including after a restart).
function recordAutoImage({ name, file, sourceUrl, sourceTitle, source, queryKey }) {
  const url = `${PRODUCT_MEDIA_PREFIX}/${file}`;
  try {
    const stem = file.replace(/\.[^.]+$/, '');
    const existing = imageByFileStem.get(stem);
    if (existing && isMediaFileAvailable(existing)) {
      if (queryKey) imageByQuery.set(queryKey, existing);
      return existing;
    }
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
    imageByFileStem.set(stem, url);
    if (name) imageByName.set(normalizeName(name), url);
    if (queryKey) imageByQuery.set(queryKey, url);
    catalogue.push({
      url,
      nameTokens: new Set([...tokenize(name), ...tokenize(queryKey)]),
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
        source,
        note: `Auto-fetched from ${source || 'the internet'} when the product was added.`,
      },
    ];
    fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + '\n');
    return url;
  } catch {
    // The downloaded file and the product row already carry the image; a
    // manifest write failure (e.g. read-only media folder) must not fail
    // product creation.
    return url;
  }
}

function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

// Open Food Facts serves the same product photos from several hosts, and the
// canonical image host is sometimes slow or unreachable. Downloads try the
// mirrors in parallel and use the first usable response.
const OFF_IMAGE_HOSTS = [
  'https://images.openfoodfacts.org',
  'https://static.openfoodfacts.org',
  'https://images.openfoodfacts.net',
  'https://world.openfoodfacts.org',
];

const OFF_IMAGE_PATH =
  /^https:\/\/(?:images\.openfoodfacts\.org|static\.openfoodfacts\.org|images\.openfoodfacts\.net|world\.openfoodfacts\.org)(\/.*)$/i;

function imageUrlVariants(url) {
  const text = String(url || '');
  const match = text.match(OFF_IMAGE_PATH);
  if (!match) return [text];
  return OFF_IMAGE_HOSTS.map((host) => host + match[1]);
}

// Fetch and validate one image URL. Throws on anything that would make a bad
// product photo; SVG/HTML/PDF responses must never be stored.
async function fetchImageBuffer(url) {
  const res = await fetch(url, {
    headers: AUTO_FETCH_HEADERS,
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length || buf.length > MAX_AUTO_IMAGE_BYTES) throw new Error('unusable size');

  const detected = detectImageType(buf);
  const headerMime = String(res.headers.get('content-type') || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const mime = detected?.mime || headerMime;
  if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) throw new Error('not a raster image');
  return { buf, detected, mime, url };
}

// Download the chosen photo into the media folder and remember where it came
// from. Returns the local /media URL, or null if the file is not usable.
async function storeImage(found, name, queryKey) {
  const variants = imageUrlVariants(found.url);
  const attempts = variants.map((url) => fetchImageBuffer(url));
  let downloaded = null;
  if (attempts.length > 1) {
    try {
      downloaded = await Promise.any(attempts);
    } catch {
      downloaded = null;
    }
  } else {
    downloaded = await attempts[0].catch(() => null);
  }
  if (!downloaded) return null;

  const ext = downloaded.detected?.ext || extensionFor(downloaded.mime, downloaded.url);
  const slug = slugify(queryKey) || 'product';
  const file = `auto-${slug}${ext}`;
  const full = path.join(MEDIA_DIR, file);
  if (!fs.existsSync(full)) fs.writeFileSync(full, downloaded.buf);
  return recordAutoImage({
    name,
    file,
    sourceUrl: downloaded.url,
    sourceTitle: found.title,
    source: found.source,
    queryKey,
  });
}

const inFlight = new Map();
const negativeLookups = new Map();
const NEGATIVE_CACHE_MS = 5 * 60 * 1000;

// Automatic image for a newly added product. Catalogue match first, then an
// internet lookup. The source order adapts to the product:
//   - fresh produce/ingredients: Wikipedia exact article, then Commons, then
//     Open Food Facts;
//   - branded groceries: Open Food Facts (pack shot), then Wikipedia, then
//     Commons;
//   - everything else: Open Food Facts, Commons, Wikipedia.
// The photo is downloaded into the media folder and recorded in the manifest,
// so it persists in the system and is reused by later products. Returns null
// (neutral fallback icon) when nothing suitable is found or the network is
// unavailable — product creation never fails because of the image.
export async function autoImageUrlAsync({ name, category } = {}) {
  const local = autoImageUrl({ name, category });
  if (local && isMediaFileAvailable(local)) return local;

  const rawQuery = [...canonicalTokens(name)].join(' ');
  if (!rawQuery) return null;
  const queryKey = [...canonicalTokens(name)].sort().join(' ');
  const cached = imageByQuery.get(queryKey) || generatedImageUrl(name);
  if (cached && isMediaFileAvailable(cached)) return cached;

  const failedAt = negativeLookups.get(queryKey);
  if (failedAt && Date.now() - failedAt < NEGATIVE_CACHE_MS) return null;
  if (inFlight.has(queryKey)) return inFlight.get(queryKey);

  const job = (async () => {
    try {
      const categoryTokens = tokenize(category);
      const nameTokens = canonicalTokens(name);
      const brandPhrases = brandPhrasesIn(rawQuery);
      const branded = brandPhrases.length > 0;
      const fresh = !branded && isFreshProduct(nameTokens, categoryTokens);
      const requiredBrandTokens = new Set(
        brandPhrases.flatMap((p) => p.split(' ')).map(singular),
      );

      // For branded products the brand words would derail a generic food
      // article search; strip them for Wikipedia ("Del Monte Tomato Sauce" ->
      // "tomato sauce") but keep them for Open Food Facts/Commons pack shots.
      const stripped = stripBrandPhrases(rawQuery);
      const baseWikiQuery = stripped || rawQuery;
      const wikiQuery = WIKI_QUERY_OVERRIDES[baseWikiQuery] || baseWikiQuery;
      const wikiTokens = tokenize(wikiQuery);
      const preferTopResult = fresh && wikiTokens.size <= 3;

      // Some produce articles lead with a flower or an old drawing; for these
      // search Commons first with a food-specific query.
      const commonsOverride = commonsOverrideFor(rawQuery);
      const commonsFirst = Boolean(commonsOverride);

      // Generic produce/ingredients: an exact Wikipedia article (or redirect)
      // is authoritative and usually includes a photo of the actual food.
      if (fresh && !commonsFirst) {
        const summary = await wikipediaSummary(wikiQuery).catch(() => null);
        if (summary) {
          const stored = await storeImage(summary, name, queryKey);
          if (stored) return stored;
          // The article photo could not be downloaded; the search and other
          // sources below get a chance instead.
        }
      }

      const sources = {
        wiki: fresh
          ? wikipediaSearch(wikiQuery, wikiTokens, preferTopResult).catch(() => null)
          : wikipediaImage(wikiQuery, wikiTokens, preferTopResult).catch(() => null),
        commons: commonsImage(commonsOverride || rawQuery, nameTokens).catch(() => null),
        off: openFoodFactsImage(rawQuery, nameTokens, requiredBrandTokens).catch(() => null),
      };

      const order = commonsFirst
        ? ['commons', 'wiki', 'off']
        : branded
          ? ['off', 'wiki', 'commons']
          : fresh
            ? ['wiki', 'commons', 'off']
            : ['off', 'commons', 'wiki'];

      // Await the sources in priority order and store the first usable photo.
      // A source can have a matching photo whose download fails (flaky host,
      // dead file), so the next source still gets a chance. Lower-priority
      // lookups keep running in the background, so a slow or failing source
      // never delays a photo that is already available.
      for (const source of order) {
        const candidate = await sources[source];
        if (!candidate) continue;
        const stored = await storeImage(candidate, name, queryKey);
        if (stored) return stored;
      }
      negativeLookups.set(queryKey, Date.now());
      return null;
    } catch {
      return null;
    } finally {
      inFlight.delete(queryKey);
    }
  })();

  inFlight.set(queryKey, job);
  return job;
}

// Resolve the stored image column, falling back to the generated manifest.
export function resolveProductImage(row) {
  if (!row) return null;
  if (row.image_url) {
    // Catalogue photos are now transparent-background PNGs. Databases seeded
    // before that change store the previous .jpg path for the same file
    // stem; serve the PNG instead of pointing at a deleted JPEG.
    const stem = String(row.image_url).split('/').pop()?.replace(/\.[^.]+$/, '');
    const mapped = (stem && imageByFileStem.get(stem)) || row.image_url;
    // A file removed from the media folder must not keep 404ing in the UI.
    if (isMediaFileAvailable(mapped)) return mapped;
  }
  const fallback =
    generatedImageUrl(row.name ?? row.product_name_snapshot) ||
    autoImageUrl({
      name: row.name ?? row.product_name_snapshot,
      category: row.category,
    });
  return isMediaFileAvailable(fallback) ? fallback : null;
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
