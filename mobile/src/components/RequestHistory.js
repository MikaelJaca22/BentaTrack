import React from 'react';
import { View, Text, Pressable } from 'react-native';
import GlassSurface from './GlassSurface.js';
import { useResponsive, GLASS } from '../theme.js';
import { formatDateTime } from '../config.js';
import { colorForIcon, toneForIcon } from '../utils/iconColors.js';

// Map each event to the role that performs it so the User column always
// matches the person responsible for that status.
const OWNER_EVENT_TYPES = new Set(['created', 'resent', 'discrepancy', 'completed']);
const SUPPLIER_EVENT_TYPES = new Set(['accepted', 'declined', 'delivered']);

const STATUS_LABELS = {
  pending: 'Pending',
  created: 'Created',
  accepted: 'Accepted',
  declined: 'Declined',
  delivered: 'Delivered',
  discrepancy: 'Discrepancy',
  completed: 'Completed',
  resent: 'Resent',
};

function statusLabel(type) {
  if (!type) return '—';
  return (
    STATUS_LABELS[type] ||
    `${type.charAt(0).toUpperCase()}${type.slice(1).replace(/_/g, ' ')}`
  );
}

function actorFor(data, event) {
  if (OWNER_EVENT_TYPES.has(event.eventType)) return data.storeOwner.name;
  if (SUPPLIER_EVENT_TYPES.has(event.eventType)) return data.supplier.name;
  return event.actorName || '—';
}

function buildRows(data) {
  const events = Array.isArray(data.events) ? data.events : [];
  const byType = new Map();

  events.forEach((event, index) => {
    const type = event.eventType || `unknown-${index}`;
    // Keep a single row per status (the latest occurrence) so repeated
    // deliveries or retries do not duplicate Created/Accepted/Delivered/Completed.
    if (byType.has(type)) byType.delete(type);
    byType.set(type, {
      key: `event-${event.id ?? index}`,
      type,
      createdAt: event.createdAt,
      order: index,
      date: formatDateTime(event.createdAt),
      user: actorFor(data, event),
      status: statusLabel(event.eventType),
      message: event.message || '—',
    });
  });

  if (!byType.has('created')) {
    byType.set('created', {
      key: 'event-created',
      type: 'created',
      createdAt: data.createdAt,
      order: -1,
      date: formatDateTime(data.createdAt),
      user: data.storeOwner.name,
      status: 'Created',
      message: 'Restock request created',
    });
  }

  return Array.from(byType.values())
    .sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      if (!Number.isNaN(aTime) && !Number.isNaN(bTime) && aTime !== bTime) {
        return aTime - bTime;
      }
      return a.order - b.order;
    })
    .map(({ key, date, user, status, message }) => ({ key, date, user, status, message }));
}

