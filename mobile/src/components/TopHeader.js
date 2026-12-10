import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Bell, LogOut } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext.js';
import client from '../api/client.js';
import GlassSurface from './GlassSurface.js';
import ProfileAvatar from './ProfileAvatar.js';
import NotificationsPopup from './NotificationsPopup.js';
import { GLASS, useResponsive } from '../theme.js';

const LOGO = require('../../assets/logo.png');

// Header shown at the top of tab screens (title, notifications, logout). It
// mirrors the web TopBar's frosted navigation surface and adds the role avatar.
// The Home/dashboard screens pass `showLogo` to place the project logo small
// in the top-left, sized to fit beside the title inside the header height.
// The bell opens the live notifications popup when `notificationsPopup` is
// set (both roles; there is no dedicated Alerts tab anymore).
export default function TopHeader({ title, notificationsPopup = false, showLogo = false }) {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { contentPadding, contentMaxWidth, isTablet } = useResponsive();
  const [unread, setUnread] = useState(0);
  const [popupOpen, setPopupOpen] = useState(false);

  useEffect(() => {
    if (!isFocused) return;
    let active = true;
    const load = () =>
      client
        .get('/notifications?unread=true&limit=1')
        .then((res) => {
          // unreadCount is a COUNT(*) over all unread rows, so it stays
          // accurate now that the list itself is paginated.
          if (active) setUnread(res.data.unreadCount);
        })
        .catch(() => {});
    load();
    const id = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [isFocused, title]);

  return (
    <GlassSurface
      className="w-full"
      rounded="rounded-none"
      variant="nav"
      borderColor={GLASS.borderNav}
      blurred
      intensity={55}
    >
      <View style={{ paddingTop: insets.top + 10 }}>
        <View
          style={{
            width: '100%',
            maxWidth: contentMaxWidth,
            alignSelf: 'center',
            paddingHorizontal: contentPadding,
          }}
          className="flex-row items-center justify-between pb-3"
        >
          <View className="min-w-0 flex-1 flex-row items-center pr-3">
            {showLogo ? (
              <Image
                source={LOGO}
                resizeMode="contain"
                accessibilityLabel="BentaTrack logo"
                style={{
                  width: isTablet ? 80 : 64,
                  height: isTablet ? 40 : 32,
                  marginRight: 10,
                }}
              />
            ) : null}
            <View className="min-w-0 flex-1">
              <Text
                className={`${isTablet ? 'text-lg' : 'text-base'} font-semibold text-ink`}
                numberOfLines={1}
              >
                {title}
              </Text>
              <Text
                className={`${isTablet ? 'text-xs' : 'text-[11px]'} text-gray600`}
                numberOfLines={1}
              >
                BentaTrack · {user?.name}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-1">
            {notificationsPopup ? (
              <Pressable
                onPress={() => setPopupOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
                hitSlop={6}
                className="relative rounded-lg p-2 active:bg-white/50"
              >
                <Bell size={20} color="#0A0A0A" strokeWidth={1.5} />
                {unread > 0 ? (
                  <View className="absolute -right-0.5 -top-0.5 min-w-[16px] items-center justify-center rounded-full border border-black bg-white px-1">
                    <Text className="text-[9px] font-medium text-black">
                      {unread > 9 ? '9+' : unread}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ) : null}

            <View className="px-1">
              <ProfileAvatar user={user} size={28} />
            </View>

            <Pressable
              onPress={logout}
              accessibilityRole="button"
              accessibilityLabel="Log out"
              hitSlop={6}
              className="rounded-lg p-2 active:bg-white/50"
            >
              <LogOut size={20} color="#0A0A0A" strokeWidth={1.5} />
            </Pressable>
          </View>
        </View>
      </View>
      <NotificationsPopup visible={popupOpen} onClose={() => setPopupOpen(false)} />
    </GlassSurface>
  );
}
