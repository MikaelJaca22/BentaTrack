import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import Badge from '../../components/Badge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

const FILTERS = [
  { id: '', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'discrepancy', label: 'Discrepancy' },
];

export default function Requests() {
  const toast = useToast();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const q = filter ? `?status=${filter}&limit=200` : '?limit=200';
      const res = await client.get(`/restock${q}`);
      setRequests(res.data.requests);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, [filter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Refreshes requests in the background when returning to this tab.
  useRefreshOnTabActivate(load);

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap ${
              filter === f.id
                ? 'glass-strong text-black border-black'
                : 'glass-field text-black border-gray300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonList rows={4} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No requests"
          hint="There are no requests matching this filter."
        />
      ) : (
        <div className="glass border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="px-4 py-2 font-semibold">Request</th>
                  <th className="px-4 py-2 font-semibold">Store</th>
                  <th className="px-4 py-2 font-semibold text-right">Items</th>
                  <th className="hidden px-4 py-2 font-semibold md:table-cell">Created</th>
                  <th className="px-4 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {requests.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => navigate(`/supplier/request/${r.id}`)}
                    className="cursor-pointer transition-colors hover:bg-gray100"
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/supplier/request/${r.id}`);
                        }}
                        className="font-medium text-black hover:!shadow-none"
                      >
                        Request #{r.id}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/supplier/request/${r.id}`);
                        }}
                        className="text-left text-black hover:!shadow-none"
                      >
                        {r.counterpart || '—'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right text-black">{r.itemCount}</td>
                    <td className="hidden px-4 py-3 text-xs text-black whitespace-nowrap md:table-cell">
                      {formatDateTime(r.createdAt)}
                    </td>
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
    </div>
  );
}
