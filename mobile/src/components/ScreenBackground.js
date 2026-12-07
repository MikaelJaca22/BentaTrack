import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { GLASS } from '../theme.js';

const BACKGROUND = require('../../assets/login-bg.png');

const VERTICAL_SHIFT = 72;
const SOURCE_WIDTH = 1448;
const SOURCE_HEIGHT = 1086;

// One shared backdrop for every screen. A 75% white wash over the store
// photo (matching the web app's .screen-bg) leaves it only faintly visible —
// sort of transparent — while a single low-intensity blur keeps what remains
// of the artwork from fighting the content. Individual glass panels supply
// the translucency and white borders on top. Pass `solid` on the auth
// screens instead to show the photo at full strength with no wash or blur.
export default function ScreenBackground({ children, solid = false }) {
  const [viewSize, setViewSize] = React.useState({ width: 0, height: 0 });

  const scale = Math.max(
    viewSize.width / SOURCE_WIDTH,
    viewSize.height / SOURCE_HEIGHT,
    0,
  );
  const renderedWidth = SOURCE_WIDTH * scale;
  const renderedHeight = SOURCE_HEIGHT * scale;
  const renderedLeft = (viewSize.width - renderedWidth) / 2;
  const renderedTop = (viewSize.height - renderedHeight) / 2 + VERTICAL_SHIFT;

  return (
    <View
      style={styles.fill}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setViewSize({ width, height });
      }}
    >
      {viewSize.width > 0 && viewSize.height > 0 ? (
        <Image
          source={BACKGROUND}
          resizeMode="cover"
          style={[
            styles.backgroundImage,
            {
              width: renderedWidth,
              height: renderedHeight,
              left: renderedLeft,
              top: renderedTop,
            },
          ]}
        />
      ) : null}
      {solid ? null : (
        <BlurView
          intensity={20}
          tint="light"
          blurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
      )}
      {solid ? null : <View style={styles.wash} pointerEvents="none" />}
      <View style={styles.fill}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    overflow: 'hidden',
  },
  backgroundImage: {
    position: 'absolute',
  },
  wash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: GLASS.backgroundWash,
  },
});
