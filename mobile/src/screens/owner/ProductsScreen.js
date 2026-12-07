import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Plus, Pencil, Trash2, SlidersHorizontal, Package } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatMoney } from '../../config.js';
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

const empty = { productCode: '', name: '', category: '', unit: 'pc', price: '', cost: '', stockQty: '', reorderLevel: '' };

export default function ProductsScreen() {
  const toast = useToast();
  const isFocused = useIsFocused();
  const { isTablet } = useResponsive();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [editing, setEditing] = useState(null); // 'new' | product
  const [form, setForm] = useState(empty);
  const [formErr, setFormErr] = useState({});
  const [busy, setBusy] = useState(false);

  const [adjust, setAdjust] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ quantity: '', reason: '' });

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

  function confirmDelete(p) {
    Alert.alert('Remove product?', `"${p.name}" will be deactivated and blocked from selling.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await client.delete(`/products/${p.id}`);
            toast.success('Product removed');
            await load();
          } catch (e) {
            toast.error(extractError(e).message);
          }
        },
      },
    ]);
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
      <TopHeader title="Products" notificationsPath="Notifications" />
      <ScreenScroll>
        <View className={isTablet ? 'mb-4 flex-row items-center gap-3' : 'mb-4 gap-3'}>
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="Search products"
            className={isTablet ? 'flex-1' : ''}
          />
          <Button icon={Plus} onPress={openNew} className={isTablet ? '' : 'w-full'}>
            Add Product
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
          <GlassSurface className="w-full">
            {products.map((p, i) => (
              <View
                key={String(p.id)}
                className={`px-4 py-3 ${i > 0 ? 'border-t border-white/40' : ''} ${
                  p.isActive ? '' : 'opacity-60'
                }`}
              >
                <View className="flex-row items-start gap-3">
                  <ProductImage src={p.imageUrl} alt={p.name} size={56} iconSize={18} />
                  <View className="min-w-0 flex-1">
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Text className="text-sm font-semibold text-ink">{p.name}</Text>
                      {p.isLow && p.isActive ? <Badge status="low">Low</Badge> : null}
                      {!p.isActive ? <Badge status="declined">Inactive</Badge> : null}
                    </View>
                    <Text className="mt-1 text-xs text-gray600">
                      <Text className="text-ink">{formatMoney(p.price)}</Text>
                      {` · stock ${p.stockQty} ${p.unit} · reorder ${p.reorderLevel}`}
                    </Text>
                  </View>
                </View>
                <View className="mt-2 flex-row justify-end gap-1">
                  <Pressable
                    onPress={() => openAdjust(p)}
                    accessibilityRole="button"
                    accessibilityLabel={`Adjust stock for ${p.name}`}
                    hitSlop={4}
                    className="rounded-lg p-2.5 active:bg-white/50"
                  >
                    <SlidersHorizontal size={16} color="#525252" />
                  </Pressable>
                  <Pressable
                    onPress={() => openEdit(p)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${p.name}`}
                    hitSlop={4}
                    className="rounded-lg p-2.5 active:bg-white/50"
                  >
                    <Pencil size={16} color="#525252" />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDelete(p)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${p.name}`}
                    hitSlop={4}
                    className="rounded-lg p-2.5 active:bg-white/50"
                  >
                    <Trash2 size={16} color="#525252" />
                  </Pressable>
                </View>
              </View>
            ))}
          </GlassSurface>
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
    </View>
  );
}
