import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellDot, CheckCheck, Box, Trash, ArrowUpFromLine } from 'lucide-react';
import client, { extractError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import Button from './Button.jsx';
import EmptyState from './EmptyState.jsx';
import { SkeletonList } from './Skeleton.jsx';
import useRefreshOnTabActivate from '../hooks/useRefreshOnTabActivate.js';

const TYPE_ICON = {
  low_stock: Box,
  restock_new: ArrowUpFromLine,
  restock_accepted: ArrowUpFromLine,
  restock_delivered: ArrowUpFromLine,
  restock_completed: ArrowUpFromLine,
  restock_declined: ArrowUpFromLine,
  restock_discrepancy: ArrowUpFromLine,
};

export default function NotificationsView({ refreshUnread }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageInfo, setPageInfo] = useState({ hasMore: false, offset: 0 });
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(() => {
    client
      .get('/notifications')
      .then((res) => {
        setItems(res.data.notifications);
        setPageInfo(res.data.pagination);
      })
      .catch((e) => toast.error(extractError(e).message))
      .finally(() => setLoading(false));
  }, [toast]);

  // Fetch the next page and append. The server returns rows newest-first, so
  // offset pagination is stable as long as new notifications don't arrive
  // mid-scroll; a duplicate id is filtered out as a safety net.
  const loadMore = useCallback(async () => {
    if (!pageInfo.hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const nextOffset = pageInfo.offset + (pageInfo.limit || 50);
      const res = await client.get('/notifications', {
        params: { offset: nextOffset, limit: 50 },
      });
      setItems((prev) => {
        const seen = new Set(prev.map((n) => n.id));
        return [...prev, ...res.data.notifications.filter((n) => !seen.has(n.id))];
      });
      setPageInfo(res.data.pagination);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoadingMore(false);
    }
  }, [pageInfo, loadingMore, toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Refreshes the inbox in the background when returning to this tab.
  useRefreshOnTabActivate(load);

  async function markRead(n) {
    try {
      await client.patch(`/notifications/${n.id}/read`);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      if (refreshUnread) refreshUnread();
      // Deep-link restock notifications to the right area for the role.
      if (n.referenceType === 'restock_request') {
        if (user.role === 'store_owner') navigate(`/owner/restock/${n.referenceId}`);
        else navigate(`/supplier/request/${n.referenceId}`);
      }
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  async function markAll() {
    try {
      await client.patch('/notifications/read-all');
      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
      if (refreshUnread) refreshUnread();
      toast.success('All marked read');
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  async function clearAll() {
    try {
      await client.delete('/notifications');
      setItems([]);
      if (refreshUnread) refreshUnread();
      toast.success('Notifications cleared');
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  if (loading) return <SkeletonList rows={4} />;

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2 no-print">
        {items.some((n) => !n.isRead) ? (
          <Button variant="secondary" icon={CheckCheck} onClick={markAll}>
            Mark all read
          </Button>
        ) : null}
        {items.length > 0 ? (
          <Button variant="secondary" icon={Trash} onClick={clearAll}>
            Clear notifications
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={BellDot}
          title="No notifications"
          hint="Low-stock alerts and restock updates will appear here."
        />
      ) : (
        <div className="glass border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="px-4 py-2 font-semibold">Notification</th>
                  <th className="px-4 py-2 font-semibold">Message</th>
                  <th className="hidden px-4 py-2 font-semibold md:table-cell">Date</th>
                  <th className="px-4 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {items.map((n) => {
                  const Icon = TYPE_ICON[n.type] || BellDot;
                  return (
                    <tr key={n.id} className={n.isRead ? 'opacity-60' : 'hover:bg-white/40'}>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (!n.isRead) markRead(n);
                            else if (n.referenceType === 'restock_request') {
                              if (user.role === 'store_owner')
                                navigate(`/owner/restock/${n.referenceId}`);
                              else navigate(`/supplier/request/${n.referenceId}`);
                            }
                          }}
                          className="flex items-center gap-2 text-left"
                        >
                          <span className="text-black shrink-0">
                            <Icon size={18} strokeWidth={1.5} />
                          </span>
                          <span className="font-medium text-black">{n.title}</span>
                          {!n.isRead ? (
                            <span
                              className="w-2 h-2 rounded-full bg-primary shrink-0"
                              aria-label="unread"
                            />
                          ) : null}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-black">{n.body}</td>
                      <td className="hidden px-4 py-3 text-xs text-black whitespace-nowrap md:table-cell">{n.createdAt}</td>
                      <td className="px-4 py-3 text-xs text-black whitespace-nowrap">
                        {n.isRead ? 'Read' : 'Unread'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pageInfo.hasMore ? (
        <div className="flex justify-center no-print">
          <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading...' : 'Load older'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
