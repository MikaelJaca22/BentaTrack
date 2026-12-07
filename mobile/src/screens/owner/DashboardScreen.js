import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import {
  ShoppingCart,
  AlertTriangle,
  Truck,
  Receipt as ReceiptIcon,
  Tag,
  ArrowRight,
} from 'lucide-react-native';
import client from '../../api/client.js';
import { formatMoney } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import { SkeletonList } from '../../components/Skeleton.js';
import TopHeader from '../../components/TopHeader.js';
import Button from '../../components/Button.js';
import Badge from '../../components/Badge.js';
import ProductGallery from '../../components/ProductGallery.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import OnBgText from '../../components/OnBgText.js';
import { statColumns, useResponsive } from '../../theme.js';

export default function DashboardScreen() {
  const toast = useToast();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { width, contentWidth } = useResponsive();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    todaySales: 0,
    todayCount: 0,
    lowStock: 0,
    pending: 0,
  });
  const [receipts, setReceipts] = useState([]);
  const [images, setImages] = useState([]);

  useEffect(() => {
    if (!isFocused) return;
    async function load() {
      try {
        const today = new Date().toISOString().slice(0, 10);
        // The report endpoint aggregates over the whole date range in SQL, so
        // these figures are exact. Summing the /sales page in JS would only add
        // up the first 50 rows and under-report a busy day.
        const [report, prod, restock, gallery] = await Promise.all([
          client.get(`/reports/sales?from=${today}&to=${today}`),
          client.get('/products?lowStock=true'),
          client.get('/restock?status=pending&limit=1'),
          client.get('/products/gallery'),
        ]);
        setStats({
          todaySales: report.data.summary.totalSales,
          todayCount: report.data.summary.transactionCount,
          lowStock: prod.data.products.length,
          pending: restock.data.pagination.total,
        });
        setImages(gallery.data.images || []);
        const recent = await client.get('/sales?limit=6');
        setReceipts(recent.data.sales);
      } catch (e) {
        toast.error('Could not load dashboard');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [isFocused]);

  // The web dashboard uses a 2x2 grid on phones and four across on wider
  // screens. Measure the content column (not the raw window) so the cards stay
  // aligned inside the centred max-width page.
  const columns = statColumns(width);
  const gap = 12;
  const cardWidth = (contentWidth - gap * (columns - 1)) / columns;

  return (
    <View className="flex-1">
      <TopHeader title="Dashboard" notificationsPath="Notifications" />
      <ScreenScroll>
        {loading ? (
          <SkeletonList rows={4} />
        ) : (
          <>
            <View className="mb-5 flex-row flex-wrap" style={{ gap }}>
              <Stat
                icon={ShoppingCart}
                label="Today's Sales"
                value={formatMoney(stats.todaySales)}
                sub={`${stats.todayCount} transactions`}
                width={cardWidth}
              />
              <Stat
                icon={AlertTriangle}
                label="Low Stock"
                value={String(stats.lowStock)}
                sub="items to reorder"
                width={cardWidth}
              />
              <Stat
                icon={Truck}
                label="Pending Requests"
                value={String(stats.pending)}
                sub="restock in flight"
                width={cardWidth}
              />
              <GlassSurface style={{ width: cardWidth }}>
                <Pressable
                  onPress={() => navigation.navigate('Sale')}
                  className="justify-center p-4 active:opacity-70"
                >
                  <View className="flex-row items-center gap-2">
                    <Tag size={16} color="#525252" strokeWidth={1.5} />
                    <Text className="text-xs font-medium text-gray600">Quick Action</Text>
                  </View>
                  <Text className="mt-2 text-xl font-bold text-ink">New Sale</Text>
                  <Text className="text-xs text-gray600">record a cash sale</Text>
                </Pressable>
              </GlassSurface>
            </View>

            <ProductGallery
              images={images}
              hint="Add products with images to see the generated catalogue photos here."
            />

            <View className="mb-3 flex-row items-center justify-between">
              <OnBgText className="text-sm font-semibold">Recent Receipts</OnBgText>
              <Pressable
                onPress={() => navigation.navigate('Reports')}
                className="flex-row items-center gap-1 active:opacity-70"
              >
                <OnBgText className="text-xs font-medium">View reports</OnBgText>
                <ArrowRight size={14} color="#FFFFFF" strokeWidth={1.5} />
              </Pressable>
            </View>

            {receipts.length === 0 ? (
              <GlassSurface className="w-full" innerClassName="border-dashed">
                <View className="items-center justify-center px-6 py-12">
                  <ReceiptIcon size={30} color="#525252" />
                  <Text className="mt-3 text-sm font-semibold text-ink">
                    No sales recorded yet
                  </Text>
                  <Text className="mt-1 text-center text-xs text-gray600">
                    Start a new sale to record your first receipt.
                  </Text>
                  <Button icon={Tag} onPress={() => navigation.navigate('Sale')} className="mt-4">
                    New Sale
                  </Button>
                </View>
              </GlassSurface>
            ) : (
              <GlassSurface className="w-full">
                {receipts.map((r, i) => (
                  <Pressable
                    key={String(r.id)}
                    onPress={() => navigation.navigate('Receipt', { id: r.id })}
                    className={`flex-row items-center justify-between px-4 py-3 active:bg-white/40 ${
                      i > 0 ? 'border-t border-white/40' : ''
                    }`}
                  >
                    <View className="min-w-0 flex-1 pr-2">
                      <Text className="text-sm font-medium text-ink">{r.receiptNo}</Text>
                      <Text className="text-xs text-gray600">{r.createdAt}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-sm font-semibold text-ink">
                        {formatMoney(r.total)}
                      </Text>
                      <Badge status="completed">Paid</Badge>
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

function Stat({ icon: Icon, label, value, sub, width }) {
  const { isCompact } = useResponsive();
  return (
    <GlassSurface style={{ width }}>
      <View className="p-4">
        <View className="flex-row items-center gap-2">
          <Icon size={16} color="#525252" strokeWidth={1.5} />
          <Text
            className={`font-medium text-gray600 ${isCompact ? 'text-[11px]' : 'text-xs'}`}
            numberOfLines={isCompact ? 2 : 1}
          >
            {label}
          </Text>
        </View>
        <Text className="mt-2 text-xl font-bold text-ink" numberOfLines={1}>
          {value}
        </Text>
        <Text className="text-xs text-gray600" numberOfLines={1}>
          {sub}
        </Text>
      </View>
    </GlassSurface>
  );
}
