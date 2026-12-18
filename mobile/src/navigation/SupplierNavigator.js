import React from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { LayoutDashboard, Inbox, History } from 'lucide-react-native';

import SupplierDashboardScreen from '../screens/supplier/DashboardScreen.js';
import RequestsScreen from '../screens/supplier/RequestsScreen.js';
import RequestDetailScreen from '../screens/supplier/RequestDetailScreen.js';
import HistoryScreen from '../screens/supplier/HistoryScreen.js';
import ScreenBackground from '../components/ScreenBackground.js';
import {
  TabBarVisibilityProvider,
  useTabBarVisibility,
} from '../context/TabBarVisibilityContext.js';
import { stackScreenOptions, tabScreenOptions } from './options.js';
import { colorForIcon, toneForIcon } from '../utils/iconColors.js';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Each tab keeps its semantic icon color in the bar; the active tab's label
// and pill use the same tint instead of the neutral black/gray state.
function tabOptions(Icon, iconSize) {
  return {
    tabBarIcon: () => <Icon size={iconSize} color={colorForIcon(Icon)} strokeWidth={1.5} />,
    tabBarActiveTintColor: colorForIcon(Icon),
    tabBarActiveBackgroundColor: toneForIcon(Icon)?.background,
  };
}

function SupplierTabsInner() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const iconSize = width >= 600 ? 24 : 22;
  const hidden = useTabBarVisibility()?.hidden ?? false;
  const baseOptions = tabScreenOptions({ width, insets });

  return (
    <Tab.Navigator
      screenOptions={{
        ...baseOptions,
        tabBarStyle: { ...baseOptions.tabBarStyle, ...(hidden ? { display: 'none' } : {}) },
      }}
    >
      <Tab.Screen
        name="Home"
        component={SupplierDashboardScreen}
        options={tabOptions(LayoutDashboard, iconSize)}
      />
      <Tab.Screen
        name="Requests"
        component={RequestsScreen}
        options={tabOptions(Inbox, iconSize)}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={tabOptions(History, iconSize)}
      />
    </Tab.Navigator>
  );
}

function SupplierTabs() {
  return (
    <TabBarVisibilityProvider>
      <SupplierTabsInner />
    </TabBarVisibilityProvider>
  );
}

export default function SupplierNavigator() {
  const { width } = useWindowDimensions();

  return (
    <ScreenBackground>
      <Stack.Navigator screenOptions={stackScreenOptions({ width })}>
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
