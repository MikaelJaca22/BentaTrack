import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { UserPlus, Trash2, Users } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { useToast } from '../../components/Toast.js';
import Button from '../../components/Button.js';
import OnBgText from '../../components/OnBgText.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import SearchField from '../../components/SearchField.js';
import EmptyState from '../../components/EmptyState.js';
import { SkeletonList } from '../../components/Skeleton.js';
import { formatDateTime } from '../../config.js';

export default function SuppliersScreen() {
  const toast = useToast();
  const [linked, setLinked] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const loadLinked = useCallback(async () => {
    setLoading(true);
    try {
      const res = await client.get('/suppliers/linked');
      setLinked(res.data.suppliers);
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLinked();
  }, [loadLinked]);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await client.get(`/suppliers/search?q=${encodeURIComponent(term)}`);
        const linkedIds = new Set(linked.map((l) => l.id));
        setResults(res.data.suppliers.filter((s) => !linkedIds.has(s.id)));
      } catch (e) {
        toast.error(extractError(e).message);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q, linked]);

  async function link(supplierId) {
    try {
      await client.post('/suppliers/link', { supplierId });
      toast.success('Supplier linked');
      setQ('');
      setResults([]);
      await loadLinked();
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  function confirmUnlink(s) {
    Alert.alert('Unlink supplier?', `Unlink "${s.name}" from your store?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unlink',
        style: 'destructive',
        onPress: async () => {
          try {
            await client.delete(`/suppliers/link/${s.id}`);
            toast.success('Supplier unlinked');
            await loadLinked();
          } catch (e) {
            toast.error(extractError(e).message);
          }
        },
      },
    ]);
  }

  return (
    <ScreenScroll>
      <OnBgText className="mb-2 text-sm font-semibold">Linked Suppliers</OnBgText>
      {loading ? (
        <SkeletonList rows={2} />
      ) : linked.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No linked suppliers"
          hint="Search for a supplier account below and link it to your store."
        />
      ) : (
        <GlassSurface className="mb-5 w-full">
          <View className="flex-row items-center border-b border-white/50 px-4 py-2">
            <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Supplier</Text>
            <Text style={{ width: 110 }} className="text-xs font-semibold text-gray600">
              Username
            </Text>
            <Text style={{ width: 92 }} className="text-xs font-semibold text-gray600">
              Linked
            </Text>
            <View style={{ width: 38 }} />
          </View>
          {linked.map((s, i) => (
            <View
              key={String(s.id)}
              className={`flex-row items-center px-4 py-3 ${i > 0 ? 'border-t border-white/40' : ''}`}
            >
              <Text className="min-w-0 flex-1 pr-2 text-sm font-medium text-ink" numberOfLines={2}>
                {s.name}
              </Text>
              <Text style={{ width: 110 }} className="text-xs text-gray600" numberOfLines={1}>
                @{s.username}
              </Text>
              <Text style={{ width: 92 }} className="text-[11px] leading-tight text-gray600" numberOfLines={2}>
                {formatDateTime(s.linkedAt, { withSeconds: false })}
              </Text>
              <View style={{ width: 38 }} className="items-end">
                <Pressable
                  onPress={() => confirmUnlink(s)}
                  accessibilityRole="button"
                  accessibilityLabel={`Unlink ${s.name}`}
                  className="rounded-lg p-2 active:bg-white/40"
                >
                  <Trash2 size={16} color="#525252" />
                </Pressable>
              </View>
            </View>
          ))}
        </GlassSurface>
      )}

      <OnBgText className="mb-2 text-sm font-semibold">Register Supplier (find an account)</OnBgText>
      <SearchField
        value={q}
        onChangeText={setQ}
        placeholder="Search by name or username"
        className="mb-3"
      />
      <OnBgText className="mb-3 text-xs">
        Only suppliers who created their own accounts can be linked. There are no preloaded suppliers.
      </OnBgText>

      {searching ? (
        <SkeletonList rows={2} />
      ) : q.trim() === '' ? null : results.length === 0 ? (
        <OnBgText className="text-sm">No matching suppliers found.</OnBgText>
      ) : (
        <GlassSurface className="w-full">
          <View className="flex-row items-center border-b border-white/50 px-4 py-2">
            <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Supplier</Text>
            <Text style={{ width: 110 }} className="text-xs font-semibold text-gray600">
              Username
            </Text>
            <View style={{ width: 86 }} />
          </View>
          {results.map((s, i) => (
            <View
              key={String(s.id)}
              className={`flex-row items-center px-4 py-3 ${i > 0 ? 'border-t border-white/40' : ''}`}
            >
              <Text className="min-w-0 flex-1 pr-2 text-sm font-medium text-ink" numberOfLines={2}>
                {s.name}
              </Text>
              <Text style={{ width: 110 }} className="text-xs text-gray600" numberOfLines={1}>
                @{s.username}
              </Text>
              <View style={{ width: 86 }} className="items-end">
                <Button variant="secondary" icon={UserPlus} onPress={() => link(s.id)}>
                  Link
                </Button>
              </View>
            </View>
          ))}
        </GlassSurface>
      )}
    </ScreenScroll>
  );
}
