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
import { formatMoney, formatDateShort, formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Badge from '../../components/Badge.jsx';
import { toneForIcon } from '../../utils/iconColors.js';
import {
  SummaryCard,
  SummaryBarList,
  SummaryStackedBar,
  SummaryColumnChart,
  SummaryTrendChart,
  SummaryHorizontalChart,
  SummaryDonutChart,
  compactMoney,
} from '../../components/SummaryGraphs.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

export default function Dashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [receipts, setReceipts] = useState([]);

  const load = useCallback(async () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      // Sales-trend window: the last 14 calendar days including today,
      // matching the `day` strings the report aggregates by.
      const trendStart = new Date();
      trendStart.setDate(trendStart.getDate() - 13);
      const trendFrom = trendStart.toISOString().slice(0, 10);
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
        trendReport,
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
      ] = await Promise.all([
        client.get(`/reports/sales?from=${today}&to=${today}`),
        client.get('/reports/sales'),
        client.get(`/reports/sales?from=${trendFrom}&to=${today}`),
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
      ]);
      // Fill any days with no sales as ₱0 so the trend graph is continuous.
      const dailyByDay = new Map(
        (trendReport.data.daily || []).map((d) => [d.day, d]),
      );
      const dailySales = [];
      for (let i = 13; i >= 0; i -= 1) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const day = d.toISOString().slice(0, 10);
        const row = dailyByDay.get(day);
        dailySales.push({
          day,
          label: formatDateShort(day),
          revenue: row?.revenue || 0,
          txns: row?.txns || 0,
        });
      }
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
        dailySales,
      });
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
  // Overall Summary charts: each chart groups values that share a unit (₱,
  // counts) or a denominator (product/restock totals) so its bars are
  // comparable. Daily revenue for the trend graph comes from the 14-day
  // sales report, with sale-free days filled as ₱0 in `load`.
  const restockStatuses = [
    { label: 'Pending', value: stats.pending },
    { label: 'Accepted', value: stats.restock.accepted },
    { label: 'Delivered', value: stats.restock.delivered },
    { label: 'Discrepancy', value: stats.restock.discrepancy },
    { label: 'Completed', value: stats.restock.completed },
    { label: 'Declined', value: stats.restock.declined },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={CreditCard}
          iconColor="#16A34A"
          iconFill="#DCFCE7"
          label="Today's Sales"
          value={formatMoney(stats.todaySales)}
          sub={`${stats.todayCount} transactions`}
        />
        <StatCard
          icon={AlertTriangle}
          iconColor="#D97706"
          iconFill="#FEF3C7"
          label="Low Stock"
          value={stats.lowStock}
          sub="items to reorder"
        />
        <StatCard
          icon={ArrowUpFromLine}
          iconColor="#7C3AED"
          iconFill="#EDE9FE"
          label="Pending Requests"
          value={stats.pending}
          sub="restock in flight"
        />
        <StatCard
          icon={Tag}
          iconColor="#2563EB"
          iconFill="#DBEAFE"
          label="Quick Action"
          value="New Sale"
          sub="record a cash sale"
          to="/owner/sale"
        />
      </div>

      <section>
        <h2 className="text-sm font-semibold text-on-bg mb-3">Overall Summary</h2>
        <div className="grid items-start gap-3 md:grid-cols-2">
          <SummaryCard title="Sales Trend" note="Daily revenue · last 14 days" className="md:col-span-2">
            <SummaryTrendChart data={stats.dailySales} />
          </SummaryCard>

          <SummaryCard title="Sales" note="₱ amounts · total is all-time">
            <SummaryColumnChart
              formatY={compactMoney}
              formatValue={(v) => formatMoney(v)}
              showLabels
              data={[
                { label: "Today's sales", value: stats.todaySales },
                { label: 'Total sales', value: stats.totalSales },
                { label: 'Average sale', value: stats.averageSale },
                { label: 'Stock value', value: stats.stockValue },
              ]}
            />
          </SummaryCard>

          <SummaryCard title="Top-Selling Products" note="Units sold · all time">
            <SummaryHorizontalChart
              formatValue={(v, row) => (row ? `${v} sold · ${formatMoney(row.revenue)}` : v)}
              data={stats.topProducts.map((p) => ({
                label: p.name,
                value: p.quantity,
                revenue: p.revenue,
              }))}
            />
          </SummaryCard>

          <SummaryCard title="Products" note={`${stats.productCount} products`}>
            <SummaryDonutChart
              segments={[
                { label: 'Active', value: stats.activeProducts },
                { label: 'Archived', value: stats.archivedProducts },
              ]}
            />
            <SummaryBarList
              max={stats.productCount}
              bars={[
                { label: 'Out of stock', value: stats.outOfStock, sub: 'share of all products' },
                { label: 'Low-stock items', value: stats.lowStock, sub: 'at or below reorder level' },
              ]}
            />
          </SummaryCard>

          <SummaryCard title="Restock Requests" note={`${restockTotal} total`}>
            <SummaryStackedBar segments={restockStatuses} />
            <SummaryColumnChart data={restockStatuses} showLabels />
          </SummaryCard>

          <SummaryCard title="Store Activity" note="Counts · all time" className="md:col-span-2">
            <SummaryColumnChart
              showLabels
              data={[
                { label: 'Transactions', value: stats.totalTransactions },
                { label: 'Items sold', value: stats.itemsSold },
                { label: 'Units in stock', value: stats.unitsInStock },
                { label: 'Linked suppliers', value: stats.linkedSuppliers },
                { label: 'Unread alerts', value: stats.unread },
              ]}
            />
          </SummaryCard>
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

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-on-bg">Recent Receipts</h2>
          <Link
            to="/owner/reports"
            className="text-xs font-medium text-on-bg inline-flex items-center gap-1"
          >
            View reports <ArrowRight size={14} strokeWidth={1.5}  color="#475569" />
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
                  <Tag size={14} strokeWidth={1.5}  color="#2563EB" /> New Sale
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
                      <td className="hidden px-4 py-3 text-xs text-black whitespace-nowrap md:table-cell">{formatDateTime(r.createdAt)}</td>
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

function StatCard({ icon: Icon, label, value, sub, to, iconColor, iconFill }) {
  const tone = toneForIcon(Icon);
  const inner = (
    <div
      className={`${
        tone ? `${tone.tint} rounded-xl` : 'glass border rounded-xl hover:border-primary'
      } p-4 h-full transition-colors`}
    >
      <div className="flex items-center gap-2 text-black">
        <Icon size={16} color={iconColor} fill={iconFill ?? 'none'} />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-2 text-xl font-bold text-black break-words">{value}</p>
      <p className="text-xs text-black">{sub}</p>
    </div>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}
