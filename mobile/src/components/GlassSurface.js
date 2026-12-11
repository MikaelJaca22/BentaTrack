import React from 'react';
import { View, StyleSheet } from 'react-native';
import { GLASS } from '../theme.js';

// Plain solid-white surface used across the whole app. This formerly
// rendered the translucent "glass" treatment (translucent white fill,
// backdrop blur, soft white border, shadow and inset highlight); the glass
// effect is removed, so surfaces are plain white backgrounds with a gray
// border and no blur or shadow. The component name and props are kept so
// existing call sites need no changes: `variant`, `blurred`, `solid`,
// `shadow`, `intensity` and `tint` are accepted but have no visual effect,
// and an explicit `borderColor` still applies (for example the black border
// on alert panels). The one exception is `variant="transparent"`, used for
// the panels that hold products: no fill and no border, so the screen
// backdrop shows straight through and the product photos sit directly on it.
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
  const fill = isTransparent ? 'transparent' : GLASS.background;
  const resolvedBorderColor =
    borderColor || (isTransparent ? 'transparent' : GLASS.border);

  return (
    <View className={className} style={style}>
      <View
        className={`relative w-full overflow-hidden border ${rounded} ${innerClassName}`}
        style={[styles.inner, { borderColor: resolvedBorderColor }]}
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
