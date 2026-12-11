import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Check } from 'lucide-react-native';

// Linked-supplier picker as a table (Supplier / Username / check mark). Used
// by the create-request and resend flows in the request section, replacing
// the plain button list so supplier information is shown tabularly.
// Mirrors the web app's SupplierPicker.
export default function SupplierPicker({ suppliers, value, onChange }) {
  return (
    <View className="overflow-hidden rounded-xl border border-white/50">
      <View className="flex-row items-center border-b border-white/50 px-3 py-2">
        <Text className="flex-1 text-xs font-semibold text-gray600">Supplier</Text>
        <Text style={{ width: 110 }} className="text-xs font-semibold text-gray600">
          Username
        </Text>
        <View style={{ width: 32 }} />
      </View>
      {suppliers.map((s, i) => {
        const active = value === String(s.id);
        return (
          <Pressable
            key={String(s.id)}
            onPress={() => onChange(String(s.id))}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            className={`flex-row items-center px-3 py-2.5 active:bg-white/40 ${
              i > 0 ? 'border-t border-white/40' : ''
            } ${active ? 'bg-white/60' : ''}`}
          >
            <Text
              className={`min-w-0 flex-1 text-sm text-ink ${active ? 'font-semibold' : ''}`}
              numberOfLines={1}
            >
              {s.name}
            </Text>
            <Text style={{ width: 110 }} className="text-xs text-gray600" numberOfLines={1}>
              @{s.username}
            </Text>
            <View style={{ width: 32 }} className="items-end">
              {active ? <Check size={16} color="#16A34A" strokeWidth={2.5}  /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
