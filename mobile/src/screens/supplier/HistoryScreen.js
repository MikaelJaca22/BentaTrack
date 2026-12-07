import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { History as HistoryIcon } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import Badge from '../../components/Badge.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import EmptyState from '../../components/EmptyState.js';
import { SkeletonList } from '../../components/Skeleton.js';
import TopHeader from '../../components/TopHeader.js';

export default function HistoryScreen() {
  const toast = useToast();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      // Each status is fetched separately. Filtering one /restock page would hide
      // completed requests whenever 50 newer requests of other statuses pushed
      // them off the first page.
      const [done, declined] = await Promise.all([
        client.get('/restock?status=completed&limit=200'),
        client.get('/restock?status=declined&limit=200'),
      ]);
      setRows(
        [...done.data.requests, ...declined.data.requests].sort((a, b) =>
          String(b.updatedAt).localeCompare(String(a.updatedAt))
        )
      );
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) load();
  }, [load, isFocused]);

  return (
    <View className="flex-1">
      <TopHeader title="History" notificationsPath="Alerts" />
      <ScreenScroll>
        {loading ? (
          <SkeletonList rows={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title="No history yet"
            hint="Completed and declined requests will appear here."
          />
        ) : (
          <GlassSurface className="w-full">
            <View className="flex-row items-center border-b border-white/50 px-4 py-2">
              <Text style={{ width: 84 }} className="text-xs font-semibold text-gray600">
                Request
              </Text>
              <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Store</Text>
              <Text style={{ width: 44 }} className="text-right text-xs font-semibold text-gray600">
                Items
              </Text>
              <Text className="pl-2 text-xs font-semibold text-gray600">Status</Text>
            </View>
            {rows.map((r, i) => (
              <Pressable
                key={String(r.id)}
                onPress={() => navigation.navigate('RequestDetail', { id: r.id })}
                className={`flex-row items-center px-4 py-3 active:bg-white/40 ${
                  i > 0 ? 'border-t border-white/40' : ''
                }`}
              >
                <Text style={{ width: 84 }} className="text-sm font-medium text-ink" numberOfLines={1}>
                  #{r.id}
                </Text>
                <View className="min-w-0 flex-1 pr-2">
                  <Text className="text-sm text-ink" numberOfLines={2}>
                    {r.counterpart || '—'}
                  </Text>
                  <Text className="text-xs text-gray600" numberOfLines={1}>
                    {formatDateTime(r.updatedAt)}
                  </Text>
                </View>
                <Text style={{ width: 44 }} className="text-right text-sm text-ink">
                  {r.itemCount}
                </Text>
                <View className="pl-2">
                  <Badge status={r.status} />
                </View>
              </Pressable>
            ))}
          </GlassSurface>
        )}
      </ScreenScroll>
    </View>
  );
}
