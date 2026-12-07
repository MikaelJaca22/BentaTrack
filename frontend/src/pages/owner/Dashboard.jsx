import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  AlertTriangle,
  ArrowUpFromLine,
  ArrowRight,
  Tag,
  Receipt as ReceiptIcon,
} from 'lucide-react';
import client from '../../api/client.js';
import { formatMoney } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Badge from '../../components/Badge.jsx';
import ProductGallery from '../../components/ProductGallery.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

export default function Dashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [receipts, setReceipts] = useState([]);
  const [images, setImages] = useState([]);

  const load = useCallback(async () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      // The report endpoint aggregates over the whole date range in SQL, so
      // these figures are exact. Summing /sales here would only add up the
      // first page (50 rows) and silently under-report a busy day.
      // pagination.total counts every matching row, not just this page.
      const restockCount = async (status) => {
        const res = await client.get(`/restock?status=${status}&limit=1`);
        return res.data.pagination.total;
      };
      const [
        report,
        allReport,
        prod,
        inventory,
        linked,
        notif,
        pending,
        accepted,
        delivered,
        discrepancy,
        completed,
        declined,
        gallery,
      ] = await Promise.all([
        client.get(`/reports/sales?from=${today}&to=${today}`),
        client.get('/reports/sales'),
        client.get('/products?lowStock=true'),
        client.get('/reports/inventory'),
        client.get('/suppliers/linked'),
        client.get('/notifications?unread=true&limit=1'),
        restockCount('pending'),
        restockCount('accepted'),
        restockCount('delivered'),
        restockCount('discrepancy'),
        restockCount('completed'),
        restockCount('declined'),
        client.get('/products/gallery'),
      ]);
      const inventoryProducts = inventory.data.products || [];
      setStats({
        todaySales: report.data.summary.totalSales,
        todayCount: report.data.summary.transactionCount,
        lowStock: prod.data.products.length,
        pending,
        // Overall system summary (all time / whole catalogue).
        totalSales: allReport.data.summary.totalSales,
        totalTransactions: allReport.data.summary.transactionCount,
        itemsSold: allReport.data.summary.itemsSold,
        averageSale: allReport.data.summary.averageSale,
        productCount: inventory.data.summary.productCount,
        activeProducts: inventoryProducts.filter((p) => p.isActive).length,
        archivedProducts: inventoryProducts.filter((p) => !p.isActive).length,
        outOfStock: inventoryProducts.filter((p) => p.isActive && p.stockQty <= 0).length,
        unitsInStock: inventoryProducts
          .filter((p) => p.isActive)
          .reduce((s, p) => s + p.stockQty, 0),
        stockValue: inventory.data.summary.totalStockValue,
        linkedSuppliers: (linked.data.suppliers || []).length,
        unread: notif.data.unreadCount || 0,
        restock: { accepted, delivered, discrepancy, completed, declined },
        topProducts: (allReport.data.topProductsByQuantity || []).slice(0, 5),
      });
      setImages(gallery.data.images || []);
      // Recent receipts (any date) for the list.
      const recent = await client.get('/sales?limit=6');
      setReceipts(recent.data.sales);
    } catch (e) {
      toast.error('Could not load dashboard');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Refreshes figures in the background when returning to this tab.
  useRefreshOnTabActivate(load);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 bg-gray200 rounded-xl animate-pulse" />
          <div className="h-24 bg-gray200 rounded-xl animate-pulse" />
        </div>
        <SkeletonList rows={3} />
      </div>
    );
  }

  const restockTotal =
    stats.pending +
    stats.restock.accepted +
    stats.restock.delivered +
    stats.restock.discrepancy +
    stats.restock.completed +
    stats.restock.declined;
  const summaryRows = [
    ['Total sales (all time)', formatMoney(stats.totalSales), `${stats.totalTransactions} transactions`],
    ['Items sold', stats.itemsSold, `average sale ${formatMoney(stats.averageSale)}`],
    [
      'Products',
      stats.productCount,
      `${stats.activeProducts} active · ${stats.archivedProducts} archived · ${stats.outOfStock} out of stock`,
    ],
    ['Stock value', formatMoney(stats.stockValue), `${stats.unitsInStock} units in stock`],
    ['Low-stock items', stats.lowStock, 'at or below reorder level'],
    ['Linked suppliers', stats.linkedSuppliers, 'suppliers linked to this store'],
    [
      'Restock requests',
      restockTotal,
      `${stats.pending} pending · ${stats.restock.accepted} accepted · ${stats.restock.delivered} delivered · ${stats.restock.discrepancy} discrepancy · ${stats.restock.completed} completed${stats.restock.declined ? ` · ${stats.restock.declined} declined` : ''}`,
    ],
    ['Unread alerts', stats.unread, 'unread notifications'],
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={CreditCard}
          label="Today's Sales"
          value={formatMoney(stats.todaySales)}
          sub={`${stats.todayCount} transactions`}
        />
        <StatCard
          icon={AlertTriangle}
          label="Low Stock"
          value={stats.lowStock}
          sub="items to reorder"
        />
        <StatCard
          icon={ArrowUpFromLine}
          label="Pending Requests"
          value={stats.pending}
          sub="restock in flight"
        />
        <StatCard
          icon={Tag}
          label="Quick Action"
          value="New Sale"
          sub="record a cash sale"
          to="/owner/sale"
        />
      </div>

      <section>
        <h2 className="text-sm font-semibold text-on-bg mb-3">Overall Summary</h2>
        <div className="glass border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="px-4 py-2 font-semibold">Metric</th>
                  <th className="px-4 py-2 font-semibold text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {summaryRows.map(([label, value, sub]) => (
                  <tr key={label} className="hover:bg-white/40">
                    <td className="px-4 py-2.5 font-medium text-black">{label}</td>
                    <td className="px-4 py-2.5 text-right text-black">
                      <span className="font-semibold">{value}</span>
                      {sub ? <span className="block text-xs font-normal">{sub}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-on-bg">Top-Selling Products</h2>
          <span className="text-xs text-on-bg opacity-80">all time</span>
        </div>
        {stats.topProducts.length === 0 ? (
          <div className="glass border rounded-xl p-4 text-sm text-black">
            No sales yet — your top-selling products will appear here once sales are recorded.
          </div>
        ) : (
          <div className="glass border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-gray200 text-left text-xs text-black">
                    <th className="px-4 py-2 font-semibold">#</th>
                    <th className="px-4 py-2 font-semibold">Product</th>
                    <th className="px-4 py-2 font-semibold text-right">Sold</th>
                    <th className="px-4 py-2 font-semibold text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray200">
                  {stats.topProducts.map((p, i) => (
                    <tr key={`${p.name}-${i}`} className="hover:bg-white/40">
                      <td className="px-4 py-2.5 font-medium text-black">{i + 1}</td>
                      <td className="px-4 py-2.5 text-black">{p.name}</td>
                      <td className="px-4 py-2.5 text-right text-black">{p.quantity}</td>
                      <td className="px-4 py-2.5 text-right text-black">{formatMoney(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <ProductGallery
        images={images}
        hint="Add products with images to see the generated catalogue photos here."
      />

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-black">Recent Receipts</h2>
          <Link
            to="/owner/reports"
            className="text-xs font-medium text-black hover:text-primary inline-flex items-center gap-1"
          >
            View reports <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
        </div>

        {receipts.length === 0 ? (
          <EmptyState
            icon={ReceiptIcon}
            title="No sales recorded yet"
            hint="Start a new sale to record your first receipt."
            action={
              <Link to="/owner/sale">
                <button className="glass-field inline-flex items-center gap-1.5 text-black border border-black rounded-xl px-4 py-2.5 text-sm font-medium touch-target">
                  <Tag size={14} strokeWidth={1.5} /> New Sale
                </button>
              </Link>
            }
          />
        ) : (
          <div className="glass border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-sm">
                <thead>
                  <tr className="border-b border-gray200 text-left text-xs text-black">
                    <th className="px-4 py-2 font-semibold">Receipt</th>
                    <th className="hidden px-4 py-2 font-semibold md:table-cell">Date</th>
                    <th className="px-4 py-2 font-semibold text-right">Total</th>
                    <th className="px-4 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray200">
                  {receipts.map((r) => (
                    <tr key={r.id} className="hover:bg-white/40">
                      <td className="px-4 py-3">
                        <Link
                          to={`/owner/receipt/${r.id}`}
                          className="font-medium text-black hover:underline"
                        >
                          {r.receiptNo}
                        </Link>
                      </td>
                      <td className="hidden px-4 py-3 text-xs text-black whitespace-nowrap md:table-cell">{r.createdAt}</td>
                      <td className="px-4 py-3 text-right font-semibold text-black whitespace-nowrap">
                        {formatMoney(r.total)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge status="completed">Paid</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, to }) {
  const inner = (
    <div className="glass border rounded-xl p-4 h-full hover:border-primary transition-colors">
      <div className="flex items-center gap-2 text-black">
        <Icon size={16} />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-2 text-xl font-bold text-black break-words">{value}</p>
      <p className="text-xs text-black">{sub}</p>
    </div>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}
