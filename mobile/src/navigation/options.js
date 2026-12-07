import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { GLASS } from '../theme.js';

// Shared tab-bar chrome for the owner and supplier navigators. The slightly
// translucent layer matches the web app's bottom navigation bar; its
// visibility follows scroll direction (see TabBarVisibilityContext).
export function tabScreenOptions({ width, insets }) {
  const isTablet = width >= 600;
  const isNarrow = width < 380;
  const baseHeight = isTablet ? 64 : Platform.OS === 'ios' ? 50 : 56;

  return {
    headerShown: false,
    tabBarActiveTintColor: '#000000',
    tabBarInactiveTintColor: '#525252',
    tabBarActiveBackgroundColor: 'rgba(255, 255, 255, 0.55)',
    tabBarItemStyle: { borderRadius: 12, marginHorizontal: isNarrow ? 1 : 3, marginVertical: 2 },
    tabBarStyle: {
      backgroundColor: 'transparent',
      borderTopColor: GLASS.borderNav,
      borderTopWidth: 1,
      height: baseHeight + insets.bottom,
      paddingTop: 6,
      paddingBottom: Math.max(insets.bottom, 4),
    },
    tabBarBackground: () => (
      <View style={StyleSheet.absoluteFill}>
        <BlurView
          intensity={55}
          tint="light"
          blurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255, 255, 255, 0.45)' }]}
        />
      </View>
    ),
    sceneStyle: { backgroundColor: 'transparent' },
    tabBarLabelStyle: { fontSize: isTablet ? 12 : isNarrow ? 10 : 11, fontWeight: '500' },
    tabBarHideOnKeyboard: true,
  };
}

// Shared native-stack header chrome for detail screens.
export function stackScreenOptions({ width }) {
  const isTablet = width >= 600;
  return {
    headerStyle: { backgroundColor: 'transparent' },
    headerTintColor: '#000000',
    headerTitleStyle: {
      fontWeight: '600',
      color: '#0A0A0A',
      fontSize: isTablet ? 18 : 16,
    },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: 'transparent' },
    headerBackground: () => (
      <View style={{ flex: 1 }}>
        <BlurView
          intensity={55}
          tint="light"
          blurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255, 255, 255, 0.70)' }]}
        />
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: StyleSheet.hairlineWidth,
            backgroundColor: GLASS.borderNav,
          }}
        />
      </View>
    ),
  };
}
