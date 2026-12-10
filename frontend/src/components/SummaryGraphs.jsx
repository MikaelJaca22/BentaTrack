// Graph primitives for the Overall Summary sections on the dashboards.
// Bars are scaled within their group (all values in a group share a unit or
// a denominator, e.g. ₱ amounts, counts, or statuses out of a total), so bar
// lengths stay comparable. Shades come from the app's monochrome palette and
// the segment colours are shared with the mobile equivalents.

const SEGMENT_COLORS = ['#000000', '#262626', '#525252', '#737373', '#A3A3A3', '#D4D4D4'];

function fractionOf(value, max) {
  if (!max || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

export function SummaryCard({ title, note, children }) {
  return (
    <div className="glass border rounded-xl p-4">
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
