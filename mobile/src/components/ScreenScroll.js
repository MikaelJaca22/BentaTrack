import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsive } from '../theme.js';

// Standard scrollable page body. It keeps content centred with a readable max
// width on tablets, uses wider gutters as the window grows, and clears the
// home indicator on stack screens. This mirrors the web app's
// `max-w-5xl mx-auto px-4 md:px-8` main area.
export default function ScreenScroll({
  children,
  contentContainerStyle,
  style,
  topPadding = 16,
  bottomPadding = 32,
  ...props
}) {
  const { contentPadding, contentMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      className="flex-1"
      style={style}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[{ flexGrow: 1 }, contentContainerStyle]}
      {...props}
    >
      <View
        style={{
          width: '100%',
          maxWidth: contentMaxWidth,
          alignSelf: 'center',
          paddingTop: topPadding,
          paddingHorizontal: contentPadding,
          paddingBottom: bottomPadding + insets.bottom,
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}
