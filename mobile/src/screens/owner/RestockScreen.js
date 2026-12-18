import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { Plus, Truck, X, Minus, Search } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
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
import SupplierPicker from '../../components/SupplierPicker.js';
import { SkeletonList } from '../../components/Skeleton.js';
import { useResponsive } from '../../theme.js';

// Stable identity so CreateRequest's effect does not reset its form on every
// parent render when no products were preselected.
const EMPTY_IDS = [];

export default function RestockScreen({ route }) {
  const toast = useToast();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { isTablet } = useResponsive();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const opened = useRef(false);

  const load = useCallback(async () => {
    try {
      // limit=200 is the server maximum, so long request histories are not
      // silently truncated at the default 50.
      const res = await client.get('/restock?limit=200');
      setRequests(res.data.requests);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) load();
  }, [load, isFocused]);

  // Open create modal when arriving from the low-stock alert.
  useEffect(() => {
    if (route.params?.create && !opened.current) {
      opened.current = true;
      setCreating(true);
    }
  }, [route.params]);

  return (
    <View className="flex-1">
      <TopHeader title="Restock" notificationsPopup />
      <ScreenScroll>
        <Button icon={Plus} className={isTablet ? 'mb-4 self-start' : 'mb-4 w-full'} onPress={() => setCreating(true)}>
          New Request
        </Button>

        {loading ? (
          <SkeletonList rows={3} />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No restock requests yet"
            hint="Create a request to send to a linked supplier."
          >
            <Button variant="secondary" icon={Plus} onPress={() => setCreating(true)}>
              New Request
            </Button>
          </EmptyState>
        ) : (
          <GlassSurface className="w-full">
            <View className="flex-row items-center border-b border-white/50 px-4 py-2">
              <Text style={{ width: 84 }} className="text-xs font-semibold text-gray600">
                Request
              </Text>
              <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Supplier</Text>
              <Text style={{ width: 44 }} className="text-right text-xs font-semibold text-gray600">
                Items
              </Text>
              <Text className="pl-2 text-xs font-semibold text-gray600">Status</Text>
            </View>
            {requests.map((r, i) => (
              <Pressable
                key={String(r.id)}
                onPress={() => navigation.navigate('RestockDetail', { id: r.id })}
                className={`flex-row items-center px-4 py-3 active:bg-gray100 ${
                  i > 0 ? 'border-t border-white/40' : ''
                }`}
              >
                <Text style={{ width: 84 }} className="text-sm font-medium text-ink" numberOfLines={1}>
                  #{r.id}
                </Text>
                <View className="min-w-0 flex-1 pr-2">
                  <Text className="text-sm text-ink" numberOfLines={2}>
                    {r.counterpart || '—'}
                  </Text>
                  <Text className="text-xs text-gray600" numberOfLines={1}>
                    {formatDateTime(r.createdAt)}
                  </Text>
                </View>
                <Text style={{ width: 44 }} className="text-right text-sm text-ink">
                  {r.itemCount}
                </Text>
                <View className="pl-2">
                  <Badge status={r.status} />
                </View>
              </Pressable>
            ))}
          </GlassSurface>
        )}
      </ScreenScroll>

      <CreateRequest
        visible={creating}
        preselect={route.params?.preselect || EMPTY_IDS}
        onClose={() => {
          setCreating(false);
          opened.current = false;
        }}
        onCreated={() => {
          setCreating(false);
          opened.current = false;
          load();
        }}
      />
    </View>
  );
}

