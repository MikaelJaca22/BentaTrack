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
  const [counts, setCounts] = useState({ pending: 0, accepted: 0, delivered: 0 });
  const [recent, setRecent] = useState([]);
  const [images, setImages] = useState([]);

  const load = useCallback(async () => {
    try {
      // Counts must come from the server: filtering a single page of /restock would
      // under-report once a supplier has more than 50 requests. limit=1 is
      // enough because pagination.total counts every matching row.
      const countFor = async (status) => {
        const res = await client.get(`/restock?status=${status}&limit=1`);
        return res.data.pagination.total;
      };
      const [pending, accepted, delivered, all, gallery] = await Promise.all([
        countFor('pending'),
        countFor('accepted'),
        countFor('delivered'),
        client.get('/restock?limit=6'),
        client.get('/products/gallery'),
      ]);
      setCounts({ pending, accepted, delivered });
      setRecent(all.data.requests);
      setImages(gallery.data.images || []);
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Stat icon={Mail} label="Pending" value={counts.pending} />
        <Stat icon={CheckCircle2} label="Accepted" value={counts.accepted} />
        <Stat icon={ArrowUpFromLine} label="Awaiting verify" value={counts.delivered} />
      </div>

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
          <div className="glass border rounded-xl divide-y divide-gray200">
            {recent.map((r) => (
              <Link
                key={r.id}
                to={`/supplier/request/${r.id}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-gray100"
              >
                <div>
                  <p className="text-sm font-medium text-black">Request #{r.id}</p>
                  <p className="text-xs text-black">
                    {r.itemCount} item(s) · {r.counterpart}
                  </p>
                </div>
                <Badge status={r.status} />
              </Link>
            ))}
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
