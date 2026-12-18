// Opt-in sample data loader. Run with: npm run seed
//
// Seeds the store owner (Kael Jaca) and supplier (Jasmine) accounts plus the
// product catalogue from the provided list. Idempotent: existing rows are
// skipped rather than duplicated, and active catalogue products whose stock
// has dropped below the catalogue baseline are topped back up to it.

import db from './connection.js';
import { migrate } from './migrate.js';
import bcrypt from 'bcryptjs';

migrate();

const OWNER = { role: 'store_owner', name: 'Kael Jaca', username: 'kaeljaca', password: 'kael1234' };
const SUPPLIER = { role: 'supplier', name: 'Jasmine', username: 'jasmine', password: 'jasmine1234' };

// Product catalogue (brand + name) with configured price, cost, stock and
// reorder level. Values are stored as integer minor units (centavos) for
// money columns, matching the database convention. `unit` defaults to 'pc'
// for packaged goods; the vegetables & produce items carry their selling
// unit (kg, sack, basket, carton, bag).
const CATALOGUE = [
  { brand: 'NESTEA', name: 'Apple', category: 'Iced Tea', image: '01-nestea-apple.png', price: 2070, cost: 1650, stock: 50, reorder: 10 },
  { brand: 'NESTEA', name: 'Lemon', category: 'Iced Tea', image: '02-nestea-lemon.png', price: 2070, cost: 1650, stock: 50, reorder: 10 },
  { brand: 'NESTLE', name: 'Coffee Mate', category: 'Creamer', image: '03-nestle-coffee-mate.png', price: 12500, cost: 10000, stock: 50, reorder: 10 },
  { brand: 'NESTLE', name: 'Bear Brand', category: 'Milk', image: '04-nestle-bear-brand.png', price: 10000, cost: 8000, stock: 50, reorder: 10 },
  { brand: 'NESTLE', name: 'Milo', category: 'Chocolate Drink', image: '05-nestle-milo.png', price: 899, cost: 700, stock: 50, reorder: 10 },
  { brand: 'NESCAFE', name: 'Original', category: 'Coffee', image: '06-nescafe-original.png', price: 700, cost: 560, stock: 50, reorder: 10 },
  { brand: 'NESCAFE', name: 'Creamy White', category: 'Coffee', image: '07-nescafe-creamy-white.png', price: 790, cost: 630, stock: 50, reorder: 10 },
  { brand: 'NESCAFE', name: 'Creamy Latte', category: 'Coffee', image: '08-nescafe-creamy-latte.png', price: 790, cost: 630, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Original (Liquid Seasoning)', category: 'Condiments', image: '09-knorr-original-liquid-seasoning.png', price: 6480, cost: 5200, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Sinigang (Isda)', category: 'Soup Mixes', image: '10-knorr-sinigang-isda.png', price: 2200, cost: 1760, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Sinigang Sampalok Mix (Gabi)', category: 'Soup Mixes', image: '11-knorr-sinigang-sampalok-gabi.png', price: 2950, cost: 2360, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Original', category: 'Seasoning', image: '12-knorr-original.png', price: 575, cost: 460, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Beef', category: 'Seasoning', image: '13-knorr-beef.png', price: 575, cost: 460, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Chicken', category: 'Seasoning', image: '14-knorr-chicken.png', price: 575, cost: 460, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Seasoning Mix (Pepper)', category: 'Seasoning', image: '15-ajinomoto-seasoning-mix-pepper.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Seasoning Mix (Garlic)', category: 'Seasoning', image: '16-ajinomoto-seasoning-mix-garlic.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Oyster Sauce', category: 'Condiments', image: '17-ajinomoto-oyster-sauce.png', price: 8400, cost: 6700, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Soup Mix', category: 'Soup Mixes', image: '18-ajinomoto-soup-mix.png', price: 2000, cost: 1600, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Flavor Seasoning Mix', category: 'Seasoning', image: '19-ajinomoto-flavor-seasoning-mix.png', price: 500, cost: 400, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'All-in-One Seasoning Mix', category: 'Seasoning', image: '20-ajinomoto-all-in-one-seasoning-mix.png', price: 500, cost: 400, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Umami Seasoning Mix', category: 'Seasoning', image: '21-ajinomoto-umami-seasoning-mix.png', price: 1625, cost: 1300, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Tasty Boy All Purpose Breading Mix (Regular)', category: 'Breading Mixes', image: '22-ajinomoto-tasty-boy.png', price: 2500, cost: 2000, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Crispy Fry (Garlic)', category: 'Breading Mixes', image: '23-ajinomoto-crispy-fry-garlic.png', price: 2100, cost: 1680, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Crispy Fry (Spicy) Party Pack', category: 'Breading Mixes', image: '24-ajinomoto-crispy-fry-spicy-party-pack.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Crispy Fry (Original) Party Pack', category: 'Breading Mixes', image: '25-ajinomoto-crispy-fry-original-party-pack.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: 'MC CORMICK', name: 'Seasoning Mix', category: 'Seasoning', image: '26-mccormick-seasoning-mix.png', price: 1000, cost: 800, stock: 50, reorder: 10 },
  { brand: 'MAGGI', name: 'Oyster Sauce', category: 'Condiments', image: '27-maggi-oyster-sauce.png', price: 8000, cost: 6400, stock: 50, reorder: 10 },
  { brand: 'MC CODY', name: 'Chicken Seasoning Mix', category: 'Seasoning', image: '28-mc-cody-chicken-seasoning-mix.png', price: 4000, cost: 3200, stock: 50, reorder: 10 },
  { brand: 'Silver Swan', name: 'Soy Sauce', category: 'Condiments', image: '29-silver-swan-soy-sauce.png', price: 6500, cost: 5200, stock: 50, reorder: 10 },
  { brand: 'Datu Puti', name: 'Vinegar', category: 'Condiments', image: '30-datu-puti-vinegar.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: null, name: 'Sweet Chili Sauce', category: 'Condiments', image: '31-sweet-chili-sauce.png', price: 4400, cost: 3500, stock: 50, reorder: 10 },
  { brand: null, name: 'Barbeque Marinate', category: 'Condiments', image: '32-barbeque-marinate.png', price: 4500, cost: 3600, stock: 50, reorder: 10 },
];

function upsertUser({ role, name, username, password }) {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) return existing.id;
  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (role, name, username, password_hash) VALUES (?, ?, ?, ?)')
    .run(role, name, username, hash);
  return info.lastInsertRowid;
}

