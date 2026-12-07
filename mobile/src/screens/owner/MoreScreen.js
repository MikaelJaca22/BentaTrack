import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Users, BarChart3, Bell, LogOut, ChevronRight } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext.js';
import TopHeader from '../../components/TopHeader.js';
import Button from '../../components/Button.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';

export default function MoreScreen() {
  const navigation = useNavigation();
  const { user, logout } = useAuth();

  const items = [
    { label: 'Suppliers', icon: Users, to: 'Suppliers' },
    { label: 'Reports', icon: BarChart3, to: 'Reports' },
    { label: 'Notifications', icon: Bell, to: 'Notifications' },
  ];

  return (
    <View className="flex-1">
      <TopHeader title="More" notificationsPath="Notifications" />
      <ScreenScroll>
        <GlassSurface className="mb-4 w-full">
          <View className="p-4">
            <Text className="text-sm font-semibold text-ink">{user?.name}</Text>
            <Text className="text-xs text-gray600">@{user?.username} · Store Owner</Text>
          </View>
        </GlassSurface>

        <GlassSurface className="mb-4 w-full">
          {items.map((it, i) => (
            <Pressable
              key={it.to}
              onPress={() => navigation.navigate(it.to)}
              accessibilityRole="button"
              accessibilityLabel={it.label}
              className={`flex-row items-center gap-3 px-4 py-4 active:bg-white/40 ${
                i > 0 ? 'border-t border-white/40' : ''
              }`}
            >
              <it.icon size={18} color="#0A0A0A" />
              <Text className="flex-1 text-sm font-medium text-ink">{it.label}</Text>
              <ChevronRight size={18} color="#737373" />
            </Pressable>
          ))}
        </GlassSurface>

        <Button variant="secondary" icon={LogOut} onPress={logout} className="w-full">
          Log Out
        </Button>
      </ScreenScroll>
    </View>
  );
}