function CreateRequest({ visible, onClose, onCreated, preselect }) {
  const toast = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [supplierId, setSupplierId] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pq, setPq] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    if (!visible) return;
    (async () => {
      try {
        const [s, p] = await Promise.all([
          client.get('/suppliers/linked'),
          client.get('/products'),
        ]);
        setSuppliers(s.data.suppliers);
        const list = p.data.products.filter((x) => x.isActive);
        setProducts(list);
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
        setCategory('');
      } catch (e) {
        toast.error(extractError(e).message);
      }
    })();
  }, [visible, preselect]);

  function addLine(p) {
    if (lines.find((l) => l.productId === p.id)) return;
    setLines((prev) => [
      ...prev,
      { productId: p.id, name: p.name, imageUrl: p.imageUrl, quantity: 1 },
    ]);
  }
  function setQty(id, q) {
    setLines((prev) => prev.map((l) => (l.productId === id ? { ...l, quantity: Math.max(1, Number(q) || 1) } : l)));
  }

  async function submit() {
    setErr('');
    if (!supplierId) return setErr('Choose a supplier');
    if (lines.length === 0) return setErr('Add at least one product');
    setBusy(true);
    try {
      await client.post('/restock', {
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

  const categories = [...new Set(products.map(categoryOf))].sort((a, b) => {
    if (a === 'Uncategorized') return 1;
    if (b === 'Uncategorized') return -1;
    return a.localeCompare(b);
  });
  const activeCategory = categories.includes(category) ? category : '';
  const matches = products
    .filter((p) => !lines.find((l) => l.productId === p.id))
    .filter((p) => !activeCategory || categoryOf(p) === activeCategory)
    .filter(
      (p) =>
        p.name.toLowerCase().includes(pq.toLowerCase()) ||
        (p.productCode || '').toLowerCase().includes(pq.toLowerCase())
    );
  const filtered = activeCategory || pq ? matches : matches.slice(0, 5);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Create Restock Request"
      footer={
        <>
          <Button variant="secondary" className="flex-1" onPress={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button className="flex-1" onPress={submit} disabled={busy || suppliers.length === 0}>
            {busy ? 'Sending…' : 'Send'}
          </Button>
        </>
      }
    >
      {suppliers.length === 0 ? (
        <Text className="mb-3 text-sm text-gray600">
          No suppliers linked yet. Link one from the Suppliers screen first.
        </Text>
      ) : (
        <View className="mb-3">
          <Text className="mb-1.5 text-sm font-medium text-ink">Supplier</Text>
          <SupplierPicker suppliers={suppliers} value={supplierId} onChange={setSupplierId} />
        </View>
      )}

      <Text className="mb-1.5 text-sm font-medium text-ink">Add products</Text>
      <SearchField value={pq} onChangeText={setPq} placeholder="Search product" className="mb-2" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
      >
        {['', ...categories].map((c) => {
          const active = activeCategory === c;
          return (
            <Pressable
              key={c || '__all'}
              onPress={() => setCategory(c)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={c || 'All Categories'}
              className={`rounded-xl border px-3 py-1.5 active:opacity-70 ${
                active ? 'border-black bg-black' : 'border-transparent bg-white/85'
              }`}
            >
              <Text className={`text-xs font-medium ${active ? 'text-white' : 'text-gray600'}`}>
                {c || 'All Categories'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {(activeCategory || pq) && filtered.length === 0 ? (
        <Text className="px-3 py-2 text-xs text-ink">No matching products.</Text>
      ) : filtered.length > 0 ? (
        <View className="mb-1">
          <View className="flex-row items-center border-b border-white/50 px-3 py-2">
            <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Product</Text>
            <Text style={{ width: 64 }} className="text-right text-xs font-semibold text-gray600">
              Stock
            </Text>
          </View>
          {filtered.map((p, i) => (
            <Pressable
              key={String(p.id)}
              onPress={() => addLine(p)}
              className={`flex-row items-center px-3 py-2.5 active:bg-white/40 ${
                i > 0 ? 'border-t border-white/40' : ''
              }`}
            >
              <View className="min-w-0 flex-1 flex-row items-center gap-2 pr-2">
                <ProductImage src={p.imageUrl} alt={p.name} size={36} iconSize={14} />
                <Text className="flex-1 text-sm text-ink" numberOfLines={1}>
                  {p.name}
                </Text>
              </View>
              <Text style={{ width: 64 }} className="text-right text-xs text-gray600">
                {p.stockQty}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {lines.length > 0 && (
        <View className="mt-3">
          <Text className="mb-2 text-xs font-medium text-gray600">Items</Text>
          <View>
            <View className="flex-row items-center border-b border-white/50 px-3 py-2">
              <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Product</Text>
              <Text style={{ width: 104 }} className="text-center text-xs font-semibold text-gray600">
                Qty
              </Text>
              <View style={{ width: 32 }} />
            </View>
            {lines.map((l, i) => (
              <View
                key={String(l.productId)}
                className={`flex-row items-center px-3 py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
              >
                <View className="min-w-0 flex-1 flex-row items-center gap-2 pr-2">
                  <ProductImage src={l.imageUrl} alt={l.name} size={36} iconSize={14} />
                  <Text className="min-w-0 flex-1 text-sm text-ink" numberOfLines={1}>
                    {l.name}
                  </Text>
                </View>
                <View style={{ width: 104 }} className="flex-row items-center justify-center gap-1">
                  <Pressable
                    onPress={() => setQty(l.productId, l.quantity - 1)}
                    accessibilityRole="button"
                    accessibilityLabel={`Decrease ${l.name}`}
                    className="rounded-lg border border-transparent bg-white/85 p-2 active:bg-white/80"
                  >
                    <Minus size={14} color="#DC2626"  />
                  </Pressable>
                  <Text className="w-8 text-center text-sm">{l.quantity}</Text>
                  <Pressable
                    onPress={() => setQty(l.productId, l.quantity + 1)}
                    accessibilityRole="button"
                    accessibilityLabel={`Increase ${l.name}`}
                    className="rounded-lg border border-transparent bg-white/85 p-2 active:bg-white/80"
                  >
                    <Plus size={14} color="#16A34A"  />
                  </Pressable>
                </View>
                <View style={{ width: 32 }} className="items-end">
                  <Pressable
                    onPress={() => setLines((prev) => prev.filter((x) => x.productId !== l.productId))}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${l.name}`}
                    className="p-1.5"
                  >
                    <X size={16} color="#475569"  />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <View className="mt-3">
        <Input label="Note (optional)" value={note} onChangeText={setNote} />
      </View>
      {err ? <Text className="mb-2 text-xs font-medium text-black">{err}</Text> : null}
    </Sheet>
  );
}

function categoryOf(product) {
  return product?.category?.trim() || 'Uncategorized';
}
