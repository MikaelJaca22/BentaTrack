import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { Inbox, CheckCircle2, Truck, ArrowRight } from 'lucide-react-native';
import client from '../../api/client.js';
import { useToast } from '../../components/Toast.js';
import { SkeletonList } from '../../components/Skeleton.js';
import TopHeader from '../../components/TopHeader.js';
import Badge from '../../components/Badge.js';
import ProductGallery from '../../components/ProductGallery.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import OnBgText from '../../components/OnBgText.js';
import { useResponsive } from '../../theme.js';

export default function SupplierDashboardScreen() {
  const toast = useToast();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { width, contentWidth } = useResponsive();
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ pending: 0, accepted: 0, delivered: 0 });
  const [recent, setRecent] = useState([]);
  const [images, setImages] = useState([]);

  useEffect(() => {
    if (!isFocused) return;
    async function load() {
      try {
        // Counts come from the server: filtering one page of /restock would
        // under-report once a supplier has more than 50 requests. limit=1 is
        // enough because pagination.total counts every matching row.
        const countFor = async (status) => {
          const res = await client.get(`/restock?status=${status}&limit=1`);
          return res.data.pagination.total;
        };
        const [pending, accepted, delivered, all, gallery] = await Promise.all([
          countFor('pending'),
          countFor('accepted'),
          countFor('delivered'),
          client.get('/restock?limit=6'),
          client.get('/products/gallery'),
        ]);
        setCounts({ pending, accepted, delivered });
        setRecent(all.data.requests);
        setImages(gallery.data.images || []);
      } catch (e) {
        toast.error('Could not load dashboard');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [isFocused]);

  // Three across mirrors the web dashboard, except on very narrow phones where
  // the third card moves to its own full-width row so labels stay readable.
  const columns = width < 360 ? 2 : 3;
  const gap = 12;
  const cardWidth = (contentWidth - gap * (columns - 1)) / columns;

  return (
    <View className="flex-1">
      <TopHeader title="Dashboard" notificationsPath="Alerts" />
      <ScreenScroll>
        {loading ? (
          <SkeletonList rows={4} />
        ) : (
          <>
            <View className="mb-5 flex-row flex-wrap" style={{ gap }}>
              {[
                { icon: Inbox, label: 'Pending', value: counts.pending },
                { icon: CheckCircle2, label: 'Accepted', value: counts.accepted },
                { icon: Truck, label: 'Awaiting verify', value: counts.delivered },
              ].map((item, index) => (
                <Stat
                  key={item.label}
                  icon={item.icon}
                  label={item.label}
                  value={item.value}
                  width={
                    columns === 2 && index === 2 ? contentWidth : cardWidth
                  }
                  compact={width < 400}
                />
              ))}
            </View>

            <ProductGallery
              images={images}
              hint="Product photos from the stores linked to your supplier account will appear here."
            />

            <View className="mb-2 flex-row items-center justify-between">
              <OnBgText className="text-sm font-semibold">Recent Requests</OnBgText>
              <Pressable
                onPress={() => navigation.navigate('Requests')}
                className="flex-row items-center gap-1 active:opacity-70"
              >
                <OnBgText className="text-xs font-medium">All requests</OnBgText>
                <ArrowRight size={14} color="#FFFFFF" strokeWidth={1.5} />
              </Pressable>
            </View>

            {recent.length === 0 ? (
              <GlassSurface className="w-full" innerClassName="border-dashed">
                <View className="items-center justify-center px-6 py-12">
                  <Inbox size={30} color="#525252" />
                  <Text className="mt-3 text-sm font-semibold text-ink">No requests yet</Text>
                  <Text className="mt-1 text-center text-xs text-gray600">
                    Restock requests from store owners will appear here.
                  </Text>
                </View>
              </GlassSurface>
            ) : (
              <GlassSurface className="w-full">
                {recent.map((r, i) => (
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
                        {r.itemCount} item(s) · {r.counterpart}
                      </Text>
                    </View>
                    <Badge status={r.status} />
                  </Pressable>
                ))}
              </GlassSurface>
            )}
          </>
        )}
      </ScreenScroll>
    </View>
  );
}

function Stat({ icon: Icon, label, value, width, compact }) {
  return (
    <GlassSurface style={{ width }}>
      <View className={compact ? 'p-3' : 'p-4'}>
        <View className="flex-row items-center gap-1.5">
          <Icon size={15} color="#525252" strokeWidth={1.5} />
          <Text
            className="flex-1 text-[11px] font-medium text-gray600"
            numberOfLines={2}
          >
            {label}
          </Text>
        </View>
        <Text className="mt-1.5 text-2xl font-bold text-ink" numberOfLines={1}>
          {value}
        </Text>
      </View>
    </GlassSurface>
  );
}
