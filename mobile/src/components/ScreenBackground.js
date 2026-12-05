import React from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';

const BACKGROUND = require('../../assets/login-bg.png');

// One shared backdrop for every signed-in screen. The store photo is blurred
// once here, then a light wash keeps text readable. Cards above it are
// semi-translucent, so they read as frosted glass without rendering a native
// blur view for every row.
export default function ScreenBackground({ children }) {
  return (
    <ImageBackground source={BACKGROUND} resizeMode="cover" style={styles.fill}>
      <BlurView
        intensity={35}
        tint="light"
        blurMethod="dimezisBlurView"
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.wash} pointerEvents="none" />
      <View style={styles.fill}>{children}</View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  wash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.38)',
  },
});