const ownerId = upsertUser(OWNER);
const supplierId = upsertUser(SUPPLIER);

// Link supplier to owner if not already linked.
const link = db
  .prepare('SELECT id FROM store_suppliers WHERE owner_id = ? AND supplier_id = ?')
  .get(ownerId, supplierId);
if (!link) {
  db.prepare('INSERT INTO store_suppliers (owner_id, supplier_id) VALUES (?, ?)').run(ownerId, supplierId);
}

// Seed products (idempotent by owner + name). Existing catalogue rows from
// databases created before product photos or product-type categories existed
// get their image_url/category filled in without duplicating the product.
const imageUrl = (item) => `/media/products/${item.image}`;
const insertProduct = db.prepare(
  `INSERT INTO products
     (owner_id, product_code, name, category, unit, price, cost, stock_qty, reorder_level, image_url, is_active)
   VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
);
const updateImage = db.prepare('UPDATE products SET image_url = ? WHERE id = ?');
const updateCategory = db.prepare(
  `UPDATE products
   SET category = ?
   WHERE id = ? AND (category IS NULL OR category = ?)`
);
// Keep sample runs fully stocked: running the seed again tops active catalogue
// products back up to their baseline stock (50) instead of skipping them.
// Archived products and products already at or above the baseline are left
// untouched.
const topUpStock = db.prepare(
  `UPDATE products
   SET stock_qty = ?, updated_at = datetime('now')
   WHERE id = ? AND is_active = 1 AND stock_qty < ?`
);
// Catalogue items removed after earlier seeds: delete by owner + name on
// every seed run (sale/restock lines referencing the product keep their
// name/price snapshots via ON DELETE SET NULL). i-Crispy Fry duplicated
// the AJINOMOTO Crispy Fry items already in the catalogue (its photo
// reused the #23 pack shot); the other lines were generic/non-sellable
// items that do not belong in the catalogue.
const deleteRemovedProduct = db.prepare(
  `DELETE FROM products WHERE owner_id = ? AND name = ?`
);
const REMOVED_PRODUCTS = [
  'i-Crispy Fry',
  'Dried Goods (Dark Bag)',
  'Assorted Canned Goods',
  'Bottled Water',
  'Yellow Seasoning Sachets',
  'Tasty Seasoning Packs',
  'Hanging Snack Bags',
  'Foil-Wrapped Dried Items',
  'Cling Wrap (Rolls)',
  'Paper Cups',
  'Plastic Food Containers (with Lids)',
  'Plastic Bags (Assorted Colors)',
  'Electric Kettle',
  'Blue-Wrapped Packs',
];
const existingByName = new Map(
  db
    .prepare(
      'SELECT id, name, category, image_url, stock_qty, is_active FROM products WHERE owner_id = ?'
    )
    .all(ownerId)
    .map((r) => [r.name, r])
);

let inserted = 0;
let skipped = 0;
let imagesBackfilled = 0;
let categoriesBackfilled = 0;
let stockToppedUp = 0;
let removedProducts = 0;
const run = db.transaction(() => {
  for (const name of REMOVED_PRODUCTS) {
    removedProducts += deleteRemovedProduct.run(ownerId, name).changes;
  }
  for (const item of CATALOGUE) {
    const name = item.brand ? `${item.brand} ${item.name}` : item.name;
    const existing = existingByName.get(name);
    if (existing) {
      if (!existing.image_url) {
        updateImage.run(imageUrl(item), existing.id);
        existing.image_url = imageUrl(item);
        imagesBackfilled++;
      }
      // Older seeds stored the brand (or null) as the category. Only replace
      // those legacy values so owner-edited categories are left untouched.
      const legacyCategory = item.brand || null;
      if ((existing.category ?? null) !== item.category) {
        const info = updateCategory.run(item.category, existing.id, legacyCategory);
        if (info.changes > 0) {
          existing.category = item.category;
          categoriesBackfilled++;
        }
      }
      if (existing.is_active && existing.stock_qty < item.stock) {
        const info = topUpStock.run(item.stock, existing.id, item.stock);
        if (info.changes > 0) {
          existing.stock_qty = item.stock;
          stockToppedUp++;
        }
      }
      skipped++;
      continue;
    }
    insertProduct.run(
      ownerId,
      name,
      item.category,
      item.unit || 'pc',
      item.price,
      item.cost,
      item.stock,
      item.reorder,
      imageUrl(item)
    );
    existingByName.set(name, {
      id: null,
      name,
      category: item.category,
      image_url: imageUrl(item),
      stock_qty: item.stock,
      is_active: 1,
    });
    inserted++;
  }
});
run();

console.log(`Seed complete.`);
console.log(`  Owner: ${OWNER.username} (id ${ownerId})`);
console.log(`  Supplier: ${SUPPLIER.username} (id ${supplierId})`);
console.log(`  Products inserted: ${inserted}, skipped: ${skipped}`);
console.log(`  Product images backfilled: ${imagesBackfilled}`);
console.log(`  Product categories backfilled: ${categoriesBackfilled}`);
console.log(`  Product stock topped up to full: ${stockToppedUp}`);
console.log(`  Removed catalogue products deleted: ${removedProducts}`);
console.log(`  Total products for owner: ${db.prepare('SELECT COUNT(*) AS c FROM products WHERE owner_id = ?').get(ownerId).c}`);