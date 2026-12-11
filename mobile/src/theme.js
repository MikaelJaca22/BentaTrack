import { useWindowDimensions } from 'react-native';

// Shared layout tokens. The web app caps its content at max-w-5xl (1024px) and
// grows its gutters on wider screens; the phone screens mirror that so a tablet
// shows the same centred column instead of stretching cards edge to edge.
export const CONTENT_MAX_WIDTH = 1024;

// Opaque glass effect system-wide: surfaces use mostly-opaque translucent
// white fills (strong/nav more opaque than default/field) over the blurred
// store backdrop, mirroring the web app's .glass* rules in
// frontend/src/index.css (which add real backdrop blur on web; on mobile
// the backdrop photo is already blurred, so the translucent fills read as
// frosted glass). The keys are kept so existing usages need no changes;
// explicit colors passed by a caller (for example a black alert border)
// still apply. The wash token is retained for compatibility.
export const GLASS = {
  backgroundWash: 'rgba(255, 255, 255, 0.75)',
  background: 'rgba(255, 255, 255, 0.82)',
  backgroundStrong: 'rgba(255, 255, 255, 0.92)',
  backgroundField: 'rgba(255, 255, 255, 0.88)',
  backgroundNav: 'rgba(255, 255, 255, 0.9)',
  border: 'rgba(148, 163, 184, 0.4)',
  borderNav: 'rgba(148, 163, 184, 0.4)',
  shadow: 'transparent',
};

export function useResponsive() {
  const { width, height } = useWindowDimensions();

  const isCompact = width < 360;
  const isPhone = width < 600;
  const isTablet = width >= 600;
  const isWide = width >= 900;

  const contentPadding = isWide ? 32 : isTablet ? 24 : 16;
  const contentWidth = Math.min(width, CONTENT_MAX_WIDTH) - contentPadding * 2;

  return {
    width,
    height,
    isCompact,
    isPhone,
    isTablet,
    isWide,
    contentPadding,
    contentWidth,
    contentMaxWidth: CONTENT_MAX_WIDTH,
  };
}

// Columns for the dashboard stat grids: 2 on phones, 4 on tablets/desktop.
export function statColumns(width) {
  return width >= 700 ? 4 : 2;
}

// Columns for product/photo grids, matching the web gallery's
// grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 pattern.
export function galleryColumns(width) {
  if (width >= 900) return 6;
  if (width >= 600) return 4;
  return 3;
}
