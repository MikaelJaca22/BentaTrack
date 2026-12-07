import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, TextInput } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
// SDK 54+ moved the classic URI-based API to the "legacy" entry point.
import * as FileSystem from 'expo-file-system/legacy';
import { BarChart3, Package, Truck, Printer, Share2, Download, ChevronRight, AlertTriangle } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatMoney, SYSTEM_TITLE } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import Badge from '../../components/Badge.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import { SkeletonList } from '../../components/Skeleton.js';
import { GLASS } from '../../theme.js';

const TABS = [
  { id: 'sales', label: 'Sales', icon: BarChart3 },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'restock', label: 'Restock', icon: Truck },
];

const fieldStyle = {
  backgroundColor: GLASS.backgroundField,
  borderColor: GLASS.border,
};

function fmtDate(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

// Date-range presets for the Sales and Restock reports. Sliding windows
// (7/30 days) sit alongside calendar periods: This week starts on Monday,
// This quarter on the first month of the current calendar quarter. Mirrors
// the web Reports page — keep them in sync.
function rangeForPreset(preset) {
  const today = new Date();
  const to = fmtDate(today);
  if (preset === 'today') return { from: to, to };
  if (preset === 'week') {
    const dow = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() + (dow === 0 ? -6 : 1 - dow));
    return { from: fmtDate(monday), to };
  }
  if (preset === 'quarter') {
    const quarterStart = new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1);
    return { from: fmtDate(quarterStart), to };
  }
  const d = new Date(today);
  if (preset === '7d') d.setDate(d.getDate() - 6);
  if (preset === '30d') d.setDate(d.getDate() - 29);
  return { from: fmtDate(d), to };
}

// How often stock liquidation (clearing dead/archived and unsellable stock)
// should be performed, based on the current inventory picture. Monthly
// cycle counts with a full liquidation review every quarter is the cadence;
// it tightens when archived value or out-of-stock lines need a decision.
function liquidationGuidance(inventory) {
  const products = inventory?.products || [];
  const archivedValue = products
    .filter((p) => !p.isActive)
    .reduce((s, p) => s + p.stockValue, 0);
  const outCount = products.filter((p) => p.isActive && p.stockQty <= 0).length;
  const lowCount = inventory?.summary?.lowStockCount ?? products.filter((p) => p.isLow).length;
  if (archivedValue > 0 || outCount > 0) {
    return {
      archivedValue,
      outCount,
      lowCount,
      title: 'Liquidate now',
      text: `Clear ${formatMoney(archivedValue)} of archived stock and resolve ${outCount} out-of-stock line(s) this week.`,
    };
  }
  if (lowCount > 0) {
    return {
      archivedValue,
      outCount,
      lowCount,
      title: 'Review within 7 days',
      text: `${lowCount} low-stock line(s) need a reorder-or-liquidate decision this week. Next full liquidation review is due quarterly.`,
    };
  }
  return {
    archivedValue,
    outCount,
    lowCount,
    title: 'Quarterly liquidation review',
    text: 'No dead or out-of-stock lines detected. Perform a full stock liquidation review quarterly (every 3 months), with a monthly cycle count between reviews.',
  };
}

