// Clears activity/history data while keeping accounts, suppliers and products.
// Run with: npm run clear-activity
//
// Restored first (inside the same transaction, before anything is deleted):
//   - every active product's stock_qty is reset to 50 (the seeded baseline
//     stock), regardless of its current level. Archived products are left
//     untouched — their stock is preserved as it was when they were archived.
//
// Removed:
//   - restock requests and their line items
//   - the restock event log (created/accepted/delivered/messages)
//   - all notifications (restock updates and low-stock alerts alike), so no
//     stale alerts survive the stock reset and future low-stock alerts are
//     not suppressed by the dedupe check against old notifications
//   - sales receipts (sales + sale_items)
//
// Kept:
//   - users, store_suppliers, products (active stock reset to 50; archived
//     products keep their status, archive reason and preserved stock)

import db from '../src/db/connection.js';
import { migrate } from '../src/db/migrate.js';

migrate();

const cleared = db.transaction(() => {
  const countBefore = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM restock_requests) AS requests,
         (SELECT COUNT(*) FROM restock_items)    AS items,
         (SELECT COUNT(*) FROM restock_events)   AS events,
         (SELECT COUNT(*) FROM notifications)    AS notifications,
         (SELECT COUNT(*) FROM sales)            AS receipts,
         (SELECT COUNT(*) FROM sale_items)       AS receiptItems`
    )
    .get();

  // Reset every active product's stock to the seeded baseline of 50, whatever
  // sales, restocks or manual adjustments did to it. Archived products keep
  // the stock that was preserved when they were archived.
  const productsRestored = db
    .prepare(
      `UPDATE products SET stock_qty = 50, updated_at = datetime('now')
       WHERE is_active = 1`
    )
    .run().changes;

  const notifications = db.prepare('DELETE FROM notifications').run().changes;
  const events = db.prepare('DELETE FROM restock_events').run().changes;
  const items = db.prepare('DELETE FROM restock_items').run().changes;
  const requests = db.prepare('DELETE FROM restock_requests').run().changes;
  // Receipt data: sale_items references sales, so line items go first.
  const receiptItems = db.prepare('DELETE FROM sale_items').run().changes;
  const receipts = db.prepare('DELETE FROM sales').run().changes;

  // All cleared tables are empty now, so restart their ids at 1 for a clean slate.
  db.prepare(
    `DELETE FROM sqlite_sequence
     WHERE name IN (
       'restock_requests', 'restock_items', 'restock_events', 'notifications',
       'sales', 'sale_items'
     )`
  ).run();

  return { requests, items, events, notifications, receipts, receiptItems, productsRestored, countBefore };
})();

const countBefore = cleared.countBefore;

console.log('Activity data cleared.');
console.log(`  Restock requests:      ${cleared.requests} (was ${countBefore.requests})`);
console.log(`  Restock line items:    ${cleared.items} (was ${countBefore.items})`);
console.log(`  Restock event log:     ${cleared.events} (was ${countBefore.events})`);
console.log(`  Notifications:         ${cleared.notifications} (was ${countBefore.notifications})`);
console.log(`  Receipts (sales):      ${cleared.receipts} (was ${countBefore.receipts})`);
console.log(
  `  Receipt line items:    ${cleared.receiptItems} (was ${countBefore.receiptItems})`
);
console.log(`  Active products reset to 50: ${cleared.productsRestored}`);
console.log('Kept: users, suppliers, products (active stock reset to 50; archived stock preserved).');
