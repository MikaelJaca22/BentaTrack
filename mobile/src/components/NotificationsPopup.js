import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Pressable, Modal, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CheckCheck, Package, Trash2, Truck, X } from 'lucide-react-native';
import client, { extractError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from './Toast.js';
import { SkeletonList } from './Skeleton.js';
import { colorForIcon } from '../utils/iconColors.js';
import { formatDateTime } from '../config.js';

const TYPE_ICON = {
  low_stock: Package,
  restock_new: Truck,
  restock_accepted: Truck,
  restock_delivered: Truck,
  restock_completed: Truck,
  restock_declined: Truck,
  restock_discrepancy: Truck,
};

// Live notifications popup opened from the TopHeader bell (both roles),
// anchored at the top-right below the header instead of a bottom sheet. It
// fetches on open and silently refreshes every 15 seconds while visible, so
// new alerts appear without reopening it; the bell badge itself is polled
// by TopHeader every 5 seconds. Tapping a restock notification marks it
// read, closes the popup, and deep-links to the request.
export default function NotificationsPopup({ visible, onClose }) {
  const toast = useToast();
  const navigation = useNavigation();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    (silent = false) => {
      if (!silent) setLoading(true);
      return client
        .get('/notifications?limit=50')
        .then((res) => setItems(res.data.notifications))
        .catch((e) => {
          if (!silent) toast.error(extractError(e).message);
        })
        .finally(() => {
          if (!silent) setLoading(false);
        });
    },
    [toast],
  );

  useEffect(() => {
    if (!visible) return undefined;
    load();
    const t = setInterval(() => load(true), 15000);
    return () => clearInterval(t);
  }, [visible, load]);

  function goToReference(n) {
    if (n.referenceType !== 'restock_request') return;
    onClose();
    // Deep-link restock notifications to the request detail for the role.
    if (user?.role === 'supplier') {
      navigation.navigate('RequestDetail', { id: n.referenceId });
    } else {
      navigation.navigate('RestockDetail', { id: n.referenceId });
    }
  }

  async function markRead(n) {
    try {
      await client.patch(`/notifications/${n.id}/read`);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      goToReference(n);
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  async function markAll() {
    try {
      await client.patch('/notifications/read-all');
      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
      toast.success('All marked read');
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  async function clearAll() {
    try {
      await client.delete('/notifications');
      setItems([]);
      toast.success('Notifications cleared');
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.35)',
          justifyContent: 'flex-start',
          alignItems: 'flex-end',
          paddingTop: insets.top + 70,
          paddingRight: 12,
        }}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close notifications"
        />
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#D4D4D4',
            width: Math.min(360, windowWidth - 24),
            maxHeight: '82%',
            paddingHorizontal: 16,
            paddingTop: 14,
            paddingBottom: 24,
          }}
        >
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-base font-semibold text-ink">
              Notifications{unreadCount > 0 ? ` (${unreadCount} unread)` : ''}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={6}
              className="rounded-lg p-2 active:bg-white/50"
            >
              <X size={18} color="#475569" strokeWidth={1.5}  />
            </Pressable>
          </View>

          {loading ? (
            <SkeletonList rows={3} />
          ) : items.length === 0 ? (
            <View className="items-center justify-center px-6 py-10">
              <Bell size={28} color="#7C3AED" strokeWidth={1.5}  />
              <Text className="mt-3 text-sm font-semibold text-ink">No notifications</Text>
              <Text className="mt-1 text-center text-xs text-gray600">
                Low-stock alerts and restock updates will appear here.
              </Text>
            </View>
          ) : (
            <>
              <View className="mb-2 flex-row flex-wrap justify-end gap-2">
                {unreadCount > 0 ? (
                  <Pressable
                    onPress={markAll}
                    accessibilityRole="button"
                    className="flex-row items-center gap-1.5 rounded-lg px-2.5 py-1.5 active:opacity-70"
                    style={{ borderWidth: 1, borderColor: '#000000' }}
                  >
                    <CheckCheck size={13} color="#16A34A" strokeWidth={1.5}  />
                    <Text className="text-xs font-medium text-ink">Mark all read</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={clearAll}
                  accessibilityRole="button"
                  className="flex-row items-center gap-1.5 rounded-lg px-2.5 py-1.5 active:opacity-70"
                  style={{ borderWidth: 1, borderColor: '#000000' }}
                >
                  <Trash2 size={13} color="#DC2626" strokeWidth={1.5}  />
                  <Text className="text-xs font-medium text-ink">Clear</Text>
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {items.map((n, i) => {
                  const Icon = TYPE_ICON[n.type] || Bell;
                  return (
                    <Pressable
                      key={String(n.id)}
                      onPress={() => {
                        if (!n.isRead) markRead(n);
                        else goToReference(n);
                      }}
                      className={`flex-row items-start gap-2 px-1 py-3 ${
                        i > 0 ? 'border-t border-gray200' : ''
                      } ${n.isRead ? 'opacity-60' : 'active:bg-gray100'}`}
                    >
                      <Icon size={18} color={colorForIcon(Icon, '#525252')} style={{ marginTop: 2 }} />
                      <View className="min-w-0 flex-1 pr-1">
                        <View className="flex-row items-center gap-2">
                          <Text className="text-sm font-medium text-ink" numberOfLines={1}>
                            {n.title}
                          </Text>
                          {!n.isRead ? <View className="h-2 w-2 rounded-full bg-black" /> : null}
                        </View>
                        <Text className="mt-0.5 text-xs text-gray600" numberOfLines={2}>
                          {n.body}
                        </Text>
                        <Text className="mt-1 text-[11px] text-gray600">{formatDateTime(n.createdAt)}</Text>
                      </View>
                      <Text className="text-[11px] font-medium text-ink">
                        {n.isRead ? 'Read' : 'Unread'}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
