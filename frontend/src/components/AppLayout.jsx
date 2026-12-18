import { memo, useEffect, useRef, useState, useCallback } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import client from '../api/client.js';
import BottomNav from './BottomNav.jsx';
import TopBar from './TopBar.jsx';
import NotificationsPopup from './NotificationsPopup.jsx';

const OWNER_NAV = [
  { to: '/owner', label: 'Dashboard', short: 'Home', icon: 'House', end: true },
  { to: '/owner/sale', label: 'New Sale', short: 'Sale', icon: 'CreditCard' },
  { to: '/owner/products', label: 'Products', short: 'Stock', icon: 'Box' },
  { to: '/owner/restock', label: 'Restock', short: 'Restock', icon: 'ArrowUpFromLine' },
  { to: '/owner/suppliers', label: 'Suppliers', short: 'Suppliers', icon: 'UsersRound' },
  { to: '/owner/reports', label: 'Reports', short: 'Reports', icon: 'PieChart' },
];

const SUPPLIER_NAV = [
  { to: '/supplier', label: 'Dashboard', short: 'Home', icon: 'House', end: true },
  { to: '/supplier/requests', label: 'Requests', short: 'Requests', icon: 'Mail' },
  { to: '/supplier/history', label: 'History', short: 'History', icon: 'FileClock' },
];

const ICONS = {};

// Lazily import lucide icons by name to keep nav data serializable.
import {
  House,
  CreditCard,
  Box,
  ArrowUpFromLine,
  UsersRound,
  PieChart,
  Mail,
  FileClock,
} from 'lucide-react';
Object.assign(ICONS, {
  House,
  CreditCard,
  Box,
  ArrowUpFromLine,
  UsersRound,
  PieChart,
  Mail,
  FileClock,
});

// Avoid re-rendering every hidden tab whenever the layout updates (for
// example when the unread badge polls). The active page's element is rebuilt
// on each render, but cached hidden elements keep the same identity.
const CachedOutlet = memo(function CachedOutlet({ element, active }) {
  return <div className={active ? undefined : 'hidden'}>{element}</div>;
});

// Keeps the page for every tab the user has already opened mounted so going
// back to it is instant (no skeleton flash) and its local state is preserved.
// Detail screens (receipts, restock requests) are rendered normally and are
// still mounted/unmounted per navigation.
function KeepAliveOutlet({ context, tabPaths }) {
  const outlet = useOutlet(context);
  const { pathname } = useLocation();
  const cacheRef = useRef(new Map());
  const previousPath = useRef(null);

  const isTab = tabPaths.includes(pathname);
  const wasCached = isTab && cacheRef.current.has(pathname);
  if (isTab) cacheRef.current.set(pathname, outlet);

  useEffect(() => {
    if (wasCached && previousPath.current !== null) {
      window.dispatchEvent(
        new CustomEvent('bentatrack:tab-active', { detail: pathname })
      );
    }
    previousPath.current = pathname;
  }, [pathname, wasCached]);

  return (
    <div>
      {[...cacheRef.current.entries()].map(([path, element]) => (
        <CachedOutlet
          key={path}
          element={element}
          active={path === pathname}
        />
      ))}
      {!isTab && <div key={pathname}>{outlet}</div>}
    </div>
  );
}

export default function AppLayout() {
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  // Both roles open their live notifications in a popup anchored below
  // the TopBar bell instead of a dedicated Alerts tab. The anchor is the
  // bell's measured on-screen position at click time.
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifAnchor, setNotifAnchor] = useState(null);
  const openNotifications = (e) => {
    const rect = e?.currentTarget?.getBoundingClientRect?.();
    setNotifAnchor(
      rect
        ? { top: rect.bottom + 8, right: Math.max(12, window.innerWidth - rect.right) }
        : null,
    );
    setNotifOpen(true);
  };
  const role = pathname.startsWith('/supplier') ? 'supplier' : 'store_owner';
  const navBase = role === 'supplier' ? '/supplier' : '/owner';
  const baseNav = role === 'supplier' ? SUPPLIER_NAV : OWNER_NAV;
  // Dashboards get a subtle gray wash; the other tabs stay plain white.
  const isDashboard = pathname === navBase || pathname === `${navBase}/`;

  const items = baseNav.map((n) => ({
    ...n,
    icon: ICONS[n.icon],
    badge: 0,
  }));
  const tabPaths = baseNav.map((n) => n.to);

  const refreshUnread = useCallback(() => {
    client
      // limit=1 is enough: unreadCount is a COUNT(*) over the whole set, so it
      // is accurate without transferring every unread notification.
      .get('/notifications?unread=true&limit=1')
      .then((res) => setUnread(res.data.unreadCount))
      .catch(() => {});
  }, []);

  // Poll unread count lightly on route changes.
  useEffect(() => {
    refreshUnread();
    const t = setInterval(refreshUnread, 5000);
    return () => clearInterval(t);
  }, [refreshUnread, pathname]);

  return (
    <div className={`screen-bg min-h-screen flex flex-col ${isDashboard ? 'dashboard-gradient' : ''}`}>
      <TopBar
        unread={unread}
        onBellClick={openNotifications}
      />
      <NotificationsPopup
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        refreshUnread={refreshUnread}
        anchorStyle={notifAnchor || undefined}
      />
      <main className="flex-1 px-4 md:px-8 py-5 pb-28 max-w-5xl w-full mx-auto">
        <KeepAliveOutlet
          key={navBase}
          context={{ refreshUnread }}
          tabPaths={tabPaths}
        />
      </main>
      <BottomNav items={items} />
    </div>
  );
}
