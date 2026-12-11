import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellDot, CheckCheck, Box, Trash, ArrowUpFromLine, X } from 'lucide-react';
import client, { extractError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import { SkeletonList } from './Skeleton.jsx';
import { formatDateTime } from '../config.js';
import { colorForIcon } from '../utils/iconColors.js';

const TYPE_ICON = {
  low_stock: Box,
  restock_new: ArrowUpFromLine,
  restock_accepted: ArrowUpFromLine,
  restock_delivered: ArrowUpFromLine,
  restock_completed: ArrowUpFromLine,
  restock_declined: ArrowUpFromLine,
  restock_discrepancy: ArrowUpFromLine,
};

// Live notifications popup opened from the TopBar bell (both roles),
// anchored directly below the bell at the top of the screen instead of a
// centred modal. `anchorStyle` carries the bell's measured { top, right }
// offsets. It fetches on open and silently refreshes every 15 seconds
// while open, so new alerts appear without reopening it; the bell badge
// itself is polled by AppLayout every 5 seconds. Tapping a restock
// notification marks it read, closes the popup, and deep-links to the
// request.
export default function NotificationsPopup({ open, onClose, refreshUnread, anchorStyle }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    (silent = false) => {
      if (!silent) setLoading(true);
      return client
        .get('/notifications?limit=50')
        .then((res) => setItems(res.data.notifications))
        .catch((e) => {
          if (!silent) toast.error(extractError(e).message);
        })
        .finally(() => {
          if (!silent) setLoading(false);
        });
    },
    [toast],
  );

  useEffect(() => {
    if (!open) return undefined;
    load();
    const t = setInterval(() => load(true), 15000);
    return () => clearInterval(t);
  }, [open, load]);

  function goToReference(n) {
    if (n.referenceType !== 'restock_request') return;
    onClose();
    if (user.role === 'store_owner') navigate(`/owner/restock/${n.referenceId}`);
    else navigate(`/supplier/request/${n.referenceId}`);
  }

  async function markRead(n) {
    try {
      await client.patch(`/notifications/${n.id}/read`);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      if (refreshUnread) refreshUnread();
      goToReference(n);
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

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  if (!open) return null;

  const title = unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications';

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="false"
        aria-label={title}
        className="glass-strong fixed z-50 max-h-[calc(100vh-6rem)] w-[min(380px,calc(100vw-24px))] overflow-y-auto rounded-xl border"
        style={anchorStyle || { top: '4.5rem', right: '1rem' }}
      >
        <div className="glass-strong sticky top-0 flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-sm font-semibold text-black">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="inline-flex items-center justify-center rounded-lg p-1.5 text-black hover:bg-gray100"
          >
            <X size={16} strokeWidth={1.5}  color="#475569" />
          </button>
        </div>
        <div className="px-4 py-3">
      {loading ? (
        <SkeletonList rows={3} />
      ) : items.length === 0 ? (
        <div className="py-8 text-center">
          <BellDot size={28} strokeWidth={1.5} className="mx-auto mb-3 text-black"  color="#7C3AED" />
          <p className="text-sm font-semibold text-black">No notifications</p>
          <p className="mt-1 text-xs text-black">
            Low-stock alerts and restock updates will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap justify-end gap-2">
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black px-2.5 py-1.5 text-xs font-medium text-black hover:bg-gray100"
              >
                <CheckCheck size={13} strokeWidth={1.5}  color="#16A34A" /> Mark all read
              </button>
            ) : null}
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black px-2.5 py-1.5 text-xs font-medium text-black hover:bg-gray100"
            >
              <Trash size={13} strokeWidth={1.5}  color="#DC2626" /> Clear
            </button>
          </div>

          <div className="-mx-1 space-y-0.5">
            {items.map((n) => {
              const Icon = TYPE_ICON[n.type] || BellDot;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.isRead) markRead(n);
                    else goToReference(n);
                  }}
                  className={`flex w-full items-start gap-2.5 rounded-lg px-2 py-2.5 text-left ${
                    n.isRead ? 'opacity-60' : 'hover:bg-gray100'
                  }`}
                >
                  <span className="mt-0.5 shrink-0 text-black">
                    <Icon size={17} strokeWidth={1.5} color={colorForIcon(Icon)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-black">{n.title}</span>
                      {!n.isRead ? (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="unread" />
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-black line-clamp-2">
                      {n.body}
                    </span>
                    <span className="mt-1 block text-[11px] text-gray600">{formatDateTime(n.createdAt)}</span>
                  </span>
                  <span className="shrink-0 text-[11px] font-medium text-black">
                    {n.isRead ? 'Read' : 'Unread'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
        </div>
      </div>
    </>
  );
}