export default function RequestHistory({ data, actions = [], showTitle = true }) {
  const { isCompact, isPhone } = useResponsive();
  const rows = buildRows(data);
  const hasActions = actions.length > 0;
  const sideBySide = hasActions && isPhone;
  const horizontalPadding = sideBySide ? 8 : 12;
  const widths = sideBySide
    ? isCompact
      ? { date: 42, user: 32, status: 38 }
      : { date: 48, user: 38, status: 44 }
    : isCompact
      ? { date: 64, user: 56, status: 60 }
      : { date: 74, user: 64, status: 72 };
  const actionWidth = isCompact ? 112 : isPhone ? 132 : 208;

  return (
    <GlassSurface className="w-full">
      <View className="px-3 pt-3">
        {showTitle ? (
          <Text className="text-xs font-medium text-gray600">History</Text>
        ) : null}
        <View
          className={`${showTitle ? 'mt-1.5' : ''} flex-row flex-wrap pb-2.5`}
        >
          <Text className="mr-3 text-[11px] leading-snug text-gray600">
            <Text className="font-medium text-ink">Store Owner: </Text>
            {data.storeOwner.name}
          </Text>
          <Text className="mr-3 text-[11px] leading-snug text-gray600">
            <Text className="font-medium text-ink">Supplier: </Text>
            {data.supplier.name}
          </Text>
          {data.note ? (
            <Text className="text-[11px] leading-snug text-gray600">
              <Text className="font-medium text-ink">Note: </Text>
              {data.note}
            </Text>
          ) : null}
        </View>
      </View>

      <View className="flex-row border-t border-white/50">
        <View className="min-w-0 flex-1">
          <View
            style={{ paddingHorizontal: horizontalPadding }}
            className="flex-row items-start border-b border-white/50 pb-2 pt-2"
          >
            <Text style={{ width: widths.date }} className="text-[11px] font-semibold text-gray600">
              Date
            </Text>
            <Text style={{ width: widths.user }} className="text-[11px] font-semibold text-gray600">
              User
            </Text>
            <Text style={{ width: widths.status }} className="text-[11px] font-semibold text-gray600">
              Status
            </Text>
            <Text className="min-w-0 flex-1 text-[11px] font-semibold text-gray600">Message</Text>
          </View>

          {rows.map((row, index) => (
            <View
              key={row.key}
              style={{ paddingHorizontal: horizontalPadding }}
              className={`flex-row items-start py-2.5 ${
                index > 0 ? 'border-t border-white/40' : ''
              }`}
            >
              <Text
                style={{ width: widths.date }}
                className="text-[10px] leading-tight text-gray600"
              >
                {row.date}
              </Text>
              <Text
                style={{ width: widths.user }}
                className="min-w-0 pr-1 text-[11px] font-medium leading-tight text-ink"
              >
                {row.user}
              </Text>
              <Text
                style={{ width: widths.status }}
                className="min-w-0 pr-1 text-[11px] font-medium leading-tight text-ink"
              >
                {row.status}
              </Text>
              <Text className="min-w-0 flex-1 text-[11px] leading-tight text-gray600">
                {row.message}
              </Text>
            </View>
          ))}
        </View>

        {hasActions ? (
          <View
            style={{ width: actionWidth }}
            className="shrink-0 border-l border-white/50"
          >
            <View
              style={{ paddingHorizontal: horizontalPadding }}
              className="border-b border-white/50 pb-2 pt-2"
            >
              <Text className="text-[11px] font-semibold text-gray600">Actions</Text>
            </View>
            {actions.map((action, index) => {
              const Icon = action.icon;
              const tone = action.tinted && Icon ? toneForIcon(Icon) : null;
              return (
                <View
                  key={action.key}
                  style={{ paddingHorizontal: horizontalPadding }}
                  className={`py-2.5 ${index > 0 ? 'border-t border-white/40' : ''}`}
                >
                  <Pressable
                    onPress={action.disabled ? undefined : action.onPress}
                    disabled={action.disabled}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    accessibilityState={{ disabled: !!action.disabled }}
                    style={{
                      minHeight: 44,
                      ...(tone
                        ? null
                        : {
                            backgroundColor: GLASS.backgroundField,
                            borderColor:
                              action.variant === 'secondary' ? GLASS.border : '#000000',
                          }),
                    }}
                    className={`flex-row items-center justify-center gap-1 rounded-xl border px-2 ${
                      tone ? tone.surface : action.disabled ? '' : 'active:bg-white/85'
                    } ${action.disabled ? 'opacity-50' : ''}`}
                  >
                    {Icon ? (
                      <Icon
                        size={14}
                        strokeWidth={1.5}
                        color={
                          tone || action.variant === 'secondary'
                            ? colorForIcon(Icon)
                            : '#000000'
                        }
                      />
                    ) : null}
                    <Text
                      className={`shrink text-center text-[11px] font-medium ${
                        tone ? tone.text : 'text-ink'
                      }`}
                    >
                      {action.label}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    </GlassSurface>
  );
}
