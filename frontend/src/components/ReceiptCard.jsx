import { formatMoney, formatDateTime, SYSTEM_TITLE } from '../config.js';

// Paper-style receipt shared by the Receipt page and the post-sale popup.
export default function ReceiptCard({ data, className = '' }) {
  return (
    <div
      className={`bg-white border border-gray200 p-4 max-w-[320px] mx-auto font-mono text-[12px] leading-snug text-black ${className}`}
    >
      <div className="text-center border-b border-dashed border-gray400 pb-3">
        <p className="text-sm font-bold tracking-widest text-black uppercase">BentaTrack</p>
        <p className="text-[10px] text-black">{SYSTEM_TITLE}</p>
      </div>
      <table className="w-full">
        <tbody>
          <tr>
            <td className="py-1 text-black">Store</td>
            <td className="py-1 text-right text-black">{data.store.name}</td>
          </tr>
          <tr>
            <td className="py-1 text-black">Receipt</td>
            <td className="py-1 text-right text-black">{data.sale.receiptNo}</td>
          </tr>
          <tr>
            <td className="py-1 text-black">Date</td>
            <td className="py-1 text-right text-black">{formatDateTime(data.sale.createdAt)}</td>
          </tr>
        </tbody>
      </table>
      <table className="w-full border-t border-b border-dashed border-gray400">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wide text-black">
            <th className="py-2 font-semibold">Item</th>
            <th className="py-2 font-semibold text-right">Qty</th>
            <th className="py-2 font-semibold text-right">Unit price</th>
            <th className="py-2 font-semibold text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((i) => (
            <tr key={i.id}>
              <td className="py-1.5 text-black">{i.name}</td>
              <td className="py-1.5 text-right text-black">{i.quantity}</td>
              <td className="py-1.5 text-right text-black">{formatMoney(i.unitPrice)}</td>
              <td className="py-1.5 text-right text-black">{formatMoney(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full">
        <tbody>
          <tr>
            <td className="py-1 text-sm font-bold text-black">Total</td>
            <td className="py-1 text-right text-sm font-bold text-black">
              {formatMoney(data.sale.total)}
            </td>
          </tr>
          <tr>
            <td className="py-1 text-black">Tendered</td>
            <td className="py-1 text-right text-black">{formatMoney(data.sale.amountTendered)}</td>
          </tr>
          <tr>
            <td className="py-1 text-black">Change</td>
            <td className="py-1 text-right text-black">{formatMoney(data.sale.changeDue)}</td>
          </tr>
          <tr>
            <td className="py-1 text-black">Payment</td>
            <td className="py-1 text-right text-black">{data.sale.paymentMethod}</td>
          </tr>
        </tbody>
      </table>
      <p className="text-center text-[11px] text-black mt-3 pt-3 border-t border-dashed border-gray400">
        *** Thank you! ***
      </p>
    </div>
  );
}
