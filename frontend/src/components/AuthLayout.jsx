import { useEffect, useRef, useState } from 'react';

// storefront-bg.png is 1448x1086. The crop below shows only the left-hand
// storefront — the "CHE-CHE VARIETY STORE / VEGETABLE DEALER" sign —
// and excludes the neighbouring "LA & CHE-CHE…" sign on the right. It uses
// a slightly tighter crop than the previous login-bg.png fractional crop
// (left 16/1446, width 600/1446), scaled to this artwork's dimensions.
const SOURCE_WIDTH = 1448;
const SOURCE_HEIGHT = 1086;
const CROP_LEFT = 16;
const CROP_WIDTH = 560;
// Where the crop sits vertically inside the artwork when the rendered
// image is taller than the panel (0 = top of the artwork). The wide
// (side-by-side) layout shifts the image up a little more so the
// products at the bottom of the artwork are also shown; the stacked
// banner keeps the sign centred in its shallower strip.
const CROP_FOCAL_Y = 0.18;
const CROP_FOCAL_Y_WIDE = 0.35;
// The panel image is blurred (it was previously shown semi-transparent).
const IMAGE_BLUR_PX = 4;
// Overscan so the blur does not reveal the image's transparent edges
// against the panel background.
const IMAGE_OVERSCAN = 1.06;

/**
 * Storefront panel: a measured crop of `public/storefront-bg.png`. The
 * image is scaled so ~560px of its width (from CROP_LEFT) fills the panel
 * — wider than a centre cover crop, which would pull in the "LA & …"
 * sign — while still covering the panel height on tall screens. It is
 * shown blurred at full opacity instead of semi-transparent, and
 * overscanned slightly so the blur doesn't leak the panel background
 * in at the edges.
 */
function StorefrontPanel() {
  const panelRef = useRef(null);
  const [panelSize, setPanelSize] = useState({ width: 0, height: 0 });
  const [isWideLayout, setIsWideLayout] = useState(false);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return undefined;
    const measure = () => {
      const { width, height } = panel.getBoundingClientRect();
      setPanelSize({ width, height });
      setIsWideLayout(window.innerWidth >= 1024);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  const { width: panelWidth, height: panelHeight } = panelSize;
  const scale =
    Math.max(panelWidth / CROP_WIDTH, panelHeight / SOURCE_HEIGHT, 0) *
    IMAGE_OVERSCAN;
  const renderedWidth = SOURCE_WIDTH * scale;
  const renderedHeight = SOURCE_HEIGHT * scale;
  const renderedLeft = -CROP_LEFT * scale;
  const focalY = isWideLayout ? CROP_FOCAL_Y_WIDE : CROP_FOCAL_Y;
  const renderedTop = (panelHeight - renderedHeight) * focalY;

  return (
    <div
      ref={panelRef}
      className="relative h-52 shrink-0 overflow-hidden bg-gray100 sm:h-64 lg:h-auto lg:w-[47%]"
    >
      {/* max-w-none overrides the preflight img { max-width: 100% } cap,
          which would squish this manually sized crop to the panel width. */}
      {panelWidth > 0 && panelHeight > 0 ? (
        <img
          src="/storefront-bg.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute max-w-none select-none"
          style={{
            width: renderedWidth,
            height: renderedHeight,
            left: renderedLeft,
            top: renderedTop,
            filter: `blur(${IMAGE_BLUR_PX}px)`,
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Shared split-screen shell for the Login and Create Account pages.
 *
 * Recreates the reference mockup between the header and footer: the cropped
 * store illustration fills the left panel blurred, and the form sits on the
 * right panel (a grey diagonal gradient covering the whole panel, or a
 * plain white panel when `whitePanel` is set) with the project logo
 * (`public/logo.png`) centred above it. On narrow screens the panels stack
 * — the storefront becomes a banner on top and the form panel fills the
 * rest of the page (and scrolls with the page).
 */
export default function AuthLayout({ children, whitePanel = false }) {
  return (
    <div className="auth-page flex min-h-screen flex-col bg-white lg:h-screen lg:overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <StorefrontPanel />

        {/* Form panel */}
        <div
          className={`flex min-w-0 flex-1 flex-col lg:overflow-y-auto ${
            whitePanel ? 'bg-white' : ''
          }`}
          style={
            whitePanel
              ? undefined
              : {
                  backgroundImage:
                    'linear-gradient(135deg, #f7f7f7 0%, #e5e5e5 40%, #d6d6d6 75%, #c9c9c9 100%)',
                }
          }
        >
          <div className="m-auto w-full max-w-xl px-6 py-8 sm:px-10">
            <div className="mb-6 flex justify-center">
              <img
                src="/logo.png"
                alt="BentaTrack logo"
                className="h-auto w-80 max-w-full"
              />
            </div>
            {children}
          </div>
        </div>
      </div>

    </div>
  );
}
