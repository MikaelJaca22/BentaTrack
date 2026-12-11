import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, TextInput, Platform } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  AlertTriangle,
  Truck,
  Check,
  ChevronDown,
} from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatMoney } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import TopHeader from '../../components/TopHeader.js';
import Sheet from '../../components/Sheet.js';
import Button from '../../components/Button.js';
import Input from '../../components/Input.js';
import ProductImage from '../../components/ProductImage.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import SearchField from '../../components/SearchField.js';
import EmptyState from '../../components/EmptyState.js';
import OnBgText from '../../components/OnBgText.js';
import { SkeletonList } from '../../components/Skeleton.js';
import { useTabBarVisibility } from '../../context/TabBarVisibilityContext.js';
import { useResponsive } from '../../theme.js';

export default function NewSaleScreen() {
  const toast = useToast();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { width, contentWidth, contentPadding, contentMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();
  const [cartAtBottom, setCartAtBottom] = useState(false);
  // The Review Cart bar is fixed above the bottom tab bar (rendered as an
  // overlay after ScreenScroll, so it stays pinned while scrolling back
  // up instead of scrolling away with the content). It follows the tab
  // bar's visibility: ScreenScroll hides the tabs instantly on scroll-down
  // (and brings them back on scroll-up / near the top), and the cart bar
  // does the same — except at the end of the list, where it stays shown.
  // That end state latches with hysteresis (see handleSaleScroll) so scroll
  // bounce at the end cannot make the bar flicker in and out.
  const cartBarHidden = (useTabBarVisibility()?.hidden ?? false) && !cartAtBottom;
  // Height of the bottom tab bar (mirrors navigation/options.js), used to
  // pin the fixed Review Cart bar just above it.
  const tabBarHeight =
    (width >= 600 ? 64 : Platform.OS === 'ios' ? 50 : 56) + insets.bottom;
  const stackActions = width < 420;
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  // Linked dropdown filters: '' means "all". The Product dropdown only lists
  // products in the selected category, and picking a product syncs the
  // Category dropdown to that product's category. `picker` tracks which
  // dropdown's option sheet is open ('category' | 'product' | null).
  const [categoryFilter, setCategoryFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [picker, setPicker] = useState(null);
  const [cart, setCart] = useState([]);
  const [step, setStep] = useState('search');
  // Product quantity sheet: the product being viewed, the quantity typed in
  // it, and (after adding) a confirmation shown in the same sheet.
  const [selected, setSelected] = useState(null);
  const [qtyText, setQtyText] = useState('1');
  const [added, setAdded] = useState(null); // {product, quantity} once added
  const [tendered, setTendered] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const showCartBar = step === 'search' && !result && cart.length > 0;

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

  // Categories present in the catalogue (A→Z, Uncategorized last), and the
  // products belonging to the selected category (for the Product dropdown).
  const categories = useMemo(
    () => groupByCategory(products, (p) => p).map(([category]) => category),
    [products]
  );
  const categoryProducts = useMemo(() => {
    const inCategory = categoryFilter
      ? products.filter((p) => categoryOf(p) === categoryFilter)
      : products;
    return [...inCategory].sort((a, b) => a.name.localeCompare(b.name));
  }, [products, categoryFilter]);

  // The grid shows products matching the Category/Product dropdowns and the
  // search text (which matches name, code, or category name).
  const filtered = useMemo(() => {
    let result = products;
    if (categoryFilter) {
      result = result.filter((p) => categoryOf(p) === categoryFilter);
    }
    if (productFilter) {
      result = result.filter((p) => String(p.id) === productFilter);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q) ||
          categoryOf(p).toLowerCase().includes(q)
      );
    }
    return result;
  }, [products, search, categoryFilter, productFilter]);

  // Drop filter selections that no longer exist after a product refresh.
  useEffect(() => {
    if (categoryFilter && !categories.includes(categoryFilter)) {
      setCategoryFilter('');
      setProductFilter('');
    } else if (
      productFilter &&
      !products.some((p) => String(p.id) === productFilter)
    ) {
      setProductFilter('');
    }
  }, [products, categories, categoryFilter, productFilter]);

  function handleCategoryChange(next) {
    setCategoryFilter(next);
    // The Product dropdown repopulates from this category; reset its pick so
    // the grid shows all of the category's items.
    setProductFilter('');
  }

  function handleProductChange(nextId) {
    setProductFilter(nextId);
    if (nextId) {
      const product = products.find((p) => String(p.id) === nextId);
      if (product) setCategoryFilter(categoryOf(product));
    }
  }

  function clearProductFilters() {
    setSearch('');
    setCategoryFilter('');
    setProductFilter('');
  }

  // Tracks whether the product list has been scrolled to its end (the
  // final product reached), which keeps the Review Cart bar shown below.
  // Hysteresis: engage within 24px of the bottom, release only once
  // scrolled 240px away — between those distances the previous state is
  // kept, so bounce/jitter at the end cannot flicker the bar.
  function handleSaleScroll(event) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const distanceToBottom =
      contentSize.height - layoutMeasurement.height - contentOffset.y;
    setCartAtBottom((prev) =>
      distanceToBottom <= 24 ? true : distanceToBottom > 240 ? false : prev,
    );
  }

  // Options/labels for the two dropdown fields and their picker sheet.
  const categoryOptions = [
    { value: '', label: 'All Categories' },
    ...categories.map((category) => ({ value: category, label: category })),
  ];
  const productOptions = [
    { value: '', label: 'All Products' },
    ...categoryProducts.map((p) => ({ value: String(p.id), label: p.name })),
  ];
  const activePickerOptions = picker === 'category' ? categoryOptions : productOptions;
  const activePickerValue = picker === 'category' ? categoryFilter : productFilter;
  const selectedProductName =
    products.find((p) => String(p.id) === productFilter)?.name || '';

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

  // Product-card grid: compact mini cards — 3 across on phones, more on
  // wider screens, mirroring the web Sale cards (measured inside the
  // centred content column).
  const productColumns = width >= 900 ? 6 : width >= 600 ? 4 : 3;
  const productGap = 8;
  const productCardWidth =
    (contentWidth - productGap * (productColumns - 1)) / productColumns;
  const productImageSize = Math.max(64, productCardWidth - 16);

  const cartQty = (id) => cart.find((c) => c.product.id === id)?.quantity || 0;

  function openProduct(p) {
    setSelected(p);
    setQtyText('1');
    setAdded(null);
  }

  function closeProduct() {
    setSelected(null);
    setAdded(null);
    setQtyText('1');
  }

  // Adds `qty` of the sheet's product to the cart (merging with any quantity
  // already in the cart) and switches the sheet to its confirmation state,
  // from which the shopper can jump straight to reviewing the cart.
  function confirmAddToCart() {
    if (!selected) return;
    const qty = Number.parseInt(qtyText, 10);
    const inCart = cartQty(selected.id);
    if (!Number.isInteger(qty) || qty < 1) {
      return toast.error('Enter a quantity of at least 1');
    }
    if (inCart + qty > selected.stockQty) {
      return toast.error(`Only ${selected.stockQty} in stock for "${selected.name}"`);
    }
    setCart((prev) => {
      const found = prev.find((c) => c.product.id === selected.id);
      if (found) {
        return prev.map((c) =>
          c.product.id === selected.id ? { ...c, quantity: c.quantity + qty } : c
        );
      }
      return [...prev, { product: selected, quantity: qty }];
    });
    setAdded({ product: selected, quantity: qty });
  }

  function adjustQty(delta) {
    const current = Number.parseInt(qtyText, 10);
    const remaining = selected ? Math.max(0, selected.stockQty - cartQty(selected.id)) : 0;
    const base = Number.isInteger(current) ? current : 1;
    const next = Math.min(Math.max(1, remaining), Math.max(1, base + delta));
    setQtyText(String(next));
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

  // Total units in the cart, shown as a popup count badge on every
  // Review Cart button so the shopper can see what will be reviewed.
  const totalCartQty = cart.reduce((sum, c) => sum + c.quantity, 0);

  // Quantity-sheet state derived from the selected product and typed value.
  const selectedQty = Number.parseInt(qtyText, 10);
  const selectedInCart = selected ? cartQty(selected.id) : 0;
  const selectedRemaining = selected ? Math.max(0, selected.stockQty - selectedInCart) : 0;
  const qtyValid =
    Number.isInteger(selectedQty) && selectedQty >= 1 && selectedQty <= selectedRemaining;
  const qtyError = !selected
    ? ''
    : selected.stockQty <= 0
      ? 'Out of stock'
      : selectedRemaining <= 0
        ? `All ${selected.stockQty} in stock are already in the cart`
        : !Number.isInteger(selectedQty) || selectedQty < 1
          ? 'Enter a quantity of at least 1'
          : selectedQty > selectedRemaining
            ? `Only ${selectedRemaining} more can be added (${selectedInCart} already in cart)`
            : '';

  async function confirmSale() {
    if (cart.length === 0) return toast.error('Cart is empty — add items before confirming the sale');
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
      <TopHeader title="New Sale" notificationsPopup />
      <ScreenScroll
        onScroll={handleSaleScroll}
        bottomPadding={showCartBar ? 120 : undefined}
      >
        {/* Result / low-stock panel */}
        {result ? (
          <View className="gap-4">
            <GlassSurface className="w-full">
              <View className="p-5">
                <View className="flex-row items-center gap-2">
                  <Check size={18} color="#16A34A"  />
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
                    <AlertTriangle size={18} color="#D97706"  />
                    <Text className="text-sm font-semibold text-ink">Low-stock alert</Text>
                  </View>
                  <View className="mt-3 overflow-hidden rounded-xl bg-white/85">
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
            {/* Steps: clickable at any time to jump straight to that step
                (no numbering); the current step is highlighted with a solid
                black fill. Steps with an empty cart say so instead of failing. */}
            <View className="mb-4 flex-row gap-2">
              {['search', 'review', 'payment'].map((s) => {
                const active = step === s;
                const label =
                  s === 'search' ? 'Add Items' : s === 'review' ? 'Review Cart' : 'Payment';
                const pillLabel =
                  s === 'review' && totalCartQty > 0
                    ? `${label}, ${totalCartQty} item(s) in cart`
                    : label;
                return (
                  <Pressable
                    key={s}
                    onPress={() => setStep(s)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={active ? `${pillLabel}, current step` : pillLabel}
                    className={`relative flex-1 items-center rounded-xl border px-2 py-2 active:opacity-70 ${
                      active ? 'bg-black border-black' : 'bg-white/85 border-transparent'
                    }`}
                  >
                    <Text
                      className={`text-xs ${active ? 'font-semibold text-white' : 'font-medium text-gray600'}`}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                    {s === 'review' ? (
                      <CartCountBadge count={totalCartQty} invert={active} />
                    ) : null}
                  </Pressable>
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

                {/* Linked Category → Product dropdown filters. Choosing a
                    category repopulates the Product dropdown with that
                    category's items; choosing a product syncs the category
                    back. Tapping a field opens its option sheet below. */}
                <View className="mb-3 flex-row gap-2">
                  <FilterDropdownField
                    valueLabel={categoryFilter || 'All Categories'}
                    accessibilityLabel="Category"
                    disabled={loading}
                    onPress={() => setPicker('category')}
                  />
                  <FilterDropdownField
                    valueLabel={selectedProductName || 'All Products'}
                    accessibilityLabel="Product"
                    disabled={loading}
                    onPress={() => setPicker('product')}
                  />
                </View>

                {(search.trim() || categoryFilter || productFilter) &&
                !loading &&
                filtered.length > 0 ? (
                  <OnBgText className="mb-3 text-xs">
                    {filtered.length} found
                    {search.trim() ? (
                      <>
                        {' '}
                        for “{search.trim()}”
                      </>
                    ) : null}
                    {categoryFilter ? (
                      <>
                        {' '}
                        in <OnBgText className="font-medium">{categoryFilter}</OnBgText>
                      </>
                    ) : null}
                    {selectedProductName ? (
                      <>
                        {' '}
                        — <OnBgText className="font-medium">{selectedProductName}</OnBgText>
                      </>
                    ) : null}.
                  </OnBgText>
                ) : null}

                {loading ? (
                  <SkeletonList rows={4} />
                ) : filtered.length === 0 ? (
                  <EmptyState
                    icon={Search}
                    title="No products found"
                    hint="Try a different search, or clear the Category/Product filters. Add products from the Stock screen first."
                  >
                    {search.trim() || categoryFilter || productFilter ? (
                      <Button variant="secondary" onPress={clearProductFilters}>
                        Clear Search & Filters
                      </Button>
                    ) : null}
                  </EmptyState>
                ) : (
                  <View className="flex-row flex-wrap" style={{ gap: productGap }}>
                    <OnBgText
                      style={{ flexBasis: '100%' }}
                      className="text-sm font-semibold"
                    >
                      Product on Sale (Total of {products.length})
                    </OnBgText>
                    {/* Whole-product cards in one flat list, not split into
                        category sections, each with a full frosted-glass
                        card background: tapping a card opens a sheet to
                        set the quantity and add it to the cart. */}
                    {filtered.map((p) => {
                      const inCart = cartQty(p.id);
                      const soldOut = p.stockQty <= 0;
                      return (
                        <GlassSurface
                          key={String(p.id)}
                          style={{ width: productCardWidth }}
                        >
                          <Pressable
                            onPress={() => openProduct(p)}
                            accessibilityRole="button"
                            accessibilityLabel={`View ${p.name} details`}
                            className="p-2 active:opacity-70"
                          >
                            <ProductImage
                              src={p.imageUrl}
                              alt={p.name}
                              size={productImageSize}
                              iconSize={20}
                              className={soldOut ? 'opacity-50' : ''}
                            />
                            <Text
                              className="mt-1.5 text-xs font-medium leading-tight text-ink"
                              numberOfLines={2}
                              style={{ minHeight: 32 }}
                            >
                              {p.name}
                            </Text>
                            {p.productCode ? (
                              <Text className="text-[11px] leading-tight text-gray600" numberOfLines={1}>
                                {p.productCode}
                              </Text>
                            ) : null}
                            <Text className="mt-0.5 text-sm font-bold leading-tight text-ink">
                              {formatMoney(p.price)}
                            </Text>
                            <Text className="text-[11px] leading-tight text-gray600">
                              {soldOut ? 'Out of stock' : `${p.stockQty} in stock`}
                            </Text>
                            {inCart > 0 ? (
                              <View className="mt-1.5 self-start rounded-full bg-black px-1.5 py-0.5">
                                <Text className="text-[11px] font-medium text-white">
                                  In cart: {inCart}
                                </Text>
                              </View>
                            ) : null}
                          </Pressable>
                        </GlassSurface>
                      );
                    })}
                  </View>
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

            {step === 'payment' &&
              (cart.length === 0 ? (
                <EmptyCart onBack={() => setStep('search')} />
              ) : (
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
                    disabled={busy || cart.length === 0 || changeDue < 0}
                  >
                    {busy ? 'Recording…' : 'Confirm Sale'}
                  </Button>
                </View>
              </>
              ))}
          </>
        )}
      </ScreenScroll>

      {/* Fixed Review Cart bar: pinned above the bottom tab bar so it stays
          put while scrolling back up instead of scrolling away with the
          content. It follows tab-bar visibility (hidden on scroll-down),
          except at the end of the list where it stays shown. */}
      {showCartBar && (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: tabBarHeight + 8,
          }}
        >
          <View
            pointerEvents={cartBarHidden ? 'none' : 'auto'}
            accessibilityElementsHidden={cartBarHidden}
            importantForAccessibility={cartBarHidden ? 'no-hide-descendants' : 'auto'}
            style={{
              width: '100%',
              maxWidth: contentMaxWidth,
              alignSelf: 'center',
              paddingHorizontal: contentPadding,
              opacity: cartBarHidden ? 0 : 1,
            }}
          >
            <GlassSurface variant="strong" blurred className="w-full">
              <View className="flex-row items-center justify-between gap-2 p-3">
                <Text className="min-w-0 flex-1 text-sm text-ink" numberOfLines={1}>
                  {totalCartQty} · <Text className="font-bold">{formatMoney(grandTotal)}</Text>
                </Text>
                <View className="relative">
                  <Button onPress={() => setStep('review')}>Review Cart</Button>
                  <CartCountBadge count={totalCartQty} />
                </View>
              </View>
            </GlassSurface>
          </View>
        </View>
      )}

      {/* Category/Product dropdown option sheets. */}
      <Sheet
        visible={picker !== null}
        onClose={() => setPicker(null)}
        title={picker === 'category' ? 'Category' : 'Product'}
      >
        {activePickerOptions.map((option, i) => {
          const isPicked = option.value === activePickerValue;
          return (
            <Pressable
              key={option.value || '__all'}
              onPress={() => {
                if (picker === 'category') handleCategoryChange(option.value);
                else handleProductChange(option.value);
                setPicker(null);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: isPicked }}
              accessibilityLabel={option.label}
              className={`flex-row items-center justify-between px-3 py-3 active:bg-white/60 ${
                i > 0 ? 'border-t border-gray200' : ''
              }`}
            >
              <Text
                className={`min-w-0 flex-1 text-sm text-ink ${isPicked ? 'font-semibold' : ''}`}
                numberOfLines={1}
              >
                {option.label}
              </Text>
              {isPicked ? <Check size={16} color="#16A34A" strokeWidth={2.5}  /> : null}
            </Pressable>
          );
        })}
        {activePickerOptions.length <= 1 ? (
          <Text className="px-3 py-3 text-sm text-gray600">No products available</Text>
        ) : null}
      </Sheet>

      {/* Quantity sheet for the tapped product card. */}
      <Sheet
        visible={!!selected}
        onClose={closeProduct}
        title={selected ? selected.name : ''}
        footer={
          added ? (
            <>
              <Button variant="secondary" className="flex-1" onPress={closeProduct}>
                Continue Adding
              </Button>
              <View className="relative flex-1">
                <Button
                  className="w-full"
                  onPress={() => {
                    closeProduct();
                    setStep('review');
                  }}
                >
                  Review Cart
                </Button>
                <CartCountBadge count={totalCartQty} />
              </View>
            </>
          ) : selectedRemaining <= 0 && selectedInCart > 0 ? (
            <>
              <Button variant="secondary" className="flex-1" onPress={closeProduct}>
                Close
              </Button>
              <View className="relative flex-1">
                <Button
                  className="w-full"
                  onPress={() => {
                    closeProduct();
                    setStep('review');
                  }}
                >
                  Review Cart
                </Button>
                <CartCountBadge count={totalCartQty} />
              </View>
            </>
          ) : (
            <>
              <Button variant="secondary" className="flex-1" onPress={closeProduct}>
                Cancel
              </Button>
              <Button className="flex-1" onPress={confirmAddToCart} disabled={!qtyValid}>
                Add to Cart
              </Button>
            </>
          )
        }
      >
        {selected && added ? (
          <View className="items-center gap-2 py-2">
            <Check size={32} color="#16A34A"  />
            <Text className="font-semibold text-ink">Added to cart</Text>
            <Text className="text-center text-sm text-gray600">
              {added.quantity} × {added.product.name} ·{' '}
              {formatMoney(added.product.price * added.quantity)}
            </Text>
            <Text className="text-center text-xs text-gray600">
              Cart total {formatMoney(grandTotal)} · {totalCartQty}{' '}
              {totalCartQty === 1 ? 'item' : 'items'}
            </Text>
          </View>
        ) : selected ? (
          <View className="gap-4">
            <View className="flex-row items-start gap-4">
              <ProductImage
                src={selected.imageUrl}
                alt={selected.name}
                size={112}
                iconSize={32}
              />
              <View className="min-w-0 flex-1 gap-1">
                <Text className="font-medium text-ink">{selected.name}</Text>
                <Text className="text-xs text-gray600">
                  {categoryOf(selected)}
                  {selected.productCode ? ` · ${selected.productCode}` : ''}
                </Text>
                <Text className="font-bold text-ink">{formatMoney(selected.price)}</Text>
                <Text className="text-xs text-gray600">
                  {selected.stockQty > 0 ? `${selected.stockQty} in stock` : 'Out of stock'}
                </Text>
                {selectedInCart > 0 ? (
                  <Text className="text-xs text-gray600">In cart: {selectedInCart}</Text>
                ) : null}
              </View>
            </View>

            <View>
              <Text className="mb-1.5 text-sm font-medium text-ink">Quantity</Text>
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => adjustQty(-1)}
                  disabled={!Number.isInteger(selectedQty) || selectedQty <= 1}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease quantity"
                  className={`rounded-lg border border-black bg-white/85 p-2.5 ${
                    !Number.isInteger(selectedQty) || selectedQty <= 1 ? 'opacity-40' : ''
                  }`}
                >
                  <Minus size={16} color="#DC2626"  />
                </Pressable>
                <TextInput
                  value={qtyText}
                  onChangeText={(text) => setQtyText(text.replace(/[^0-9]/g, ''))}
                  editable={selectedRemaining > 0}
                  keyboardType="numeric"
                  inputMode="numeric"
                  accessibilityLabel="Quantity"
                  style={{
                    width: 96,
                    borderWidth: 1,
                    borderColor: '#D4D4D4',
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 11,
                    textAlign: 'center',
                    fontSize: 14,
                    color: '#0A0A0A',
                    opacity: selectedRemaining > 0 ? 1 : 0.5,
                  }}
                />
                <Pressable
                  onPress={() => adjustQty(1)}
                  disabled={!Number.isInteger(selectedQty) || selectedQty >= selectedRemaining}
                  accessibilityRole="button"
                  accessibilityLabel="Increase quantity"
                  className={`rounded-lg border border-black bg-white/85 p-2.5 ${
                    !Number.isInteger(selectedQty) || selectedQty >= selectedRemaining
                      ? 'opacity-40'
                      : ''
                  }`}
                >
                  <Plus size={16} color="#16A34A"  />
                </Pressable>
                {selectedRemaining > 0 ? (
                  <Text className="text-xs text-gray600">Max {selectedRemaining} more</Text>
                ) : null}
              </View>
              {qtyError ? (
                <Text className="mt-1.5 text-xs font-medium text-ink">{qtyError}</Text>
              ) : null}
            </View>

            <View className="flex-row items-center justify-between border-t border-gray200 pt-3">
              <Text className="text-sm text-gray600">
                {Number.isInteger(selectedQty) && selectedQty > 0
                  ? `${selectedQty} × ${formatMoney(selected.price)}`
                  : 'Subtotal'}
              </Text>
              <Text className="text-sm font-bold text-ink">
                {formatMoney(
                  selected.price * (Number.isInteger(selectedQty) && selectedQty > 0 ? selectedQty : 0),
                )}
              </Text>
            </View>
          </View>
        ) : null}
      </Sheet>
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
  const stepBtn = `rounded-lg border border-black bg-white/85 ${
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
                      <Minus size={14} color="#DC2626"  />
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
                      <Plus size={14} color="#16A34A"  />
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
                      <Trash2 size={16} color="#DC2626"  />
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

// One of the linked Category/Product dropdown fields on the Sale tab, with
// no visible caption above it (accessibilityLabel still names the field for
// screen readers). Tapping it opens the option sheet for that dropdown.
function FilterDropdownField({ accessibilityLabel, valueLabel, onPress, disabled = false }) {
  return (
    <View className="min-w-0 flex-1">
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ? `${accessibilityLabel}: ${valueLabel}` : valueLabel}
        className="flex-row items-center justify-between gap-2 rounded-xl border border-gray300 bg-white/85 px-3.5 active:opacity-70"
        style={{ minHeight: 46, opacity: disabled ? 0.5 : 1 }}
      >
        <Text className="min-w-0 flex-1 text-sm text-ink" numberOfLines={1}>
          {valueLabel}
        </Text>
        <ChevronDown size={16} color="#475569"  />
      </Pressable>
    </View>
  );
}

// Popup count badge shown on Review Cart buttons: the total number of units
// in the cart (hidden when the cart is empty). `invert` keeps it readable on
// the solid-black active step pill. Hidden from screen readers because the
// button's own accessibility label already includes the count.
function CartCountBadge({ count, invert = false }) {
  if (!count) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`absolute -top-2 -right-2 items-center justify-center rounded-full border ${
        invert ? 'border-black bg-white' : 'border-white bg-black'
      }`}
      style={{ minWidth: 20, height: 20, paddingHorizontal: 4 }}
    >
      <Text
        className={`text-[11px] leading-none font-bold ${invert ? 'text-black' : 'text-white'}`}
      >
        {count > 99 ? '99+' : count}
      </Text>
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
