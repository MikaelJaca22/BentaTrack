import React, { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsive } from '../theme.js';
import { useTabBarVisibility } from '../context/TabBarVisibilityContext.js';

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
  onScroll,
  ...props
}) {
  const { contentPadding, contentMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();
  const tabBarVisibility = useTabBarVisibility();
  const lastY = useRef(0);

  // Bottom tab bar appears/disappears as needed: scrolling down hides it so
  // content gets the room; scrolling back up (or nearing the top) shows it.
  // Decisions are made a few px from the last one so slow scrolls still toggle.
  // Depend only on the stable setter so cleanup runs on unmount (leaving the
  // screen), not on every visibility toggle.
  const setScrollHidden = tabBarVisibility?.setScrollHidden;
  useEffect(() => {
    return () => setScrollHidden?.(false);
  }, [setScrollHidden]);

  const handleScroll = (event) => {
    onScroll?.(event);
    if (!tabBarVisibility) return;
    const y = event.nativeEvent.contentOffset.y;
    if (y < 80) {
      tabBarVisibility.setScrollHidden(false);
      lastY.current = y;
      return;
    }
    if (y - lastY.current > 6) {
      tabBarVisibility.setScrollHidden(true);
      lastY.current = y;
    } else if (lastY.current - y > 6) {
      tabBarVisibility.setScrollHidden(false);
      lastY.current = y;
    }
  };

  return (
    <ScrollView
      className="flex-1"
      style={style}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[{ flexGrow: 1 }, contentContainerStyle]}
      onScroll={handleScroll}
      scrollEventThrottle={16}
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
