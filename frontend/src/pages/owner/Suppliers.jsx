import { useEffect, useState, useCallback } from 'react';
import { Link2, Trash, Search, UserPlus, UsersRound } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import Badge from '../../components/Badge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';
import { formatDateTime } from '../../config.js';

export default function Suppliers() {
  const toast = useToast();
  const [linked, setLinked] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [toUnlink, setToUnlink] = useState(null);

  const loadLinked = useCallback(async () => {
    try {
      const res = await client.get('/suppliers/linked');
      setLinked(res.data.suppliers);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadLinked();
  }, [loadLinked]);

  // Refreshes linked suppliers in the background when returning to this tab.
  useRefreshOnTabActivate(loadLinked);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await client.get(`/suppliers/search?q=${encodeURIComponent(term)}`);
        const linkedIds = new Set(linked.map((l) => l.id));
        setResults(res.data.suppliers.filter((s) => !linkedIds.has(s.id)));
      } catch (e) {
        toast.error(extractError(e).message);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q, linked, toast]);

  async function link(supplierId) {
    try {
      await client.post('/suppliers/link', { supplierId });
      toast.success('Supplier linked');
      setQ('');
      setResults([]);
      await loadLinked();
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  async function doUnlink() {
    try {
      await client.delete(`/suppliers/link/${toUnlink.id}`);
      toast.success('Supplier unlinked');
      setToUnlink(null);
      await loadLinked();
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  return (
    <div className="space-y-5">
      <section>
        <h2 className="text-sm font-semibold text-on-bg mb-3">Linked Suppliers</h2>
        {loading ? (
          <SkeletonList rows={2} />
        ) : linked.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title="No linked suppliers"
            hint="Search below to link suppliers who have created their own accounts."
          />
        ) : (
          <div className="glass border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-gray200 text-left text-xs text-black">
                    <th className="px-4 py-2 font-semibold">Supplier</th>
                    <th className="px-4 py-2 font-semibold">Username</th>
                    <th className="px-4 py-2 font-semibold">Linked</th>
                    <th className="px-4 py-2">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray200">
                  {linked.map((s) => (
                    <tr key={s.id} className="hover:bg-white/40">
                      <td className="px-4 py-3 font-medium text-black">{s.name}</td>
                      <td className="px-4 py-3 text-black">@{s.username}</td>
                      <td className="px-4 py-3 text-xs text-black whitespace-nowrap">
                        {formatDateTime(s.linkedAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setToUnlink(s)}
                          aria-label={`Unlink ${s.name}`}
                          className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
                        >
                          <Trash size={16} strokeWidth={1.5}  color="#DC2626" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-on-bg mb-3">Register Supplier (find an account)</h2>
        <div className="relative mb-3">
          <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-black"  color="#2563EB" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search suppliers by name or username"
            className="glass-field w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm placeholder:text-black placeholder:opacity-100 focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
        {q.trim() === '' ? (
          <p className="text-xs text-on-bg opacity-90">
            Only suppliers who created their own accounts can be linked. There are no preloaded
            suppliers.
          </p>
        ) : searching ? (
          <SkeletonList rows={2} />
        ) : results.length === 0 ? (
          <p className="text-sm text-on-bg">No matching suppliers found.</p>
        ) : (
          <div className="glass border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-gray200 text-left text-xs text-black">
                    <th className="px-4 py-2 font-semibold">Supplier</th>
                    <th className="px-4 py-2 font-semibold">Username</th>
                    <th className="px-4 py-2">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray200">
                  {results.map((s) => (
                    <tr key={s.id} className="hover:bg-white/40">
                      <td className="px-4 py-3 font-medium text-black">{s.name}</td>
                      <td className="px-4 py-3 text-black">@{s.username}</td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="secondary" icon={UserPlus} onClick={() => link(s.id)}>
                          Link
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!toUnlink}
        destructive
        title="Unlink supplier?"
        message={`Unlink "${toUnlink?.name}" from your store? Existing requests remain.`}
        confirmLabel="Unlink"
        onConfirm={doUnlink}
        onClose={() => setToUnlink(null)}
      />
    </div>
  );
}
