import React from 'react';
import { View, Text } from 'react-native';
import GlassSurface from './GlassSurface.js';

// Graph primitives for the Overall Summary sections on the dashboards,
// mirroring the web SummaryGraphs. Bars are scaled within their group (all
// values in a group share a unit or a denominator), and the segment colours
// match the web palette.

const SEGMENT_COLORS = ['#000000', '#262626', '#525252', '#737373', '#A3A3A3', '#D4D4D4'];

function fractionOf(value, max) {
  if (!max || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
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
