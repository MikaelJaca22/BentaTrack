import { useEffect, useState, useCallback } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { SquarePlus, Truck, X, Minus, Search } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import Input from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import SupplierPicker from '../../components/SupplierPicker.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

export default function Restock() {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const ctx = useOutletContext() || {};
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      // limit=200 is the server maximum, so a large catalogue of requests is
      // shown in one page rather than silently truncated at the default 50.
      const res = await client.get('/restock?limit=200');
      setRequests(res.data.requests);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Refreshes requests in the background when returning to this tab.
  useRefreshOnTabActivate(load);

  // Open create flow when arriving from the low-stock alert.
  useEffect(() => {
    if (location.state?.preselect) setCreating(true);
  }, [location.state]);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-on-bg">Create and track restock requests to suppliers.</p>
        <Button icon={SquarePlus} onClick={() => setCreating(true)}>
          New Request
        </Button>
      </div>

      {loading ? (
        <SkeletonList rows={3} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No restock requests yet"
          hint="When stock runs low, create a request to send to a supplier."
        />
      ) : (
        <div className="glass border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="px-4 py-2 font-semibold">Request</th>
                  <th className="px-4 py-2 font-semibold">Supplier</th>
                  <th className="px-4 py-2 font-semibold text-right">Items</th>
                  <th className="hidden px-4 py-2 font-semibold md:table-cell">Created</th>
                  <th className="px-4 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {requests.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => navigate(`/owner/restock/${r.id}`)}
                    className="cursor-pointer transition-colors hover:bg-gray100"
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/owner/restock/${r.id}`);
                        }}
                        className="font-medium text-black hover:!shadow-none"
                      >
                        Request #{r.id}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/owner/restock/${r.id}`);
                        }}
                        className="text-left text-black hover:!shadow-none"
                      >
                        {r.counterpart || '—'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right text-black">{r.itemCount}</td>
                    <td className="hidden px-4 py-3 text-xs text-black whitespace-nowrap md:table-cell">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CreateRequestModal
        open={creating}
        preselect={location.state?.preselect || []}
        onClose={() => {
          setCreating(false);
          // clear route state so it does not reopen
          if (location.state) navigate('/owner/restock', { replace: true });
        }}
        onCreated={() => {
          setCreating(false);
          navigate('/owner/restock', { replace: true });
          load();
          if (ctx.refreshUnread) ctx.refreshUnread();
        }}
      />
    </div>
  );
}

