import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const port = 4010;
const baseUrl = `http://localhost:${port}/api`;
const jwtSecret = 'smoke-test-secret-at-least-32-chars-long';

const dataDir = mkdtempSync(path.join(tmpdir(), 'bentatrack-smoke-'));
const dbPath = path.join(dataDir, 'test.db');

const env = {
  ...process.env,
  NODE_ENV: 'development',
  PORT: String(port),
  JWT_SECRET: jwtSecret,
  DB_PATH: dbPath,
  CORS_ORIGINS: '',
};

let child;
let failed = false;

function assert(cond, msg) {
  if (!cond) {
    failed = true;
    console.error('FAIL:', msg);
  } else {
    console.log('PASS:', msg);
  }
}

async function request(method, pathUrl, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${pathUrl}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

async function rawRequest(pathUrl, { token, body, contentType } = {}) {
  const headers = { 'Content-Type': contentType };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${pathUrl}`, { method: 'POST', headers, body });
  let data = null;
  const text = await res.text();
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

async function waitForHealth() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://localhost:${port}/api/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('backend did not start');
}

async function main() {
  child = spawn('node', ['src/server.js'], { cwd: backendDir, env, stdio: 'ignore' });
  await waitForHealth();

  // register
  const supReg = await request('POST', '/auth/register', { body: { role: 'supplier', name: 'Supplier One', username: 'sup1', password: 'password123' } });
  assert(supReg.status === 201, 'register supplier');
  const ownReg = await request('POST', '/auth/register', { body: { role: 'store_owner', name: 'Owner One', username: 'own1', password: 'password123' } });
  assert(ownReg.status === 201, 'register owner');

  const supToken = supReg.data.token;
  const ownToken = ownReg.data.token;
  const supId = supReg.data.user.id;

  // login wrong password
  const badLogin = await request('POST', '/auth/login', { body: { username: 'own1', password: 'wrong' } });
  assert(badLogin.status === 401, 'bad login rejected');

  // link supplier
  const link = await request('POST', '/suppliers/link', { token: ownToken, body: { supplierId: supId } });
  assert(link.status === 201, 'link supplier');

  // create product
  const prod = await request('POST', '/products', {
    token: ownToken,
    body: {
      name: 'Widget',
      price: 10,
      stockQty: 5,
      reorderLevel: 2,
      imageUrl: '01-nestea-apple.jpg',
    },
  });
  assert(prod.status === 201, 'create product');
  assert(
    prod.data.product.imageUrl === '/media/products/01-nestea-apple.png',
    'product image path normalized'
  );
  const productId = prod.data.product.id;

  // generated product photos are visible to both roles and served publicly
  const ownerGallery = await request('GET', '/products/gallery', { token: ownToken });
  assert(
    ownerGallery.status === 200 &&
      ownerGallery.data.images.length === 1 &&
      ownerGallery.data.images[0].imageUrl === '/media/products/01-nestea-apple.png',
    'owner product gallery'
  );
  const supplierGallery = await request('GET', '/products/gallery', { token: supToken });
  assert(
    supplierGallery.status === 200 && supplierGallery.data.images.length === 1,
    'supplier product gallery'
  );
  const media = await fetch(`http://localhost:${port}/media/products/01-nestea-apple.png`);
  assert(
    media.status === 200 && media.headers.get('content-type')?.startsWith('image/png'),
    'product image served'
  );

  // product photo upload: raw image bytes are stored under the public media
  // folder, re-encoded as a transparent PNG, and served back; spoofed content
  // and non-owner roles are rejected
  const png = await sharp({
    create: { width: 12, height: 12, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
  })
    .composite([
      {
        input: await sharp({
          create: { width: 4, height: 4, channels: 4, background: { r: 200, g: 20, b: 20, alpha: 1 } },
        })
          .png()
          .toBuffer(),
        left: 4,
        top: 4,
      },
    ])
    .png()
    .toBuffer();
  const up = await rawRequest('/products/image', { token: ownToken, body: png, contentType: 'image/png' });
  assert(
    up.status === 201 && /^\/media\/products\/uploads\/.+\.png$/.test(up.data.imageUrl || ''),
    'upload product image'
  );
  const upMedia = await fetch(`http://localhost:${port}${up.data.imageUrl}`);
  const upDecoded = await sharp(Buffer.from(await upMedia.arrayBuffer()))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const alphaAt = (x, y) => upDecoded.data[(y * upDecoded.info.width + x) * 4 + 3];
  assert(
    upMedia.status === 200 &&
      upMedia.headers.get('content-type')?.startsWith('image/png') &&
      alphaAt(0, 0) === 0 &&
      alphaAt(6, 6) === 255,
    'uploaded product image served with transparent background'
  );
  const badUp = await rawRequest('/products/image', {
    token: ownToken,
    body: Buffer.from('not an image'),
    contentType: 'image/png',
  });
  assert(badUp.status === 400, 'spoofed image upload rejected');
  const supUp = await rawRequest('/products/image', { token: supToken, body: png, contentType: 'image/png' });
  assert(supUp.status === 403, 'supplier cannot upload product image');
  rmSync(path.join(backendDir, 'public', 'products', 'uploads', path.basename(up.data.imageUrl)), {
    force: true,
  });

  // duplicate product code rejected (create another with same code? none; test price negative)
  const badProd = await request('POST', '/products', { token: ownToken, body: { name: 'Bad', price: -1 } });
  assert(badProd.status === 400, 'negative price rejected');

  // adjust stock requires reason
  const badAdj = await request('PATCH', `/products/${productId}/stock`, { token: ownToken, body: { quantity: 1 } });
  assert(badAdj.status === 400, 'adjust without reason rejected');

  // sale
  const sale = await request('POST', '/sales', { token: ownToken, body: { items: [{ productId, quantity: 2 }], amountTendered: 20 } });
  assert(sale.status === 201 && sale.data.sale.receiptNo === 'BT-' + new Date().toISOString().slice(0,10).replace(/-/g,'') + '-0001', 'first sale receipt number');
  assert(sale.data.sale.total === 20 && sale.data.sale.changeDue === 0, 'sale totals');

  // insufficient stock
  const bigSale = await request('POST', '/sales', { token: ownToken, body: { items: [{ productId, quantity: 100 }], amountTendered: 1000 } });
  assert(bigSale.status === 400, 'insufficient stock rejected');

  // tendered less than total
  const shortSale = await request('POST', '/sales', { token: ownToken, body: { items: [{ productId, quantity: 1 }], amountTendered: 1 } });
  assert(shortSale.status === 400, 'short tender rejected');

  // low stock notification after selling down
  await request('POST', '/sales', { token: ownToken, body: { items: [{ productId, quantity: 2 }], amountTendered: 20 } });
  const notif = await request('GET', '/notifications', { token: ownToken });
  assert(notif.data.unreadCount >= 1, 'low stock notification created');

  // restock flow
  const req = await request('POST', '/restock', { token: ownToken, body: { supplierId: supId, items: [{ productId, quantity: 3 }] } });
  assert(req.status === 201 && req.data.status === 'pending', 'create restock request');
  assert(
    req.data.items[0].imageUrl === '/media/products/01-nestea-apple.png',
    'restock item includes product image'
  );
  const rid = req.data.id;
  const itemId = req.data.items[0].id;

  const acc = await request('POST', `/restock/${rid}/accept`, { token: supToken });
  assert(acc.status === 200 && acc.data.status === 'accepted', 'accept request');
  assert(
    typeof acc.data.acceptedAt === 'string' && /Z$/.test(acc.data.acceptedAt),
    'accept response includes exact UTC acceptance time'
  );
  assert(
    acc.data.events.some(
      (e) => e.eventType === 'accepted' && e.createdAt === acc.data.acceptedAt
    ),
    'acceptance event time matches acceptedAt'
  );

  const del = await request('POST', `/restock/${rid}/deliver`, { token: supToken, body: { items: [{ itemId, quantityDelivered: 3 }] } });
  assert(del.status === 200 && del.data.status === 'delivered' && del.data.items[0].quantityDelivered === 3, 'deliver');

  const badVerify = await request('POST', `/restock/${rid}/verify`, { token: ownToken, body: { items: [{ itemId, quantityReceived: 2 }] } });
  assert(badVerify.status === 400, 'verify mismatch rejected');

  const disc = await request('POST', `/restock/${rid}/discrepancy`, { token: ownToken, body: { items: [{ itemId, quantityReceived: 2 }], note: 'short' } });
  assert(disc.status === 200 && disc.data.status === 'discrepancy', 'discrepancy recorded');

  const del2 = await request('POST', `/restock/${rid}/deliver`, { token: supToken, body: { items: [{ itemId, quantityDelivered: 2 }] } });
  assert(del2.status === 200 && del2.data.items[0].quantityDelivered === 2, 're-deliver 2');

  const ver = await request('POST', `/restock/${rid}/verify`, { token: ownToken, body: { items: [{ itemId, quantityReceived: 2 }] } });
  assert(ver.status === 200 && ver.data.status === 'completed', 'verify completes');

  const prodAfter = await request('GET', '/products', { token: ownToken });
  assert(prodAfter.data.products[0].stockQty === 3, 'inventory increased by received qty');

  // resend guard
  const sup2Reg = await request('POST', '/auth/register', { body: { role: 'supplier', name: 'Supplier Two', username: 'sup2', password: 'password123' } });
  const sup2Id = sup2Reg.data.user.id;
  const sup2Token = sup2Reg.data.token;
  await request('POST', '/suppliers/link', { token: ownToken, body: { supplierId: sup2Id } });
  const req2 = await request('POST', '/restock', { token: ownToken, body: { supplierId: supId, items: [{ productId, quantity: 1 }] } });
  await request('POST', `/restock/${req2.data.id}/decline`, { token: supToken, body: { reason: 'no' } });
  const resend = await request('POST', `/restock/${req2.data.id}/resend`, { token: ownToken, body: { supplierId: sup2Id } });
  assert(resend.status === 201, 'resend to another supplier');
  const resend2 = await request('POST', `/restock/${req2.data.id}/resend`, { token: ownToken, body: { supplierId: supId } });
  assert(resend2.status === 400, 'second resend blocked');
  // Close the resent request so the product has no in-flight restock later.
  const declineResent = await request('POST', `/restock/${resend.data.id}/decline`, {
    token: sup2Token,
    body: { reason: 'Cleanup (smoke test)' },
  });
  assert(declineResent.status === 200, 'decline resent request');

  // archiving requires a reason, is never a hard delete, and is reversible
  const badArchive = await request('DELETE', `/products/${productId}`, { token: ownToken });
  assert(badArchive.status === 400, 'archive without reason rejected');
  const arch = await request('DELETE', `/products/${productId}`, { token: ownToken, body: { reason: 'Expired (smoke test)' } });
  assert(
    arch.status === 200 &&
      arch.data.product.isActive === false &&
      arch.data.product.archiveReason === 'Expired (smoke test)' &&
      arch.data.product.stockQty === 3,
    'archived with reason, stock preserved'
  );
  const restored = await request('POST', `/products/${productId}/restore`, { token: ownToken });
  assert(
    restored.status === 200 &&
      restored.data.product.isActive === true &&
      restored.data.product.archiveReason === null,
    'restore from archive clears reason'
  );

  // supplier dashboard top-ordered products aggregate every request item
  const top = await request('GET', '/restock/top-products', { token: supToken });
  assert(
    top.status === 200 &&
      top.data.products.length === 1 &&
      top.data.products[0].name === 'Widget' &&
      top.data.products[0].quantity >= 3,
    'top-ordered products for supplier dashboard'
  );

  // reports
  const rep = await request('GET', '/reports/sales', { token: ownToken });
  assert(rep.status === 200 && rep.data.summary.transactionCount === 2, 'sales report');

  // notifications pagination hasMore shape
  const n2 = await request('GET', '/notifications?limit=1', { token: ownToken });
  assert(n2.data.pagination && typeof n2.data.pagination.hasMore === 'boolean', 'notifications pagination shape');

  // permanent deletion works for a product with no history (no archive step)
  const scratch = await request('POST', '/products', {
    token: ownToken,
    body: {
      name: 'Scratch Item',
      price: 1,
      stockQty: 0,
      imageUrl: '01-nestea-apple.jpg',
    },
  });
  const scratchId = scratch.data.product.id;
  const scratchDel = await request('DELETE', `/products/${scratchId}/permanent`, { token: ownToken });
  assert(scratchDel.status === 200 && scratchDel.data.id === scratchId, 'permanently delete product');
  const afterScratch = await request('GET', '/products', { token: ownToken });
  assert(
    !afterScratch.data.products.some((p) => p.id === scratchId),
    'deleted product removed from catalogue'
  );

  // No automatic image lookup on add/edit: a product created without an
  // explicit imageUrl keeps a null image (no Wikipedia/URL fetch), even for
  // a name that previously matched an online photo.
  const onion = await request('POST', '/products', {
    token: ownToken,
    body: { name: 'Onion', price: 1, stockQty: 0 },
  });
  assert(
    onion.status === 201 && onion.data.product.imageUrl === null,
    'no automatic image on product create'
  );
  const onionId = onion.data.product.id;
  const onionEdit = await request('PUT', `/products/${onionId}`, {
    token: ownToken,
    body: { price: 2 },
  });
  assert(
    onionEdit.status === 200 && onionEdit.data.product.imageUrl === null,
    'no automatic image on product update'
  );
  const onionDel = await request('DELETE', `/products/${onionId}/permanent`, { token: ownToken });
  assert(onionDel.status === 200, 'delete no-image test product');

  // permanent deletion keeps sales/restock history through the name snapshots
  await request('DELETE', `/products/${productId}`, {
    token: ownToken,
    body: { reason: 'Cleanup (smoke test)' },
  });
  const hardDel = await request('DELETE', `/products/${productId}/permanent`, { token: ownToken });
  assert(hardDel.status === 200 && hardDel.data.id === productId, 'permanently delete archived product');
  const receiptAfter = await request('GET', `/sales/${sale.data.sale.id}`, { token: ownToken });
  assert(
    receiptAfter.status === 200 &&
      receiptAfter.data.items[0].name === 'Widget' &&
      receiptAfter.data.items[0].productId === null,
    'sale history preserved after permanent delete'
  );
  const restockAfter = await request('GET', `/restock/${rid}`, { token: ownToken });
  assert(
    restockAfter.status === 200 &&
      restockAfter.data.items[0].name === 'Widget' &&
      restockAfter.data.items[0].productId === null,
    'restock history preserved after permanent delete'
  );
  // The declined resent request is history too, but it must not be resendable
  // now that its product is gone.
  const ghostResend = await request('POST', `/restock/${resend.data.id}/resend`, {
    token: ownToken,
    body: { supplierId: supId },
  });
  assert(
    ghostResend.status === 400 &&
      /no longer exist/.test(ghostResend.data?.error?.message || ''),
    'resend of permanently deleted product rejected'
  );

  console.log(failed ? '\nSOME TESTS FAILED' : '\nALL TESTS PASSED');
}

main()
  .catch((e) => { console.error('ERROR:', e); failed = true; })
  .finally(() => {
    if (child) child.kill();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
    process.exit(failed ? 1 : 0);
  });