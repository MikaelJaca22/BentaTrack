import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { Bell, CheckCheck, Package, Trash2, Truck } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { useToast } from '../../components/Toast.js';
import Button from '../../components/Button.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import EmptyState from '../../components/EmptyState.js';
import { SkeletonList } from '../../components/Skeleton.js';
import TopHeader from '../../components/TopHeader.js';

const TYPE_ICON = {
  low_stock: Package,
  restock_new: Truck,
  restock_accepted: Truck,
  restock_delivered: Truck,
  restock_completed: Truck,
  restock_declined: Truck,
  restock_discrepancy: Truck,
};

export default function SupplierNotificationsScreen() {
  const toast = useToast();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    client
      // limit=200 is the server maximum.
      .get('/notifications?limit=200')
      .then((res) => setItems(res.data.notifications))
      .catch((e) => toast.error(extractError(e).message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (isFocused) load();
  }, [load, isFocused]);

  async function markRead(n) {
    try {
      await client.patch(`/notifications/${n.id}/read`);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      if (n.referenceType === 'restock_request') {
        navigation.navigate('RequestDetail', { id: n.referenceId });
      }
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

  return (
    <View className="flex-1">
      <TopHeader title="Alerts" />
      <ScreenScroll>
        {loading ? (
          <SkeletonList rows={4} />
        ) : (
          <>
            {items.length > 0 ? (
              <View className="mb-3 flex-row flex-wrap justify-end gap-2">
                {items.some((n) => !n.isRead) ? (
                  <Button variant="secondary" icon={CheckCheck} onPress={markAll}>
                    Mark all read
                  </Button>
                ) : null}
                <Button variant="secondary" icon={Trash2} onPress={clearAll}>
                  Clear notifications
                </Button>
              </View>
            ) : null}

            {items.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="No notifications"
                hint="Restock updates from store owners will appear here."
              />
            ) : (
              <GlassSurface className="w-full">
                {items.map((n, i) => {
                  const Icon = TYPE_ICON[n.type] || Bell;
                  return (
                    <Pressable
                      key={String(n.id)}
                      onPress={() => {
                        if (!n.isRead) markRead(n);
                        else if (n.referenceType === 'restock_request') {
                          navigation.navigate('RequestDetail', { id: n.referenceId });
                        }
                      }}
                      className={`flex-row gap-3 px-4 py-3 ${
                        i > 0 ? 'border-t border-white/40' : ''
                      } ${n.isRead ? 'opacity-60' : 'active:bg-white/40'}`}
                    >
                      <Icon size={18} color="#525252" style={{ marginTop: 2 }} />
                      <View className="min-w-0 flex-1">
                        <View className="flex-row items-center gap-2">
                          <Text className="flex-1 text-sm font-medium text-ink">{n.title}</Text>
                          {!n.isRead ? <View className="h-2 w-2 rounded-full bg-black" /> : null}
                        </View>
                        <Text className="mt-0.5 text-xs text-gray600">{n.body}</Text>
                        <Text className="mt-0.5 text-[11px] text-gray400">{n.createdAt}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </GlassSurface>
            )}
          </>
        )}
      </ScreenScroll>
    </View>
  );
}
