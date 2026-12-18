import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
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
import {
  SummaryCard,
  SummaryBarList,
  SummaryStackedBar,
  SummaryColumnChart,
} from '../../components/SummaryGraphs.js';
import { useResponsive } from '../../theme.js';
import { colorForIcon, fillForIcon, toneForIcon } from '../../utils/iconColors.js';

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

  // Overall Summary charts: requests by status as a stacked share bar plus
  // a column bar chart (all counts out of the same total), and the remaining
  // counts as shared-scale bars.
  const restockStatuses = [
    { label: 'Pending', value: counts.pending, sub: 'waiting for your response' },
    { label: 'Accepted', value: counts.accepted, sub: 'accepted, awaiting delivery' },
    { label: 'Delivered', value: counts.delivered, sub: 'awaiting store verification' },
    { label: 'Discrepancy', value: counts.discrepancy, sub: 'reported by a store, needs re-delivery' },
    { label: 'Completed', value: counts.completed, sub: 'verified by stores' },
    { label: 'Declined', value: counts.declined, sub: 'declined with a reason' },
  ];

  return (
    <LinearGradient
      colors={['#F7F7F7', '#FFFFFF', '#F5F5F5']}
      locations={[0, 0.5, 1]}
      style={{ flex: 1 }}
    >
      <TopHeader title="Dashboard" notificationsPopup />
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

            <View className="mb-5 gap-3">
              <OnBgText className="text-sm font-semibold">Overall Summary</OnBgText>
              <SummaryCard title="Restock Requests" note={`${counts.total} total requests from linked stores`}>
                <SummaryStackedBar segments={restockStatuses} />
                <SummaryColumnChart data={restockStatuses} />
              </SummaryCard>

              <SummaryCard title="Activity" note="Counts">
                <SummaryBarList
                  bars={[
                    { label: 'Unread alerts', value: counts.unread, sub: 'unread notifications' },
                    { label: 'Product photos', value: images.length, sub: 'catalogue photos from linked stores' },
                  ]}
                />
              </SummaryCard>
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
                <ArrowRight size={14} color="#475569" strokeWidth={1.5}  />
              </Pressable>
            </View>

            {recent.length === 0 ? (
              <GlassSurface className="w-full" innerClassName="border-dashed">
                <View className="items-center justify-center px-6 py-12">
                  <Inbox size={30} color="#2563EB"  />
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
                    className={`flex-row items-center px-4 py-3 active:bg-gray100 ${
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
    </LinearGradient>
  );
}

function Stat({ icon: Icon, label, value, width, compact }) {
  const tone = toneForIcon(Icon);
  return (
    <GlassSurface style={{ width }} borderColor={tone ? 'transparent' : undefined}>
      <View className={`${compact ? 'p-3' : 'p-4'} ${tone ? `${tone.tint} rounded-xl` : ''}`}>
        <View className="flex-row items-center gap-1.5">
          <Icon size={15} color={colorForIcon(Icon, '#525252')} fill={fillForIcon(Icon)} strokeWidth={1.5} />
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
