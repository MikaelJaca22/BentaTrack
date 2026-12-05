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
      const [report, prod, restock, gallery] = await Promise.all([
        client.get(`/reports/sales?from=${today}&to=${today}`),
        client.get('/products?lowStock=true'),
        client.get('/restock?status=pending&limit=1'),
        client.get('/products/gallery'),
      ]);
      setStats({
        todaySales: report.data.summary.totalSales,
        todayCount: report.data.summary.transactionCount,
        lowStock: prod.data.products.length,
        // pagination.total counts every matching row, not just this page.
        pending: restock.data.pagination.total,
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
          <div className="glass border rounded-xl divide-y divide-gray200">
            {receipts.map((r) => (
              <Link
                key={r.id}
                to={`/owner/receipt/${r.id}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-gray100"
              >
                <div>
                  <p className="text-sm font-medium text-black">{r.receiptNo}</p>
                  <p className="text-xs text-black">{r.createdAt}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-black">
                    {formatMoney(r.total)}
                  </p>
                  <Badge status="completed">Paid</Badge>
                </div>
              </Link>
            ))}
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
      <p className="mt-2 text-xl font-bold text-black truncate">{value}</p>
      <p className="text-xs text-black">{sub}</p>
    </div>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}
