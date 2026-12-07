import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, X, Truck, AlertTriangle } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import Input from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import Skeleton from '../../components/Skeleton.jsx';

export default function RequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [declineOpen, setDeclineOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [delivered, setDelivered] = useState({});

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

  async function accept() {
    setBusy(true);
    try {
      await client.post(`/restock/${id}/accept`);
      toast.success('Request accepted');
      load();
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function decline() {
    if (!reason.trim()) {
      toast.error('A reason is required');
      return;
    }
    setBusy(true);
    try {
      await client.post(`/restock/${id}/decline`, { reason });
      toast.success('Request declined');
      setDeclineOpen(false);
      load();
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  function openDeliver() {
    const init = {};
    data.items.forEach((it) => {
      init[it.id] = it.quantityDelivered ?? it.quantityRequested;
    });
    setDelivered(init);
    setDeliverOpen(true);
  }

  async function submitDeliver() {
    setBusy(true);
    try {
      await client.post(`/restock/${id}/deliver`, {
        items: data.items.map((it) => ({
          itemId: it.id,
          quantityDelivered: Number(delivered[it.id] || 0),
        })),
      });
      toast.success('Marked as delivered');
      setDeliverOpen(false);
      load();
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

  const canAct = data.status === 'pending';
  const canDeliver = data.status === 'accepted' || data.status === 'discrepancy';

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
          onClick={() => navigate('/supplier/requests')}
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

      {data.status === 'discrepancy' ? (
        <div className="glass border-2 border-primary rounded-xl p-4">
          <div className="flex items-center gap-2 text-black">
            <AlertTriangle size={16} strokeWidth={1.5} />
            <p className="text-sm font-semibold">Output: report discrepancy</p>
          </div>
          <p className="mt-1 text-xs text-black">
            The store reported a discrepancy. Review the received quantities below and re-deliver.
          </p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[360px] text-xs">
              <thead>
                <tr className="border-b border-gray200 text-left text-black">
                  <th className="py-2 pr-3 font-semibold">Product</th>
                  <th className="py-2 pr-3 font-semibold text-right">Delivered</th>
                  <th className="py-2 font-semibold text-right">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {data.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-2 pr-3 text-black">{it.name}</td>
                    <td className="py-2 pr-3 text-right text-black">{it.quantityDelivered ?? '—'}</td>
                    <td className="py-2 text-right text-black">{it.quantityReceived ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Can fulfil? */}
      {canAct ? (
        <div className="glass border-2 border-primary rounded-xl p-4 no-print">
          <p className="text-sm font-semibold text-black mb-3">Can fulfil this request?</p>
          <div className="flex flex-wrap gap-2">
            <Button icon={Check} onClick={accept} disabled={busy}>
              Accept
            </Button>
            <Button variant="secondary" icon={X} onClick={() => setDeclineOpen(true)} disabled={busy}>
              Decline with reason
            </Button>
          </div>
        </div>
      ) : null}

      {canDeliver ? (
        <div className="no-print">
          <div className="flex flex-wrap gap-2">
            <Button icon={Truck} onClick={openDeliver} disabled={busy}>
              Accept, prepare and deliver goods
            </Button>
          </div>
        </div>
      ) : null}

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

      {/* Decline modal */}
      <Modal
        open={declineOpen}
        onClose={() => setDeclineOpen(false)}
        title="Decline request"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeclineOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="secondary" icon={X} onClick={decline} disabled={busy}>
              {busy ? 'Declining…' : 'Decline'}
            </Button>
          </>
        }
      >
        <Input
          label="Reason (required)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Why you cannot fulfil this request"
        />
      </Modal>

      {/* Deliver modal */}
      <Modal
        open={deliverOpen}
        onClose={() => setDeliverOpen(false)}
        title="Enter delivered quantities"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeliverOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button icon={Truck} onClick={submitDeliver} disabled={busy}>
              {busy ? 'Saving…' : 'Mark Delivered'}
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
                <p className="text-xs text-black">Requested: {it.quantityRequested}</p>
              </div>
              <input
                type="number"
                min="0"
                value={delivered[it.id] ?? 0}
                onChange={(e) =>
                  setDelivered((prev) => ({ ...prev, [it.id]: Number(e.target.value) }))
                }
                className="glass-field w-20 px-3 py-2 rounded-xl border text-sm text-center focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

