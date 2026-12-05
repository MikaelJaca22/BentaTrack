import React from 'react';
import { View, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';

// Semi-translucent surface used across the auth screens and both dashboards.
// Most screens sit on the shared ScreenBackground, which already blurs the
// store photo, so the default is a light glass tint. Pass `blurred` on a screen
// without that backdrop (auth cards) to frost the area behind the surface too.
export default function GlassSurface({
  children,
  className = '',
  innerClassName = '',
  intensity = 45,
  tint = 'light',
  rounded = 'rounded-xl',
  borderColor = 'rgba(255, 255, 255, 0.72)',
  shadow = true,
  blurred = false,
  style,
}) {
  return (
    <View className={className} style={[shadow ? styles.shadow : null, style]}>
      <View
        className={`relative w-full overflow-hidden border ${rounded} ${innerClassName}`}
        style={[styles.inner, { borderColor }]}
      >
        {blurred ? (
          <BlurView
            intensity={intensity}
            tint={tint}
            blurMethod="dimezisBlurView"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View style={styles.tint} className="absolute inset-0" pointerEvents="none" />
        <View className="relative">{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: {
    flexGrow: 1,
  },
  shadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  tint: {
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
});
