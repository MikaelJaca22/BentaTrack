import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Users, BarChart3, ChevronRight } from 'lucide-react-native';
import TopHeader from '../../components/TopHeader.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import { colorForIcon } from '../../utils/iconColors.js';

// Owner "More" menu. It only lists destinations that are not already in the
// tab bar or header: the user's name/role, notifications, and log out are
// already shown by the TopHeader on this screen, so they are not repeated
// here (and the Dashboard carries the summary figures).
export default function MoreScreen() {
  const navigation = useNavigation();

  const items = [
    { label: 'Suppliers', icon: Users, to: 'Suppliers' },
    { label: 'Reports', icon: BarChart3, to: 'Reports' },
  ];

  return (
    <View className="flex-1">
      <TopHeader title="More" notificationsPopup />
      <ScreenScroll>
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
              <it.icon size={18} color={colorForIcon(it.icon, '#0A0A0A')} />
              <Text className="flex-1 text-sm font-medium text-ink">{it.label}</Text>
              <ChevronRight size={18} color="#475569"  />
            </Pressable>
          ))}
        </GlassSurface>
      </ScreenScroll>
    </View>
  );
}
