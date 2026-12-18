import { useEffect, useMemo, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Search, SquarePen, SquarePlus, Trash, Trash2, SlidersHorizontal, AlertTriangle, ArchiveRestore, ImagePlus, X } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatMoney, formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import Input from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

// Alternative views over the same stock list: filter by stock status and
// sort by name, stock level, category, or stock value.
const STOCK_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'low', label: 'Low stock' },
  { id: 'out', label: 'Out of stock' },
  { id: 'inactive', label: 'Archive' },
];

const SORT_OPTIONS = [
  { id: 'name', label: 'Name A–Z' },
  { id: 'stockAsc', label: 'Stock: low first' },
  { id: 'stockDesc', label: 'Stock: high first' },
  { id: 'category', label: 'Category A–Z' },
  { id: 'valueDesc', label: 'Stock value: high first' },
];

function stockStatus(p) {
  if (!p.isActive) return 'Archived';
  if (p.stockQty <= 0) return 'Out of stock';
  if (p.isLow) return 'Low stock';
  return 'Active';
}

const empty = {
  name: '',
  category: '',
  unit: 'pc',
  price: '',
  cost: '',
  stockQty: '',
  reorderLevel: '',
  imageUrl: '',
};

// Mirrors the backend upload limits.
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function Products() {
  const toast = useToast();
  const ctx = useOutletContext() || {};
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [sortMode, setSortMode] = useState('name');

  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [form, setForm] = useState(empty);
  const [formErr, setFormErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageErr, setImageErr] = useState('');

  const [adjust, setAdjust] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ quantity: '', reason: '' });

  const [archive, setArchive] = useState(null); // product pending archive
  const [archiveReason, setArchiveReason] = useState('');
  const [archiveErr, setArchiveErr] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null); // product pending permanent delete
  const [deleteErr, setDeleteErr] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await client.get(`/products${q}`);
      setProducts(res.data.products);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  // Refreshes stock levels in the background when returning to this tab.
  useRefreshOnTabActivate(load);

  const summary = useMemo(
    () => ({
      total: products.length,
      low: products.filter((p) => p.isActive && p.isLow).length,
      out: products.filter((p) => p.isActive && p.stockQty <= 0).length,
      inactive: products.filter((p) => !p.isActive).length,
      totalValue: products.reduce((s, p) => s + p.cost * p.stockQty, 0),
    }),
    [products]
  );

  const filterCounts = { all: summary.total, low: summary.low, out: summary.out, inactive: summary.inactive };

  const visible = useMemo(() => {
    const list = products.filter((p) =>
      stockFilter === 'low'
        ? p.isActive && p.isLow
        : stockFilter === 'out'
          ? p.isActive && p.stockQty <= 0
          : stockFilter === 'inactive'
            ? !p.isActive
            : true
    );
    const byName = (a, b) => a.name.localeCompare(b.name);
    const sorted = [...list];
    if (sortMode === 'stockAsc') sorted.sort((a, b) => a.stockQty - b.stockQty || byName(a, b));
    else if (sortMode === 'stockDesc') sorted.sort((a, b) => b.stockQty - a.stockQty || byName(a, b));
    else if (sortMode === 'category')
      sorted.sort((a, b) => (a.category || '').localeCompare(b.category || '') || byName(a, b));
    else if (sortMode === 'valueDesc')
      sorted.sort((a, b) => b.cost * b.stockQty - a.cost * a.stockQty || byName(a, b));
    else sorted.sort(byName);
    return sorted;
  }, [products, stockFilter, sortMode]);

  // Local file previews use object URLs; release them when replaced or closed.
  useEffect(() => {
    if (!imagePreview || !imagePreview.startsWith('blob:')) return undefined;
    return () => URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  function resetImageState(url = null) {
    setImageFile(null);
    setImagePreview(url);
    setImageErr('');
  }

  function closeEditor() {
    resetImageState();
    setEditing(null);
  }

  function openNew() {
    setForm(empty);
    setFormErr({});
    resetImageState();
    setEditing('new');
  }
  function openEdit(p) {
    setForm({
      name: p.name,
      category: p.category || '',
      unit: p.unit || 'pc',
      price: String(p.price),
      cost: String(p.cost),
      stockQty: String(p.stockQty),
      reorderLevel: String(p.reorderLevel),
      imageUrl: p.imageUrl || '',
    });
    setFormErr({});
    resetImageState(p.imageUrl || null);
    setEditing(p);
  }

  function pickImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageErr('Use a PNG, JPEG or WebP image');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageErr('Image must be 5 MB or smaller');
      return;
    }
    setImageErr('');
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function removeImage() {
    setImageFile(null);
    setImagePreview(null);
    setImageErr('');
    setForm((f) => ({ ...f, imageUrl: '' }));
  }

  function validateForm() {
    const fe = {};
    if (!form.name.trim()) fe.name = 'Name is required';
    if (form.price === '' || Number(form.price) < 0) fe.price = 'Enter a valid price';
    if (form.cost !== '' && Number(form.cost) < 0) fe.cost = 'Cost cannot be negative';
    if (form.stockQty !== '' && Number(form.stockQty) < 0) fe.stockQty = 'Stock cannot be negative';
    if (form.reorderLevel !== '' && Number(form.reorderLevel) < 0)
      fe.reorderLevel = 'Reorder level cannot be negative';
    setFormErr(fe);
    return Object.keys(fe).length === 0;
  }

  async function save() {
    if (!validateForm()) return;
    setBusy(true);
    try {
      // Upload the picked file first; the returned media URL is stored on the
      // product. Without a new file the existing image (or its removal) wins.
      let imageUrl = form.imageUrl || null;
      if (imageFile) {
        const upload = await client.post('/products/image', imageFile, {
          headers: { 'Content-Type': imageFile.type },
        });
        imageUrl = upload.data.imageUrl;
      }
      const payload = {
        name: form.name.trim(),
        category: form.category || null,
        unit: form.unit || 'pc',
        price: Number(form.price),
        cost: form.cost === '' ? 0 : Number(form.cost),
        stockQty: form.stockQty === '' ? 0 : Number(form.stockQty),
        reorderLevel: form.reorderLevel === '' ? 0 : Number(form.reorderLevel),
        imageUrl,
      };
      if (editing === 'new') {
        await client.post('/products', payload);
        toast.success('Product added');
      } else {
        await client.put(`/products/${editing.id}`, payload);
        toast.success('Product updated');
      }
      closeEditor();
      await load();
      if (ctx.refreshUnread) ctx.refreshUnread();
    } catch (e) {
      const { message } = extractError(e);
      setFormErr({ form: message });
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  function openArchive(p) {
    setArchive(p);
    setArchiveReason('');
    setArchiveErr('');
  }

  // Archive instead of permanently deleting: the product leaves the active
  // catalogue with the reason recorded, and can be restored from Archive.
  async function doArchive() {
    const reason = archiveReason.trim();
    if (!reason) {
      setArchiveErr('A reason is required — for example damage or expiration.');
      return;
    }
    setBusy(true);
    try {
      await client.delete(`/products/${archive.id}`, { data: { reason } });
      toast.success('Product moved to archive');
      setArchive(null);
      setArchiveReason('');
      setArchiveErr('');
      await load();
    } catch (e) {
      const { message } = extractError(e);
      setArchiveErr(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function restoreProduct(p) {
    try {
      await client.post(`/products/${p.id}/restore`);
      toast.success('Product restored from archive');
      await load();
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  function openDelete(p) {
    setDeleteTarget(p);
    setDeleteErr('');
  }

  // Irreversible: removes the product row, but sale/restock snapshots keep
  // the product name on old receipts and reports.
  async function doDelete() {
    setDeleteBusy(true);
    try {
      await client.delete(`/products/${deleteTarget.id}/permanent`);
      toast.success('Product permanently deleted');
      setDeleteTarget(null);
      setDeleteErr('');
      await load();
      if (ctx.refreshUnread) ctx.refreshUnread();
    } catch (e) {
      const { message } = extractError(e);
      setDeleteErr(message);
      toast.error(message);
    } finally {
      setDeleteBusy(false);
    }
  }

  function openAdjust(p) {
    setAdjust(p);
    setAdjustForm({ quantity: '', reason: '' });
  }
  async function saveAdjust() {
    if (adjustForm.quantity === '' || Number(adjustForm.quantity) === 0) return;
    if (!adjustForm.reason.trim()) {
      toast.error('A reason is required');
      return;
    }
    try {
      await client.patch(`/products/${adjust.id}/stock`, {
        quantity: Number(adjustForm.quantity),
        reason: adjustForm.reason,
      });
      toast.success('Stock adjusted');
      setAdjust(null);
      await load();
      if (ctx.refreshUnread) ctx.refreshUnread();
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  return (
    <div className="space-y-4 stock-page">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-black"  color="#2563EB" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products"
            className="glass-field w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm placeholder:text-black placeholder:opacity-100 focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
        <Button icon={SquarePlus} onClick={openNew} className="shrink-0 whitespace-nowrap">
          Add New Product
        </Button>
      </div>

      {loading ? (
        <SkeletonList rows={4} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={SquarePlus}
          title={search.trim() ? 'No matching products' : 'No products yet'}
          hint={
            search.trim()
              ? 'Try a different name or product code.'
              : 'Add your first product to start selling and tracking stock.'
          }
          action={!search.trim() ? <Button onClick={openNew}>Add Product</Button> : null}
        />
      ) : (
        <>
          {/* Stock view options: filter by status, sort order */}
          <div className="flex flex-wrap items-center gap-2">
            {STOCK_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStockFilter(f.id)}
                aria-pressed={stockFilter === f.id}
                className={`px-3 py-1.5 rounded-xl border text-xs font-medium ${
                  stockFilter === f.id
                    ? 'glass-strong text-black border-black'
                    : 'glass-field text-black border-gray300'
                }`}
              >
                {f.label} ({filterCounts[f.id]})
              </button>
            ))}
            <label className="ml-auto flex items-center gap-2 text-xs font-medium text-on-bg">
              Sort
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value)}
                aria-label="Sort stock table"
                className="glass-field rounded-xl border px-2.5 py-1.5 text-xs text-black focus:outline-none focus:ring-2 focus:ring-black"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="text-sm text-on-bg">
            {summary.total} products · {summary.low} low · {summary.out} out of stock · stock
            value {formatMoney(summary.totalValue)}
          </p>

          {visible.length === 0 ? (
            <EmptyState
              icon={SlidersHorizontal}
              title="No products in this view"
              hint="Try another filter option above."
              action={
                <Button variant="secondary" onClick={() => setStockFilter('all')}>
                  Show all
                </Button>
              }
            />
          ) : (
            <div className="glass border rounded-xl overflow-hidden">
              <div className="overflow-x-hidden">
                <table className="w-full table-fixed text-sm">
                  {/* Fixed column widths (Product takes the rest) so the
                      table always fits its card — no horizontal scrolling.
                      Columns appear at the same breakpoints as their cells;
                      below lg, Cost folds under Price and Reorder under
                      Stock, and below md those values fold into the
                      product cell instead (see below). */}
                  <colgroup>
                    <col />
                    <col className="hidden w-[92px] md:table-column" />
                    <col className="hidden w-[84px] md:table-column lg:w-[104px]" />
                    <col className="hidden w-[84px] lg:table-column lg:w-[104px]" />
                    <col className="w-[54px] md:w-[64px]" />
                    <col className="hidden w-[62px] lg:table-column" />
                    <col className="hidden w-[104px] md:table-column lg:w-[124px]" />
                    <col className="hidden w-[84px] lg:table-column" />
                    <col className="w-[132px] lg:w-[172px]" />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-gray200 text-left text-xs text-black">
                      <th className="px-3 py-2 font-semibold">Product</th>
                      <th className="hidden px-3 py-2 font-semibold md:table-cell">Category</th>
                      <th className="hidden px-3 py-2 font-semibold text-right md:table-cell">Price</th>
                      <th className="hidden px-3 py-2 font-semibold text-right lg:table-cell">Cost</th>
                      <th className="px-3 py-2 font-semibold text-right">Stock</th>
                      <th className="hidden px-3 py-2 font-semibold text-right lg:table-cell">Reorder</th>
                      <th className="hidden px-3 py-2 font-semibold text-right md:table-cell">Stock value</th>
                      <th className="hidden px-3 py-2 font-semibold lg:table-cell">Status</th>
                      <th className="px-3 py-2">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray200">
                    {visible.map((p) => (
                      <tr key={p.id} className={`hover:bg-white/40 ${p.isActive ? '' : 'opacity-60'}`}>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2 min-w-0 sm:gap-3">
                            <ProductImage
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-8 h-8 shrink-0 sm:w-10 sm:h-10"
                              iconSize={16}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-black [overflow-wrap:anywhere]">{p.name}</p>
                                {p.isLow && p.isActive ? (
                                  <Badge status="low">
                                    <AlertTriangle size={12} strokeWidth={1.5}  color="#D97706" /> Low
                                  </Badge>
                                ) : null}
                                {!p.isActive ? <Badge status="declined">Archived</Badge> : null}
                              </div>
                              {p.productCode ? (
                                <p className="text-xs text-black">{p.productCode}</p>
                              ) : null}
                              {/* Below md the Category/Price/Cost/Reorder/Stock
                                  value columns are hidden so the table fits the
                                  screen with no horizontal scrolling; their
                                  values are folded into this line instead. */}
                              <p className="text-xs text-black md:hidden">
                                {formatMoney(p.price)} each · {p.category || '—'} · Reorder{' '}
                                {p.reorderLevel} · Cost {formatMoney(p.cost)} · Value{' '}
                                {formatMoney(p.cost * p.stockQty)}
                              </p>
                              {!p.isActive ? (
                                <p className="text-xs text-black">
                                  Archived
                                  {p.archivedAt ? ` ${formatDateTime(p.archivedAt)}` : ''}
                                  {p.archiveReason ? ` · ${p.archiveReason}` : ''}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-3 py-2 text-xs text-black md:table-cell">
                          {p.category || '—'}
                        </td>
                        <td className="hidden px-3 py-2 text-right text-black md:table-cell">
                          {formatMoney(p.price)}
                          <span className="block text-xs lg:hidden">Cost {formatMoney(p.cost)}</span>
                        </td>
                        <td className="hidden px-3 py-2 text-right text-black lg:table-cell">
                          {formatMoney(p.cost)}
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-black">
                          {p.stockQty} <span className="text-xs font-normal">{p.unit}</span>
                          <span className="hidden text-xs font-normal md:block lg:hidden">
                            Reorder {p.reorderLevel}
                          </span>
                        </td>
                        <td className="hidden px-3 py-2 text-right text-black lg:table-cell">{p.reorderLevel}</td>
                        <td className="hidden px-3 py-2 text-right text-black md:table-cell">
                          {formatMoney(p.cost * p.stockQty)}
                        </td>
                        <td className="hidden px-3 py-2 text-xs text-black lg:table-cell">
                          {stockStatus(p)}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1 justify-end stock-actions">
                            {p.isActive ? (
                              <button
                                onClick={() => openAdjust(p)}
                                aria-label={`Adjust stock for ${p.name}`}
                                className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                              >
                                <SlidersHorizontal size={16} strokeWidth={1.5}  color="#0F766E" />
                              </button>
                            ) : (
                              <button
                                onClick={() => restoreProduct(p)}
                                aria-label={`Restore ${p.name} from archive`}
                                title="Restore from archive"
                                className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                              >
                                <ArchiveRestore size={16} strokeWidth={1.5}  color="#16A34A" />
                              </button>
                            )}
                            <button
                              onClick={() => openEdit(p)}
                              aria-label={`Edit ${p.name}`}
                              className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                            >
                              <SquarePen size={16} strokeWidth={1.5}  color="#2563EB" />
                            </button>
                            {p.isActive ? (
                              <button
                                onClick={() => openArchive(p)}
                                aria-label={`Archive ${p.name}`}
                                title="Move to archive"
                                className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                              >
                                <Trash size={16} strokeWidth={1.5}  color="#DC2626" />
                              </button>
                            ) : (
                              <button
                                onClick={() => openDelete(p)}
                                aria-label={`Permanently delete ${p.name}`}
                                title="Delete permanently"
                                className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                              >
                                <Trash2 size={16} strokeWidth={1.5}  color="#DC2626" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add / Edit modal */}
      <Modal
        open={!!editing}
        onClose={closeEditor}
        title={editing === 'new' ? 'Add Product' : 'Edit Product'}
        footer={
          <>
            <Button variant="secondary" onClick={closeEditor} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={save} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <span className="mb-1 block text-xs font-medium text-black">Product image</span>
            <div className="flex items-center gap-3">
              <ProductImage
                src={imagePreview || form.imageUrl}
                alt="Product preview"
                className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-gray300 bg-white/40"
                iconSize={20}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="glass-field inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium text-black transition-colors hover:bg-gray100">
                    <ImagePlus size={16} strokeWidth={1.5} color="#2563EB" />
                    {imagePreview || form.imageUrl ? 'Replace image' : 'Upload image'}
                    <input
                      type="file"
                      accept={ALLOWED_IMAGE_TYPES.join(',')}
                      className="sr-only"
                      onChange={pickImage}
                    />
                  </label>
                  {imagePreview || form.imageUrl ? (
                    <button
                      type="button"
                      onClick={removeImage}
                      className="inline-flex items-center gap-1 rounded-xl px-2 py-2 text-xs font-medium text-black transition-colors hover:bg-gray100 hover:!shadow-none"
                    >
                      <X size={14} strokeWidth={1.5} color="#475569" />
                      Remove
                    </button>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-black">PNG, JPEG or WebP · up to 5 MB</p>
                {imageErr ? <p className="mt-1 text-xs font-medium text-black">{imageErr}</p> : null}
              </div>
            </div>
          </div>
          <Input
            label="Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={formErr.name}
          />
          <Input
            label="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Price (₱)"
              type="number"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              error={formErr.price}
            />
            <Input
              label="Cost (₱)"
              type="number"
              step="0.01"
              value={form.cost}
              onChange={(e) => setForm({ ...form, cost: e.target.value })}
              error={formErr.cost}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Unit"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            />
            <Input
              label="Stock Qty"
              type="number"
              value={form.stockQty}
              onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
              error={formErr.stockQty}
            />
            <Input
              label="Reorder Lvl"
              type="number"
              value={form.reorderLevel}
              onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
              error={formErr.reorderLevel}
            />
          </div>
          {formErr.form ? <p className="text-xs font-medium text-black">{formErr.form}</p> : null}
        </div>
      </Modal>

      {/* Adjust stock modal */}
      <Modal
        open={!!adjust}
        onClose={() => setAdjust(null)}
        title={`Adjust stock: ${adjust?.name || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjust(null)}>
              Cancel
            </Button>
            <Button onClick={saveAdjust}>Apply</Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-black">
            Current stock: {adjust?.stockQty}. Enter a positive number to add or negative to reduce.
          </p>
          <Input
            label="Adjustment quantity"
            type="number"
            value={adjustForm.quantity}
            onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
          />
          <Input
            label="Reason"
            value={adjustForm.reason}
            onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
            placeholder="e.g. damaged, recount"
          />
        </div>
      </Modal>

      {/* Archive product: reason required, never a permanent delete */}
      <Modal
        open={!!archive}
        onClose={() => setArchive(null)}
        title="Archive product"
        footer={
          <>
            <Button variant="secondary" onClick={() => setArchive(null)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={doArchive} disabled={busy}>
              {busy ? 'Archiving…' : 'Move to archive'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-black">
            "{archive?.name}" will move to the archive and stop being sellable. Its stock level and
            past sales stay intact, and it can be restored from the Archive filter. A reason is
            required. To remove it for good, use <span className="font-medium">Delete permanently</span>{' '}
            on its row in the Archive filter.
          </p>
          <div className="flex flex-wrap gap-2">
            {['Damage', 'Expired', 'Discontinued'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setArchiveReason(r);
                  setArchiveErr('');
                }}
                aria-pressed={archiveReason === r}
                className={`px-3 py-1.5 rounded-xl border text-xs font-medium ${
                  archiveReason === r
                    ? 'glass-strong text-black border-black'
                    : 'glass-field text-black border-gray300'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <Input
            label="Reason"
            value={archiveReason}
            onChange={(e) => {
              setArchiveReason(e.target.value);
              if (archiveErr) setArchiveErr('');
            }}
            placeholder="e.g. Damaged outer box, expired sachets"
            error={archiveErr}
          />
        </div>
      </Modal>

      {/* Permanent delete: irreversible, so it is a separate explicit step */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete product permanently"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteBusy}
            >
              Cancel
            </Button>
            <Button onClick={doDelete} disabled={deleteBusy} icon={Trash2}>
              {deleteBusy ? 'Deleting…' : 'Delete permanently'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-black">
            This permanently removes "{deleteTarget?.name}" from the catalogue. It cannot be
            undone.
          </p>
          <p className="text-xs text-black">
            Past sales receipts and reports stay intact because they keep the product name and
            price they were recorded with. The current stock of {deleteTarget?.stockQty ?? 0}{' '}
            {deleteTarget?.unit || 'pc'} will no longer be counted in inventory.
          </p>
          {deleteTarget?.archiveReason ? (
            <p className="text-xs text-black">
              Archive reason: {deleteTarget.archiveReason}
              {deleteTarget.archivedAt ? ` · ${formatDateTime(deleteTarget.archivedAt)}` : ''}
            </p>
          ) : null}
          {deleteErr ? <p className="text-xs font-medium text-black">{deleteErr}</p> : null}
        </div>
      </Modal>
    </div>
  );
}
