import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  SquarePlus,
  Minus,
  Trash,
  X,
  CreditCard,
  AlertTriangle,
  Truck,
  Check,
} from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatMoney } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import Modal from '../../components/Modal.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

export default function NewSale() {
  const toast = useToast();
  const ctx = useOutletContext() || {};
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [search, setSearch] = useState('');
  // Linked dropdown filters: '' means "all". The Product dropdown only lists
  // products in the selected category, and picking a product syncs the
  // Category dropdown to that product's category.
  const [categoryFilter, setCategoryFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');

  const [cart, setCart] = useState([]); // {product, quantity}
  const [step, setStep] = useState('search'); // search | review | payment
  // Product quantity modal: the product being viewed, the quantity typed in
  // it, and (after adding) a confirmation shown in the same modal.
  const [selected, setSelected] = useState(null);
  const [qtyText, setQtyText] = useState('1');
  const [added, setAdded] = useState(null); // {product, quantity} once added

  const [tendered, setTendered] = useState('');
  const [busy, setBusy] = useState(false);
  const [saleResult, setSaleResult] = useState(null); // receipt after commit

  async function loadProducts() {
    try {
      const res = await client.get('/products');
      setProducts(res.data.products.filter((p) => p.isActive));
    } catch (e) {
      toast.error('Could not load products');
    } finally {
      setLoadingProducts(false);
    }
  }

  useEffect(() => {
    loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refreshes stock levels in the background when returning to this tab.
  useRefreshOnTabActivate(loadProducts);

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

  // Adds `qty` of the modal's product to the cart (merging with any quantity
  // already in the cart) and switches the modal to its confirmation state,
  // from which the shopper can jump straight to reviewing the cart.
  function confirmAddToCart() {
    if (!selected) return;
    const qty = Number.parseInt(qtyText, 10);
    const inCart = cartQty(selected.id);
    if (!Number.isInteger(qty) || qty < 1) {
      toast.error('Enter a quantity of at least 1');
      return;
    }
    if (inCart + qty > selected.stockQty) {
      toast.error(`Only ${selected.stockQty} in stock for "${selected.name}"`);
      return;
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

  function removeLine(id) {
    setCart((prev) => prev.filter((c) => c.product.id !== id));
  }

  const grandTotal = useMemo(
    () => cart.reduce((s, c) => s + c.product.price * c.quantity, 0),
    [cart]
  );

  // Total units in the cart, shown as a popup count badge on every
  // Review Cart button so the shopper can see what will be reviewed.
  const totalCartQty = cart.reduce((sum, c) => sum + c.quantity, 0);

  const changeDue = useMemo(() => {
    const t = Number(tendered || 0);
    return t - grandTotal;
  }, [tendered, grandTotal]);

  // Quantity-modal state derived from the selected product and typed value.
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
    if (cart.length === 0) {
      toast.error('Cart is empty — add items before confirming the sale');
      return;
    }
    if (changeDue < 0) {
      toast.error('Amount tendered is less than the total');
      return;
    }
    setBusy(true);
    try {
      const res = await client.post('/sales', {
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
        amountTendered: Number(tendered),
      });
      setSaleResult(res.data);
      await loadProducts();
      if (ctx.refreshUnread) ctx.refreshUnread();
      toast.success('Sale recorded');
    } catch (e) {
      const { message } = extractError(e);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setCart([]);
    setTendered('');
    setSaleResult(null);
    setStep('search');
  }

  // -------- Low-stock alert panel after sale --------
  if (saleResult) {
    const low = saleResult.lowStock || [];
    return (
      <div className="space-y-5">
        <div className="glass border rounded-xl p-5">
          <div className="flex items-center gap-2 text-black">
            <Check size={18} strokeWidth={1.5}  color="#16A34A" />
            <h2 className="text-base font-semibold">Sale recorded</h2>
          </div>
          <p className="mt-1 text-sm text-black">
            Receipt <span className="font-medium text-black">{saleResult.sale.receiptNo}</span> ·{' '}
            {formatMoney(saleResult.sale.total)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => navigate(`/owner/receipt/${saleResult.sale.id}`)}
            >
              View Receipt
            </Button>
            <Button variant="ghost" onClick={startOver}>
              New Sale
            </Button>
          </div>
        </div>

        {low.length > 0 ? (
          <div className="glass border-2 border-primary rounded-xl p-5">
            <div className="flex items-center gap-2 text-black">
              <AlertTriangle size={18} strokeWidth={1.5}  color="#D97706" />
              <h3 className="text-sm font-semibold">Output: low-stock alert</h3>
            </div>
            <p className="mt-1 text-xs text-black">
              These items are at or below their reorder level.
            </p>
            <div className="mt-3 overflow-hidden border border-gray200 rounded-xl">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="border-b border-gray200 text-left text-xs text-black">
                      <th className="px-3 py-2 font-semibold">Product</th>
                      <th className="px-3 py-2 font-semibold text-right">Stock left</th>
                      <th className="px-3 py-2 font-semibold text-right">Reorder at</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray200">
                    {low.map((p) => (
                      <tr key={p.id} className="hover:bg-white/40">
                        <td className="px-3 py-2 text-sm text-black">{p.name}</td>
                        <td className="px-3 py-2 text-right text-sm text-black">{p.stockQty}</td>
                        <td className="px-3 py-2 text-right text-sm text-black">{p.reorderLevel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <Button
              className="mt-4 w-full"
              icon={Truck}
              onClick={() =>
                navigate('/owner/restock?create=1', {
                  state: { preselect: low.map((p) => p.id) },
                })
              }
            >
              Create Restock Request
            </Button>
          </div>
        ) : (
          <div className="glass border rounded-xl p-5 text-sm text-black">
            All items are sufficiently stocked. Continue to reports when ready.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Step tabs: clickable at any time to jump straight to that step
          (no numbering); the current step is highlighted with a solid
          black fill. Steps with an empty cart say so instead of failing. */}
      <div className="flex gap-2 text-xs font-medium">
        {['search', 'review', 'payment'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(s)}
            aria-current={step === s ? 'step' : undefined}
            aria-label={
              s === 'review' && totalCartQty > 0
                ? `Review Cart, ${totalCartQty} item(s) in cart`
                : undefined
            }
            className={`relative cursor-pointer px-3 py-1.5 rounded-xl border ${
              step === s
                ? 'bg-black text-white font-semibold border-black shadow-sm'
                : 'glass-field text-black border-gray300 hover:border-black'
            }`}
          >
            {s === 'search' ? 'Add Items' : s === 'review' ? 'Review Cart' : 'Payment'}
            {s === 'review' ? (
              <CartCountBadge count={totalCartQty} invert={step === s} />
            ) : null}
          </button>
        ))}
      </div>

      {step === 'search' && (
        <div className="space-y-4">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-black"
             color="#2563EB" />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name, code, or category"
              className="glass-field w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm placeholder:text-black placeholder:opacity-100 focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          {/* Linked Category → Product dropdown filters. Choosing a category
              repopulates the Product dropdown with that category's items;
              choosing a product syncs the category back. */}
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <select
                id="sale-category-filter"
                aria-label="Category"
                value={categories.includes(categoryFilter) ? categoryFilter : ''}
                onChange={(e) => handleCategoryChange(e.target.value)}
                disabled={loadingProducts}
                className="glass-field w-full rounded-xl border px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black disabled:opacity-50"
              >
                <option value="">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <select
                id="sale-product-filter"
                aria-label="Product"
                value={
                  categoryProducts.some((p) => String(p.id) === productFilter)
                    ? productFilter
                    : ''
                }
                onChange={(e) => handleProductChange(e.target.value)}
                disabled={loadingProducts}
                className="glass-field w-full rounded-xl border px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black disabled:opacity-50"
              >
                <option value="">All Products</option>
                {categoryProducts.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(search.trim() || categoryFilter || productFilter) &&
            !loadingProducts &&
            filtered.length > 0 && (
              <p className="text-sm text-on-bg">
                {filtered.length} {filtered.length === 1 ? 'product' : 'products'} found
                {search.trim() ? (
                  <>
                    {' '}
                    for “{search.trim()}”
                  </>
                ) : null}
                {categoryFilter ? (
                  <>
                    {' '}
                    in <span className="font-medium">{categoryFilter}</span>
                  </>
                ) : null}
                {productFilter
                  ? (() => {
                      const product = products.find(
                        (p) => String(p.id) === productFilter,
                      );
                      return product ? (
                        <>
                          {' '}
                          — <span className="font-medium">{product.name}</span>
                        </>
                      ) : null;
                    })()
                  : null}.
              </p>
            )}

          {loadingProducts ? (
            <SkeletonList rows={4} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No products found"
              hint="Try a different search, or clear the Category/Product filters. Add products from the Products screen first."
              action={
                search.trim() || categoryFilter || productFilter ? (
                  <Button variant="secondary" onClick={clearProductFilters}>
                    Clear Search & Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              <h2 className="col-span-full text-sm font-semibold text-on-bg">
                Product on Sale (Total of {products.length})
              </h2>
              {/* Whole-product cards in one flat list, not split into
                  category sections, each with a full frosted-glass card
                  background: tapping a card opens a modal to set the
                  quantity and add it to the cart. */}
              {filtered.map((p) => {
                const inCart = cartQty(p.id);
                const soldOut = p.stockQty <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openProduct(p)}
                    aria-label={`View ${p.name} details`}
                    className="glass border rounded-lg p-2 text-left transition-colors hover:border-black"
                  >
                    <ProductImage
                      src={p.imageUrl}
                      alt={p.name}
                      className={`aspect-[4/3] w-full ${soldOut ? 'opacity-50' : ''}`}
                      iconSize={20}
                    />
                    <p className="mt-1.5 min-h-8 text-xs font-medium leading-tight text-black line-clamp-2">
                      {p.name}
                    </p>
                    {p.productCode ? (
                      <p className="text-[11px] leading-tight text-black">{p.productCode}</p>
                    ) : null}
                    <p className="mt-0.5 text-sm font-bold leading-tight text-black">{formatMoney(p.price)}</p>
                    <p className="text-[11px] leading-tight text-black">
                      {soldOut ? 'Out of stock' : `${p.stockQty} in stock`}
                    </p>
                    {inCart > 0 ? (
                      <span className="mt-1.5 inline-block rounded-full bg-black px-1.5 py-0.5 text-[10px] font-medium text-white">
                        In cart: {inCart}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          <CartBar
            cart={cart}
            total={grandTotal}
            onReview={() => setStep('review')}
          />
        </div>
      )}

      {step === 'review' && (
        <div className="space-y-4">
          {cart.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="Cart is empty"
              hint="Go back and add items to this sale."
              action={
                <Button variant="secondary" onClick={() => setStep('search')}>
                  Add Items
                </Button>
              }
            />
          ) : (
            <>
              <SalesTable
                groups={groupedCart}
                editable
                onSetQty={setQty}
                onRemove={removeLine}
              />
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setStep('search')}>
                  More Items
                </Button>
                <Button className="flex-1" onClick={() => setStep('payment')}>
                  Proceed to Payment
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {step === 'payment' && (
        cart.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="Cart is empty"
            hint="Add items first — there is nothing to pay for yet."
            action={
              <Button variant="secondary" onClick={() => setStep('search')}>
                Add Items
              </Button>
            }
          />
        ) : (
        <div className="space-y-4">
          <SalesTable groups={groupedCart} />
          <div className="glass border rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-black">Grand total</span>
              <span className="font-bold text-black">{formatMoney(grandTotal)}</span>
            </div>
            <p className="text-xs text-black">Payment method: Cash only</p>
          </div>

          <div>
            <label className="block mb-1.5 text-sm font-medium text-on-bg">
              Amount tendered
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={tendered}
              onChange={(e) => setTendered(e.target.value)}
              className="glass-field w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-primary touch-target"
              placeholder="0.00"
            />
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-on-bg">Change due</span>
              <span className="font-semibold text-on-bg">
                {changeDue < 0 ? 'Insufficient' : formatMoney(changeDue)}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStep('review')} disabled={busy}>
              <X size={16}  color="#475569" /> Back to Cart
            </Button>
            <Button
              className="flex-1"
              onClick={confirmSale}
              disabled={busy || cart.length === 0 || changeDue < 0}
            >
              {busy ? 'Recording…' : 'Confirm Sale'}
            </Button>
          </div>
        </div>
        )
      )}

      {/* Quantity modal for the tapped product card. */}
      <Modal
        open={!!selected}
        onClose={closeProduct}
        title={selected ? selected.name : ''}
        footer={
          added ? (
            <>
              <Button variant="secondary" onClick={closeProduct}>
                Continue Adding
              </Button>
              <span className="relative inline-flex">
                <Button
                  onClick={() => {
                    closeProduct();
                    setStep('review');
                  }}
                >
                  Review Cart
                </Button>
                <CartCountBadge count={totalCartQty} />
              </span>
            </>
          ) : selectedRemaining <= 0 && selectedInCart > 0 ? (
            <>
              <Button variant="secondary" onClick={closeProduct}>
                Close
              </Button>
              <span className="relative inline-flex">
                <Button
                  onClick={() => {
                    closeProduct();
                    setStep('review');
                  }}
                >
                  Review Cart
                </Button>
                <CartCountBadge count={totalCartQty} />
              </span>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={closeProduct}>
                Cancel
              </Button>
              <Button onClick={confirmAddToCart} disabled={!qtyValid}>
                Add to Cart
              </Button>
            </>
          )
        }
      >
        {selected && added ? (
          <div className="space-y-2 py-2 text-center">
            <Check size={32} strokeWidth={1.5} className="mx-auto text-black"  color="#16A34A" />
            <p className="font-semibold text-black">Added to cart</p>
            <p className="text-sm text-black">
              {added.quantity} × {added.product.name} ·{' '}
              {formatMoney(added.product.price * added.quantity)}
            </p>
            <p className="text-xs text-black">
              Cart total {formatMoney(grandTotal)} · {totalCartQty}{' '}
              {totalCartQty === 1 ? 'item' : 'items'}
            </p>
          </div>
        ) : selected ? (
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <ProductImage
                src={selected.imageUrl}
                alt={selected.name}
                className="h-28 w-28 shrink-0"
                iconSize={32}
              />
              <div className="min-w-0 space-y-1">
                <p className="font-medium text-black">{selected.name}</p>
                <p className="text-xs text-black">
                  {categoryOf(selected)}
                  {selected.productCode ? ` · ${selected.productCode}` : ''}
                </p>
                <p className="font-bold text-black">{formatMoney(selected.price)}</p>
                <p className="text-xs text-black">
                  {selected.stockQty > 0 ? `${selected.stockQty} in stock` : 'Out of stock'}
                </p>
                {selectedInCart > 0 ? (
                  <p className="text-xs text-black">In cart: {selectedInCart}</p>
                ) : null}
              </div>
            </div>

            <div>
              <label htmlFor="sale-qty" className="mb-1.5 block text-sm font-medium text-black">
                Quantity
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustQty(-1)}
                  disabled={!Number.isInteger(selectedQty) || selectedQty <= 1}
                  aria-label="Decrease quantity"
                  className="inline-flex items-center justify-center rounded-lg border border-black p-2.5 text-black disabled:opacity-40 touch-target"
                >
                  <Minus size={16} strokeWidth={1.5}  color="#DC2626" />
                </button>
                <input
                  id="sale-qty"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={qtyText}
                  disabled={selectedRemaining <= 0}
                  onChange={(e) => setQtyText(e.target.value)}
                  className="glass-field w-24 rounded-xl border px-3 py-2.5 text-center text-sm focus:outline-none focus:ring-2 focus:ring-black disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => adjustQty(1)}
                  disabled={!Number.isInteger(selectedQty) || selectedQty >= selectedRemaining}
                  aria-label="Increase quantity"
                  className="inline-flex items-center justify-center rounded-lg border border-black p-2.5 text-black disabled:opacity-40 touch-target"
                >
                  <SquarePlus size={16} strokeWidth={1.5}  color="#16A34A" />
                </button>
                {selectedRemaining > 0 ? (
                  <span className="text-xs text-black">
                    Max {selectedRemaining} more
                  </span>
                ) : null}
              </div>
              {qtyError ? (
                <p className="mt-1.5 text-xs font-medium text-black">{qtyError}</p>
              ) : null}
            </div>

            <div className="flex items-center justify-between border-t border-gray200 pt-3 text-sm">
              <span className="text-black">
                {Number.isInteger(selectedQty) && selectedQty > 0
                  ? `${selectedQty} × ${formatMoney(selected.price)}`
                  : 'Subtotal'}
              </span>
              <span className="font-bold text-black">
                {formatMoney(
                  selected.price * (Number.isInteger(selectedQty) && selectedQty > 0 ? selectedQty : 0),
                )}
              </span>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function categoryOf(product) {
  return product?.category?.trim() || 'Uncategorized';
}

// Group entries by category (A→Z, Uncategorized last). `getProduct` returns
// the product each entry belongs to, so the same helper serves the product
// list and the cart/sales lines.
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
  return (
    <div className="space-y-4">
      {groups.map(({ category, items, subtotal }) => (
        <section key={category}>
          <div className="mb-2 flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-on-bg">{category}</h3>
            <span className="text-xs text-on-bg opacity-80">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </span>
          </div>
          <div className="glass border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-gray200 text-left text-xs text-black">
                    <th className="px-3 py-2 font-semibold">Product</th>
                    <th className="px-3 py-2 font-semibold">Category</th>
                    <th className="px-3 py-2 font-semibold text-right">Price</th>
                    <th className="px-3 py-2 font-semibold text-center">Qty</th>
                    <th className="px-3 py-2 font-semibold text-right">Amount</th>
                    {editable && (
                      <th className="px-3 py-2">
                        <span className="sr-only">Remove</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray200">
                  {items.map((c) => (
                    <tr key={c.product.id} className="hover:bg-white/40">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <ProductImage
                            src={c.product.imageUrl}
                            alt={c.product.name}
                            className="w-10 h-10 shrink-0"
                            iconSize={16}
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-black break-words">
                              {c.product.name}
                            </p>
                            {c.product.productCode ? (
                              <p className="text-xs text-black">{c.product.productCode}</p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-xs text-black whitespace-nowrap">
                        {category}
                      </td>
                      <td className="px-3 py-2 text-right text-black whitespace-nowrap">
                        {formatMoney(c.product.price)}
                      </td>
                      <td className="px-3 py-2">
                        {editable ? (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => onSetQty(c.product.id, c.quantity - 1)}
                              className="inline-flex items-center justify-center p-2 rounded-lg border border-black touch-target"
                              aria-label={`Decrease ${c.product.name}`}
                            >
                              <Minus size={14} strokeWidth={1.5}  color="#DC2626" />
                            </button>
                            <span className="w-8 text-center font-medium">{c.quantity}</span>
                            <button
                              onClick={() => onSetQty(c.product.id, c.quantity + 1)}
                              disabled={c.quantity >= c.product.stockQty}
                              className="inline-flex items-center justify-center p-2 rounded-lg border border-black disabled:opacity-40 touch-target"
                              aria-label={`Increase ${c.product.name}`}
                            >
                              <SquarePlus size={14} strokeWidth={1.5}  color="#16A34A" />
                            </button>
                          </div>
                        ) : (
                          <p className="text-center text-black">{c.quantity}</p>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-black whitespace-nowrap">
                        {formatMoney(c.product.price * c.quantity)}
                      </td>
                      {editable && (
                        <td className="px-3 py-2 text-right">
                          <button
                            onClick={() => onRemove(c.product.id)}
                            aria-label={`Remove ${c.product.name}`}
                            className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                          >
                            <Trash size={16} strokeWidth={1.5}  color="#DC2626" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between text-sm">
            <span className="text-on-bg">{category} subtotal</span>
            <span className="font-semibold text-on-bg">{formatMoney(subtotal)}</span>
          </div>
        </section>
      ))}
    </div>
  );
}

// Popup count badge shown on Review Cart buttons: the total number of units
// in the cart (hidden when the cart is empty). `invert` keeps it readable on
// the solid-black active step pill.
function CartCountBadge({ count, invert = false }) {
  if (!count) return null;
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -top-2 -right-2 flex h-5 min-w-[20px] items-center justify-center rounded-full border px-1 text-[11px] leading-none font-bold ${
        invert ? 'border-black bg-white text-black' : 'border-white bg-black text-white'
      }`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function CartBar({ cart, total, onReview }) {
  const itemCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(true);
  const [atBottom, setAtBottom] = useState(false);
  const lastY = useRef(0);

  // Same hide-on-scroll behaviour as the bottom tab bar (see BottomNav):
  // scrolling down hides the bar straight away, scrolling back up (or
  // nearing the top, or changing screen) brings it back and keeps it
  // pinned (sticky) in place. Showing needs only a small upward move
  // (>2px) while hiding needs a larger downward one (>6px), so the bar
  // reliably stays fixed on the way back up instead of flickering out
  // on jitter. The
  // exception is the end of the list: once the final product is reached
  // the bar stays shown, stuck in its place at the end of the list. That
  // stuck state latches with hysteresis — it engages within 24px of the
  // bottom and only releases once scrolled 240px away — so scroll bounce
  // at the end cannot make the bar flicker in and out.
  useEffect(() => {
    setVisible(true);
    setAtBottom(false);
    lastY.current = window.scrollY;
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      const distanceToBottom = maxY - y;
      setAtBottom((prev) =>
        distanceToBottom <= 24 ? true : distanceToBottom > 240 ? false : prev,
      );
      if (y < 80) {
        setVisible(true);
        lastY.current = y;
        return;
      }
      if (y - lastY.current > 6) {
        setVisible(false);
        lastY.current = y;
      } else if (lastY.current - y > 2) {
        setVisible(true);
        lastY.current = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      className={`glass-strong sticky bottom-20 md:bottom-4 border rounded-xl p-3 flex items-center justify-between gap-3 ${
        visible || atBottom ? '' : 'invisible pointer-events-none'
      }`}
    >
      <div className="text-sm">
        <span className="text-black">{itemCount} item(s) · </span>
        <span className="font-bold text-black">{formatMoney(total)}</span>
      </div>
      <div className="flex gap-2">
        <span className="relative inline-flex">
          <Button
            onClick={onReview}
            aria-label={
              itemCount > 0 ? `Review Cart, ${itemCount} item(s) in cart` : 'Review Cart'
            }
          >
            Review Cart
          </Button>
          <CartCountBadge count={itemCount} />
        </span>
      </div>
    </div>
  );
}
