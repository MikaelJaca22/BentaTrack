import React from 'react';
import { View, Text } from 'react-native';
import { formatMoney, formatDateTime, SYSTEM_TITLE } from '../config.js';

// Paper-style receipt shared by the Receipt screen and the post-sale popup.
export default function ReceiptDetails({ data }) {
  return (
    <View
      className="w-full self-center border border-gray200 bg-white p-4"
      style={{ maxWidth: 320 }}
    >
      <View className="items-center border-b border-dashed border-gray400 pb-3">
        <Text className="text-sm font-bold tracking-widest text-ink">BentaTrack</Text>
        <Text className="mt-1 text-center text-[10px] text-gray600">{SYSTEM_TITLE}</Text>
      </View>

      {[
        ['Store', data.store.name],
        ['Receipt', data.sale.receiptNo],
        ['Date', formatDateTime(data.sale.createdAt)],
      ].map(([label, value]) => (
        <View key={label} className="flex-row items-start py-1">
          <Text style={{ width: 84 }} className="text-xs text-gray600">
            {label}
          </Text>
          <Text className="min-w-0 flex-1 text-xs text-ink">{value}</Text>
        </View>
      ))}

      <View className="my-3 border-y border-dashed border-gray400 py-3">
        <View className="flex-row items-center border-b border-dashed border-gray400 pb-2">
          <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Item</Text>
          <Text style={{ width: 36 }} className="text-right text-xs font-semibold text-gray600">
            Qty
          </Text>
          <Text style={{ width: 76 }} className="text-right text-xs font-semibold text-gray600">
            Unit
          </Text>
          <Text style={{ width: 80 }} className="text-right text-xs font-semibold text-gray600">
            Amount
          </Text>
        </View>
        {data.items.map((i) => (
          <View key={String(i.id)} className="flex-row items-center py-1.5">
            <Text className="min-w-0 flex-1 pr-2 text-xs text-ink" numberOfLines={2}>
              {i.name}
            </Text>
            <Text style={{ width: 36 }} className="text-right text-xs text-ink">
              {i.quantity}
            </Text>
            <Text style={{ width: 76 }} className="text-right text-xs text-gray600">
              {formatMoney(i.unitPrice)}
            </Text>
            <Text style={{ width: 80 }} className="text-right text-xs text-ink">
              {formatMoney(i.lineTotal)}
            </Text>
          </View>
        ))}
      </View>

      {[
        ['Total', formatMoney(data.sale.total), true],
        ['Tendered', formatMoney(data.sale.amountTendered), false],
        ['Change', formatMoney(data.sale.changeDue), false],
        ['Payment', data.sale.paymentMethod, false],
      ].map(([label, value, bold]) => (
        <View key={label} className="flex-row items-start py-1">
          <Text style={{ width: 84 }} className={bold ? 'text-sm font-bold text-ink' : 'text-xs text-gray600'}>
            {label}
          </Text>
          <Text className={bold ? 'min-w-0 flex-1 text-sm font-bold text-ink' : 'min-w-0 flex-1 text-xs text-ink'}>
            {value}
          </Text>
        </View>
      ))}

      <Text selectable className="mt-3 border-t border-dashed border-gray400 pt-3 text-center text-[11px] text-gray600">
        Thank you! (long-press to copy this receipt)
      </Text>
    </View>
  );
}
