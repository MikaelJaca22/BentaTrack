import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

const BACKGROUND = require('../../assets/storefront-bg.png');

const VERTICAL_SHIFT = 72;
const SOURCE_WIDTH = 1448;
const SOURCE_HEIGHT = 1086;
// Same blur as the login page's left panel (see AuthLayout's
// IMAGE_BLUR_RADIUS), plus an 8px bleed on every side so the blur does not
// leak transparent edges at the screen borders.
const BLUR_RADIUS = 4;
const BLUR_BLEED = 8;

// One shared backdrop for every screen. The store photo shows in full
// color, blurred (same as the login page, matching the web app's
// .screen-bg) behind the solid surfaces. The `solid` prop is accepted for
// compatibility with earlier call sites but has no effect.
export default function ScreenBackground({ children }) {
  const [viewSize, setViewSize] = React.useState({ width: 0, height: 0 });

  const scale = Math.max(
    viewSize.width / SOURCE_WIDTH,
    viewSize.height / SOURCE_HEIGHT,
    0,
  );
  const renderedWidth = SOURCE_WIDTH * scale + BLUR_BLEED * 2;
  const renderedHeight = SOURCE_HEIGHT * scale + BLUR_BLEED * 2;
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
          blurRadius={BLUR_RADIUS}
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
});
