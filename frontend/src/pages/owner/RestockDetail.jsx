import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowLeft, Check, AlertTriangle, RefreshCw } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import Input from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import SupplierPicker from '../../components/SupplierPicker.jsx';
import Skeleton from '../../components/Skeleton.jsx';

export default function RestockDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const ctx = useOutletContext() || {};
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState(null); // 'verify' | 'discrepancy'
  const [received, setReceived] = useState({}); // itemId -> qty
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  // resend
  const [resendOpen, setResendOpen] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [resendSupplier, setResendSupplier] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    client
      .get(`/restock/${id}`)
      .then((res) => setData(res.data))
      .catch((e) => toast.error(extractError(e).message))
      .finally(() => setLoading(false));
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  function openMode(m) {
    setMode(m);
    setNote('');
    // Default received to delivered quantities.
    const init = {};
    data.items.forEach((it) => {
      init[it.id] = it.quantityDelivered ?? it.quantityRequested;
    });
    setReceived(init);
  }

  async function submitVerify() {
    setBusy(true);
    try {
      await client.post(`/restock/${id}/verify`, {
        items: data.items.map((it) => ({
          itemId: it.id,
          quantityReceived: Number(received[it.id] || 0),
        })),
      });
      toast.success('Delivery verified, inventory updated');
      setMode(null);
      load();
      if (ctx.refreshUnread) ctx.refreshUnread();
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitDiscrepancy() {
    if (!note.trim()) {
      toast.error('A note is required');
      return;
    }
    setBusy(true);
    try {
      await client.post(`/restock/${id}/discrepancy`, {
        items: data.items.map((it) => ({
          itemId: it.id,
          quantityReceived: Number(received[it.id] || 0),
        })),
        note,
      });
      toast.success('Discrepancy reported');
      setMode(null);
      load();
      if (ctx.refreshUnread) ctx.refreshUnread();
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function openResend() {
    const res = await client.get('/suppliers/linked');
    setSuppliers(res.data.suppliers);
    setResendSupplier('');
    setResendOpen(true);
  }

  async function submitResend() {
    if (!resendSupplier) {
      toast.error('Choose a supplier');
      return;
    }
    setBusy(true);
    try {
      const res = await client.post(`/restock/${id}/resend`, {
        supplierId: Number(resendSupplier),
      });
      toast.success('Request resent');
      navigate(`/owner/restock/${res.data.id}`, { replace: true });
      setTimeout(load, 0);
      setResendOpen(false);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!data) return null;

  const canVerify = data.status === 'delivered';
  const canResend = data.status === 'declined';

  const detailRows = [
    ['Store Owner', data.storeOwner.name],
    ['Supplier', data.supplier.name],
    ['Created', formatDateTime(data.createdAt)],
    ...(data.acceptedAt ? [['Accepted', formatDateTime(data.acceptedAt)]] : []),
    ...(data.note ? [['Note', data.note]] : []),
    ...(data.declineReason ? [['Declined reason', data.declineReason]] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 no-print">
        <button
          onClick={() => navigate('/owner/restock')}
          className="p-2 rounded-lg hover:bg-gray100 touch-target"
          aria-label="Back"
        >
          <ArrowLeft size={18} strokeWidth={1.5} />
        </button>
        <h2 className="text-base font-semibold text-black">Request #{data.id}</h2>
        <Badge status={data.status} />
      </div>

      <div className="glass border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="border-b border-gray200 text-left text-xs text-black">
                <th className="px-4 py-2 font-semibold whitespace-nowrap">Field</th>
                <th className="px-4 py-2 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray200">
              {detailRows.map(([label, value]) => (
                <tr key={label} className="hover:bg-white/40">
                  <td className="px-4 py-2 font-medium text-black whitespace-nowrap">{label}</td>
                  <td className="px-4 py-2 text-black">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-gray200 text-left text-xs text-black">
                <th className="px-4 py-2 font-semibold">Items</th>
                <th className="px-4 py-2 font-semibold text-right">Requested</th>
                <th className="px-4 py-2 font-semibold text-right">Delivered</th>
                <th className="px-4 py-2 font-semibold text-right">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray200">
              {data.items.map((it) => (
                <tr key={it.id} className="hover:bg-white/40">
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductImage
                        src={it.imageUrl}
                        alt={it.name}
                        className="w-10 h-10 shrink-0"
                        iconSize={16}
                      />
                      <p className="font-medium text-black break-words">{it.name}</p>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right text-black">{it.quantityRequested}</td>
                  <td className="px-4 py-2 text-right text-black">{it.quantityDelivered ?? '—'}</td>
                  <td className="px-4 py-2 text-right text-black">{it.quantityReceived ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Store verifies delivery? actions */}
      {canVerify ? (
        <div className="glass border-2 border-primary rounded-xl p-4 no-print">
          <p className="text-sm font-semibold text-black mb-1">Store verifies delivery?</p>
          <p className="text-xs text-black mb-3">
            Enter quantity received per item. If every item matches delivered, confirm to complete
            and update inventory. Otherwise report a discrepancy.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button icon={Check} onClick={() => openMode('verify')}>
              Verify &amp; Confirm
            </Button>
            <Button variant="secondary" icon={AlertTriangle} onClick={() => openMode('discrepancy')}>
              Report Discrepancy
            </Button>
          </div>
        </div>
      ) : null}

      {canResend ? (
        <div className="no-print">
          <Button variant="secondary" icon={RefreshCw} onClick={openResend}>
            Resend to another supplier
          </Button>
        </div>
      ) : null}

      {/* Event timeline */}
      <div className="glass border rounded-xl overflow-hidden">
        <p className="px-4 pt-3 text-xs font-medium text-black">History</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-gray200 text-left text-xs text-black">
                <th className="px-4 py-2 font-semibold">Date</th>
                <th className="px-4 py-2 font-semibold">Actor</th>
                <th className="px-4 py-2 font-semibold">Event</th>
                <th className="px-4 py-2 font-semibold">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray200">
              {data.events.map((e) => (
                <tr key={e.id} className="hover:bg-white/40">
                  <td className="px-4 py-2.5 text-xs text-black whitespace-nowrap">
                    {formatDateTime(e.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 text-black">{e.actorName}</td>
                  <td className="px-4 py-2.5 font-medium text-black">{e.eventType}</td>
                  <td className="px-4 py-2.5 text-xs text-black">{e.message || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verify / Discrepancy modal */}
      <Modal
        open={!!mode}
        onClose={() => setMode(null)}
        title={mode === 'verify' ? 'Verify received quantities' : 'Report discrepancy'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setMode(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              onClick={mode === 'verify' ? submitVerify : submitDiscrepancy}
              disabled={busy}
            >
              {busy ? 'Working…' : mode === 'verify' ? 'Confirm' : 'Report'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {data.items.map((it) => (
            <div key={it.id} className="flex items-center gap-3">
              <ProductImage
                src={it.imageUrl}
                alt={it.name}
                className="w-9 h-9 shrink-0"
                iconSize={14}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-black break-words">{it.name}</p>
                <p className="text-xs text-black">
                  Delivered: {it.quantityDelivered ?? it.quantityRequested}
                </p>
              </div>
              <input
                type="number"
                min="0"
                value={received[it.id] ?? 0}
                onChange={(e) =>
                  setReceived((prev) => ({ ...prev, [it.id]: Number(e.target.value) }))
                }
                className="glass-field w-20 px-3 py-2 rounded-xl border text-sm text-center focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          ))}
          {mode === 'discrepancy' ? (
            <Input
              label="Note (required)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Describe the problem with this delivery"
            />
          ) : null}
        </div>
      </Modal>

      {/* Resend modal */}
      <Modal
        open={resendOpen}
        onClose={() => setResendOpen(false)}
        title="Resend to another supplier"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResendOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={submitResend} disabled={busy}>
              {busy ? 'Resending…' : 'Resend'}
            </Button>
          </>
        }
      >
        <p className="block mb-1.5 text-sm font-medium text-black">Supplier</p>
        <SupplierPicker suppliers={suppliers} value={resendSupplier} onChange={setResendSupplier} />
      </Modal>
    </div>
  );
}

