import React from 'react';
import { View } from 'react-native';
import { Store, UsersRound } from 'lucide-react-native';

// Role-specific profile avatar matching the web TopBar:
// store owner = solid black circle with a white Store icon,
// supplier = outlined white circle with a black UsersRound icon.
export default function ProfileAvatar({ user, size = 28 }) {
  if (!user) return null;

  if (user.role === 'store_owner') {
    return (
      <View
        className="items-center justify-center rounded-full bg-black"
        style={{ width: size, height: size }}
        accessibilityLabel="Store owner"
      >
        <Store size={Math.round(size * 0.54)} color="#0F766E" strokeWidth={1.5}  />
      </View>
    );
  }

  return (
    <View
      className="items-center justify-center rounded-full border-2 border-black bg-white"
      style={{ width: size, height: size }}
      accessibilityLabel="Supplier"
    >
      <UsersRound size={Math.round(size * 0.54)} color="#0F766E" strokeWidth={1.5}  />
    </View>
  );
}
