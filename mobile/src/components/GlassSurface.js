import React from 'react';
import { View, StyleSheet } from 'react-native';
import { GLASS } from '../theme.js';

// Opaque glass surface used across the whole app: a mostly-opaque
// translucent white fill (opacity tier selected by `variant` — strong/nav
// more opaque than default/field) with a translucent border and a soft
// shadow, letting the blurred backdrop tint through like frosted glass.
// The component name and props are kept so existing call sites need no
// changes: `blurred`, `solid`, `shadow`, `intensity` and `tint` are accepted
// but have no visual effect, and an explicit `borderColor` still applies
// (for example the black border on alert panels). The one exception is
// `variant="transparent"`, used for the panels that hold products: no fill
// and no border, so the screen backdrop shows straight through and the
// product photos sit directly on it.
export default function GlassSurface({
  children,
  className = '',
  innerClassName = '',
  contentClassName = '',
  rounded = 'rounded-xl',
  borderColor,
  variant = 'default',
  style,
}) {
  const isTransparent = variant === 'transparent';
  const fill = isTransparent
    ? 'transparent'
    : variant === 'strong'
      ? GLASS.backgroundStrong
      : variant === 'field'
        ? GLASS.backgroundField
        : variant === 'nav'
          ? GLASS.backgroundNav
          : GLASS.background;
  const resolvedBorderColor =
    borderColor || (isTransparent ? 'transparent' : GLASS.border);
  const glassShadow = isTransparent
    ? null
    : {
        shadowColor: '#0F172A',
        shadowOpacity: 0.12,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 6,
      };

  return (
    <View className={className} style={style}>
      <View
        className={`relative w-full overflow-hidden border ${rounded} ${innerClassName}`}
        style={[styles.inner, { borderColor: resolvedBorderColor }, glassShadow]}
      >
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: fill }]}
          pointerEvents="none"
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
});
