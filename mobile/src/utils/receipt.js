import * as Print from 'expo-print';
import { formatMoney, formatDateTime, SYSTEM_TITLE } from '../config.js';

// Printable HTML receipt (expo-print) used by the Receipt screen and the
// post-sale receipt popup.
export function receiptHtml(data) {
  const rows = data.items
    .map(
      (i) => `<tr><td>${i.quantity} × ${i.name}</td><td style="text-align:right">${formatMoney(
        i.lineTotal
      )}</td></tr>`
    )
    .join('');
  return `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>html,body{height:100%}body{font-family:'Courier New',Courier,monospace;color:#0A0A0A;padding:24px;margin:0}.wrap{max-width:320px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box}
  h1{font-size:15px;margin:0;text-align:center;letter-spacing:2px;text-transform:uppercase} .muted{color:#737373;font-size:10px;text-align:center}
  table{width:100%;border-collapse:collapse;margin-top:16px}
  td{padding:2px 0;font-size:12px}
  .tot{font-weight:bold;font-size:14px} hr{border:none;border-top:1px dashed #999;margin:12px 0}</style></head>
  <body>
    <div class="wrap">
    <h1>BentaTrack</h1>
    <div class="muted">${SYSTEM_TITLE}</div>
    <hr/>
    <div>Store: ${data.store.name}</div>
    <div>Receipt: ${data.sale.receiptNo}</div>
    <div>Date: ${formatDateTime(data.sale.createdAt)}</div>
    <table>${rows}</table>
    <hr/>
    <table>
      <tr class="tot"><td>Total</td><td style="text-align:right">${formatMoney(data.sale.total)}</td></tr>
      <tr><td>Tendered</td><td style="text-align:right">${formatMoney(data.sale.amountTendered)}</td></tr>
      <tr><td>Change</td><td style="text-align:right">${formatMoney(data.sale.changeDue)}</td></tr>
      <tr><td>Payment</td><td style="text-align:right">${data.sale.paymentMethod}</td></tr>
    </table>
    <p class="muted">*** Thank you! ***</p>
    </div>
  </body></html>`;
}

export async function printReceipt(data) {
  await Print.printAsync({ html: receiptHtml(data) });
}
