// Clears activity/history data while keeping accounts, suppliers and products.
// Run with: npm run clear-activity
//
// Removed:
//   - restock requests and their line items
//   - the restock event log (created/accepted/delivered/messages)
//   - restock-related notifications from both inboxes
//   - sales receipts (sales + sale_items)
//
// Kept:
//   - users, store_suppliers, products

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
  const notifications = db
    .prepare(`DELETE FROM notifications WHERE ${restockNotificationFilter}`)
    .run().changes;
  const events = db.prepare('DELETE FROM restock_events').run().changes;
  const items = db.prepare('DELETE FROM restock_items').run().changes;
  const requests = db.prepare('DELETE FROM restock_requests').run().changes;
  // Receipt data: sale_items references sales, so line items go first.
  const receiptItems = db.prepare('DELETE FROM sale_items').run().changes;
  const receipts = db.prepare('DELETE FROM sales').run().changes;
  return { requests, items, events, notifications, receipts, receiptItems };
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
console.log('Kept: users, suppliers, products.');
