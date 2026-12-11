import React from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colorForIcon } from '../utils/iconColors.js';

const BACKGROUND = require('../../assets/storefront-bg.png');
const LOGO = require('../../assets/logo.png');

const SOURCE_WIDTH = 1448;
const SOURCE_HEIGHT = 1086;
// storefront-bg.png crop showing only the left-hand storefront — the
// "CHE-CHE VARIETY STORE / VEGETABLE DEALER" sign — and excluding the
// neighbouring "LA & CHE-CHE…" sign on the right of the artwork. It uses
// a slightly tighter crop than the previous login-bg.png fractional crop
// (left 16/1446, width 600/1446), scaled to this artwork's dimensions.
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
const IMAGE_BLUR_RADIUS = 4;
// Overscan so the blur does not reveal the image's transparent edges
// against the panel background.
const IMAGE_OVERSCAN = 1.06;
// At/above this width the auth screens use the reference's landscape
// split layout (storefront left, gradient form panel right). Below it —
// phones in portrait — the panels stack with the storefront as a banner.
const WIDE_BREAKPOINT = 720;
const WIDE_PANEL_FRACTION = 0.47;
const BANNER_HEIGHT = 232;

/**
 * Storefront panel using `assets/storefront-bg.png`. The image is scaled
 * so ~560px of its width (from CROP_LEFT) fills the panel — tighter than
 * a centre cover crop, which would pull in the "LA & …" sign — while
 * still covering the panel height on tall screens. It is shown
 * blurred at full opacity instead of semi-transparent, and overscanned
 * slightly so the blur doesn't leak the panel background in at the edges.
 */
function AuthImagePanel({ panelWidth, panelHeight, focalY = CROP_FOCAL_Y }) {
  const scale =
    Math.max(panelWidth / CROP_WIDTH, panelHeight / SOURCE_HEIGHT) *
    IMAGE_OVERSCAN;
  const renderedWidth = SOURCE_WIDTH * scale;
  const renderedHeight = SOURCE_HEIGHT * scale;
  const renderedLeft = -CROP_LEFT * scale;
  const renderedTop = (panelHeight - renderedHeight) * focalY;

  return (
    <View
      style={{
        width: panelWidth,
        height: panelHeight,
        overflow: 'hidden',
        backgroundColor: '#F5F5F5',
      }}
    >
      <Image
        source={BACKGROUND}
        resizeMode="cover"
        blurRadius={IMAGE_BLUR_RADIUS}
        accessibilityIgnoresInvertColors
        style={{
          position: 'absolute',
          width: renderedWidth,
          height: renderedHeight,
          left: renderedLeft,
          top: renderedTop,
        }}
      />
    </View>
  );
}

/**
 * Grey diagonal gradient covering the whole form panel, matching the
 * web AuthLayout. Drawn with react-native-svg (already a
 * dependency for lucide icons) so no gradient package is needed.
 */
function AuthGradientBackground() {
  return (
    <Svg
      width="100%"
      height="100%"
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
    >
      <Defs>
        <LinearGradient id="authPanelGradient" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F7F7F7" />
          <Stop offset="0.4" stopColor="#E5E5E5" />
          <Stop offset="0.75" stopColor="#D6D6D6" />
          <Stop offset="1" stopColor="#C9C9C9" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#authPanelGradient)" />
    </Svg>
  );
}

/**
 * Shared split-screen shell for the login and sign-up screens, mirroring
 * the web AuthLayout: cropped store photo panel + gradient form panel
 * with the project logo (`assets/logo.png`) above the form.
 */
export default function AuthLayout({ children }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = width >= WIDE_BREAKPOINT;

  const bannerHeight = Math.min(BANNER_HEIGHT, height * 0.3);
  const panelWidth = isWide ? width * WIDE_PANEL_FRACTION : width;
  const panelHeight = isWide ? height : bannerHeight;

  return (
    <View className="flex-1 bg-white">
      <View
        className="flex-1"
        style={{ flexDirection: isWide ? 'row' : 'column' }}
      >
        <AuthImagePanel
          panelWidth={panelWidth}
          panelHeight={panelHeight}
          focalY={isWide ? CROP_FOCAL_Y_WIDE : CROP_FOCAL_Y}
        />
        <View className="min-w-0 flex-1">
        <AuthGradientBackground />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              paddingTop: insets.top + 20,
              paddingBottom: insets.bottom + 20,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              className="w-full self-center px-6"
              style={{ maxWidth: 420 }}
            >
              <View className="mb-5 items-center">
                <Image
                  source={LOGO}
                  resizeMode="contain"
                  accessibilityLabel="BentaTrack logo"
                  style={{ width: 280, height: 140 }}
                />
              </View>
              {children}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        </View>
      </View>
    </View>
  );
}

/** Filled pill submit button (Sign In / Create Account), colored by its
 *  icon's semantic color (see utils/iconColors.js) with white icon/text. */
export function AuthPrimaryButton({
  icon: Icon,
  children,
  onPress,
  disabled,
  accessibilityLabel,
}) {
  const accent = colorForIcon(Icon, '#000000');
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      className="flex-row items-center justify-center gap-2 rounded-full px-5"
      style={{ minHeight: 46, opacity: disabled ? 0.5 : 1, backgroundColor: accent }}
    >
      {Icon ? <Icon size={18} color="#FFFFFF" strokeWidth={2} /> : null}
      <Text className="text-sm font-semibold text-white">{children}</Text>
    </Pressable>
  );
}

/** Outlined pill navigation button (the "OR" actions), colored by its
 *  icon's semantic color (see utils/iconColors.js): white fill, colored
 *  border, icon, and text. */
export function AuthSecondaryButton({
  icon: Icon,
  children,
  onPress,
  disabled,
  accessibilityLabel,
}) {
  const accent = colorForIcon(Icon, '#000000');
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      className="flex-row items-center justify-center gap-2 rounded-full border-2 bg-white px-5"
      style={{ minHeight: 46, opacity: disabled ? 0.5 : 1, borderColor: accent }}
    >
      {Icon ? <Icon size={18} color={accent} strokeWidth={2} /> : null}
      <Text style={{ color: accent }} className="text-sm font-semibold">{children}</Text>
    </Pressable>
  );
}

/** `- OR -` divider between the primary and secondary auth actions. */
export function AuthOrDivider() {
  return (
    <View className="my-4 flex-row items-center gap-4" accessibilityElementsHidden>
      <View className="h-px flex-1 bg-gray300" />
      <Text className="text-xs font-medium tracking-widest text-gray600">OR</Text>
      <View className="h-px flex-1 bg-gray300" />
    </View>
  );
}
