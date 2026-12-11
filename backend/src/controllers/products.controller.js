import { z } from 'zod';
import db from '../db/connection.js';
import { ApiError } from '../middleware/errorHandler.js';
import { parseBool, likePattern, LIKE_ESCAPE } from '../utils/query.js';
import { toMinor, toMajor } from '../utils/money.js';
import { raiseLowStockAlerts } from '../utils/stockAlerts.js';
import {
  normalizeImageUrl,
  resolveProductImage,
  autoImageUrlAsync,
  isMediaFileAvailable,
} from '../utils/productImages.js';
import { toIsoUtc } from '../utils/datetime.js';

export const createProductSchema = z.object({
  productCode: z.string().trim().max(60).optional().nullable().or(z.literal('')),
  name: z.string().trim().min(1, 'Name is required').max(120),
  category: z.string().trim().max(60).optional().nullable().or(z.literal('')),
  unit: z.string().trim().max(20).default('pc'),
  price: z.number().min(0, 'Price cannot be negative').max(1_000_000_000),
  cost: z.number().min(0, 'Cost cannot be negative').default(0),
  stockQty: z.number().int().min(0, 'Stock cannot be negative').default(0),
  reorderLevel: z.number().int().min(0).default(0),
  imageUrl: z.string().trim().max(500).optional().nullable().or(z.literal('')),
});

export const updateProductSchema = createProductSchema.partial();

// Archiving (the DELETE route) is never permanent: the product leaves the
// active catalogue but stays in the archive with the reason it was moved.
export const archiveProductSchema = z.object({
  reason: z.string().trim().min(1, 'A reason is required').max(200),
});

export const stockAdjustSchema = z.object({
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    // Adjustment amount (can be negative to reduce stock).
    .refine((v) => v !== 0, 'Adjustment cannot be zero'),
  reason: z.string().trim().min(1, 'Reason is required').max(200),
});

function mapProduct(row) {
  return {
    id: row.id,
    productCode: row.product_code,
    name: row.name,
    category: row.category,
    unit: row.unit,
    price: toMajor(row.price),
    cost: toMajor(row.cost),
    stockQty: row.stock_qty,
    reorderLevel: row.reorder_level,
    imageUrl: resolveProductImage(row),
    isActive: !!row.is_active,
    archiveReason: row.archive_reason || null,
    archivedAt: toIsoUtc(row.archived_at),
    isLow: row.reorder_level > 0 && row.stock_qty <= row.reorder_level,
    createdAt: toIsoUtc(row.created_at),
    updatedAt: toIsoUtc(row.updated_at),
  };
}

// Scoped list for the owner. Supports ?search= (name or code) and ?lowStock=true.
export function list(req, res, next) {
  try {
    // Real-time, system-wide sweep so any product currently at or below its
    // reorder level has an alert before the catalogue is returned.
    if (req.user && req.user.role === 'store_owner') {
      try {
        raiseLowStockAlerts(req.user.id);
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Low-stock sweep failed while listing products:', e);
      }
    }
    const search = (req.query.search ?? '').toString().trim();
    const lowStock = parseBool(req.query.lowStock);
    let sql = 'SELECT * FROM products WHERE owner_id = ?';
    const params = [req.user.id];
    if (search) {
      // Wildcards in user input are escaped, so searching for "%" matches a
      // literal percent sign instead of every product in the store.
      const pattern = likePattern(search);
      sql += ` AND (name LIKE ? ${LIKE_ESCAPE} OR product_code LIKE ? ${LIKE_ESCAPE})`;
      params.push(pattern, pattern);
    }
    if (lowStock) {
      sql += ' AND reorder_level > 0 AND stock_qty <= reorder_level';
    }
    // Include inactive products so the owner can reactivate them.
    sql += ' ORDER BY name COLLATE NOCASE ASC';
    const rows = db.prepare(sql).all(...params);
    res.json({ products: rows.map(mapProduct) });
  } catch (e) {
    next(e);
  }
}