export default function ReportsScreen({ navigation }) {
  const toast = useToast();
  const [tab, setTab] = useState('sales');

  const [sales, setSales] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [restock, setRestock] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [preset, setPreset] = useState('30d');
  const [from, setFrom] = useState(rangeForPreset('30d').from);
  const [to, setTo] = useState(rangeForPreset('30d').to);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'inventory') {
        const res = await client.get('/reports/inventory');
        setInventory(res.data);
      } else if (tab === 'sales') {
        const res = await client.get(`/reports/sales?from=${from}&to=${to}`);
        setSales(res.data);
      } else {
        const res = await client.get(`/reports/restock?from=${from}&to=${to}`);
        setRestock(res.data);
      }
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setLoading(false);
    }
  }, [tab, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  function applyPreset(p) {
    setPreset(p);
    if (p !== 'custom') {
      const r = rangeForPreset(p);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  // Build printable HTML for the current tab.
  function reportHtml() {
    const head = `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"/>
      <style>body{font-family:sans-serif;color:#0A0A0A;padding:24px}
      h1{font-size:16px;margin:0 0 4px} h2{font-size:13px;margin:18px 0 6px}
      .muted{color:#737373;font-size:11px}
      table{width:100%;border-collapse:collapse;margin-top:8px}
      td,th{padding:6px 0;font-size:12px;border-bottom:1px solid #E5E5E5;text-align:left}
      .r{text-align:right}</style></head><body>
      <h1>BentaTrack</h1><div class="muted">${SYSTEM_TITLE}</div>
      <h2>${tab} report ${tab !== 'inventory' ? `(${from} → ${to})` : ''}</h2>`;
    let body = '';
    if (tab === 'sales' && sales) {
      body = `<table>
        <tr><td>Total Sales</td><td class="r">${formatMoney(sales.summary.totalSales)}</td></tr>
        <tr><td>Transactions</td><td class="r">${sales.summary.transactionCount}</td></tr>
        <tr><td>Items Sold</td><td class="r">${sales.summary.itemsSold}</td></tr>
        <tr><td>Average Sale</td><td class="r">${formatMoney(sales.summary.averageSale)}</td></tr>
      </table>
      <h2>Daily Breakdown</h2><table><tr><th>Day</th><th class="r">Transactions</th><th class="r">Revenue</th></tr>
        ${sales.daily.map((d) => `<tr><td>${d.day}</td><td class="r">${d.txns}</td><td class="r">${formatMoney(d.revenue)}</td></tr>`).join('')}
      </table>
      <h2>Top Products (quantity)</h2><table><tr><th>Product</th><th class="r">Quantity</th></tr>
        ${sales.topProductsByQuantity.map((p) => `<tr><td>${p.name}</td><td class="r">${p.quantity}</td></tr>`).join('')}
      </table>
      <h2>Top Products (revenue)</h2><table><tr><th>Product</th><th class="r">Revenue</th></tr>
        ${sales.topProductsByRevenue.map((p) => `<tr><td>${p.name}</td><td class="r">${formatMoney(p.revenue)}</td></tr>`).join('')}
      </table>
      <h2>Receipts</h2><table><tr><th>Receipt</th><th class="r">Total</th></tr>
        ${sales.receipts.map((r) => `<tr><td>${r.receiptNo}</td><td class="r">${formatMoney(r.total)}</td></tr>`).join('')}
      </table>`;
    } else if (tab === 'inventory' && inventory) {
      const guidance = liquidationGuidance(inventory);
      body = `<table>
        <tr><td>Total Stock Value</td><td class="r">${formatMoney(inventory.summary.totalStockValue)}</td></tr>
        <tr><td>Low Stock</td><td class="r">${inventory.summary.lowStockCount}</td></tr>
        <tr><td>Products</td><td class="r">${inventory.summary.productCount}</td></tr>
        <tr><td>Stock Liquidation</td><td class="r">${guidance.title}</td></tr>
      </table>
      <p style="font-size:12px">${guidance.text}</p>
      <p class="muted">Recommended cadence: monthly cycle count · quarterly full liquidation review.</p>
      <h2>Products</h2><table><tr><th>Product</th><th class="r">Stock</th><th class="r">Value</th></tr>
        ${inventory.products
          .map((p) => `<tr><td>${p.name}${p.isLow ? ' (low)' : ''}</td><td class="r">${p.stockQty}/${p.reorderLevel}</td><td class="r">${formatMoney(p.stockValue)}</td></tr>`)
          .join('')}
      </table>`;
    } else if (tab === 'restock' && restock) {
      body = `<table>
        <tr><td>Total Requests</td><td class="r">${restock.summary.totalRequests}</td></tr>
        <tr><td>Discrepancies</td><td class="r">${restock.summary.discrepancyCount}</td></tr>
      </table>
      <h2>Per Supplier</h2><table><tr><th>Supplier</th><th class="r">Total</th><th class="r">Completed</th></tr>
        ${restock.perSupplier.map((s) => `<tr><td>${s.supplierName}</td><td class="r">${s.total}</td><td class="r">${s.completed}</td></tr>`).join('')}
      </table>`;
    }
    return `${head}${body}</body></html>`;
  }

  async function printReport() {
    setBusy(true);
    try {
      await Print.printAsync({ html: reportHtml() });
    } catch (e) {
      toast.error('Could not print the report');
    } finally {
      setBusy(false);
    }
  }

  async function shareReport() {
    setBusy(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: reportHtml() });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
      } else {
        toast.info('Sharing not available on this device');
      }
    } catch (e) {
      toast.error('Could not share the report');
    } finally {
      setBusy(false);
    }
  }

  // Fetch the CSV (server returns text/csv) and share it from a local file.
  async function downloadCsv() {
    setBusy(true);
    try {
      const qs = tab === 'inventory' ? 'format=csv' : `from=${from}&to=${to}&format=csv`;
      const res = await client.get(`/reports/${tab}?${qs}`, { responseType: 'text' });
      const file = `${FileSystem.cacheDirectory}${tab}-report.csv`;
      await FileSystem.writeAsStringAsync(file, res.data, { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file, { mimeType: 'text/csv' });
      } else {
        toast.info('Download not available on this device');
      }
    } catch (e) {
      toast.error('Could not download CSV');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenScroll>
      {/* Tabs scroll horizontally on narrow phones instead of overflowing */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
        className="mb-1"
      >
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              className={`flex-row items-center gap-1.5 rounded-xl border px-3 py-2 ${
                active ? 'bg-black border-black' : 'bg-white/[0.68] border-white/[0.68]'
              }`}
            >
              <t.icon size={15} color={active ? '#FFFFFF' : '#525252'} />
              <Text className={`text-sm font-medium ${active ? 'text-white' : 'text-gray600'}`}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Presets */}
      {tab !== 'inventory' ? (
        <View className="mb-3 flex-row flex-wrap gap-1">
          {[
            ['today', 'Today'],
            ['7d', '7 days'],
            ['30d', '30 days'],
            ['week', 'This week'],
            ['quarter', 'This quarter'],
            ['custom', 'Custom'],
          ].map(([v, l]) => (
            <Pressable
              key={v}
              onPress={() => applyPreset(v)}
              className={`rounded-lg border px-2.5 py-1.5 ${
                preset === v ? 'bg-black border-black' : 'bg-white/[0.68] border-white/[0.68]'
              }`}
            >
              <Text className={`text-xs font-medium ${preset === v ? 'text-white' : 'text-gray600'}`}>
                {l}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {tab !== 'inventory' ? (
        <Text className="mb-3 text-xs text-gray600">
          {from} → {to}
        </Text>
      ) : null}

      {tab !== 'inventory' && preset === 'custom' ? (
        <View className="mb-3 flex-row items-center gap-2">
          <TextInput
            value={from}
            onChangeText={setFrom}
            placeholder="YYYY-MM-DD"
            style={fieldStyle}
            className="flex-1 rounded-lg border px-3 py-2 text-xs text-ink"
            placeholderTextColor="#737373"
            accessibilityLabel="From date"
          />
          <Text className="text-xs text-gray600">to</Text>
          <TextInput
            value={to}
            onChangeText={setTo}
            placeholder="YYYY-MM-DD"
            style={fieldStyle}
            className="flex-1 rounded-lg border px-3 py-2 text-xs text-ink"
            placeholderTextColor="#737373"
            accessibilityLabel="To date"
          />
        </View>
      ) : null}

      {/* Actions */}
      <View className="mb-4 flex-row flex-wrap gap-2">
        <ActionBtn icon={Printer} label="Print/PDF" onPress={printReport} disabled={busy} />
        <ActionBtn icon={Share2} label="Share" onPress={shareReport} disabled={busy} />
        <ActionBtn icon={Download} label="CSV" onPress={downloadCsv} disabled={busy} />
      </View>

      {loading ? (
        <SkeletonList rows={4} />
      ) : tab === 'sales' && sales ? (
        <SalesReport sales={sales} navigation={navigation} />
      ) : tab === 'inventory' && inventory ? (
        <InventoryReport inventory={inventory} />
      ) : tab === 'restock' && restock ? (
        <RestockReport restock={restock} />
      ) : null}
    </ScreenScroll>
  );
}

function ActionBtn({ icon: Icon, label, onPress, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{ flexGrow: 1, flexBasis: 88 }}
      className={`flex-row items-center justify-center gap-1.5 rounded-xl border border-white/[0.68] bg-white/[0.68] px-3 py-2 ${
        disabled ? 'opacity-50' : 'active:bg-white/[0.85]'
      }`}
    >
      <Icon size={15} color="#000000" />
      <Text className="text-xs font-medium text-black">{label}</Text>
    </Pressable>
  );
}

function Card({ children }) {
  return (
    <GlassSurface className="mb-3 w-full">
      <View className="p-4">{children}</View>
    </GlassSurface>
  );
}

function SalesReport({ sales, navigation }) {
  const maxDaily = Math.max(1, ...sales.daily.map((d) => d.revenue));
  return (
    <>
      <Card>
        <View className="flex-row items-center border-b border-white/50 pb-2">
          <Text className="flex-1 text-xs font-semibold text-gray600">Metric</Text>
          <Text style={{ width: 120 }} className="text-right text-xs font-semibold text-gray600">
            Value
          </Text>
        </View>
        {[
          ['Total Sales', formatMoney(sales.summary.totalSales)],
          ['Transactions', String(sales.summary.transactionCount)],
          ['Items Sold', String(sales.summary.itemsSold)],
          ['Average Sale', formatMoney(sales.summary.averageSale)],
        ].map(([label, value], i) => (
          <View
            key={label}
            className={`flex-row items-center py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
          >
            <Text className="min-w-0 flex-1 text-sm font-medium text-ink">{label}</Text>
            <Text style={{ width: 120 }} className="text-right text-sm font-semibold text-ink">
              {value}
            </Text>
          </View>
        ))}
      </Card>
      <Card>
        <Text className="mb-3 text-sm font-semibold text-ink">Daily Breakdown</Text>
        {sales.daily.length === 0 ? (
          <Text className="text-xs text-gray600">No sales in this range.</Text>
        ) : (
          <>
            <View className="mb-3 flex-row items-end gap-2">
              {sales.daily.slice(-14).map((d) => (
                <View key={d.day} className="flex-1 items-center gap-1">
                  <View className="w-full justify-end" style={{ height: 96 }}>
                    <View
                      className="w-full rounded-t bg-gray800"
                      style={{ height: Math.max(4, Math.round((d.revenue / maxDaily) * 96)) }}
                    />
                  </View>
                  <Text className="text-[9px] text-gray500">{d.day.slice(5)}</Text>
                </View>
              ))}
            </View>
            <View className="flex-row items-center border-b border-white/50 pb-2">
              <Text className="flex-1 text-xs font-semibold text-gray600">Day</Text>
              <Text style={{ width: 84 }} className="text-right text-xs font-semibold text-gray600">
                Transactions
              </Text>
              <Text style={{ width: 84 }} className="text-right text-xs font-semibold text-gray600">
                Revenue
              </Text>
            </View>
            {sales.daily.map((d, i) => (
              <View
                key={d.day}
                className={`flex-row items-center py-2 ${i > 0 ? 'border-t border-white/40' : ''}`}
              >
                <Text className="min-w-0 flex-1 text-sm text-ink">{d.day}</Text>
                <Text style={{ width: 84 }} className="text-right text-sm text-ink">
                  {d.txns}
                </Text>
                <Text style={{ width: 84 }} className="text-right text-sm text-ink">
                  {formatMoney(d.revenue)}
                </Text>
              </View>
            ))}
          </>
        )}
      </Card>
      <Card>
        <Text className="mb-2 text-sm font-semibold text-ink">Top Products (quantity)</Text>
        {sales.topProductsByQuantity.length === 0 ? (
          <Text className="text-xs text-gray600">No data.</Text>
        ) : (
          <>
            <View className="flex-row items-center border-b border-white/50 pb-2">
              <Text style={{ width: 26 }} className="text-xs font-semibold text-gray600">
                #
              </Text>
              <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Product</Text>
              <Text style={{ width: 84 }} className="text-right text-xs font-semibold text-gray600">
                Sold
              </Text>
            </View>
            {sales.topProductsByQuantity.map((p, i) => (
              <View
                key={p.name + i}
                className={`flex-row items-center py-2 ${i > 0 ? 'border-t border-white/40' : ''}`}
              >
                <Text style={{ width: 26 }} className="text-sm font-medium text-ink">
                  {i + 1}
                </Text>
                <Text className="min-w-0 flex-1 pr-2 text-sm text-ink" numberOfLines={2}>
                  {p.name}
                </Text>
                <Text style={{ width: 84 }} className="text-right text-sm text-ink">
                  {p.quantity} sold
                </Text>
              </View>
            ))}
          </>
        )}
      </Card>
      <Card>
        <Text className="mb-2 text-sm font-semibold text-ink">Top Products (revenue)</Text>
        {sales.topProductsByRevenue.length === 0 ? (
          <Text className="text-xs text-gray600">No data.</Text>
        ) : (
          <>
            <View className="flex-row items-center border-b border-white/50 pb-2">
              <Text style={{ width: 26 }} className="text-xs font-semibold text-gray600">
                #
              </Text>
              <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Product</Text>
              <Text style={{ width: 84 }} className="text-right text-xs font-semibold text-gray600">
                Revenue
              </Text>
            </View>
            {sales.topProductsByRevenue.map((p, i) => (
              <View
                key={p.name + i}
                className={`flex-row items-center py-2 ${i > 0 ? 'border-t border-white/40' : ''}`}
              >
                <Text style={{ width: 26 }} className="text-sm font-medium text-ink">
                  {i + 1}
                </Text>
                <Text className="min-w-0 flex-1 pr-2 text-sm text-ink" numberOfLines={2}>
                  {p.name}
                </Text>
                <Text style={{ width: 84 }} className="text-right text-sm text-ink">
                  {formatMoney(p.revenue)}
                </Text>
              </View>
            ))}
          </>
        )}
      </Card>
      <Card>
        <Text className="mb-2 text-sm font-semibold text-ink">Receipts</Text>
        {sales.receipts.length === 0 ? (
          <Text className="text-xs text-gray600">No receipts in this range.</Text>
        ) : (
          <>
            <View className="flex-row items-center border-b border-white/50 pb-2">
              <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Receipt</Text>
              <Text style={{ width: 98 }} className="text-right text-xs font-semibold text-gray600">
                Total
              </Text>
            </View>
            {sales.receipts.map((r, i) => (
              <Pressable
                key={String(r.id)}
                onPress={() => navigation.navigate('Receipt', { id: r.id })}
                className={`flex-row items-center py-2.5 active:bg-white/40 ${
                  i > 0 ? 'border-t border-white/40' : ''
                }`}
              >
                <Text className="min-w-0 flex-1 text-sm text-ink" numberOfLines={1}>
                  {r.receiptNo}
                </Text>
                <View style={{ width: 98 }} className="flex-row items-center justify-end gap-1">
                  <Text className="text-sm text-ink">{formatMoney(r.total)}</Text>
                  <ChevronRight size={14} color="#737373" />
                </View>
              </Pressable>
            ))}
          </>
        )}
      </Card>
    </>
  );
}

function InventoryReport({ inventory }) {
  const guidance = liquidationGuidance(inventory);
  return (
    <>
      <Card>
        <View className="flex-row items-center border-b border-white/50 pb-2">
          <Text className="flex-1 text-xs font-semibold text-gray600">Metric</Text>
          <Text style={{ width: 120 }} className="text-right text-xs font-semibold text-gray600">
            Value
          </Text>
        </View>
        {[
          ['Total Stock Value', formatMoney(inventory.summary.totalStockValue)],
          ['Low Stock', String(inventory.summary.lowStockCount)],
          ['Products', String(inventory.summary.productCount)],
        ].map(([label, value], i) => (
          <View
            key={label}
            className={`flex-row items-center py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
          >
            <Text className="min-w-0 flex-1 text-sm font-medium text-ink">{label}</Text>
            <Text style={{ width: 120 }} className="text-right text-sm font-semibold text-ink">
              {value}
            </Text>
          </View>
        ))}
      </Card>
      <Card>
        <View className="flex-row items-center gap-2">
          <AlertTriangle size={16} color="#0A0A0A" />
          <Text className="text-sm font-semibold text-ink">Stock liquidation: {guidance.title}</Text>
        </View>
        <Text className="mt-1 text-sm text-ink">{guidance.text}</Text>
        <Text className="mt-2 text-xs text-gray600">
          Archived stock value {formatMoney(guidance.archivedValue)} · out of stock {guidance.outCount} ·
          low stock {guidance.lowCount}
        </Text>
        <Text className="mt-1 text-xs text-gray600">
          Recommended cadence: monthly cycle count · quarterly full liquidation review.
        </Text>
      </Card>
      <Card>
        {inventory.products.length === 0 ? (
          <Text className="text-xs text-gray600">No products yet.</Text>
        ) : (
          <>
            <View className="flex-row items-center border-b border-white/50 pb-2">
              <Text className="flex-1 text-xs font-semibold text-gray600">Product</Text>
              <Text style={{ width: 52 }} className="text-right text-xs font-semibold text-gray600">
                Stock
              </Text>
              <Text style={{ width: 60 }} className="text-right text-xs font-semibold text-gray600">
                Reorder
              </Text>
              <Text style={{ width: 76 }} className="text-right text-xs font-semibold text-gray600">
                Value
              </Text>
            </View>
            {inventory.products.map((p, i) => (
              <View
                key={String(p.id)}
                className={`flex-row items-center gap-2 py-2.5 ${
                  i > 0 ? 'border-t border-white/40' : ''
                } ${p.isActive ? '' : 'opacity-60'}`}
              >
                <View className="min-w-0 flex-1">
                  <View className="flex-row flex-wrap items-center gap-1.5">
                    {p.isLow ? <Badge status="low">Low</Badge> : null}
                    <Text className="text-sm text-ink" numberOfLines={1}>{p.name}</Text>
                  </View>
                  <Text className="text-xs text-gray600" numberOfLines={1}>
                    {p.category || '—'}
                    {!p.isActive ? ' · Archived' : p.stockQty <= 0 ? ' · Out of stock' : ''}
                  </Text>
                </View>
                <Text style={{ width: 52 }} className="text-right text-sm text-ink">
                  {p.stockQty}
                </Text>
                <Text style={{ width: 60 }} className="text-right text-sm text-ink">
                  {p.reorderLevel}
                </Text>
                <Text style={{ width: 76 }} className="text-right text-xs text-ink" numberOfLines={1}>
                  {formatMoney(p.stockValue)}
                </Text>
              </View>
            ))}
          </>
        )}
      </Card>
    </>
  );
}

function RestockReport({ restock }) {
  const statuses = ['pending', 'accepted', 'delivered', 'completed', 'discrepancy', 'declined'];
  return (
    <>
      <Card>
        <Text className="mb-2 text-sm font-semibold text-ink">By Status</Text>
        <View className="flex-row items-center border-b border-white/50 pb-2">
          <Text className="flex-1 text-xs font-semibold text-gray600">Status</Text>
          <Text style={{ width: 80 }} className="text-right text-xs font-semibold text-gray600">
            Count
          </Text>
        </View>
        {statuses.map((s, i) => (
          <View
            key={s}
            className={`flex-row items-center py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
          >
            <View className="min-w-0 flex-1">
              <Badge status={s} />
            </View>
            <Text style={{ width: 80 }} className="text-right text-sm text-ink">
              {restock.summary.byStatus[s] || 0}
            </Text>
          </View>
        ))}
        <View className="flex-row items-center border-t border-white/40 py-2.5">
          <Text className="min-w-0 flex-1 text-sm font-medium text-ink">Discrepancies</Text>
          <Text style={{ width: 80 }} className="text-right text-sm font-semibold text-ink">
            {restock.summary.discrepancyCount}
          </Text>
        </View>
      </Card>
      <Card>
        <Text className="mb-2 text-sm font-semibold text-ink">Per Supplier</Text>
        {restock.perSupplier.length === 0 ? (
          <Text className="text-xs text-gray600">No restock requests yet.</Text>
        ) : (
          <>
            <View className="flex-row items-center border-b border-white/50 pb-2">
              <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Supplier</Text>
              <Text style={{ width: 52 }} className="text-right text-xs font-semibold text-gray600">
                Total
              </Text>
            </View>
            {restock.perSupplier.map((s, i) => (
              <View
                key={String(s.supplierId)}
                className={`flex-row items-start py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
              >
                <View className="min-w-0 flex-1 pr-2">
                  <Text className="text-sm text-ink" numberOfLines={1}>
                    {s.supplierName}
                  </Text>
                  <Text className="text-xs text-gray600">
                    Completed {s.completed} · Discrepancy {s.discrepancy} · Declined {s.declined}
                  </Text>
                </View>
                <Text style={{ width: 52 }} className="text-right text-sm text-ink">
                  {s.total}
                </Text>
              </View>
            ))}
          </>
        )}
      </Card>
    </>
  );
}
