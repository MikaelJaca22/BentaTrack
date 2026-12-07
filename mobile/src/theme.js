import { useWindowDimensions } from 'react-native';

// Shared layout tokens. The web app caps its content at max-w-5xl (1024px) and
// grows its gutters on wider screens; the phone screens mirror that so a tablet
// shows the same centred column instead of stretching cards edge to edge.
export const CONTENT_MAX_WIDTH = 1024;

export const GLASS = {
  // Matches the web app's .screen-bg wash and --glass-bg / --glass-bg-strong /
  // --glass-field / --glass-border tokens in frontend/src/index.css. The 75%
  // wash leaves the store photo only faintly visible behind the glass.
  backgroundWash: 'rgba(255, 255, 255, 0.75)',
  background: 'rgba(255, 255, 255, 0.54)',
  backgroundStrong: 'rgba(255, 255, 255, 0.70)',
  backgroundField: 'rgba(255, 255, 255, 0.68)',
  backgroundNav: 'rgba(255, 255, 255, 0.60)',
  border: 'rgba(255, 255, 255, 0.68)',
  borderNav: 'rgba(255, 255, 255, 0.65)',
  shadow: 'rgba(15, 23, 42, 0.16)',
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
