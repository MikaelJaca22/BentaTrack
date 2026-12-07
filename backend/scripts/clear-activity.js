// Clears activity/history data while keeping accounts, suppliers and products.
// Run with: npm run clear-activity
//
// Restored first (inside the same transaction, before anything is deleted):
//   - each product's stock_qty is rolled back by reversing the activity
//     being cleared: quantities sold in sales are added back, and quantities
//     received on completed restock requests are subtracted. Manual stock
//     adjustments and product edits are not recorded sales/restock activity,
//     so they stay. The restored quantity never goes below 0.
//
// Removed:
//   - restock requests and their line items
//   - the restock event log (created/accepted/delivered/messages)
//   - restock-related notifications from both inboxes
//   - sales receipts (sales + sale_items)
//
// Kept:
//   - users, store_suppliers, products (with stock_qty restored as above)

import db from '../src/db/connection.js';

const restockNotificationFilter = `
  type LIKE 'restock_%' OR reference_type = 'restock_request'
`;

const countBefore = db
  .prepare(
    `SELECT
       (SELECT COUNT(*) FROM restock_requests) AS requests,
       (SELECT COUNT(*) FROM restock_items)    AS items,
       (SELECT COUNT(*) FROM restock_events)   AS events,
       (SELECT COUNT(*) FROM notifications WHERE ${restockNotificationFilter}) AS notifications,
       (SELECT COUNT(*) FROM sales)            AS receipts,
       (SELECT COUNT(*) FROM sale_items)       AS receiptItems`
  )
  .get();

const cleared = db.transaction(() => {
  // Restore product stock before the history rows that explain the current
  // stock levels are deleted: add back everything sold, and take off
  // everything received on completed restock requests (the only restock
  // path that added stock — see restock.controller verify). Discrepancy
  // requests also record quantity_received but never added stock, so they
  // must not be reversed. Manual adjustments/edits have no history rows, so
  // they are left untouched.
  const stockRows = db
    .prepare(
      `SELECT p.id, p.stock_qty,
         COALESCE(
           (SELECT SUM(si.quantity) FROM sale_items si WHERE si.product_id = p.id),
           0
         ) AS sold_qty,
         COALESCE(
           (SELECT SUM(ri.quantity_received)
              FROM restock_items ri
              JOIN restock_requests rr ON rr.id = ri.request_id
             WHERE ri.product_id = p.id AND rr.status = 'completed'),
           0
         ) AS received_qty
       FROM products p
       WHERE EXISTS (SELECT 1 FROM sale_items si WHERE si.product_id = p.id)
          OR EXISTS (
            SELECT 1
              FROM restock_items ri
              JOIN restock_requests rr ON rr.id = ri.request_id
             WHERE ri.product_id = p.id AND rr.status = 'completed'
          )`
    )
    .all();

  const restoreStock = db.prepare(
    `UPDATE products SET stock_qty = ?, updated_at = datetime('now') WHERE id = ?`
  );
  let productsRestored = 0;
  let soldUnits = 0;
  let receivedUnits = 0;
  for (const row of stockRows) {
    soldUnits += row.sold_qty;
    receivedUnits += row.received_qty;
    // A later manual adjustment may have taken stock below the received
    // total; restoring must never drive stock_qty negative.
    const restoredQty = Math.max(0, row.stock_qty + row.sold_qty - row.received_qty);
    if (restoredQty !== row.stock_qty) {
      restoreStock.run(restoredQty, row.id);
      productsRestored += 1;
    }
  }

  const notifications = db
    .prepare(`DELETE FROM notifications WHERE ${restockNotificationFilter}`)
    .run().changes;
  const events = db.prepare('DELETE FROM restock_events').run().changes;
  const items = db.prepare('DELETE FROM restock_items').run().changes;
  const requests = db.prepare('DELETE FROM restock_requests').run().changes;
  // Receipt data: sale_items references sales, so line items go first.
  const receiptItems = db.prepare('DELETE FROM sale_items').run().changes;
  const receipts = db.prepare('DELETE FROM sales').run().changes;
  return {
    requests,
    items,
    events,
    notifications,
    receipts,
    receiptItems,
    productsRestored,
    soldUnits,
    receivedUnits,
  };
})();

// All cleared tables are empty now, so restart their ids at 1 for a clean slate.
db.prepare(
  `DELETE FROM sqlite_sequence
   WHERE name IN (
     'restock_requests', 'restock_items', 'restock_events',
     'sales', 'sale_items'
   )`
).run();

console.log('Activity data cleared.');
console.log(`  Restock requests:      ${cleared.requests} (was ${countBefore.requests})`);
console.log(`  Restock line items:    ${cleared.items} (was ${countBefore.items})`);
console.log(`  Restock event log:     ${cleared.events} (was ${countBefore.events})`);
console.log(
  `  Restock notifications: ${cleared.notifications} (was ${countBefore.notifications})`
);
console.log(`  Receipts (sales):     ${cleared.receipts} (was ${countBefore.receipts})`);
console.log(
  `  Receipt line items:   ${cleared.receiptItems} (was ${countBefore.receiptItems})`
);
console.log(
  `  Products restored:    ${cleared.productsRestored} (sold back: ${cleared.soldUnits}, restock removed: ${cleared.receivedUnits})`
);
console.log('Kept: users, suppliers, products (stock restored).');
