import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Plus, Pencil, Trash2, SlidersHorizontal, Package, ArrowUpDown, RotateCcw } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatMoney, formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import TopHeader from '../../components/TopHeader.js';
import Button from '../../components/Button.js';
import Input from '../../components/Input.js';
import Badge from '../../components/Badge.js';
import ProductImage from '../../components/ProductImage.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import SearchField from '../../components/SearchField.js';
import EmptyState from '../../components/EmptyState.js';
import Sheet from '../../components/Sheet.js';
import { SkeletonList } from '../../components/Skeleton.js';
import { useResponsive } from '../../theme.js';
import OnBgText from '../../components/OnBgText.js';

// Alternative views over the same stock list: filter by stock status and
// sort by name, stock level, category, or stock value. Mirrors the web
// Products page; here the sort control cycles through the options.
const STOCK_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'low', label: 'Low stock' },
  { id: 'out', label: 'Out of stock' },
  { id: 'inactive', label: 'Archive' },
];

const SORT_OPTIONS = [
  { id: 'name', label: 'Name' },
  { id: 'stockAsc', label: 'Stock low' },
  { id: 'stockDesc', label: 'Stock high' },
  { id: 'category', label: 'Category' },
  { id: 'valueDesc', label: 'Value' },
];

const empty = { productCode: '', name: '', category: '', unit: 'pc', price: '', cost: '', stockQty: '', reorderLevel: '' };

