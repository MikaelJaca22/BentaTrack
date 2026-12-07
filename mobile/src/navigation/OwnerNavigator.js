import React from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Truck,
  MoreHorizontal,
} from 'lucide-react-native';

import DashboardScreen from '../screens/owner/DashboardScreen.js';
import NewSaleScreen from '../screens/owner/NewSaleScreen.js';
import ProductsScreen from '../screens/owner/ProductsScreen.js';
import RestockScreen from '../screens/owner/RestockScreen.js';
import MoreScreen from '../screens/owner/MoreScreen.js';
import ReceiptScreen from '../screens/owner/ReceiptScreen.js';
import RestockDetailScreen from '../screens/owner/RestockDetailScreen.js';
import SuppliersScreen from '../screens/owner/SuppliersScreen.js';
import ReportsScreen from '../screens/owner/ReportsScreen.js';
import NotificationsScreen from '../screens/owner/NotificationsScreen.js';
import ScreenBackground from '../components/ScreenBackground.js';
import {
  TabBarVisibilityProvider,
  useTabBarVisibility,
} from '../context/TabBarVisibilityContext.js';
import { stackScreenOptions, tabScreenOptions } from './options.js';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function OwnerTabsInner() {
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
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <LayoutDashboard size={iconSize} color={color} strokeWidth={1.5} />
          ),
        }}
      />
      <Tab.Screen
        name="Sale"
        component={NewSaleScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <ShoppingCart size={iconSize} color={color} strokeWidth={1.5} />
          ),
        }}
      />
      <Tab.Screen
        name="Stock"
        component={ProductsScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <Package size={iconSize} color={color} strokeWidth={1.5} />
          ),
        }}
      />
      <Tab.Screen
        name="Restock"
        component={RestockScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <Truck size={iconSize} color={color} strokeWidth={1.5} />
          ),
        }}
      />
      <Tab.Screen
        name="More"
        component={MoreScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <MoreHorizontal size={iconSize} color={color} strokeWidth={1.5} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function OwnerTabs() {
  return (
    <TabBarVisibilityProvider>
      <OwnerTabsInner />
    </TabBarVisibilityProvider>
  );
}

export default function OwnerNavigator() {
  const { width } = useWindowDimensions();

  return (
    <ScreenBackground>
      <Stack.Navigator screenOptions={stackScreenOptions({ width })}>
        <Stack.Screen name="Tabs" component={OwnerTabs} options={{ headerShown: false }} />
        <Stack.Screen name="Receipt" component={ReceiptScreen} options={{ title: 'Receipt' }} />
        <Stack.Screen
          name="RestockDetail"
          component={RestockDetailScreen}
          options={{ title: 'Restock Request' }}
        />
        <Stack.Screen
          name="Suppliers"
          component={SuppliersScreen}
          options={{ title: 'Suppliers' }}
        />
        <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: 'Reports' }} />
        <Stack.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{ title: 'Notifications' }}
        />
      </Stack.Navigator>
    </ScreenBackground>
  );
}
