import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MonitorDown, Share, FileDown, PieChart, Box, ArrowUpFromLine, AlertTriangle } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { formatMoney, formatDate, formatDateShort, formatDateTime, SYSTEM_TITLE } from '../../config.js';
import { toXlsxBlob } from '../../utils/xlsx.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import Badge from '../../components/Badge.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import useRefreshOnTabActivate from '../../hooks/useRefreshOnTabActivate.js';

const TABS = [
  { id: 'sales', label: 'Sales', icon: PieChart },
  { id: 'inventory', label: 'Inventory', icon: Box },
  { id: 'restock', label: 'Restock', icon: ArrowUpFromLine },
];

function fmtDate(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

// Date-range presets for the Sales and Restock reports. Sliding windows
// (7/30 days) sit alongside calendar periods: This week starts on Monday,
// This quarter on the first month of the current calendar quarter. The
// mobile Reports screen carries a copy of this logic — keep them in sync.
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
// it tightens to "now" / "within 7 days" when archived value, out-of-stock
// lines, or low-stock lines need a decision.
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

export default function Reports() {
  const toast = useToast();
  const [tab, setTab] = useState('sales');

  const [sales, setSales] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [restock, setRestock] = useState(null);
  const [loading, setLoading] = useState(true);

  const [preset, setPreset] = useState('30d');
  const [from, setFrom] = useState(rangeForPreset('30d').from);
  const [to, setTo] = useState(rangeForPreset('30d').to);

  const load = useCallback(async () => {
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
  }, [tab, from, to, toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Refreshes the active report in the background when returning to this tab.
  useRefreshOnTabActivate(load);

  function applyPreset(p) {
    setPreset(p);
    if (p !== 'custom') {
      const r = rangeForPreset(p);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  // Export the current report as a real Excel (.xlsx) file, built client-side
  // from the data already loaded for the active tab.
  function downloadExcel() {
    const sheets = [];
    if (tab === 'sales' && sales) {
      sheets.push(
        {
          name: 'Sales summary',
          rows: [
            ['Metric', 'Value'],
            ['Total Sales', formatMoney(sales.summary.totalSales)],
            ['Transactions', sales.summary.transactionCount],
            ['Items Sold', sales.summary.itemsSold],
            ['Average Sale', formatMoney(sales.summary.averageSale)],
          ],
        },
        {
          name: 'Daily Sales',
          rows: [
            ['Day', 'Transactions', 'Revenue'],
            ...sales.daily.map((d) => [formatDate(d.day), d.txns, formatMoney(d.revenue)]),
          ],
        },
        {
          name: 'Receipts',
          rows: [
            ['Receipt No', 'Total', 'Date'],
            ...sales.receipts.map((r) => [
              r.receiptNo,
              formatMoney(r.total),
              formatDateTime(r.createdAt),
            ]),
          ],
        },
      );
    } else if (tab === 'inventory' && inventory) {
      sheets.push(
        {
          name: 'Inventory Summary',
          rows: [
            ['Metric', 'Value'],
            ['Total Stock Value', formatMoney(inventory.summary.totalStockValue)],
            ['Low Stock Count', inventory.summary.lowStockCount],
            ['Product Count', inventory.summary.productCount],
            ['Stock Liquidation', liquidationGuidance(inventory).title],
            [
              'Liquidation Cadence',
              'Monthly cycle count · quarterly full liquidation review',
            ],
          ],
        },
        {
          name: 'Products',
          rows: [
            ['Code', 'Name', 'Category', 'Stock', 'Reorder Level', 'Cost', 'Stock Value', 'Low Stock', 'Active'],
            ...inventory.products.map((p) => [
              p.productCode,
              p.name,
              p.category,
              p.stockQty,
              p.reorderLevel,
              formatMoney(p.cost),
              formatMoney(p.stockValue),
              p.isLow ? 'YES' : 'NO',
              p.isActive ? 'YES' : 'NO',
            ]),
          ],
        },
      );
    } else if (tab === 'restock' && restock) {
      sheets.push(
        {
          name: 'Restock Summary',
          rows: [
            ['Status', 'Count'],
            ...Object.entries(restock.summary.byStatus || {}).map(([s, c]) => [s, c]),
          ],
        },
        {
          name: 'By Supplier',
          rows: [
            ['Supplier', 'Total', 'Completed', 'Discrepancy', 'Declined'],
            ...restock.perSupplier.map((s) => [
              s.supplierName,
              s.total,
              s.completed,
              s.discrepancy,
              s.declined,
            ]),
          ],
        },
      );
    }
    if (sheets.length === 0) {
      toast.error('No data to export');
      return;
    }
    const blob = toXlsxBlob(sheets);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${tab}-report.xlsx`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success('Excel downloaded');
  }

  async function shareSummary() {
    const text = buildSummary({ tab, sales, inventory, restock });
    if (navigator.share) {
      try {
        await navigator.share({ title: `${tab} report`, text });
      } catch {
        /* cancelled */
      }
    } else {
      navigator.clipboard?.writeText(text);
      toast.info('Sharing not supported; summary copied');
    }
  }

  const maxDaily = sales ? Math.max(1, ...sales.daily.map((d) => d.revenue)) : 1;

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border ${
              tab === t.id
                ? 'glass-strong text-black border-black'
                : 'glass-field text-black border-gray300'
            }`}
          >
            <t.icon size={15} strokeWidth={1.5} /> {t.label}
          </button>
        ))}
      </div>

      {/* Filters + actions */}
      <div className="flex flex-wrap items-center gap-2 no-print">
        {tab !== 'inventory' && (
          <div className="flex flex-wrap gap-1">
            {[
              ['today', 'Today'],
              ['7d', '7 days'],
              ['30d', '30 days'],
              ['week', 'This week'],
              ['quarter', 'This quarter'],
              ['custom', 'Custom'],
            ].map(([v, l]) => (
              <button
                key={v}
                onClick={() => applyPreset(v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                  preset === v
                    ? 'glass-strong text-black border-black'
                    : 'glass-field text-black border-gray300'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        )}
        {tab !== 'inventory' && preset === 'custom' && (
          <div className="flex gap-2 items-center">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="glass-field px-2 py-1.5 rounded-lg border text-xs"
            />
            <span className="text-xs text-black">to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="glass-field px-2 py-1.5 rounded-lg border text-xs"
            />
          </div>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" icon={MonitorDown} onClick={() => window.print()}>
            Print / PDF
          </Button>
          <Button variant="ghostOnBg" icon={Share} onClick={shareSummary}>
            Share
          </Button>
          <Button variant="ghostOnBg" icon={FileDown} onClick={downloadExcel}>
            Excel
          </Button>
        </div>
      </div>

      <div className="print-area space-y-4">
        <p className="hidden print:block text-xs text-black">
          {SYSTEM_TITLE} — {tab} report
        </p>

        {loading ? (
          <SkeletonList rows={4} />
        ) : tab === 'sales' && sales ? (
          <SalesReport sales={sales} maxDaily={maxDaily} />
        ) : tab === 'inventory' && inventory ? (
          <InventoryReport inventory={inventory} />
        ) : tab === 'restock' && restock ? (
          <RestockReport restock={restock} />
        ) : null}
      </div>
    </div>
  );
}

function Card({ children, className = '' }) {
  return (
    <div className={`glass border rounded-xl p-4 ${className}`}>{children}</div>
  );
}

function SalesReport({ sales, maxDaily }) {
  return (
    <div className="space-y-4">
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="border-b border-gray200 text-left text-xs text-black">
                <th className="py-2 pr-3 font-semibold">Metric</th>
                <th className="py-2 font-semibold text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray200">
              {[
                ['Total Sales', formatMoney(sales.summary.totalSales)],
                ['Transactions', sales.summary.transactionCount],
                ['Items Sold', sales.summary.itemsSold],
                ['Average Sale', formatMoney(sales.summary.averageSale)],
              ].map(([label, value]) => (
                <tr key={label} className="hover:bg-white/40">
                  <td className="py-2.5 pr-3 font-medium text-black">{label}</td>
                  <td className="py-2.5 text-right font-semibold text-black">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <p className="text-sm font-semibold text-black mb-3">Daily Breakdown</p>
        {sales.daily.length === 0 ? (
          <p className="text-xs text-black">No sales in this range.</p>
        ) : (
          <>
            <div className="flex items-end gap-2 h-32 mb-3">
              {sales.daily.slice(-14).map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1" title={`${formatDate(d.day)}: ${formatMoney(d.revenue)}`}>
                  <div
                    className="w-full bg-gray800 rounded-t"
                    style={{ height: `${(d.revenue / maxDaily) * 100}%`, minHeight: 4 }}
                  />
                  <span className="text-[9px] text-black">{formatDateShort(d.day)}</span>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-gray200 text-left text-xs text-black">
                    <th className="py-2 pr-3 font-semibold">Day</th>
                    <th className="py-2 pr-3 font-semibold text-right">Transactions</th>
                    <th className="py-2 font-semibold text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray200">
                  {sales.daily.map((d) => (
                    <tr key={d.day} className="hover:bg-white/40">
                      <td className="py-2 pr-3 text-black">{formatDate(d.day)}</td>
                      <td className="py-2 pr-3 text-right text-black">{d.txns}</td>
                      <td className="py-2 text-right text-black">{formatMoney(d.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      <div className="grid sm:grid-cols-2 gap-3">
        <Card>
          <p className="text-sm font-semibold text-black mb-2">Top Products (quantity)</p>
          <TopList rows={sales.topProductsByQuantity} metric="quantity" />
        </Card>
        <Card>
          <p className="text-sm font-semibold text-black mb-2">Top Products (revenue)</p>
          <TopList rows={sales.topProductsByRevenue} metric="revenue" />
        </Card>
      </div>

      <Card>
        <p className="text-sm font-semibold text-black mb-2">Receipts</p>
        {sales.receipts.length === 0 ? (
          <p className="text-xs text-black">No receipts in this range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[340px] text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="py-2 pr-3 font-semibold">Receipt</th>
                  <th className="hidden py-2 pr-3 font-semibold sm:table-cell">Date</th>
                  <th className="py-2 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {sales.receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-white/40">
                    <td className="py-2 pr-3">
                      <Link
                        to={`/owner/receipt/${r.id}`}
                        className="font-medium text-black hover:underline"
                      >
                        {r.receiptNo}
                      </Link>
                    </td>
                    <td className="hidden py-2 pr-3 text-xs text-black whitespace-nowrap sm:table-cell">{formatDateTime(r.createdAt)}</td>
                    <td className="py-2 text-right text-black">{formatMoney(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function TopList({ rows, metric }) {
  if (!rows.length) return <p className="text-xs text-black">No data.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[300px] text-sm">
        <thead>
          <tr className="border-b border-gray200 text-left text-xs text-black">
            <th className="py-2 pr-3 font-semibold">#</th>
            <th className="py-2 pr-3 font-semibold">Product</th>
            <th className="py-2 font-semibold text-right">
              {metric === 'quantity' ? 'Sold' : 'Revenue'}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray200">
          {rows.map((p, i) => (
            <tr key={p.name + i} className="hover:bg-white/40">
              <td className="py-2 pr-3 font-medium text-black">{i + 1}</td>
              <td className="py-2 pr-3 text-black break-words">{p.name}</td>
              <td className="py-2 text-right text-black whitespace-nowrap">
                {metric === 'quantity' ? `${p.quantity} sold` : formatMoney(p.revenue)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InventoryReport({ inventory }) {
  const guidance = liquidationGuidance(inventory);
  return (
    <div className="space-y-4">
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[360px] text-sm">
            <thead>
              <tr className="border-b border-gray200 text-left text-xs text-black">
                <th className="py-2 pr-3 font-semibold">Metric</th>
                <th className="py-2 font-semibold text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray200">
              {[
                ['Total Stock Value', formatMoney(inventory.summary.totalStockValue)],
                ['Low Stock', inventory.summary.lowStockCount],
                ['Products', inventory.summary.productCount],
              ].map(([label, value]) => (
                <tr key={label} className="hover:bg-white/40">
                  <td className="py-2.5 pr-3 font-medium text-black">{label}</td>
                  <td className="py-2.5 text-right font-semibold text-black">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <div className="flex items-center gap-2 text-black">
          <AlertTriangle size={16} strokeWidth={1.5}  color="#D97706" />
          <p className="text-sm font-semibold">Stock liquidation: {guidance.title}</p>
        </div>
        <p className="mt-1 text-sm text-black">{guidance.text}</p>
        <p className="mt-2 text-xs text-black">
          Archived stock value {formatMoney(guidance.archivedValue)} · out of stock{' '}
          {guidance.outCount} · low stock {guidance.lowCount}
        </p>
        <p className="mt-1 text-xs text-black">
          Recommended cadence: monthly cycle count · quarterly full liquidation review.
        </p>
      </Card>
      <Card>
        {inventory.products.length === 0 ? (
          <p className="text-xs text-black">No products yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="py-2 pr-3 font-semibold">Product</th>
                  <th className="py-2 pr-3 font-semibold">Category</th>
                  <th className="py-2 pr-3 font-semibold text-right">Stock</th>
                  <th className="py-2 pr-3 font-semibold text-right">Reorder</th>
                  <th className="py-2 pr-3 font-semibold text-right">Stock value</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {inventory.products.map((p) => (
                  <tr key={p.id} className="hover:bg-white/40">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {p.isLow ? <Badge status="low">Low</Badge> : null}
                        <span className="text-black break-words">{p.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-black whitespace-nowrap">
                      {p.category || '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-black whitespace-nowrap">
                      {p.stockQty} <span className="text-xs">{p.unit}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-right text-black">{p.reorderLevel}</td>
                    <td className="py-2.5 pr-3 text-right text-black whitespace-nowrap">
                      {formatMoney(p.stockValue)}
                    </td>
                    <td className="py-2.5 text-xs text-black whitespace-nowrap">
                      {!p.isActive ? 'Archived' : p.stockQty <= 0 ? 'Out of stock' : p.isLow ? 'Low stock' : 'Active'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function RestockReport({ restock }) {
  const statuses = ['pending', 'accepted', 'delivered', 'completed', 'discrepancy', 'declined'];
  return (
    <div className="space-y-4">
      <Card>
        <p className="text-sm font-semibold text-black mb-2">By Status</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[360px] text-sm">
            <thead>
              <tr className="border-b border-gray200 text-left text-xs text-black">
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold text-right">Count</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray200">
              {statuses.map((s) => (
                <tr key={s} className="hover:bg-white/40">
                  <td className="py-2 pr-3">
                    <Badge status={s} />
                  </td>
                  <td className="py-2 text-right text-black">{restock.summary.byStatus[s] || 0}</td>
                </tr>
              ))}
              <tr className="hover:bg-white/40">
                <td className="py-2.5 pr-3 font-medium text-black">Discrepancies</td>
                <td className="py-2.5 text-right font-semibold text-black">
                  {restock.summary.discrepancyCount}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <p className="text-sm font-semibold text-black mb-2">Per Supplier</p>
        {restock.perSupplier.length === 0 ? (
          <p className="text-xs text-black">No restock requests yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="py-2 pr-3 font-semibold">Supplier</th>
                  <th className="py-2 pr-3 font-semibold text-right">Total</th>
                  <th className="py-2 pr-3 font-semibold text-right">Completed</th>
                  <th className="py-2 pr-3 font-semibold text-right">Discrepancy</th>
                  <th className="py-2 font-semibold text-right">Declined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {restock.perSupplier.map((s) => (
                  <tr key={s.supplierId} className="hover:bg-white/40">
                    <td className="py-2.5 pr-3 text-black">{s.supplierName}</td>
                    <td className="py-2.5 pr-3 text-right text-black">{s.total}</td>
                    <td className="py-2.5 pr-3 text-right text-black">{s.completed}</td>
                    <td className="py-2.5 pr-3 text-right text-black">{s.discrepancy}</td>
                    <td className="py-2.5 text-right text-black">{s.declined}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function buildSummary({ tab, sales, inventory, restock }) {
  if (tab === 'sales' && sales) {
    return `Sales report\nTotal: ${formatMoney(sales.summary.totalSales)}\nTransactions: ${
      sales.summary.transactionCount
    }\nItems sold: ${sales.summary.itemsSold}\nAverage sale: ${formatMoney(sales.summary.averageSale)}`;
  }
  if (tab === 'inventory' && inventory) {
    const guidance = liquidationGuidance(inventory);
    return `Inventory report\nTotal stock value: ${formatMoney(
      inventory.summary.totalStockValue
    )}\nLow stock items: ${inventory.summary.lowStockCount}\nProducts: ${inventory.summary.productCount}\nStock liquidation: ${guidance.title} — ${guidance.text}\nRecommended cadence: monthly cycle count · quarterly full liquidation review.`;
  }
  if (tab === 'restock' && restock) {
    return `Restock report\nTotal requests: ${restock.summary.totalRequests}\nDiscrepancies: ${restock.summary.discrepancyCount}`;
  }
  return 'Report';
}
