import React from 'react';
import { View, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { GLASS } from '../theme.js';

// Semi-translucent surface used across the whole app. It mirrors the web
// app's `.glass`, `.glass-strong` and `.glass-field` classes: a translucent
// white fill, a soft 1px white border and a wide, low-opacity shadow.
//
// The shared ScreenBackground already blurs the store photo once, so ordinary
// cards only need the translucent tint. Pass `blurred` for surfaces that float
// above live content (auth cards, sheets, the top bar) to frost what is behind
// them as well. Pass `solid` on the auth screens instead for an opaque white
// fill with no blur and no transparency; `solid` wins over `blurred`.
export default function GlassSurface({
  children,
  className = '',
  innerClassName = '',
  contentClassName = '',
  intensity = 45,
  tint = 'light',
  rounded = 'rounded-xl',
  borderColor,
  shadow = true,
  blurred = false,
  solid = false,
  variant = 'default',
  style,
}) {
  const fill = solid
    ? '#FFFFFF'
    : variant === 'strong'
      ? GLASS.backgroundStrong
      : variant === 'field'
        ? GLASS.backgroundField
        : variant === 'nav'
          ? GLASS.backgroundNav
          : GLASS.background;

  return (
    <View className={className} style={[shadow ? styles.shadow : null, style]}>
      <View
        className={`relative w-full overflow-hidden border ${rounded} ${innerClassName}`}
        style={[
          styles.inner,
          { borderColor: borderColor || (solid ? '#D4D4D4' : GLASS.border) },
        ]}
      >
        {blurred && !solid ? (
          <BlurView
            intensity={intensity}
            tint={tint}
            blurMethod="dimezisBlurView"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: fill }]}
          pointerEvents="none"
        />
        {/* Inset top highlight, like the web glass's inset 0 1px 0 white line. */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: StyleSheet.hairlineWidth,
            backgroundColor: 'rgba(255, 255, 255, 0.55)',
          }}
        />
        <View className={`relative ${contentClassName}`}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: {
    flexGrow: 1,
  },
  shadow: {
    shadowColor: GLASS.shadow,
    shadowOpacity: 1,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 12 },
    elevation: 4,
  },
});
