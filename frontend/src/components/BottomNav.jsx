import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { colorForIcon, toneForIcon } from '../utils/iconColors.js';

// Bottom navigation bar, shown on every screen size and on every route. It
// appears and disappears as needed: scrolling down slides it away so content
// gets the room, scrolling back up (or changing screen) brings it back. The
// bar itself is a frosted glass surface (see .glass-nav in index.css).
export default function BottomNav({ items }) {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(true);
  const lastY = useRef(0);

  // Always start a screen with the bar showing.
  useEffect(() => {
    setVisible(true);
    lastY.current = window.scrollY;
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 80) {
        setVisible(true);
        lastY.current = y;
        return;
      }
      // Decide only after moving a few px from the last decision point, so
      // slow scrolling still toggles the bar instead of creeping along.
      if (y - lastY.current > 6) {
        setVisible(false);
        lastY.current = y;
      } else if (lastY.current - y > 6) {
        setVisible(true);
        lastY.current = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav
      className={`glass-nav no-print fixed bottom-0 left-0 right-0 z-40 border-t flex justify-around px-1 py-1 transition-transform duration-300 ${
        visible ? 'translate-y-0' : 'translate-y-full pointer-events-none'
      }`}
    >
      {items.map((it) => {
        const tone = toneForIcon(it.icon);
        return (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className={({ isActive }) =>
              `nav-tab flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-lg flex-1 min-h-[56px] border ${
                isActive
                  ? `nav-tab-active ${
                      tone ? `${tone.tint} ${tone.text}` : 'border-black bg-gray100 text-primary'
                    } font-semibold`
                  : 'border-transparent text-black font-medium'
              }`
            }
          >
            <div className="relative">
              <it.icon size={20} strokeWidth={1.5} color={colorForIcon(it.icon)} />
              {it.badge ? (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-white text-black text-[9px] flex items-center justify-center">
                  {it.badge > 9 ? '9+' : it.badge}
                </span>
              ) : null}
            </div>
            <span className="text-[11px] leading-tight text-center">{it.short || it.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
