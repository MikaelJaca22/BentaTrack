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
  const [counts, setCounts] = useState({
    pending: 0,
    accepted: 0,
    delivered: 0,
    discrepancy: 0,
    completed: 0,
    declined: 0,
    total: 0,
    unread: 0,
  });
  const [recent, setRecent] = useState([]);
  const [images, setImages] = useState([]);
  const [topProducts, setTopProducts] = useState([]);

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
        const [pending, accepted, delivered, discrepancy, completed, declined, totalRes, notif, all, gallery, top] =
          await Promise.all([
            countFor('pending'),
            countFor('accepted'),
            countFor('delivered'),
            countFor('discrepancy'),
            countFor('completed'),
            countFor('declined'),
            client.get('/restock?limit=1'),
            client.get('/notifications?unread=true&limit=1'),
            client.get('/restock?limit=6'),
            client.get('/products/gallery'),
            client.get('/restock/top-products'),
          ]);
        setCounts({
          pending,
          accepted,
          delivered,
          discrepancy,
          completed,
          declined,
          total: totalRes.data.pagination.total,
          unread: notif.data.unreadCount || 0,
        });
        setRecent(all.data.requests);
        setImages(gallery.data.images || []);
        setTopProducts(top.data.products || []);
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

  const summaryRows = [
    ['Total requests', counts.total, 'restock requests from linked stores'],
    ['Pending', counts.pending, 'waiting for your response'],
    ['Accepted', counts.accepted, 'accepted, awaiting delivery'],
    ['Delivered', counts.delivered, 'awaiting store verification'],
    ['Discrepancy', counts.discrepancy, 'reported by a store, needs re-delivery'],
    ['Completed', counts.completed, 'verified by stores'],
    ['Declined', counts.declined, 'declined with a reason'],
    ['Unread alerts', counts.unread, 'unread notifications'],
    ['Product photos', images.length, 'catalogue photos from linked stores'],
  ];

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

            <View className="mb-5">
              <OnBgText className="mb-2 text-sm font-semibold">Overall Summary</OnBgText>
              <GlassSurface className="w-full">
                <View className="flex-row items-center border-b border-white/50 px-4 py-2">
                  <Text className="flex-1 text-xs font-semibold text-gray600">Metric</Text>
                  <Text style={{ width: 150 }} className="text-right text-xs font-semibold text-gray600">
                    Value
                  </Text>
                </View>
                {summaryRows.map(([label, value, sub], i) => (
                  <View
                    key={label}
                    className={`flex-row items-start px-4 py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
                  >
                    <Text className="min-w-0 flex-1 text-sm font-medium text-ink">{label}</Text>
                    <View style={{ width: 150 }} className="items-end">
                      <Text className="text-right text-sm font-semibold text-ink">{value}</Text>
                      {sub ? <Text className="text-right text-xs text-gray600">{sub}</Text> : null}
                    </View>
                  </View>
                ))}
              </GlassSurface>
            </View>

            <View className="mb-5">
              <View className="mb-2 flex-row items-baseline justify-between">
                <OnBgText className="text-sm font-semibold">Top-Selling Products</OnBgText>
                <OnBgText className="text-xs">most ordered · all time</OnBgText>
              </View>
              {topProducts.length === 0 ? (
                <GlassSurface className="w-full">
                  <Text className="p-4 text-sm text-gray600">
                    No orders yet — your most-ordered products will appear here once stores send
                    you requests.
                  </Text>
                </GlassSurface>
              ) : (
                <GlassSurface className="w-full">
                  <View className="flex-row items-center border-b border-white/50 px-4 py-2">
                    <Text style={{ width: 26 }} className="text-xs font-semibold text-gray600">
                      #
                    </Text>
                    <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Product</Text>
                    <Text style={{ width: 64 }} className="text-right text-xs font-semibold text-gray600">
                      Ordered
                    </Text>
                    <Text style={{ width: 72 }} className="text-right text-xs font-semibold text-gray600">
                      Requests
                    </Text>
                  </View>
                  {topProducts.map((p, i) => (
                    <View
                      key={`${p.name}-${i}`}
                      className={`flex-row items-center px-4 py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
                    >
                      <Text style={{ width: 26 }} className="text-sm font-medium text-ink">
                        {i + 1}
                      </Text>
                      <Text className="min-w-0 flex-1 pr-2 text-sm text-ink" numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text style={{ width: 64 }} className="text-right text-sm text-ink">
                        {p.quantity}
                      </Text>
                      <Text style={{ width: 72 }} className="text-right text-sm text-ink">
                        {p.requests}
                      </Text>
                    </View>
                  ))}
                </GlassSurface>
              )}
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
                <ArrowRight size={14} color="#0A0A0A" strokeWidth={1.5} />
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
                <View className="flex-row items-center border-b border-white/50 px-4 py-2">
                  <Text style={{ width: 62 }} className="text-xs font-semibold text-gray600">
                    Request
                  </Text>
                  <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Store</Text>
                  <Text style={{ width: 40 }} className="text-right text-xs font-semibold text-gray600">
                    Items
                  </Text>
                  <Text className="pl-2 text-xs font-semibold text-gray600">Status</Text>
                </View>
                {recent.map((r, i) => (
                  <Pressable
                    key={String(r.id)}
                    onPress={() => navigation.navigate('RequestDetail', { id: r.id })}
                    className={`flex-row items-center px-4 py-3 active:bg-white/40 ${
                      i > 0 ? 'border-t border-white/40' : ''
                    }`}
                  >
                    <Text style={{ width: 62 }} className="text-sm font-medium text-ink" numberOfLines={1}>
                      #{r.id}
                    </Text>
                    <Text className="min-w-0 flex-1 pr-2 text-sm text-ink" numberOfLines={2}>
                      {r.counterpart || '—'}
                    </Text>
                    <Text style={{ width: 40 }} className="text-right text-sm text-ink">
                      {r.itemCount}
                    </Text>
                    <View className="pl-2">
                      <Badge status={r.status} />
                    </View>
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