function CreateRequestModal({ open, onClose, onCreated, preselect }) {
  const toast = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [supplierId, setSupplierId] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([]); // {productId, name, quantity}
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        const [s, p] = await Promise.all([
          client.get('/suppliers/linked'),
          client.get('/products'),
        ]);
        setSuppliers(s.data.suppliers);
        const list = p.data.products.filter((x) => x.isActive);
        setProducts(list);
        // Preselect low-stock products if provided.
        const pre = (preselect || [])
          .map((id) => list.find((x) => x.id === id))
          .filter(Boolean)
          .map((x) => ({
            productId: x.id,
            name: x.name,
            imageUrl: x.imageUrl,
            quantity: 1,
          }));
        setLines(pre);
        setSupplierId('');
        setNote('');
      } catch (e) {
        toast.error(extractError(e).message);
      }
    })();
  }, [open, preselect, toast]);

  function addLine(p) {
    if (lines.find((l) => l.productId === p.id)) return;
    setLines((prev) => [
      ...prev,
      { productId: p.id, name: p.name, imageUrl: p.imageUrl, quantity: 1 },
    ]);
  }
  function removeLine(id) {
    setLines((prev) => prev.filter((l) => l.productId !== id));
  }
  function setQty(id, q) {
    setLines((prev) =>
      prev.map((l) =>
        l.productId === id ? { ...l, quantity: Math.max(1, Number(q) || 1) } : l
      )
    );
  }

  async function submit() {
    setErr('');
    if (!supplierId) {
      setErr('Choose a supplier');
      return;
    }
    if (lines.length === 0) {
      setErr('Add at least one product');
      return;
    }
    setBusy(true);
    try {
      const res = await client.post('/restock', {
        supplierId: Number(supplierId),
        note: note || null,
        items: lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity) })),
      });
      toast.success('Request sent');
      onCreated();
    } catch (e) {
      setErr(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  const noSuppliers = suppliers.length === 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Restock Request"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || noSuppliers}>
            {busy ? 'Sending…' : 'Send Request'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {noSuppliers ? (
          <div className="glass-field border rounded-xl p-4 text-sm text-black">
            No suppliers linked yet. Link a supplier first from the{' '}
            <span className="font-medium text-black">Suppliers</span> screen.
          </div>
        ) : (
          <div>
            <label className="block mb-1.5 text-sm font-medium text-black">Supplier</label>
            <SupplierPicker suppliers={suppliers} value={supplierId} onChange={setSupplierId} />
          </div>
        )}

        <ProductPicker products={products} lines={lines} onAdd={addLine} />

        {lines.length > 0 && (
          <div>
            <p className="text-xs font-medium text-black mb-2">Items</p>
            <div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[360px] text-sm">
                  <thead>
                    <tr className="border-b border-gray200 text-left text-xs text-black">
                      <th className="px-3 py-2 font-semibold">Product</th>
                      <th className="px-3 py-2 font-semibold text-center">Qty</th>
                      <th className="px-3 py-2">
                        <span className="sr-only">Remove</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray200">
                    {lines.map((l) => (
                      <tr key={l.productId} className="hover:bg-white/40">
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <ProductImage
                              src={l.imageUrl}
                              alt={l.name}
                              className="w-9 h-9 shrink-0"
                              iconSize={14}
                            />
                            <span className="text-sm text-black break-words">{l.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => setQty(l.productId, l.quantity - 1)}
                              className="p-2 rounded-lg border border-gray300 touch-target"
                              aria-label={`Decrease ${l.name}`}
                            >
                              <Minus size={14} strokeWidth={1.5}  color="#DC2626" />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={l.quantity}
                              onChange={(e) => setQty(l.productId, e.target.value)}
                              aria-label={`Quantity for ${l.name}`}
                              className="glass-field w-14 text-center py-1.5 rounded-lg border text-sm"
                            />
                            <button
                              onClick={() => setQty(l.productId, l.quantity + 1)}
                              className="p-2 rounded-lg border border-gray300 touch-target"
                              aria-label={`Increase ${l.name}`}
                            >
                              <SquarePlus size={14} strokeWidth={1.5}  color="#16A34A" />
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            onClick={() => removeLine(l.productId)}
                            className="p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                            aria-label={`Remove ${l.name}`}
                          >
                            <X size={16} strokeWidth={1.5}  color="#475569" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <Input
          label="Note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. needed before weekend"
        />

        {err ? <p className="text-xs font-medium text-black">{err}</p> : null}
      </div>
    </Modal>
  );
}

function categoryOf(product) {
  return product?.category?.trim() || 'Uncategorized';
}

function ProductPicker({ products, lines, onAdd }) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const categories = [...new Set(products.map(categoryOf))].sort((a, b) => {
    if (a === 'Uncategorized') return 1;
    if (b === 'Uncategorized') return -1;
    return a.localeCompare(b);
  });
  const activeCategory = categories.includes(category) ? category : '';
  const shown = products.filter(
    (p) =>
      !lines.find((l) => l.productId === p.id) &&
      (!activeCategory || categoryOf(p) === activeCategory) &&
      (p.name.toLowerCase().includes(q.toLowerCase()) ||
        (p.productCode || '').toLowerCase().includes(q.toLowerCase()))
  );
  return (
    <div>
      <label className="block mb-1.5 text-sm font-medium text-black">Add products</label>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <select
          aria-label="Filter products by category"
          value={activeCategory}
          onChange={(e) => setCategory(e.target.value)}
          className="glass-field w-full rounded-xl border px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="relative">
          <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-black"  color="#2563EB" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search product"
            className="glass-field w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm placeholder:text-black placeholder:opacity-100 focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
      </div>
      <div className="mt-2">
        {(q || activeCategory) && shown.length === 0 ? (
          <p className="px-3 py-2 text-xs text-black">No matching products.</p>
        ) : shown.length === 0 ? null : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="px-3 py-2 font-semibold">Product</th>
                  <th className="px-3 py-2 font-semibold text-right">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {shown.map((p) => (
                  <tr key={p.id} className="cursor-pointer hover:bg-white/40" onClick={() => onAdd(p)}>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => onAdd(p)}
                        className="flex items-center gap-2 min-w-0 text-left"
                        aria-label={`Add ${p.name}`}
                      >
                        <ProductImage
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-9 h-9 shrink-0"
                          iconSize={14}
                        />
                        <span className="text-sm text-black break-words">{p.name}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-black whitespace-nowrap">
                      {p.stockQty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
