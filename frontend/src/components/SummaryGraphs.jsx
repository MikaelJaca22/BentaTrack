// Graph primitives for the Overall Summary sections on the dashboards.
// SummaryBarList / SummaryStackedBar are simple scaled bars; the Summary*
//Chart components are real Recharts charts (axes, gridlines, tooltips).
// Values in each chart share a unit or a denominator (e.g. ₱ amounts,
// counts, or statuses out of a total) so they stay comparable. Shades come
// from the app's monochrome palette and the segment colours are shared
// with the mobile equivalents.
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney, formatDate } from '../config.js';

const SEGMENT_COLORS = ['#000000', '#262626', '#525252', '#737373', '#A3A3A3', '#D4D4D4'];
const TICK = { fontSize: 11, fill: '#525252' };
const TOOLTIP_STYLE = { fontSize: 12, borderRadius: 8, border: '1px solid #D4D4D4' };

function fractionOf(value, max) {
  if (!max || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

function truncate(label, n) {
  const s = String(label ?? '');
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

// Compact ₱ axis labels, e.g. ₱850, ₱1.2k, ₱12k. Exact figures are in the
// tooltips (formatMoney), so the axis only needs to stay readable.
function compactMoney(value) {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1000) {
    return `₱${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`;
  }
  return `₱${Math.round(n)}`;
}

export function SummaryCard({ title, note, className = '', children }) {
  return (
    <div className={`glass border rounded-xl p-4 min-w-0 ${className}`}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-black">{title}</h3>
        {note ? <span className="text-xs text-gray600">{note}</span> : null}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

// Horizontal bar chart. `bars` is [{ label, value, display?, sub? }]; pass
// `max` to force a shared denominator (defaults to the largest bar value).
export function SummaryBarList({ bars, max }) {
  const scale = max ?? Math.max(0, ...bars.map((b) => b.value || 0));
  return (
    <div className="space-y-3">
      {bars.map((bar) => (
        <div key={bar.label}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 truncate font-medium text-black">{bar.label}</span>
            <span className="shrink-0 font-semibold text-black">
              {bar.display ?? bar.value}
            </span>
          </div>
          {bar.sub ? <p className="mb-1 text-xs text-gray600">{bar.sub}</p> : null}
          <div
            className="h-3 overflow-hidden rounded-full bg-gray200"
            role="img"
            aria-label={`${bar.label}: ${bar.display ?? bar.value}`}
          >
            <div
              className="h-full rounded-full bg-black"
              style={{ width: `${fractionOf(bar.value, scale) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// 100% stacked bar showing how a total splits across `segments`
// ([{ label, value }]), with a legend giving each part's count and share.
export function SummaryStackedBar({ segments }) {
  const total = segments.reduce((sum, segment) => sum + (segment.value || 0), 0);
  return (
    <div>
      <div className="flex h-4 overflow-hidden rounded-full bg-gray200" role="img" aria-label="Breakdown">
        {segments.map((segment, i) =>
          segment.value > 0 ? (
            <div
              key={segment.label}
              style={{
                width: `${(segment.value / total) * 100}%`,
                backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
              }}
            />
          ) : null,
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((segment, i) => (
          <span key={segment.label} className="inline-flex items-center gap-1.5 text-xs text-black">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }}
            />
            {segment.label} <span className="font-semibold">{segment.value}</span>
            {total > 0 ? (
              <span className="text-gray600">({Math.round((segment.value / total) * 100)}%)</span>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}

// Vertical bar chart (Recharts) over `data` ([{ label, value, ... }]).
// `formatY` formats axis ticks, `formatValue(value, row)` formats tooltips,
// and `showLabels` prints each value on top of its bar.
export function SummaryColumnChart({
  data,
  formatY = (v) => v,
  formatValue = (v) => v,
  showLabels = false,
  height = 220,
}) {
  const max = Math.max(0, ...data.map((d) => d.value || 0));
  if (!data.length || max <= 0) {
    return <p className="py-6 text-center text-xs text-gray600">No data yet</p>;
  }
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: showLabels ? 20 : 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
          <XAxis
            dataKey="label"
            interval={0}
            angle={-18}
            textAnchor="end"
            height={46}
            tick={TICK}
            tickLine={false}
            axisLine={{ stroke: '#D4D4D4' }}
            tickFormatter={(label) => truncate(label, 14)}
          />
          <YAxis
            tickFormatter={formatY}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            width={58}
          />
          <Tooltip
            cursor={{ fill: 'rgba(0,0,0,0.05)' }}
            contentStyle={TOOLTIP_STYLE}
            formatter={(value, name, props) => [
              formatValue(value, props?.payload),
              props?.payload?.label || name,
            ]}
          />
          <Bar dataKey="value" fill="#000000" radius={[4, 4, 0, 0]} maxBarSize={56}>
            {showLabels ? (
              <LabelList
                dataKey="value"
                position="top"
                formatter={(v) => formatValue(v)}
                style={{ fontSize: 11, fontWeight: 600, fill: '#0A0A0A' }}
              />
            ) : null}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Daily revenue trend (area/line graph). `data` is
// [{ day, label, revenue, txns }] oldest first; missing days arrive as 0.
export function SummaryTrendChart({ data }) {
  const max = Math.max(0, ...data.map((d) => d.revenue || 0));
  if (!data.length || max <= 0) {
    return <p className="py-6 text-center text-xs text-gray600">No sales in this period yet</p>;
  }
  return (
    <div style={{ height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
          <XAxis
            dataKey="label"
            minTickGap={20}
            tick={{ fontSize: 10, fill: '#525252' }}
            tickLine={false}
            axisLine={{ stroke: '#D4D4D4' }}
          />
          <YAxis
            tickFormatter={compactMoney}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            width={60}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(value) => [formatMoney(value), 'Revenue']}
            labelFormatter={(label, payload) => formatDate(payload?.[0]?.payload?.day || label)}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#000000"
            strokeWidth={2}
            fill="#000000"
            fillOpacity={0.12}
            dot={{ r: 2.5, fill: '#000000', stroke: '#000000' }}
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// Horizontal bar chart (Recharts) for ranked lists such as top products.
// `data` is [{ label, value, ... }]; `formatValue(value, row)` formats
// tooltips while bar labels show the raw value.
export function SummaryHorizontalChart({ data, formatValue = (v) => v }) {
  const max = Math.max(0, ...data.map((d) => d.value || 0));
  if (!data.length || max <= 0) {
    return <p className="py-6 text-center text-xs text-gray600">No data yet</p>;
  }
  return (
    <div style={{ height: Math.max(150, data.length * 44 + 16) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E5E5" />
          <XAxis type="number" tick={TICK} tickLine={false} axisLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={116}
            interval={0}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            tickFormatter={(label) => truncate(label, 16)}
          />
          <Tooltip
            cursor={{ fill: 'rgba(0,0,0,0.05)' }}
            contentStyle={TOOLTIP_STYLE}
            formatter={(value, name, props) => [
              formatValue(value, props?.payload),
              props?.payload?.label || name,
            ]}
          />
          <Bar dataKey="value" fill="#000000" radius={[0, 4, 4, 0]} maxBarSize={22}>
            <LabelList
              dataKey="value"
              position="right"
              formatter={(v) => v}
              style={{ fontSize: 11, fontWeight: 600, fill: '#0A0A0A' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Donut chart (Recharts) over `segments` ([{ label, value }]) with a legend
// giving each part's count and share, matching SummaryStackedBar.
export function SummaryDonutChart({ segments }) {
  const total = segments.reduce((sum, segment) => sum + (segment.value || 0), 0);
  if (total <= 0) {
    return <p className="py-6 text-center text-xs text-gray600">No data yet</p>;
  }
  return (
    <div>
      <div className="relative" style={{ height: 190 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={segments}
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="85%"
              paddingAngle={segments.filter((s) => s.value > 0).length > 1 ? 2 : 0}
              stroke="#FFFFFF"
              strokeWidth={2}
            >
              {segments.map((segment, i) => (
                <Cell key={segment.label} fill={SEGMENT_COLORS[i % SEGMENT_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              formatter={(value, name) => [
                `${value} (${total > 0 ? Math.round((value / total) * 100) : 0}%)`,
                name,
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold text-black">{total}</span>
          <span className="text-[11px] text-gray600">total</span>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((segment, i) => (
          <span key={segment.label} className="inline-flex items-center gap-1.5 text-xs text-black">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }}
            />
            {segment.label} <span className="font-semibold">{segment.value}</span>
            <span className="text-gray600">({Math.round((segment.value / total) * 100)}%)</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export { compactMoney };