// Product photos visible to the caller. Owners see their own catalogue;
// suppliers see the catalogue of every store they are linked to. This powers
// the image galleries on both dashboards without exposing prices or stock.
export function gallery(req, res, next) {
  try {
    const rows =
      req.user.role === 'supplier'
        ? db
            .prepare(
              `SELECT p.id, p.name, p.image_url, p.category
               FROM products p
               JOIN store_suppliers ss ON ss.owner_id = p.owner_id
               WHERE ss.supplier_id = ? AND p.is_active = 1
               ORDER BY p.name COLLATE NOCASE ASC`
            )
            .all(req.user.id)
        : db
            .prepare(
              `SELECT id, name, image_url, category
               FROM products
               WHERE owner_id = ? AND is_active = 1
               ORDER BY name COLLATE NOCASE ASC`
            )
            .all(req.user.id);
    const images = rows
      .map((row) => ({ id: row.id, name: row.name, imageUrl: resolveProductImage(row) }))
      .filter((row) => row.imageUrl);
    res.json({ images, total: images.length });
  } catch (e) {
    next(e);
  }
}

export async function create(req, res, next) {
  try {
    const b = req.body;
    const code = b.productCode ? b.productCode : null;
    // No image supplied: automatically assign an image right away — the
    // best-matching catalogue photo, or one fetched into the media folder
    // (see autoImageUrlAsync) — so the product has a photo in the system
    // from the moment it is added.
    const imageUrl =
      normalizeImageUrl(b.imageUrl) ??
      (await autoImageUrlAsync({ name: b.name, category: b.category }));
    const info = db
      .prepare(
        `INSERT INTO products
          (owner_id, product_code, name, category, unit, price, cost, stock_qty, reorder_level, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        code,
        b.name,
        b.category || null,
        b.unit || 'pc',
        toMinor(b.price),
        toMinor(b.cost ?? 0),
        b.stockQty ?? 0,
        b.reorderLevel ?? 0,
        imageUrl
      );
    const row = db
      .prepare('SELECT * FROM products WHERE id = ?')
      .get(info.lastInsertRowid);
    try {
      raiseLowStockAlerts(req.user.id);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('Low-stock alert failed after product create:', e);
    }
    res.status(201).json({ product: mapProduct(row) });
  } catch (e) {
    next(e);
  }
}

function findOwned(req) {
  const row = db
    .prepare('SELECT * FROM products WHERE id = ? AND owner_id = ?')
    .get(req.params.id, req.user.id);
  if (!row) throw new ApiError(404, 'Product not found');
  return row;
}

export async function update(req, res, next) {
  try {
    const existing = findOwned(req);
    const b = req.body;
    const nextValues = {
      product_code: 'productCode' in b ? (b.productCode || null) : existing.product_code,
      name: 'name' in b ? b.name : existing.name,
      category: 'category' in b ? (b.category || null) : existing.category,
      unit: 'unit' in b ? b.unit : existing.unit,
      price: 'price' in b ? toMinor(b.price) : existing.price,
      cost: 'cost' in b ? toMinor(b.cost) : existing.cost,
      stock_qty: 'stockQty' in b ? b.stockQty : existing.stock_qty,
      reorder_level: 'reorderLevel' in b ? b.reorderLevel : existing.reorder_level,
      image_url: 'imageUrl' in b ? normalizeImageUrl(b.imageUrl) : existing.image_url,
    };
    // Products added before automatic images existed, with no match at the
    // time, or whose media file was removed pick up an image on their next
    // save.
    if (
      !('imageUrl' in b) &&
      (!nextValues.image_url || !isMediaFileAvailable(nextValues.image_url))
    ) {
      nextValues.image_url = await autoImageUrlAsync({
        name: nextValues.name,
        category: nextValues.category,
      });
    }
    db.prepare(
      `UPDATE products SET
        product_code = :product_code, name = :name, category = :category,
        unit = :unit, price = :price, cost = :cost, stock_qty = :stock_qty,
        reorder_level = :reorder_level, image_url = :image_url,
        updated_at = datetime('now')
       WHERE id = :id`
    ).run({ ...nextValues, id: existing.id });
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(existing.id);
    try {
      raiseLowStockAlerts(req.user.id);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('Low-stock alert failed after product update:', e);
    }
    res.json({ product: mapProduct(row) });
  } catch (e) {
    next(e);
  }
}

// Archive a product instead of permanently deleting it. A reason is
// required (validated by archiveProductSchema) and stored with the product,
// so damage/expiration disposals stay auditable. The row, its stock level,
// and past sales history are all preserved; the product simply leaves the
// active catalogue (not sellable, hidden from galleries) until restored.
export function remove(req, res, next) {
  try {
    const existing = findOwned(req);
    db.prepare(
      `UPDATE products
       SET is_active = 0, archive_reason = ?, archived_at = datetime('now'),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(req.body.reason, existing.id);
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(existing.id);
    res.json({ ok: true, product: mapProduct(row) });
  } catch (e) {
    next(e);
  }
}

// Permanently remove a product from the catalogue. Sale and restock line
// items keep their name/price snapshots and simply lose the product link (see
// the ON DELETE SET NULL migration), so receipts and reports stay intact.
// Unread low-stock alerts for the removed product are cleared as well.
export function removePermanently(req, res, next) {
  try {
    const existing = findOwned(req);
    // An in-flight restock request would later try to add stock to a product
    // that no longer exists. Ask the owner to finish it first.
    const openRequest = db
      .prepare(
        `SELECT r.id
         FROM restock_requests r
         JOIN restock_items ri ON ri.request_id = r.id
         WHERE ri.product_id = ?
           AND r.status IN ('pending', 'accepted', 'delivered', 'discrepancy')
         LIMIT 1`
      )
      .get(existing.id);
    if (openRequest) {
      throw new ApiError(
        409,
        `Product is part of open restock request #${openRequest.id}. Complete or resolve it before deleting the product.`
      );
    }
    db.transaction(() => {
      db.prepare(
        `DELETE FROM notifications
         WHERE reference_type = 'product' AND reference_id = ?`
      ).run(existing.id);
      db.prepare('DELETE FROM products WHERE id = ? AND owner_id = ?').run(
        existing.id,
        req.user.id
      );
    })();
    res.json({ ok: true, id: existing.id });
  } catch (e) {
    next(e);
  }
}

// Move an archived product back into the active catalogue.
export function restore(req, res, next) {
  try {
    const existing = findOwned(req);
    db.prepare(
      `UPDATE products
       SET is_active = 1, archive_reason = NULL, archived_at = NULL,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(existing.id);
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(existing.id);
    res.json({ ok: true, product: mapProduct(row) });
  } catch (e) {
    next(e);
  }
}

// Manual stock adjustment, guarded so stock never goes below zero.
export function adjustStock(req, res, next) {
  try {
    // The read-modify-write is wrapped in a transaction so that, even if the
    // API ever runs as more than one process sharing one file, two concurrent
    // adjustments cannot read the same stock_qty and clobber each other.
    const row = db.transaction(() => {
      const existing = findOwned(req);
      const newQty = existing.stock_qty + req.body.quantity;
      if (newQty < 0) {
        throw new ApiError(400, 'Adjustment would make stock negative', 'quantity');
      }
      db.prepare(
        `UPDATE products SET stock_qty = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(newQty, existing.id);
      return db.prepare('SELECT * FROM products WHERE id = ?').get(existing.id);
    })();
    try {
      raiseLowStockAlerts(req.user.id);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('Low-stock alert failed after stock adjustment:', e);
    }
    res.json({ product: mapProduct(row) });
  } catch (e) {
    next(e);
  }
}

export { mapProduct };
