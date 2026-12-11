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
          tabBarIcon: () => (
            <LayoutDashboard size={iconSize} color="#0F766E" strokeWidth={1.5} />
          ),
        }}
      />
      <Tab.Screen
        name="Sale"
        component={NewSaleScreen}
        options={{
          tabBarIcon: () => (
            <ShoppingCart size={iconSize} color="#16A34A" strokeWidth={1.5} />
          ),
        }}
      />
      <Tab.Screen
        name="Stock"
        component={ProductsScreen}
        options={{
          tabBarIcon: () => (
            <Package size={iconSize} color="#0F766E" strokeWidth={1.5} />
          ),
        }}
      />
      <Tab.Screen
        name="Restock"
        component={RestockScreen}
        options={{
          tabBarIcon: () => (
            <Truck size={iconSize} color="#7C3AED" strokeWidth={1.5} />
          ),
        }}
      />
      <Tab.Screen
        name="More"
        component={MoreScreen}
        options={{
          tabBarIcon: () => (
            <MoreHorizontal size={iconSize} color="#475569" strokeWidth={1.5} />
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
        <Stack.Screen
          name="Receipt"
          component={ReceiptScreen}
          options={{
            title: 'Receipt',
            headerTitleStyle: {
              fontWeight: '600',
              color: '#0A0A0A',
              fontSize: width >= 600 ? 18 : 16,
              textShadowColor: 'rgba(107, 114, 128, 0.55)',
              textShadowOffset: { width: 2, height: 2 },
              textShadowRadius: 4,
            },
          }}
        />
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
      </Stack.Navigator>
    </ScreenBackground>
  );
}