export default function ProductsScreen() {
  const toast = useToast();
  const isFocused = useIsFocused();
  const { width } = useResponsive();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [sortMode, setSortMode] = useState('name');

  const [editing, setEditing] = useState(null); // 'new' | product
  const [form, setForm] = useState(empty);
  const [formErr, setFormErr] = useState({});
  const [busy, setBusy] = useState(false);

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
  }, [search]);

  useEffect(() => {
    if (!isFocused) return;
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, isFocused]);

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

  function cycleSort() {
    const idx = SORT_OPTIONS.findIndex((o) => o.id === sortMode);
    setSortMode(SORT_OPTIONS[(idx + 1) % SORT_OPTIONS.length].id);
  }

  // Column widths for the stock table (narrower on small phones).
  const tableCatW = width < 360 ? 58 : 70;
  const tableStockW = width < 360 ? 60 : 68;
  const tableValueW = width < 360 ? 58 : 68;
  const tableThumb = width < 360 ? 30 : 36;

  function openNew() {
    setForm(empty);
    setFormErr({});
    setEditing('new');
  }
  function openEdit(p) {
    setForm({
      productCode: p.productCode || '',
      name: p.name,
      category: p.category || '',
      unit: p.unit || 'pc',
      price: String(p.price),
      cost: String(p.cost),
      stockQty: String(p.stockQty),
      reorderLevel: String(p.reorderLevel),
    });
    setFormErr({});
    setEditing(p);
  }

  function validate() {
    const fe = {};
    if (!form.name.trim()) fe.name = 'Name is required';
    if (form.price === '' || Number(form.price) < 0) fe.price = 'Enter a valid price';
    if (form.stockQty !== '' && Number(form.stockQty) < 0) fe.stockQty = 'Stock cannot be negative';
    setFormErr(fe);
    return Object.keys(fe).length === 0;
  }

  async function save() {
    if (!validate()) return;
    setBusy(true);
    const payload = {
      productCode: form.productCode || null,
      name: form.name.trim(),
      category: form.category || null,
      unit: form.unit || 'pc',
      price: Number(form.price),
      cost: form.cost === '' ? 0 : Number(form.cost),
      stockQty: form.stockQty === '' ? 0 : Number(form.stockQty),
      reorderLevel: form.reorderLevel === '' ? 0 : Number(form.reorderLevel),
    };
    try {
      if (editing === 'new') {
        await client.post('/products', payload);
        toast.success('Product added');
      } else {
        await client.put(`/products/${editing.id}`, payload);
        toast.success('Product updated');
      }
      setEditing(null);
      await load();
    } catch (e) {
      setFormErr({ form: extractError(e).message });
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
    try {
      await client.delete(`/products/${archive.id}`, { data: { reason } });
      toast.success('Product moved to archive');
      setArchive(null);
      setArchiveReason('');
      setArchiveErr('');
      await load();
    } catch (e) {
      const message = extractError(e).message;
      setArchiveErr(message);
      toast.error(message);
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
    } catch (e) {
      const message = extractError(e).message;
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
    if (!adjustForm.reason.trim()) return toast.error('A reason is required');
    try {
      await client.patch(`/products/${adjust.id}/stock`, {
        quantity: Number(adjustForm.quantity),
        reason: adjustForm.reason,
      });
      toast.success('Stock adjusted');
      setAdjust(null);
      await load();
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  return (
    <View className="flex-1">
      <TopHeader title="Products" notificationsPopup />
      <ScreenScroll showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}>
        <View className="mb-4 flex-row items-center gap-3">
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="Search products"
            className="flex-1"
          />
          <Button icon={Plus} onPress={openNew} style={{ flexShrink: 0 }}>
            Add New Product
          </Button>
        </View>

        {loading ? (
          <SkeletonList rows={4} />
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title={search.trim() ? 'No matching products' : 'No products yet'}
            hint={
              search.trim()
                ? 'Try a different name or product code.'
                : 'Add your first product to start selling.'
            }
          >
            {!search.trim() ? (
              <Button icon={Plus} onPress={openNew}>
                Add Product
              </Button>
            ) : null}
          </EmptyState>
        ) : (
          <>
            {/* Stock view options: filter by status, sort order */}
            <View className="mb-2 flex-row flex-wrap items-center gap-2">
              {STOCK_FILTERS.map((f) => {
                const active = stockFilter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => setStockFilter(f.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`rounded-xl border px-3 py-1.5 ${
                      active ? 'border-black bg-black' : 'border-transparent bg-white/85'
                    }`}
                  >
                    <Text className={`text-xs font-medium ${active ? 'text-white' : 'text-gray600'}`}>
                      {f.label} ({filterCounts[f.id]})
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={cycleSort}
                accessibilityRole="button"
                accessibilityLabel="Change sort order"
                className="flex-row items-center gap-1 rounded-xl border border-transparent bg-white/85 px-3 py-1.5"
              >
                <ArrowUpDown size={12} color="#475569"  />
                <Text className="text-xs font-medium text-gray600">
                  Sort: {SORT_OPTIONS.find((o) => o.id === sortMode)?.label}
                </Text>
              </Pressable>
            </View>

            <OnBgText className="mb-2 text-xs">
              {summary.total} products · {summary.low} low · {summary.out} out of stock · stock
              value {formatMoney(summary.totalValue)}
            </OnBgText>

            {visible.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No products in this view"
                hint="Try another filter option above."
              >
                <Button variant="secondary" onPress={() => setStockFilter('all')}>
                  Show all
                </Button>
              </EmptyState>
            ) : (
              <GlassSurface className="w-full">
                <View className="flex-row items-center border-b border-white/50 px-3 py-2">
                  <Text className="flex-1 text-xs font-semibold text-gray600">Product</Text>
                  <Text style={{ width: tableCatW }} className="text-xs font-semibold text-gray600">
                    Category
                  </Text>
                  <Text
                    style={{ width: tableStockW }}
                    className="text-right text-xs font-semibold text-gray600"
                  >
                    Stock
                  </Text>
                  <Text
                    style={{ width: tableValueW }}
                    className="text-right text-xs font-semibold text-gray600"
                  >
                    Value
                  </Text>
                </View>
                {visible.map((p, i) => (
                  <View
                    key={String(p.id)}
                    className={`px-3 py-2.5 ${i > 0 ? 'border-t border-white/40' : ''} ${
                      p.isActive ? '' : 'opacity-60'
                    }`}
                  >
                    <View className="flex-row items-center">
                      <View className="min-w-0 flex-1 flex-row items-center gap-2 pr-1">
                        <ProductImage src={p.imageUrl} alt={p.name} size={tableThumb} iconSize={14} />
                        <View className="min-w-0 flex-1">
                          <View className="flex-row flex-wrap items-center gap-1.5">
                            <Text className="text-sm font-semibold text-ink" numberOfLines={1}>
                              {p.name}
                            </Text>
                            {p.isLow && p.isActive ? <Badge status="low">Low</Badge> : null}
                            {!p.isActive ? <Badge status="declined">Archived</Badge> : null}
                          </View>
                          <Text className="text-xs text-gray600" numberOfLines={1}>
                            {formatMoney(p.price)} each
                            {p.productCode ? ` · ${p.productCode}` : ''}
                          </Text>
                          {!p.isActive ? (
                            <Text className="text-xs text-gray600" numberOfLines={1}>
                              Archived{p.archivedAt ? ` ${formatDateTime(p.archivedAt)}` : ''}
                              {p.archiveReason ? ` · ${p.archiveReason}` : ''}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      <Text
                        style={{ width: tableCatW }}
                        className="pr-1 text-xs text-gray600"
                        numberOfLines={2}
                      >
                        {p.category || '—'}
                      </Text>
                      <View style={{ width: tableStockW }} className="items-end">
                        <Text className="text-sm font-medium text-ink">
                          {p.stockQty} <Text className="text-xs text-gray600">{p.unit}</Text>
                        </Text>
                        <Text className="text-[11px] text-gray600" numberOfLines={1}>
                          rdr {p.reorderLevel}
                        </Text>
                      </View>
                      <Text
                        style={{ width: tableValueW }}
                        className="text-right text-xs text-ink"
                        numberOfLines={1}
                      >
                        {formatMoney(p.cost * p.stockQty)}
                      </Text>
                    </View>
                    <View className="mt-1 flex-row justify-end gap-1">
                      {p.isActive ? (
                        <Pressable
                          onPress={() => openAdjust(p)}
                          accessibilityRole="button"
                          accessibilityLabel={`Adjust stock for ${p.name}`}
                          hitSlop={4}
                          className="rounded-lg p-2.5 active:bg-white/50"
                        >
                          <SlidersHorizontal size={16} color="#0F766E"  />
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => restoreProduct(p)}
                          accessibilityRole="button"
                          accessibilityLabel={`Restore ${p.name} from archive`}
                          hitSlop={4}
                          className="rounded-lg p-2.5 active:bg-white/50"
                        >
                          <RotateCcw size={16} color="#16A34A"  />
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() => openEdit(p)}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${p.name}`}
                        hitSlop={4}
                        className="rounded-lg p-2.5 active:bg-white/50"
                      >
                        <Pencil size={16} color="#2563EB"  />
                      </Pressable>
                      {p.isActive ? (
                        <Pressable
                          onPress={() => openArchive(p)}
                          accessibilityRole="button"
                          accessibilityLabel={`Archive ${p.name}`}
                          hitSlop={4}
                          className="rounded-lg p-2.5 active:bg-white/50"
                        >
                          <Trash2 size={16} color="#DC2626"  />
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => openDelete(p)}
                          accessibilityRole="button"
                          accessibilityLabel={`Permanently delete ${p.name}`}
                          hitSlop={4}
                          className="rounded-lg p-2.5 active:bg-white/50"
                        >
                          <Trash2 size={16} color="#DC2626"  />
                        </Pressable>
                      )}
                    </View>
                  </View>
                ))}
              </GlassSurface>
            )}
          </>
        )}
      </ScreenScroll>

      {/* Add / Edit sheet */}
      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add Product' : 'Edit Product'}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onPress={() => setEditing(null)} disabled={busy}>
              Cancel
            </Button>
            <Button className="flex-1" onPress={save} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        {formErr.form ? (
          <Text className="mb-3 text-xs font-medium text-black">{formErr.form}</Text>
        ) : null}
        <Input
          label="Name"
          value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })}
          error={formErr.name}
        />
        <View className="flex-row flex-wrap gap-3">
          <View style={{ flexGrow: 1, flexBasis: 120 }}>
            <Input
              label="Code"
              value={form.productCode}
              onChangeText={(v) => setForm({ ...form, productCode: v })}
            />
          </View>
          <View style={{ flexGrow: 1, flexBasis: 120 }}>
            <Input
              label="Category"
              value={form.category}
              onChangeText={(v) => setForm({ ...form, category: v })}
            />
          </View>
        </View>
        <View className="flex-row flex-wrap gap-3">
          <View style={{ flexGrow: 1, flexBasis: 120 }}>
            <Input
              label="Price"
              keyboardType="numeric"
              value={form.price}
              onChangeText={(v) => setForm({ ...form, price: v })}
              error={formErr.price}
            />
          </View>
          <View style={{ flexGrow: 1, flexBasis: 120 }}>
            <Input
              label="Cost"
              keyboardType="numeric"
              value={form.cost}
              onChangeText={(v) => setForm({ ...form, cost: v })}
            />
          </View>
        </View>
        <View className="flex-row flex-wrap gap-3">
          <View style={{ flexGrow: 1, flexBasis: 100 }}>
            <Input
              label="Unit"
              value={form.unit}
              onChangeText={(v) => setForm({ ...form, unit: v })}
            />
          </View>
          <View style={{ flexGrow: 1, flexBasis: 100 }}>
            <Input
              label="Stock"
              keyboardType="numeric"
              value={form.stockQty}
              onChangeText={(v) => setForm({ ...form, stockQty: v })}
              error={formErr.stockQty}
            />
          </View>
          <View style={{ flexGrow: 1, flexBasis: 100 }}>
            <Input
              label="Reorder"
              keyboardType="numeric"
              value={form.reorderLevel}
              onChangeText={(v) => setForm({ ...form, reorderLevel: v })}
            />
          </View>
        </View>
      </Sheet>

      {/* Adjust stock sheet */}
      <Sheet
        visible={!!adjust}
        onClose={() => setAdjust(null)}
        title="Adjust stock"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onPress={() => setAdjust(null)}>
              Cancel
            </Button>
            <Button className="flex-1" onPress={saveAdjust}>
              Apply
            </Button>
          </>
        }
      >
        <Text className="mb-4 text-xs text-gray600">
          Current: {adjust?.stockQty}. Positive adds, negative reduces.
        </Text>
        <Input
          label="Adjustment quantity"
          keyboardType="numeric"
          value={adjustForm.quantity}
          onChangeText={(v) => setAdjustForm({ ...adjustForm, quantity: v })}
        />
        <Input
          label="Reason"
          value={adjustForm.reason}
          onChangeText={(v) => setAdjustForm({ ...adjustForm, reason: v })}
        />
      </Sheet>

      {/* Archive product: reason required, never a permanent delete */}
      <Sheet
        visible={!!archive}
        onClose={() => setArchive(null)}
        title="Archive product"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onPress={() => setArchive(null)}>
              Cancel
            </Button>
            <Button className="flex-1" onPress={doArchive}>
              Move to archive
            </Button>
          </>
        }
      >
        <Text className="mb-3 text-sm text-ink">
          “{archive?.name}” will move to the archive and stop being sellable. Its stock level and
          past sales stay intact, and it can be restored from the Archive filter. A reason is
          required. To remove it for good, use Delete permanently on its row in the Archive filter.
        </Text>
        <View className="mb-3 flex-row flex-wrap gap-2">
          {['Damage', 'Expired', 'Discontinued'].map((r) => {
            const active = archiveReason === r;
            return (
              <Pressable
                key={r}
                onPress={() => {
                  setArchiveReason(r);
                  setArchiveErr('');
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`rounded-xl border px-3 py-1.5 ${
                  active ? 'border-black bg-black' : 'border-transparent bg-white/85'
                }`}
              >
                <Text className={`text-xs font-medium ${active ? 'text-white' : 'text-gray600'}`}>
                  {r}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Input
          label="Reason"
          value={archiveReason}
          onChangeText={(v) => {
            setArchiveReason(v);
            if (archiveErr) setArchiveErr('');
          }}
          placeholder="e.g. Damaged outer box, expired sachets"
        />
        {archiveErr ? <Text className="mt-2 text-xs font-medium text-black">{archiveErr}</Text> : null}
      </Sheet>

      {/* Permanent delete: irreversible, so it is a separate explicit step */}
      <Sheet
        visible={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete product permanently"
        footer={
          <>
            <Button
              variant="secondary"
              className="flex-1"
              onPress={() => setDeleteTarget(null)}
              disabled={deleteBusy}
            >
              Cancel
            </Button>
            <Button className="flex-1" onPress={doDelete} disabled={deleteBusy} icon={Trash2}>
              {deleteBusy ? 'Deleting…' : 'Delete permanently'}
            </Button>
          </>
        }
      >
        <Text className="mb-3 text-sm text-ink">
          This permanently removes “{deleteTarget?.name}” from the catalogue. It cannot be undone.
        </Text>
        <Text className="mb-3 text-xs text-gray600">
          Past sales receipts and reports stay intact because they keep the product name and price
          they were recorded with. The current stock of {deleteTarget?.stockQty ?? 0}{' '}
          {deleteTarget?.unit || 'pc'} will no longer be counted in inventory.
        </Text>
        {deleteTarget?.archiveReason ? (
          <Text className="mb-3 text-xs text-gray600">
            Archive reason: {deleteTarget.archiveReason}
            {deleteTarget.archivedAt ? ` · ${formatDateTime(deleteTarget.archivedAt)}` : ''}
          </Text>
        ) : null}
        {deleteErr ? <Text className="text-xs font-medium text-black">{deleteErr}</Text> : null}
      </Sheet>
    </View>
  );
}
