import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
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
import { SkeletonList } from '../../components/Skeleton.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

export default function NewSale() {
  const toast = useToast();
  const ctx = useOutletContext() || {};
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [search, setSearch] = useState('');

  const [cart, setCart] = useState([]); // {product, quantity}
  const [step, setStep] = useState('search'); // search | review | payment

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.productCode || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const groupedProducts = useMemo(() => {
    const groups = new Map();
    for (const p of filtered) {
      const category = p.category?.trim() || 'Uncategorized';
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category).push(p);
    }
    return [...groups.entries()].sort(([a], [b]) => {
      if (a === 'Uncategorized') return 1;
      if (b === 'Uncategorized') return -1;
      return a.localeCompare(b);
    });
  }, [filtered]);

  const cartQty = (id) => cart.find((c) => c.product.id === id)?.quantity || 0;

  function addToCart(p) {
    if (p.stockQty <= 0) {
      toast.error('Out of stock');
      return;
    }
    const existing = cart.find((c) => c.product.id === p.id);
    if (existing && existing.quantity >= p.stockQty) {
      toast.error(`Only ${p.stockQty} in stock for "${p.name}"`);
      return;
    }
    setCart((prev) => {
      const found = prev.find((c) => c.product.id === p.id);
      if (found) {
        return prev.map((c) =>
          c.product.id === p.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { product: p, quantity: 1 }];
    });
    toast.info(`Added "${p.name}" to cart`);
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

  const changeDue = useMemo(() => {
    const t = Number(tendered || 0);
    return t - grandTotal;
  }, [tendered, grandTotal]);

  async function confirmSale() {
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
            <Check size={18} strokeWidth={1.5} />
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
              <AlertTriangle size={18} strokeWidth={1.5} />
              <h3 className="text-sm font-semibold">Output: low-stock alert</h3>
            </div>
            <p className="mt-1 text-xs text-black">
              These items are at or below their reorder level.
            </p>
            <div className="mt-3 divide-y divide-gray200 border border-gray200 rounded-xl">
              {low.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-3 py-2">
                  <span className="text-sm text-black">{p.name}</span>
                  <span className="text-xs text-black">
                    {p.stockQty} left · reorder at {p.reorderLevel}
                  </span>
                </div>
              ))}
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
      {/* Step tabs */}
      <div className="flex gap-2 text-xs font-medium">
        {['search', 'review', 'payment'].map((s, i) => (
          <span
            key={s}
            className={`px-3 py-1.5 rounded-xl border ${
              step === s
                ? 'glass-strong text-black border-black'
                : 'glass-field text-black border-gray300'
            }`}
          >
            {i + 1}. {s === 'search' ? 'Add Items' : s === 'review' ? 'Review Cart' : 'Payment'}
          </span>
        ))}
      </div>

      {step === 'search' && (
        <div className="space-y-4">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-black"
            />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name"
              className="glass-field w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm placeholder:text-black placeholder:opacity-100 focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          {loadingProducts ? (
            <SkeletonList rows={4} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No products found"
              hint="Type a product name. Add products from the Products screen first."
            />
          ) : (
            <div className="space-y-4">
              {groupedProducts.map(([category, items]) => (
                <section key={category}>
                  <div className="mb-2 flex items-baseline justify-between">
                    <h3 className="text-sm font-semibold text-on-bg">{category}</h3>
                    <span className="text-xs text-on-bg opacity-80">
                      {items.length} {items.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {items.map((p) => (
                      <div
                        key={p.id}
                        className="glass border rounded-xl p-3 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ProductImage
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-12 h-12 shrink-0"
                            iconSize={16}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-black truncate">{p.name}</p>
                            <p className="text-xs text-black">
                              {formatMoney(p.price)} · {p.stockQty} in stock
                              {p.productCode ? ` · ${p.productCode}` : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => addToCart(p)}
                          disabled={p.stockQty <= 0 || cartQty(p.id) >= p.stockQty}
                          aria-label={`Add ${p.name}`}
                          className="group inline-flex items-center justify-center p-2.5 rounded-lg border border-black text-black disabled:opacity-40 touch-target shrink-0"
                        >
                          <SquarePlus
                            size={16}
                            strokeWidth={1.5}
                            className="group-hover:scale-110"
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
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
        <div className="review-cart space-y-4">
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
              <div className="glass border rounded-xl divide-y divide-gray200">
                {cart.map((c) => (
                  <div key={c.product.id} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <ProductImage
                          src={c.product.imageUrl}
                          alt={c.product.name}
                          className="w-14 h-14 shrink-0"
                          iconSize={18}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-black truncate">
                            {c.product.name}
                          </p>
                          <p className="text-xs text-black">
                            {formatMoney(c.product.price)} each
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => removeLine(c.product.id)}
                        aria-label="Remove"
                        className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                      >
                        <Trash size={16} strokeWidth={1.5} />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setQty(c.product.id, c.quantity - 1)}
                          className="inline-flex items-center justify-center p-2 rounded-lg border border-black touch-target"
                          aria-label="Decrease"
                        >
                          <Minus size={14} strokeWidth={1.5} />
                        </button>
                        <span className="w-8 text-center text-sm font-medium">
                          {c.quantity}
                        </span>
                        <button
                          onClick={() => setQty(c.product.id, c.quantity + 1)}
                          disabled={c.quantity >= c.product.stockQty}
                          className="inline-flex items-center justify-center p-2 rounded-lg border border-black disabled:opacity-40 touch-target"
                          aria-label="Increase"
                        >
                          <SquarePlus size={14} strokeWidth={1.5} />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-black">
                        {formatMoney(c.product.price * c.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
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
        <div className="space-y-4">
          <div className="glass border rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-black">Grand total</span>
              <span className="font-bold text-black">{formatMoney(grandTotal)}</span>
            </div>
            <p className="text-xs text-black">Payment method: Cash only</p>
          </div>

          <div>
            <label className="block mb-1.5 text-sm font-medium text-black">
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
              <span className="text-black">Change due</span>
              <span
                className={`font-semibold ${
                  changeDue < 0 ? 'text-black' : 'text-black'
                }`}
              >
                {changeDue < 0 ? 'Insufficient' : formatMoney(changeDue)}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStep('review')} disabled={busy}>
              <X size={16} /> Back to Cart
            </Button>
            <Button
              className="flex-1"
              onClick={confirmSale}
              disabled={busy || changeDue < 0}
            >
              {busy ? 'Recording…' : 'Confirm Sale'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function CartBar({ cart, total, onReview }) {
  return (
    <div className="glass-strong sticky bottom-20 md:bottom-4 border rounded-xl p-3 flex items-center justify-between gap-3">
      <div className="text-sm">
        <span className="text-black">{cart.length} item(s) · </span>
        <span className="font-bold text-black">{formatMoney(total)}</span>
      </div>
      <div className="flex gap-2">
        <Button onClick={onReview} disabled={cart.length === 0}>
          Review Cart
        </Button>
      </div>
    </div>
  );
}
