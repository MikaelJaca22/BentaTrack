import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { History as HistoryIcon } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.jsx';
import Badge from '../../components/Badge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import Button from '../../components/Button.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

export default function History() {
  const toast = useToast();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(50);

  // Each status is requested separately. Filtering a single /restock page would
  // hide completed requests whenever 50 newer requests of other statuses pushed
  // them off the first page.
  const load = useCallback(async () => {
    try {
      const [done, declined] = await Promise.all([
        client.get(`/restock?status=completed&limit=${limit}`),
        client.get(`/restock?status=declined&limit=${limit}`),
      ]);
      const merged = [...done.data.requests, ...declined.data.requests].sort(
        (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))
      );
      setRows(merged);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, [limit, toast]);

  const hasMore = rows.length >= limit;

  useEffect(() => {
    load();
  }, [load]);

  // Refreshes history in the background when returning to this tab.
  useRefreshOnTabActivate(load);

  if (loading) return <SkeletonList rows={4} />;

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No history yet"
          hint="Completed and declined requests will appear here."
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
                  <th className="hidden px-4 py-2 font-semibold md:table-cell">Updated</th>
                  <th className="px-4 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {rows.map((r) => (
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
                      {formatDateTime(r.updatedAt)}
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

      {hasMore ? (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={() => setLimit((n) => n + 50)} disabled={loading}>
            {loading ? 'Loading...' : 'Load older'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
