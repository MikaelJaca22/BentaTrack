import React from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { GLASS } from '../theme.js';

const BACKGROUND = require('../../assets/login-bg.png');

// One shared backdrop for every screen. The store photo stays visible (the web
// app overlays it with a light 22% white wash), while a single low-intensity
// blur keeps the busy artwork from fighting the content. Individual glass
// panels supply the translucency and white borders on top.
export default function ScreenBackground({ children }) {
  return (
    <ImageBackground source={BACKGROUND} resizeMode="cover" style={styles.fill}>
      <BlurView
        intensity={20}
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
    overflow: 'hidden',
  },
  wash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: GLASS.backgroundWash,
  },
});
