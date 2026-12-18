import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ShoppingCart,
  AlertTriangle,
  Truck,
  Receipt as ReceiptIcon,
  Tag,
  ArrowRight,
} from 'lucide-react-native';
import client from '../../api/client.js';
import { formatMoney, formatDateShort, formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import { SkeletonList } from '../../components/Skeleton.js';
import TopHeader from '../../components/TopHeader.js';
import Button from '../../components/Button.js';
import Badge from '../../components/Badge.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import OnBgText from '../../components/OnBgText.js';
import {
  SummaryCard,
  SummaryBarList,
  SummaryStackedBar,
  SummaryColumnChart,
  SummaryTrendChart,
  SummaryDonutChart,
  compactMoney,
} from '../../components/SummaryGraphs.js';
import { statColumns, useResponsive } from '../../theme.js';
import { toneForIcon } from '../../utils/iconColors.js';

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
    totalSales: 0,
    totalTransactions: 0,
    itemsSold: 0,
    averageSale: 0,
    productCount: 0,
    activeProducts: 0,
    archivedProducts: 0,
    outOfStock: 0,
    unitsInStock: 0,
    stockValue: 0,
    linkedSuppliers: 0,
    unread: 0,
    restock: { accepted: 0, delivered: 0, discrepancy: 0, completed: 0, declined: 0 },
    topProducts: [],
    dailySales: [],
  });
  const [receipts, setReceipts] = useState([]);

  useEffect(() => {
    if (!isFocused) return;
    async function load() {
      try {
        const today = new Date().toISOString().slice(0, 10);
        // Sales-trend window: the last 14 calendar days including today,
        // matching the `day` strings the report aggregates by.
        const trendStart = new Date();
        trendStart.setDate(trendStart.getDate() - 13);
        const trendFrom = trendStart.toISOString().slice(0, 10);
        // The report endpoint aggregates over the whole date range in SQL, so
        // these figures are exact. Summing the /sales page in JS would only add
        // up the first 50 rows and under-report a busy day.
        // pagination.total counts every matching row, not just this page.
        const restockCount = async (status) => {
          const res = await client.get(`/restock?status=${status}&limit=1`);
          return res.data.pagination.total;
        };
        const [
          report,
          allReport,
          trendReport,
          prod,
          inventory,
          linked,
          notif,
          pending,
          accepted,
          delivered,
          discrepancy,
          completed,
          declined,
        ] = await Promise.all([
          client.get(`/reports/sales?from=${today}&to=${today}`),
          client.get('/reports/sales'),
          client.get(`/reports/sales?from=${trendFrom}&to=${today}`),
          client.get('/products?lowStock=true'),
          client.get('/reports/inventory'),
          client.get('/suppliers/linked'),
          client.get('/notifications?unread=true&limit=1'),
          restockCount('pending'),
          restockCount('accepted'),
          restockCount('delivered'),
          restockCount('discrepancy'),
          restockCount('completed'),
          restockCount('declined'),
        ]);
        // Fill any days with no sales as ₱0 so the trend graph is continuous.
        const dailyByDay = new Map(
          (trendReport.data.daily || []).map((d) => [d.day, d]),
        );
        const dailySales = [];
        for (let i = 13; i >= 0; i -= 1) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const day = d.toISOString().slice(0, 10);
          const row = dailyByDay.get(day);
          dailySales.push({
            day,
            label: formatDateShort(day),
            revenue: row?.revenue || 0,
            txns: row?.txns || 0,
          });
        }
        const inventoryProducts = inventory.data.products || [];
        setStats({
          todaySales: report.data.summary.totalSales,
          todayCount: report.data.summary.transactionCount,
          lowStock: prod.data.products.length,
          pending,
          // Overall system summary (all time / whole catalogue).
          totalSales: allReport.data.summary.totalSales,
          totalTransactions: allReport.data.summary.transactionCount,
          itemsSold: allReport.data.summary.itemsSold,
          averageSale: allReport.data.summary.averageSale,
          productCount: inventory.data.summary.productCount,
          activeProducts: inventoryProducts.filter((p) => p.isActive).length,
          archivedProducts: inventoryProducts.filter((p) => !p.isActive).length,
          outOfStock: inventoryProducts.filter((p) => p.isActive && p.stockQty <= 0).length,
          unitsInStock: inventoryProducts
            .filter((p) => p.isActive)
            .reduce((s, p) => s + p.stockQty, 0),
          stockValue: inventory.data.summary.totalStockValue,
          linkedSuppliers: (linked.data.suppliers || []).length,
          unread: notif.data.unreadCount || 0,
          restock: { accepted, delivered, discrepancy, completed, declined },
          topProducts: (allReport.data.topProductsByQuantity || []).slice(0, 5),
          dailySales,
        });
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

  const restockTotal =
    stats.pending +
    stats.restock.accepted +
    stats.restock.delivered +
    stats.restock.discrepancy +
    stats.restock.completed +
    stats.restock.declined;
  // Overall Summary charts: each chart groups values that share a unit (₱,
  // counts) or a denominator (product/restock totals) so its bars are
  // comparable. Daily revenue for the trend graph comes from the 14-day
  // sales report, with sale-free days filled as ₱0 in `load`.
  const restockStatuses = [
    { label: 'Pending', value: stats.pending },
    { label: 'Accepted', value: stats.restock.accepted },
    { label: 'Delivered', value: stats.restock.delivered },
    { label: 'Discrepancy', value: stats.restock.discrepancy },
    { label: 'Completed', value: stats.restock.completed },
    { label: 'Declined', value: stats.restock.declined },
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
              <Stat
                icon={ShoppingCart}
                iconColor="#16A34A"
                iconFill="#DCFCE7"
                label="Today's Sales"
                value={formatMoney(stats.todaySales)}
                sub={`${stats.todayCount} transactions`}
                width={cardWidth}
              />
              <Stat
                icon={AlertTriangle}
                iconColor="#D97706"
                iconFill="#FEF3C7"
                label="Low Stock"
                value={String(stats.lowStock)}
                sub="items to reorder"
                width={cardWidth}
              />
              <Stat
                icon={Truck}
                iconColor="#7C3AED"
                iconFill="#EDE9FE"
                label="Pending Requests"
                value={String(stats.pending)}
                sub="restock in flight"
                width={cardWidth}
              />
              <GlassSurface style={{ width: cardWidth }} borderColor="transparent">
                <Pressable
                  onPress={() => navigation.navigate('Sale')}
                  className={`justify-center p-4 active:opacity-70 ${
                    toneForIcon(Tag)?.tint || ''
                  } rounded-xl`}
                >
                  <View className="flex-row items-center gap-2">
                    <Tag size={16} color="#2563EB" fill="#DBEAFE" strokeWidth={1.5}  />
                    <Text className="text-xs font-medium text-gray600">Quick Action</Text>
                  </View>
                  <Text className="mt-2 text-xl font-bold text-ink">New Sale</Text>
                  <Text className="text-xs text-gray600">record a cash sale</Text>
                </Pressable>
              </GlassSurface>
            </View>

            <View className="mb-5 gap-3">
              <OnBgText className="text-sm font-semibold">Overall Summary</OnBgText>
              <SummaryCard title="Sales Trend" note="Daily revenue · last 14 days">
                <SummaryTrendChart data={stats.dailySales} />
              </SummaryCard>

              <SummaryCard title="Sales" note="₱ amounts · total is all-time">
                <SummaryColumnChart
                  formatY={compactMoney}
                  data={[
                    { label: "Today's sales", value: stats.todaySales, display: formatMoney(stats.todaySales) },
                    { label: 'Total sales', value: stats.totalSales, display: formatMoney(stats.totalSales) },
                    { label: 'Average sale', value: stats.averageSale, display: formatMoney(stats.averageSale) },
                    { label: 'Stock value', value: stats.stockValue, display: formatMoney(stats.stockValue) },
                  ]}
                />
              </SummaryCard>

              <SummaryCard title="Top-Selling Products" note="Units sold · all time">
                <SummaryColumnChart
                  data={stats.topProducts.map((p) => ({ label: p.name, value: p.quantity }))}
                />
              </SummaryCard>

              <SummaryCard title="Products" note={`${stats.productCount} products`}>
                <SummaryDonutChart
                  segments={[
                    { label: 'Active', value: stats.activeProducts },
                    { label: 'Archived', value: stats.archivedProducts },
                  ]}
                />
                <SummaryBarList
                  max={stats.productCount}
                  bars={[
                    { label: 'Out of stock', value: stats.outOfStock, sub: 'share of all products' },
                    { label: 'Low-stock items', value: stats.lowStock, sub: 'at or below reorder level' },
                  ]}
                />
              </SummaryCard>

              <SummaryCard title="Restock Requests" note={`${restockTotal} total`}>
                <SummaryStackedBar segments={restockStatuses} />
                <SummaryColumnChart data={restockStatuses} />
              </SummaryCard>

              <SummaryCard title="Store Activity" note="Counts · all time">
                <SummaryColumnChart
                  data={[
                    { label: 'Transactions', value: stats.totalTransactions },
                    { label: 'Items sold', value: stats.itemsSold },
                    { label: 'Units in stock', value: stats.unitsInStock },
                    { label: 'Suppliers', value: stats.linkedSuppliers },
                    { label: 'Unread', value: stats.unread },
                  ]}
                />
              </SummaryCard>
            </View>

            <View className="mb-5">
              <View className="mb-2 flex-row items-baseline justify-between">
                <OnBgText className="text-sm font-semibold">Top-Selling Products</OnBgText>
                <OnBgText className="text-xs">all time</OnBgText>
              </View>
              {stats.topProducts.length === 0 ? (
                <GlassSurface className="w-full">
                  <Text className="p-4 text-sm text-gray600">
                    No sales yet — your top-selling products will appear here once sales are
                    recorded.
                  </Text>
                </GlassSurface>
              ) : (
                <GlassSurface className="w-full">
                  <View className="flex-row items-center border-b border-white/50 px-4 py-2">
                    <Text style={{ width: 26 }} className="text-xs font-semibold text-gray600">
                      #
                    </Text>
                    <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Product</Text>
                    <Text style={{ width: 52 }} className="text-right text-xs font-semibold text-gray600">
                      Sold
                    </Text>
                    <Text style={{ width: 88 }} className="text-right text-xs font-semibold text-gray600">
                      Revenue
                    </Text>
                  </View>
                  {stats.topProducts.map((p, i) => (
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
                      <Text style={{ width: 52 }} className="text-right text-sm text-ink">
                        {p.quantity}
                      </Text>
                      <Text style={{ width: 88 }} className="text-right text-sm text-ink" numberOfLines={1}>
                        {formatMoney(p.revenue)}
                      </Text>
                    </View>
                  ))}
                </GlassSurface>
              )}
            </View>

            <View className="mb-3 flex-row items-center justify-between">
              <OnBgText className="text-sm font-semibold">Recent Receipts</OnBgText>
              <Pressable
                onPress={() => navigation.navigate('Reports')}
                className="flex-row items-center gap-1 active:opacity-70"
              >
                <OnBgText className="text-xs font-medium">View reports</OnBgText>
                <ArrowRight size={14} color="#475569" strokeWidth={1.5}  />
              </Pressable>
            </View>

            {receipts.length === 0 ? (
              <GlassSurface className="w-full" innerClassName="border-dashed">
                <View className="items-center justify-center px-6 py-12">
                  <ReceiptIcon size={30} color="#16A34A"  />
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
                <View className="flex-row items-center border-b border-white/50 px-4 py-2">
                  <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Receipt</Text>
                  <Text style={{ width: 80 }} className="text-right text-xs font-semibold text-gray600">
                    Total
                  </Text>
                  <Text className="pl-2 text-xs font-semibold text-gray600">Status</Text>
                </View>
                {receipts.map((r, i) => (
                  <Pressable
                    key={String(r.id)}
                    onPress={() => navigation.navigate('Receipt', { id: r.id })}
                    className={`flex-row items-center px-4 py-3 active:bg-white/40 ${
                      i > 0 ? 'border-t border-white/40' : ''
                    }`}
                  >
                    <View className="min-w-0 flex-1 pr-2">
                      <Text className="text-sm font-medium text-ink" numberOfLines={2}>
                        {r.receiptNo}
                      </Text>
                      <Text className="text-[11px] leading-tight text-gray600" numberOfLines={2}>
                        {formatDateTime(r.createdAt)}
                      </Text>
                    </View>
                    <Text style={{ width: 80 }} className="text-right text-sm font-semibold text-ink">
                      {formatMoney(r.total)}
                    </Text>
                    <View className="pl-2">
                      <Badge status="completed">Paid</Badge>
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

function Stat({ icon: Icon, label, value, sub, width, iconColor, iconFill }) {
  const { isCompact } = useResponsive();
  const tone = toneForIcon(Icon);
  return (
    <GlassSurface style={{ width }} borderColor={tone ? 'transparent' : undefined}>
      <View className={`p-4 ${tone ? `${tone.tint} rounded-xl` : ''}`}>
        <View className="flex-row items-center gap-2">
          <Icon size={16} color={iconColor ?? '#525252'} fill={iconFill ?? 'none'} strokeWidth={1.5} />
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
