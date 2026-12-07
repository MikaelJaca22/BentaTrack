import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext.js';
import LoginScreen from '../screens/auth/LoginScreen.js';
import CreateAccountScreen from '../screens/auth/CreateAccountScreen.js';
import OwnerNavigator from './OwnerNavigator.js';
import SupplierNavigator from './SupplierNavigator.js';
import ScreenBackground from '../components/ScreenBackground.js';

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <ScreenBackground>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#000000" />
        </View>
      </ScreenBackground>
    );
  }

  if (!user) {
    return (
      <Stack.Navigator
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="CreateAccount" component={CreateAccountScreen} />
      </Stack.Navigator>
    );
  }

  return user.role === 'store_owner' ? <OwnerNavigator /> : <SupplierNavigator />;
}
