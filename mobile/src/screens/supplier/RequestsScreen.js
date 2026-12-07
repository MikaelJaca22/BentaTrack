import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { Inbox } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import Badge from '../../components/Badge.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import EmptyState from '../../components/EmptyState.js';
import { SkeletonList } from '../../components/Skeleton.js';
import TopHeader from '../../components/TopHeader.js';

const FILTERS = [
  { id: '', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'discrepancy', label: 'Discrepancy' },
];

export default function RequestsScreen() {
  const toast = useToast();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const [filter, setFilter] = useState('');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const q = filter ? `?status=${filter}&limit=200` : '?limit=200';
      const res = await client.get(`/restock${q}`);
      setRequests(res.data.requests);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    if (isFocused) load();
  }, [load, isFocused]);

  return (
    <View className="flex-1">
      <TopHeader title="Requests" notificationsPath="Alerts" />
      <ScreenScroll>
        <View className="mb-4 flex-row flex-wrap gap-1.5">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <Pressable
                key={f.id || 'all'}
                onPress={() => setFilter(f.id)}
                className={`rounded-lg border px-3 py-1.5 ${
                  active ? 'bg-black border-black' : 'bg-white/[0.68] border-white/[0.68]'
                }`}
              >
                <Text className={`text-xs font-medium ${active ? 'text-white' : 'text-gray600'}`}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <SkeletonList rows={4} />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No requests"
            hint="There are no requests matching this filter."
          />
        ) : (
          <GlassSurface className="w-full">
            {requests.map((r, i) => (
              <Pressable
                key={String(r.id)}
                onPress={() => navigation.navigate('RequestDetail', { id: r.id })}
                className={`flex-row items-center justify-between px-4 py-3 active:bg-white/40 ${
                  i > 0 ? 'border-t border-white/40' : ''
                }`}
              >
                <View className="min-w-0 flex-1 pr-2">
                  <Text className="text-sm font-medium text-ink">Request #{r.id}</Text>
                  <Text className="text-xs text-gray600">
                    {r.itemCount} item(s) · {r.counterpart} · {formatDateTime(r.createdAt)}
                  </Text>
                </View>
                <Badge status={r.status} />
              </Pressable>
            ))}
          </GlassSurface>
        )}
      </ScreenScroll>
    </View>
  );
}
