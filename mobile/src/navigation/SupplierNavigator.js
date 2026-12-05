import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { LayoutDashboard, Inbox, History, Bell } from 'lucide-react-native';

import SupplierDashboardScreen from '../screens/supplier/DashboardScreen.js';
import RequestsScreen from '../screens/supplier/RequestsScreen.js';
import RequestDetailScreen from '../screens/supplier/RequestDetailScreen.js';
import HistoryScreen from '../screens/supplier/HistoryScreen.js';
import NotificationsScreen from '../screens/supplier/NotificationsScreen.js';
import ScreenBackground from '../components/ScreenBackground.js';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function SupplierTabs() {
  const insets = useSafeAreaInsets();
  const baseHeight = Platform.OS === 'ios' ? 50 : 56;
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#000000',
        tabBarInactiveTintColor: '#A3A3A3',
        tabBarActiveBackgroundColor: 'rgba(255, 255, 255, 0.55)',
        tabBarItemStyle: { borderRadius: 10, marginHorizontal: 3 },
        tabBarStyle: {
          backgroundColor: 'transparent',
          borderTopColor: 'rgba(255, 255, 255, 0.65)',
          height: baseHeight + insets.bottom,
          paddingTop: 6,
        },
        tabBarBackground: () => (
          <BlurView
            intensity={60}
            tint="light"
            blurMethod="dimezisBlurView"
            style={StyleSheet.absoluteFill}
          />
        ),
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
      }}
    >
      <Tab.Screen
        name="Home"
        component={SupplierDashboardScreen}
        options={{ tabBarIcon: ({ color }) => <LayoutDashboard size={22} color={color} /> }}
      />
      <Tab.Screen
        name="Requests"
        component={RequestsScreen}
        options={{ tabBarIcon: ({ color }) => <Inbox size={22} color={color} /> }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{ tabBarIcon: ({ color }) => <History size={22} color={color} /> }}
      />
      <Tab.Screen
        name="Alerts"
        component={NotificationsScreen}
        options={{ tabBarIcon: ({ color }) => <Bell size={22} color={color} /> }}
      />
    </Tab.Navigator>
  );
}

export default function SupplierNavigator() {
  return (
    <ScreenBackground>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: 'rgba(255, 255, 255, 0.78)' },
          headerTintColor: '#000000',
          headerTitleStyle: { fontWeight: '600', color: '#0A0A0A' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Stack.Screen name="Tabs" component={SupplierTabs} options={{ headerShown: false }} />
        <Stack.Screen
          name="RequestDetail"
          component={RequestDetailScreen}
          options={{ title: 'Restock Request' }}
        />
      </Stack.Navigator>
    </ScreenBackground>
  );
}
