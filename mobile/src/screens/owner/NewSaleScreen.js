import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  AlertTriangle,
  Truck,
  Check,
} from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatMoney } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import TopHeader from '../../components/TopHeader.js';
import Button from '../../components/Button.js';
import Input from '../../components/Input.js';
import ProductImage from '../../components/ProductImage.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import SearchField from '../../components/SearchField.js';
import EmptyState from '../../components/EmptyState.js';
import OnBgText from '../../components/OnBgText.js';
import { SkeletonList } from '../../components/Skeleton.js';
import { useResponsive } from '../../theme.js';

export default function NewSaleScreen() {
  const toast = useToast();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { width } = useResponsive();
  const stackActions = width < 420;
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [step, setStep] = useState('search');
  const [tendered, setTendered] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function loadProducts() {
    try {
      const res = await client.get('/products');
      setProducts(res.data.products.filter((p) => p.isActive));
    } catch (e) {
      toast.error('Could not load products');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isFocused) loadProducts();
  }, [isFocused]);

  // Search matches the product name, its code, or its category name, so a
  // search can both find a product and show which category it belongs to.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.productCode || '').toLowerCase().includes(q) ||
        categoryOf(p).toLowerCase().includes(q)
    );
  }, [products, search]);

  const groupedProducts = useMemo(() => groupByCategory(filtered, (p) => p), [filtered]);

  // Cart lines grouped by category (with per-category subtotals) for the
  // Review and Payment sales tables.
  const groupedCart = useMemo(
    () =>
      groupByCategory(cart, (c) => c.product).map(([category, items]) => ({
        category,
        items,
        subtotal: items.reduce((s, c) => s + c.product.price * c.quantity, 0),
      })),
    [cart]
  );

  // Column widths for the product table (narrower on small phones).
  const tableCategoryW = width < 360 ? 62 : 78;
  const tablePriceW = width < 360 ? 56 : 64;
  const tableThumb = width < 360 ? 30 : 36;

  const cartQty = (id) => cart.find((c) => c.product.id === id)?.quantity || 0;

  function addToCart(p) {
    if (p.stockQty <= 0) return toast.error('Out of stock');
    setCart((prev) => {
      const found = prev.find((c) => c.product.id === p.id);
      if (found) {
        if (found.quantity >= p.stockQty) {
          toast.error(`Only ${p.stockQty} in stock`);
          return prev;
        }
        return prev.map((c) =>
          c.product.id === p.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { product: p, quantity: 1 }];
    });
  }

  function setQty(id, qty) {
    setCart((prev) => {
      const line = prev.find((c) => c.product.id === id);
      if (!line) return prev;
      if (qty > line.product.stockQty) {
        toast.error(`Only ${line.product.stockQty} in stock`);
        qty = line.product.stockQty;
      }
      if (qty <= 0) return prev.filter((c) => c.product.id !== id);
      return prev.map((c) => (c.product.id === id ? { ...c, quantity: qty } : c));
    });
  }

  const grandTotal = useMemo(() => cart.reduce((s, c) => s + c.product.price * c.quantity, 0), [cart]);
  const changeDue = Number(tendered || 0) - grandTotal;

  async function confirmSale() {
    if (changeDue < 0) return toast.error('Amount tendered is less than the total');
    setBusy(true);
    try {
      const res = await client.post('/sales', {
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
        amountTendered: Number(tendered),
      });
      setResult(res.data);
      await loadProducts();
      toast.success('Sale recorded');
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setCart([]);
    setTendered('');
    setResult(null);
    setStep('search');
  }

  return (
    <View className="flex-1">
      <TopHeader title="New Sale" notificationsPath="Notifications" />
      <ScreenScroll>
        {/* Result / low-stock panel */}
        {result ? (
          <View className="gap-4">
            <GlassSurface className="w-full">
              <View className="p-5">
                <View className="flex-row items-center gap-2">
                  <Check size={18} color="#000000" />
                  <Text className="text-base font-semibold text-ink">Sale recorded</Text>
                </View>
                <Text className="mt-1 text-sm text-gray600">
                  Receipt {result.sale.receiptNo} · {formatMoney(result.sale.total)}
                </Text>
                <View className={stackActions ? 'mt-3 gap-2' : 'mt-3 flex-row gap-2'}>
                  <Button
                    variant="secondary"
                    className={stackActions ? 'w-full' : 'flex-1'}
                    onPress={() => navigation.navigate('Receipt', { id: result.sale.id })}
                  >
                    View Receipt
                  </Button>
                  <Button
                    variant="ghost"
                    className={stackActions ? 'w-full' : 'flex-1'}
                    onPress={startOver}
                  >
                    New Sale
                  </Button>
                </View>
              </View>
            </GlassSurface>

            {result.lowStock.length > 0 ? (
              <GlassSurface className="w-full" borderColor="#000000" innerClassName="border-2">
                <View className="p-5">
                  <View className="flex-row items-center gap-2">
                    <AlertTriangle size={18} color="#000000" />
                    <Text className="text-sm font-semibold text-ink">Low-stock alert</Text>
                  </View>
                  <View className="mt-3 overflow-hidden rounded-xl border border-white/50 bg-white/30">
                    <View className="flex-row items-center border-b border-white/50 px-3 py-2">
                      <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Product</Text>
                      <Text style={{ width: 64 }} className="text-right text-xs font-semibold text-gray600">
                        Stock left
                      </Text>
                      <Text style={{ width: 64 }} className="text-right text-xs font-semibold text-gray600">
                        Reorder
                      </Text>
                    </View>
                    {result.lowStock.map((p, i) => (
                      <View
                        key={String(p.id)}
                        className={`flex-row items-center px-3 py-2 ${i > 0 ? 'border-t border-white/40' : ''}`}
                      >
                        <Text className="min-w-0 flex-1 pr-2 text-sm text-ink" numberOfLines={1}>
                          {p.name}
                        </Text>
                        <Text style={{ width: 64 }} className="text-right text-sm text-ink">
                          {p.stockQty}
                        </Text>
                        <Text style={{ width: 64 }} className="text-right text-sm text-ink">
                          {p.reorderLevel}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Button
                    className="mt-4"
                    icon={Truck}
                    onPress={() =>
                      navigation.navigate('Restock', {
                        create: true,
                        preselect: result.lowStock.map((p) => p.id),
                      })
                    }
                  >
                    Create Restock Request
                  </Button>
                </View>
              </GlassSurface>
            ) : (
              <GlassSurface className="w-full">
                <View className="p-5">
                  <Text className="text-sm text-gray600">All items are sufficiently stocked.</Text>
                </View>
              </GlassSurface>
            )}
          </View>
        ) : (
          <>
            {/* Steps: label only (no numbering); the current step is
                highlighted with a solid black fill. */}
            <View className="mb-4 flex-row gap-2">
              {['search', 'review', 'payment'].map((s) => {
                const active = step === s;
                const label =
                  s === 'search' ? 'Add Items' : s === 'review' ? 'Review Cart' : 'Payment';
                return (
                  <View
                    key={s}
                    accessibilityLabel={active ? `${label}, current step` : label}
                    className={`flex-1 items-center rounded-xl border px-2 py-2 ${
                      active ? 'bg-black border-black' : 'bg-white/[0.68] border-white/[0.68]'
                    }`}
                  >
                    <Text
                      className={`text-xs ${active ? 'font-semibold text-white' : 'font-medium text-gray600'}`}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>

            {step === 'search' && (
              <>
                <SearchField
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search name, code, or category"
                  className="mb-3"
                />

                {search.trim() && !loading && filtered.length > 0 ? (
                  <OnBgText className="mb-3 text-xs">
                    {filtered.length} found for “{search.trim()}” in {groupedProducts.length}{' '}
                    {groupedProducts.length === 1 ? 'category' : 'categories'} — see the Category
                    column.
                  </OnBgText>
                ) : null}

                {loading ? (
                  <SkeletonList rows={4} />
                ) : filtered.length === 0 ? (
                  <EmptyState
                    icon={Search}
                    title="No products found"
                    hint="Try a product name, code, or category. Add products from the Stock screen first."
                  />
                ) : (
                  <View className="gap-4">
                    {groupedProducts.map(([category, items]) => (
                      <View key={category}>
                        <View className="mb-2 flex-row items-baseline justify-between">
                          <OnBgText className="text-sm font-semibold">{category}</OnBgText>
                          <OnBgText className="text-xs">
                            {items.length} {items.length === 1 ? 'item' : 'items'}
                          </OnBgText>
                        </View>
                        <GlassSurface className="w-full">
                          <View className="flex-row items-center border-b border-white/50 px-3 py-2">
                            <Text className="flex-1 text-xs font-semibold text-gray600">Product</Text>
                            <Text
                              style={{ width: tableCategoryW }}
                              className="text-xs font-semibold text-gray600"
                            >
                              Category
                            </Text>
                            <Text
                              style={{ width: tablePriceW }}
                              className="text-right text-xs font-semibold text-gray600"
                            >
                              Price
                            </Text>
                            <View style={{ width: 38 }} />
                          </View>
                          {items.map((p, i) => {
                            const atLimit = p.stockQty <= 0 || cartQty(p.id) >= p.stockQty;
                            return (
                              <View
                                key={String(p.id)}
                                className={`flex-row items-center px-3 py-2.5 ${
                                  i > 0 ? 'border-t border-white/40' : ''
                                }`}
                              >
                                <View className="min-w-0 flex-1 flex-row items-center gap-2 pr-2">
                                  <ProductImage
                                    src={p.imageUrl}
                                    alt={p.name}
                                    size={tableThumb}
                                    iconSize={14}
                                  />
                                  <View className="min-w-0 flex-1">
                                    <Text className="text-sm font-medium text-ink" numberOfLines={2}>
                                      {p.name}
                                    </Text>
                                    <Text className="text-xs text-gray600" numberOfLines={1}>
                                      {p.stockQty > 0 ? `${p.stockQty} in stock` : 'Out of stock'}
                                      {p.productCode ? ` · ${p.productCode}` : ''}
                                    </Text>
                                  </View>
                                </View>
                                <Text
                                  style={{ width: tableCategoryW }}
                                  className="pr-1 text-xs text-gray600"
                                  numberOfLines={2}
                                >
                                  {category}
                                </Text>
                                <Text
                                  style={{ width: tablePriceW }}
                                  className="text-right text-xs text-ink"
                                >
                                  {formatMoney(p.price)}
                                </Text>
                                <View style={{ width: 38 }} className="items-end">
                                  <Pressable
                                    onPress={() => addToCart(p)}
                                    disabled={atLimit}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Add ${p.name} to cart`}
                                    className={`rounded-lg border border-black bg-white/40 p-2 active:bg-white/70 ${
                                      atLimit ? 'opacity-40' : ''
                                    }`}
                                  >
                                    <Plus size={16} color="#000000" />
                                  </Pressable>
                                </View>
                              </View>
                            );
                          })}
                        </GlassSurface>
                      </View>
                    ))}
                  </View>
                )}

                {cart.length > 0 && (
                  <GlassSurface variant="strong" blurred className="mt-4 w-full">
                    <View className="flex-row items-center justify-between gap-2 p-3">
                      <Text className="min-w-0 flex-1 text-sm text-ink" numberOfLines={1}>
                        {cart.length} · <Text className="font-bold">{formatMoney(grandTotal)}</Text>
                      </Text>
                      <Button onPress={() => setStep('review')}>Review Cart</Button>
                    </View>
                  </GlassSurface>
                )}
              </>
            )}

            {step === 'review' && (
              <>
                {cart.length === 0 ? (
                  <EmptyCart onBack={() => setStep('search')} />
                ) : (
                  <>
                    <SalesTable
                      groups={groupedCart}
                      editable
                      onSetQty={setQty}
                      onRemove={(id) => setQty(id, 0)}
                    />
                    <View className={stackActions ? 'mt-4 gap-2' : 'mt-4 flex-row gap-2'}>
                      <Button
                        variant="secondary"
                        className={stackActions ? 'w-full' : 'flex-1'}
                        onPress={() => setStep('search')}
                      >
                        More Items
                      </Button>
                      <Button
                        className={stackActions ? 'w-full' : 'flex-1'}
                        onPress={() => setStep('payment')}
                      >
                        Proceed to Payment
                      </Button>
                    </View>
                  </>
                )}
              </>
            )}

            {step === 'payment' && (
              <>
                <View className="mb-3">
                  <SalesTable groups={groupedCart} />
                </View>
                <GlassSurface className="mb-3 w-full">
                  <View className="p-4">
                    <View className="flex-row justify-between">
                      <Text className="text-sm text-gray600">Grand total</Text>
                      <Text className="text-sm font-bold text-ink">{formatMoney(grandTotal)}</Text>
                    </View>
                    <Text className="mt-1 text-xs text-gray600">Payment method: Cash only</Text>
                  </View>
                </GlassSurface>

                <Input
                  label="Amount tendered"
                  keyboardType="numeric"
                  value={tendered}
                  onChangeText={setTendered}
                  placeholder="0.00"
                />
                <View className="mb-4 flex-row justify-between">
                  <Text className="text-sm text-gray600">Change due</Text>
                  <Text className="text-sm font-semibold text-ink">
                    {changeDue < 0 ? 'Insufficient' : formatMoney(changeDue)}
                  </Text>
                </View>

                <View className={stackActions ? 'gap-2' : 'flex-row gap-2'}>
                  <Button
                    variant="secondary"
                    className={stackActions ? 'w-full' : 'flex-1'}
                    onPress={() => setStep('review')}
                    disabled={busy}
                  >
                    Back to Cart
                  </Button>
                  <Button
                    className={stackActions ? 'w-full' : 'flex-1'}
                    onPress={confirmSale}
                    disabled={busy || changeDue < 0}
                  >
                    {busy ? 'Recording…' : 'Confirm Sale'}
                  </Button>
                </View>
              </>
            )}
          </>
        )}
      </ScreenScroll>
    </View>
  );
}

function categoryOf(product) {
  return product?.category?.trim() || 'Uncategorized';
}

// Group entries by category (A→Z, Uncategorized last). `getProduct` returns
// the product each entry belongs to, so the same helper serves the product
// list and the cart/sales lines. Mirrors the web New Sale page.
function groupByCategory(entries, getProduct) {
  const groups = new Map();
  for (const entry of entries) {
    const category = categoryOf(getProduct(entry));
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(entry);
  }
  return [...groups.entries()].sort(([a], [b]) => {
    if (a === 'Uncategorized') return 1;
    if (b === 'Uncategorized') return -1;
    return a.localeCompare(b);
  });
}

// The sale being built, as one table per category with a subtotal under each.
// Editable (Review step) shows quantity steppers and a remove button;
// read-only (Payment step) just lists quantities and amounts.
function SalesTable({ groups, editable = false, onSetQty, onRemove }) {
  const { width } = useResponsive();
  const compact = width < 400;
  const qtyW = editable ? (compact ? 84 : 100) : 44;
  const amountW = compact ? 64 : 76;
  const trashW = 34;
  const stepBtn = `rounded-lg border border-black bg-white/40 active:bg-white/70 ${
    compact ? 'p-1.5' : 'p-2'
  }`;

  return (
    <View className="gap-4">
      {groups.map(({ category, items, subtotal }) => (
        <View key={category}>
          <View className="mb-2 flex-row items-baseline justify-between">
            <OnBgText className="text-sm font-semibold">{category}</OnBgText>
            <OnBgText className="text-xs">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </OnBgText>
          </View>
          <GlassSurface className="w-full">
            <View className="flex-row items-center border-b border-white/50 px-3 py-2">
              <Text className="flex-1 text-xs font-semibold text-gray600">Product</Text>
              <Text
                style={{ width: qtyW }}
                className="text-center text-xs font-semibold text-gray600"
              >
                Qty
              </Text>
              <Text
                style={{ width: amountW }}
                className="text-right text-xs font-semibold text-gray600"
              >
                Amount
              </Text>
              {editable ? <View style={{ width: trashW }} /> : null}
            </View>
            {items.map((c, i) => (
              <View
                key={String(c.product.id)}
                className={`flex-row items-center px-3 py-2.5 ${
                  i > 0 ? 'border-t border-white/40' : ''
                }`}
              >
                <View className="min-w-0 flex-1 flex-row items-center gap-2 pr-2">
                  <ProductImage
                    src={c.product.imageUrl}
                    alt={c.product.name}
                    size={compact ? 32 : 40}
                    iconSize={15}
                  />
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-medium text-ink" numberOfLines={2}>
                      {c.product.name}
                    </Text>
                    <Text className="text-xs text-gray600" numberOfLines={1}>
                      {category} · {formatMoney(c.product.price)} each
                    </Text>
                  </View>
                </View>
                {editable ? (
                  <View style={{ width: qtyW }} className="flex-row items-center justify-center">
                    <Pressable
                      onPress={() => onSetQty(c.product.id, c.quantity - 1)}
                      accessibilityRole="button"
                      accessibilityLabel={`Decrease ${c.product.name}`}
                      className={stepBtn}
                    >
                      <Minus size={14} color="#000000" />
                    </Pressable>
                    <Text className={`${compact ? 'w-6 text-xs' : 'w-7 text-sm'} text-center font-medium`}>
                      {c.quantity}
                    </Text>
                    <Pressable
                      onPress={() => onSetQty(c.product.id, c.quantity + 1)}
                      accessibilityRole="button"
                      accessibilityLabel={`Increase ${c.product.name}`}
                      className={stepBtn}
                    >
                      <Plus size={14} color="#000000" />
                    </Pressable>
                  </View>
                ) : (
                  <Text style={{ width: qtyW }} className="text-center text-sm text-ink">
                    {c.quantity}
                  </Text>
                )}
                <Text
                  style={{ width: amountW }}
                  className="text-right text-sm font-semibold text-ink"
                >
                  {formatMoney(c.product.price * c.quantity)}
                </Text>
                {editable ? (
                  <View style={{ width: trashW }} className="items-end">
                    <Pressable
                      onPress={() => onRemove(c.product.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${c.product.name}`}
                      className="p-1.5"
                    >
                      <Trash2 size={16} color="#525252" />
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ))}
            <View className="flex-row items-center justify-between border-t border-white/50 px-3 py-2">
              <Text className="text-xs text-gray600">{category} subtotal</Text>
              <Text className="text-sm font-semibold text-ink">{formatMoney(subtotal)}</Text>
            </View>
          </GlassSurface>
        </View>
      ))}
    </View>
  );
}

function EmptyCart({ onBack }) {
  return (
    <EmptyState
      icon={ShoppingCart}
      title="Cart is empty"
      hint="Add a few products before reviewing the sale."
    >
      <Button variant="secondary" onPress={onBack}>
        Add Items
      </Button>
    </EmptyState>
  );
}
