import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MonitorDown, Share } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatMoney, formatDateTime, SYSTEM_TITLE } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import Skeleton from '../../components/Skeleton.jsx';

function receiptText(data) {
  const lines = [
    SYSTEM_TITLE,
    `Store: ${data.store.name}`,
    `Receipt: ${data.sale.receiptNo}`,
    `Date: ${formatDateTime(data.sale.createdAt)}`,
    '----------------------------',
    ...data.items.map(
      (i) => `${i.quantity} x ${i.name} @ ${formatMoney(i.unitPrice)} = ${formatMoney(i.lineTotal)}`
    ),
    '----------------------------',
    `Total: ${formatMoney(data.sale.total)}`,
    `Tendered: ${formatMoney(data.sale.amountTendered)}`,
    `Change: ${formatMoney(data.sale.changeDue)}`,
    `Payment: ${data.sale.paymentMethod}`,
    '',
    'Thank you!',
  ];
  return lines.join('\n');
}

export default function Receipt() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    client
      .get(`/sales/${id}`)
      .then((res) => setData(res.data))
      .catch((e) => toast.error(extractError(e).message))
      .finally(() => setLoading(false));
  }, [id, toast]);

  async function share() {
    const text = receiptText(data);
    if (navigator.share) {
      try {
        await navigator.share({ title: data.sale.receiptNo, text });
      } catch {
        /* user cancelled */
      }
    } else {
      copy();
      toast.info('Sharing not supported; copied instead');
    }
  }

  // Fallback for browsers without the Share API (see share() above).
  function copy() {
    navigator.clipboard
      .writeText(receiptText(data))
      .then(() => toast.success('Copied as text'))
      .catch(() => toast.error('Could not copy'));
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center gap-2">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 touch-target"
          aria-label="Back"
        >
          <ArrowLeft size={18} strokeWidth={1.5}  color="#475569" />
        </button>
        <span
          className="text-sm font-medium text-on-bg"
          style={{ textShadow: '2px 2px 4px rgba(107, 114, 128, 0.55)' }}
        >
          Receipt
        </span>
      </div>

      <div className="no-print flex flex-wrap gap-2">
        <Button variant="secondary" icon={MonitorDown} onClick={() => window.print()}>
          Print
        </Button>
        <Button variant="secondary" icon={Share} onClick={share}>
          Share
        </Button>
      </div>

      <div className="print-area print-center bg-white border border-gray200 p-4 max-w-[320px] mx-auto font-mono text-[12px] leading-snug text-black">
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
    </div>
  );
}

