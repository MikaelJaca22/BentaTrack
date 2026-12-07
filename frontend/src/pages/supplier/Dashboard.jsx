import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, CheckCircle2, ArrowUpFromLine, ArrowRight } from 'lucide-react';
import client from '../../api/client.js';
import { useToast } from '../../components/Toast.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Badge from '../../components/Badge.jsx';
import ProductGallery from '../../components/ProductGallery.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

export default function SupplierDashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({
    pending: 0,
    accepted: 0,
    delivered: 0,
    discrepancy: 0,
    completed: 0,
    declined: 0,
    total: 0,
    unread: 0,
  });
  const [recent, setRecent] = useState([]);
  const [images, setImages] = useState([]);
  const [topProducts, setTopProducts] = useState([]);

  const load = useCallback(async () => {
    try {
      // Counts must come from the server: filtering a single page of /restock would
      // under-report once a supplier has more than 50 requests. limit=1 is
      // enough because pagination.total counts every matching row.
      const countFor = async (status) => {
        const res = await client.get(`/restock?status=${status}&limit=1`);
        return res.data.pagination.total;
      };
      const [pending, accepted, delivered, discrepancy, completed, declined, totalRes, notif, all, gallery, top] =
        await Promise.all([
          countFor('pending'),
          countFor('accepted'),
          countFor('delivered'),
          countFor('discrepancy'),
          countFor('completed'),
          countFor('declined'),
          client.get('/restock?limit=1'),
          client.get('/notifications?unread=true&limit=1'),
          client.get('/restock?limit=6'),
          client.get('/products/gallery'),
          client.get('/restock/top-products'),
        ]);
      setCounts({
        pending,
        accepted,
        delivered,
        discrepancy,
        completed,
        declined,
        total: totalRes.data.pagination.total,
        unread: notif.data.unreadCount || 0,
      });
      setRecent(all.data.requests);
      setImages(gallery.data.images || []);
      setTopProducts(top.data.products || []);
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
        <div className="grid grid-cols-3 gap-3">
          <div className="h-24 bg-gray200 rounded-xl animate-pulse" />
          <div className="h-24 bg-gray200 rounded-xl animate-pulse" />
          <div className="h-24 bg-gray200 rounded-xl animate-pulse" />
        </div>
        <SkeletonList rows={3} />
      </div>
    );
  }

  const summaryRows = [
    ['Total requests', counts.total, 'restock requests from linked stores'],
    ['Pending', counts.pending, 'waiting for your response'],
    ['Accepted', counts.accepted, 'accepted, awaiting delivery'],
    ['Delivered', counts.delivered, 'awaiting store verification'],
    ['Discrepancy', counts.discrepancy, 'reported by a store, needs re-delivery'],
    ['Completed', counts.completed, 'verified by stores'],
    ['Declined', counts.declined, 'declined with a reason'],
    ['Unread alerts', counts.unread, 'unread notifications'],
    ['Product photos', images.length, 'catalogue photos from linked stores'],
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Stat icon={Mail} label="Pending" value={counts.pending} />
        <Stat icon={CheckCircle2} label="Accepted" value={counts.accepted} />
        <Stat icon={ArrowUpFromLine} label="Awaiting verify" value={counts.delivered} />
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
          <span className="text-xs text-on-bg opacity-80">most ordered · all time</span>
        </div>
        {topProducts.length === 0 ? (
          <div className="glass border rounded-xl p-4 text-sm text-black">
            No orders yet — your most-ordered products will appear here once stores send you
            requests.
          </div>
        ) : (
          <div className="glass border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-gray200 text-left text-xs text-black">
                    <th className="px-4 py-2 font-semibold">#</th>
                    <th className="px-4 py-2 font-semibold">Product</th>
                    <th className="px-4 py-2 font-semibold text-right">Ordered</th>
                    <th className="px-4 py-2 font-semibold text-right">Requests</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray200">
                  {topProducts.map((p, i) => (
                    <tr key={`${p.name}-${i}`} className="hover:bg-white/40">
                      <td className="px-4 py-2.5 font-medium text-black">{i + 1}</td>
                      <td className="px-4 py-2.5 text-black">{p.name}</td>
                      <td className="px-4 py-2.5 text-right text-black">{p.quantity}</td>
                      <td className="px-4 py-2.5 text-right text-black">{p.requests}</td>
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
        hint="Product photos from the stores linked to your supplier account will appear here."
      />

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-black">Recent Requests</h2>
          <Link
            to="/supplier/requests"
            className="text-xs font-medium text-black hover:text-primary inline-flex items-center gap-1"
          >
            All requests <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState
            icon={Mail}
            title="No requests yet"
            hint="Restock requests from store owners will appear here."
          />
        ) : (
          <div className="glass border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-gray200 text-left text-xs text-black">
                    <th className="px-4 py-2 font-semibold">Request</th>
                    <th className="px-4 py-2 font-semibold">Store</th>
                    <th className="px-4 py-2 font-semibold text-right">Items</th>
                    <th className="px-4 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray200">
                  {recent.map((r) => (
                    <tr key={r.id} className="hover:bg-white/40">
                      <td className="px-4 py-3">
                        <Link
                          to={`/supplier/request/${r.id}`}
                          className="font-medium text-black hover:underline"
                        >
                          Request #{r.id}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-black">{r.counterpart || '—'}</td>
                      <td className="px-4 py-3 text-right text-black">{r.itemCount}</td>
                      <td className="px-4 py-3">
                        <Badge status={r.status} />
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

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="glass border rounded-xl p-4">
      <div className="flex items-center gap-2 text-black">
        <Icon size={15} />
        <span className="text-[11px] font-medium">{label}</span>
      </div>
      <p className="mt-1.5 text-2xl font-bold text-black">{value}</p>
    </div>
  );
}
