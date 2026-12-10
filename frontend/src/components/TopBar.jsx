import { useNavigate } from 'react-router-dom';
import { LogOut, BellDot } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { SYSTEM_TITLE } from '../config.js';
import ProfileAvatar from './ProfileAvatar.jsx';

// The bell opens the live notifications popup via `onBellClick` for both
// roles (there is no dedicated Alerts tab anymore).
export default function TopBar({ unread = 0, onBellClick, showLogo = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="glass-nav sticky top-0 z-30 border-b no-print">
      {/* Phones get a compact bar (brand + controls). The full centred
          tagline returns on larger screens where there is room for it, and
          truncation guarantees the text never spills over the controls.
          The Home/dashboard tab shows the logo small in the top-left slot,
          sized to sit comfortably inside the header height. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] items-center gap-2 px-4 md:px-8 min-h-16 py-2">
        <div className="flex min-w-0 items-center">
          {showLogo ? (
            <img
              src="/logo.png"
              alt="BentaTrack logo"
              className="h-8 sm:h-10 w-auto shrink-0"
            />
          ) : null}
        </div>
        <div className="min-w-0 md:text-center md:px-2">
          <p className="truncate text-base font-bold text-primary leading-snug">
            BentaTrack
            <span className="hidden lg:inline">: {SYSTEM_TITLE}</span>
          </p>
        </div>
        <div className="flex min-w-0 items-center justify-end gap-1.5">
          {onBellClick ? (
            <button
              onClick={onBellClick}
              aria-label="Notifications"
              aria-haspopup="dialog"
              className="inline-flex shrink-0 items-center justify-center relative p-2.5 rounded-xl hover:bg-gray100 text-black touch-target"
            >
              <BellDot size={16} strokeWidth={1.5} />
              {unread > 0 ? (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-white text-black text-[9px] flex items-center justify-center">
                  {unread > 9 ? '9+' : unread}
                </span>
              ) : null}
            </button>
          ) : null}
          <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-black px-2">
            <ProfileAvatar user={user} />
            <span className="hidden lg:inline truncate">{user?.name}</span>
          </span>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            aria-label="Log out"
            className="shrink-0 p-2.5 rounded-xl hover:bg-gray100 text-black touch-target"
          >
            <LogOut size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </header>
  );
}
