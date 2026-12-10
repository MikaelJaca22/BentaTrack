import React, { useState } from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import GlassSurface from './GlassSurface.js';

// Graph primitives for the Overall Summary sections on the dashboards,
// mirroring the web SummaryGraphs. SummaryBarList / SummaryStackedBar are
// simple scaled bars; SummaryColumnChart / SummaryTrendChart /
// SummaryDonutChart are drawn charts (axes, gridlines) in SVG. Bars are
// scaled within their group (all values in a group share a unit or a
// denominator), and the segment colours match the web palette.

const SEGMENT_COLORS = ['#000000', '#262626', '#525252', '#737373', '#A3A3A3', '#D4D4D4'];
const TICK_FILL = '#525252';

function fractionOf(value, max) {
  if (!max || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

function truncate(label, n) {
  const s = String(label ?? '');
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

// Compact ₱ axis labels, e.g. ₱850, ₱1.2k, ₱12k (mirrors the web helper).
export function compactMoney(value) {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1000) {
    return `₱${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`;
  }
  return `₱${Math.round(n)}`;
}

// Y-axis scale with four integer steps (or money steps the caller's
// formatter compacts), so tick labels never land on fractions.
function axisScale(max) {
  const step = Math.max(1, Math.ceil(max / 4));
  return { top: step * 4, ticks: [0, step, step * 2, step * 3, step * 4] };
}

// Measures the container width so the SVG charts can lay out precisely.
function useChartWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = (e) => {
    const w = e.nativeEvent.layout.width;
    if (w) setWidth(w);
  };
  return { width, onLayout };
}

function EmptyChartText({ children }) {
  return (
    <Text className="py-6 text-center text-xs text-gray600" style={{ paddingVertical: 24 }}>
      {children}
    </Text>
  );
}

export function SummaryCard({ title, note, children, style }) {
  return (
    <GlassSurface className="w-full" style={style}>
      <View className="p-4">
        <View className="mb-3 flex-row items-baseline justify-between gap-2">
          <Text className="text-sm font-semibold text-ink">{title}</Text>
          {note ? <Text className="text-xs text-gray600">{note}</Text> : null}
        </View>
        <View className="gap-4">{children}</View>
      </View>
    </GlassSurface>
  );
}

// Horizontal bar chart. `bars` is [{ label, value, display?, sub? }]; pass
// `max` to force a shared denominator (defaults to the largest bar value).
export function SummaryBarList({ bars, max }) {
  const scale = max ?? Math.max(0, ...bars.map((b) => b.value || 0));
  return (
    <View className="gap-3">
      {bars.map((bar) => (
        <View key={bar.label}>
          <View className="mb-1 flex-row items-baseline justify-between gap-2">
            <Text className="min-w-0 flex-1 text-sm font-medium text-ink" numberOfLines={1}>
              {bar.label}
            </Text>
            <Text className="text-sm font-semibold text-ink">{bar.display ?? bar.value}</Text>
          </View>
          {bar.sub ? <Text className="mb-1 text-xs text-gray600">{bar.sub}</Text> : null}
          <View
            className="h-3 overflow-hidden rounded-full bg-gray200"
            accessibilityRole="image"
            accessibilityLabel={`${bar.label}: ${bar.display ?? bar.value}`}
            style={{ height: 12, borderRadius: 6, backgroundColor: '#E5E5E5', overflow: 'hidden' }}
          >
            <View
              style={{
                width: `${fractionOf(bar.value, scale) * 100}%`,
                height: '100%',
                borderRadius: 6,
                backgroundColor: '#000000',
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

// 100% stacked bar showing how a total splits across `segments`
// ([{ label, value }]), with a legend giving each part's count and share.
export function SummaryStackedBar({ segments }) {
  const total = segments.reduce((sum, segment) => sum + (segment.value || 0), 0);
  return (
    <View>
      <View
        className="flex-row overflow-hidden rounded-full bg-gray200"
        accessibilityRole="image"
        accessibilityLabel="Breakdown"
        style={{ height: 16, borderRadius: 8, backgroundColor: '#E5E5E5', overflow: 'hidden' }}
      >
        {segments.map((segment, i) =>
          segment.value > 0 ? (
            <View
              key={segment.label}
              style={{
                width: `${(segment.value / total) * 100}%`,
                height: '100%',
                backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
              }}
            />
          ) : null,
        )}
      </View>
      <View className="mt-2 flex-row flex-wrap gap-x-4" style={{ gap: 8 }}>
        {segments.map((segment, i) => (
          <View key={segment.label} className="flex-row items-center" style={{ gap: 6 }}>
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
              }}
            />
            <Text className="text-xs text-ink">
              {segment.label} <Text className="font-semibold">{segment.value}</Text>
              {total > 0 ? (
                <Text className="text-gray600"> ({Math.round((segment.value / total) * 100)}%)</Text>
              ) : null}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// Vertical bar chart drawn in SVG with gridlines, a labelled value axis and
// each bar's value on top (unless `showLabels` is false, e.g. ₱ amounts
// where the axis formatter keeps the labels readable).
export function SummaryColumnChart({ data, formatY = (v) => v, showLabels = true }) {
  const { width, onLayout } = useChartWidth();
  const max = Math.max(0, ...data.map((d) => d.value || 0));
  if (!data.length || max <= 0) return <EmptyChartText>No data yet</EmptyChartText>;
  if (!width) return <View style={{ height: 190 }} onLayout={onLayout} />;

  const H = 190;
  const mL = 40;
  const mR = 10;
  const mT = 22;
  const mB = 32;
  const plotW = width - mL - mR;
  const plotH = H - mT - mB;
  const baseY = mT + plotH;
  const { top, ticks } = axisScale(max);
  const slot = plotW / data.length;
  const barW = Math.min(38, slot * 0.58);
  const maxChars = Math.max(4, Math.floor(slot / 5.4));

  return (
    <View onLayout={onLayout}>
      <Svg width={width} height={H} accessibilityRole="image" accessibilityLabel="Bar chart">
        {ticks.map((t) => {
          const y = mT + (1 - t / top) * plotH;
          return (
            <React.Fragment key={t}>
              <Line x1={mL} y1={y} x2={mL + plotW} y2={y} stroke="#E5E5E5" strokeWidth={1} strokeDasharray="3 3" />
              <SvgText x={mL - 6} y={y + 3} fontSize={9} fill={TICK_FILL} textAnchor="end">
                {formatY(t)}
              </SvgText>
            </React.Fragment>
          );
        })}
        {data.map((d, i) => {
          const cx = mL + slot * i + slot / 2;
          const h = (fractionOf(d.value, top) * plotH);
          const y = baseY - h;
          return (
            <React.Fragment key={`${d.label}-${i}`}>
              <Rect x={cx - barW / 2} y={y} width={barW} height={Math.max(h, d.value > 0 ? 2 : 0)} rx={3} fill="#000000" />
              {showLabels && d.value > 0 ? (
                <SvgText x={cx} y={y - 5} fontSize={10} fontWeight="600" fill="#0A0A0A" textAnchor="middle">
                  {d.display ?? d.value}
                </SvgText>
              ) : null}
              <SvgText x={cx} y={baseY + 16} fontSize={9} fill={TICK_FILL} textAnchor="middle">
                {truncate(d.label, maxChars)}
              </SvgText>
            </React.Fragment>
          );
        })}
        <Line x1={mL} y1={baseY} x2={mL + plotW} y2={baseY} stroke="#D4D4D4" strokeWidth={1} />
      </Svg>
    </View>
  );
}

// Daily revenue trend (line/area graph) drawn in SVG. `data` is
// [{ day, label, revenue, txns }] oldest first.
export function SummaryTrendChart({ data }) {
  const { width, onLayout } = useChartWidth();
  const max = Math.max(0, ...data.map((d) => d.revenue || 0));
  if (!data.length || max <= 0) return <EmptyChartText>No sales in this period yet</EmptyChartText>;
  if (!width) return <View style={{ height: 190 }} onLayout={onLayout} />;

  const H = 190;
  const mL = 48;
  const mR = 10;
  const mT = 14;
  const mB = 28;
  const plotW = width - mL - mR;
  const plotH = H - mT - mB;
  const baseY = mT + plotH;
  const { top, ticks } = axisScale(max);
  const n = data.length;
  const pts = data.map((d, i) => ({
    x: mL + (n > 1 ? (i / (n - 1)) * plotW : plotW / 2),
    y: mT + (1 - fractionOf(d.revenue, top)) * plotH,
    ...d,
  }));
  const line = pts.map((p) => `${p.x},${p.y}`).join(' ');
  const area = `${mL},${baseY} ${line} ${mL + plotW},${baseY}`;

  return (
    <View onLayout={onLayout}>
      <Svg width={width} height={H} accessibilityRole="image" accessibilityLabel="Daily revenue trend">
        {ticks.map((t) => {
          const y = mT + (1 - t / top) * plotH;
          return (
            <React.Fragment key={t}>
              <Line x1={mL} y1={y} x2={mL + plotW} y2={y} stroke="#E5E5E5" strokeWidth={1} strokeDasharray="3 3" />
              <SvgText x={mL - 6} y={y + 3} fontSize={9} fill={TICK_FILL} textAnchor="end">
                {compactMoney(t)}
              </SvgText>
            </React.Fragment>
          );
        })}
        <Polygon points={area} fill="#000000" fillOpacity={0.12} />
        <Polyline points={line} fill="none" stroke="#000000" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          <React.Fragment key={`${p.day}-${i}`}>
            <Circle cx={p.x} cy={p.y} r={3} fill="#000000" />
            {(i % 3 === 0 || i === n - 1) ? (
              <SvgText x={p.x} y={baseY + 16} fontSize={9} fill={TICK_FILL} textAnchor="middle">
                {p.label}
              </SvgText>
            ) : null}
          </React.Fragment>
        ))}
        <Line x1={mL} y1={baseY} x2={mL + plotW} y2={baseY} stroke="#D4D4D4" strokeWidth={1} />
      </Svg>
    </View>
  );
}

// Donut chart drawn in SVG over `segments` ([{ label, value }]) with a
// legend giving each part's count and share, matching SummaryStackedBar.
export function SummaryDonutChart({ segments }) {
  const total = segments.reduce((sum, segment) => sum + (segment.value || 0), 0);
  if (total <= 0) return <EmptyChartText>No data yet</EmptyChartText>;

  const size = 150;
  const c = size / 2;
  const r = 54;
  const circ = 2 * Math.PI * r;
  let acc = 0;
  const parts = segments.map((segment, i) => {
    const share = segment.value / total;
    const part = { ...segment, i, share, offset: -(acc * circ), len: Math.max(0, share * circ - 2) };
    acc += share;
    return part;
  });

  return (
    <View>
      <View style={{ alignItems: 'center' }}>
        <Svg width={size} height={size} accessibilityRole="image" accessibilityLabel="Breakdown donut chart">
          <Circle cx={c} cy={c} r={r} stroke="#E5E5E5" strokeWidth={22} fill="none" />
          {parts.filter((p) => p.value > 0).map((p) => (
            <Circle
              key={p.label}
              cx={c}
              cy={c}
              r={r}
              stroke={SEGMENT_COLORS[p.i % SEGMENT_COLORS.length]}
              strokeWidth={22}
              fill="none"
              strokeDasharray={`${p.len} ${circ}`}
              strokeDashoffset={p.offset}
              transform={`rotate(-90 ${c} ${c})`}
            />
          ))}
          <SvgText x={c} y={c + 2} fontSize={22} fontWeight="700" fill="#0A0A0A" textAnchor="middle">
            {total}
          </SvgText>
          <SvgText x={c} y={c + 18} fontSize={10} fill={TICK_FILL} textAnchor="middle">
            total
          </SvgText>
        </Svg>
      </View>
      <View className="mt-2 flex-row flex-wrap gap-x-4" style={{ gap: 8 }}>
        {segments.map((segment, i) => (
          <View key={segment.label} className="flex-row items-center" style={{ gap: 6 }}>
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
              }}
            />
            <Text className="text-xs text-ink">
              {segment.label} <Text className="font-semibold">{segment.value}</Text>
              <Text className="text-gray600"> ({Math.round((segment.value / total) * 100)}%)</Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
