import React, { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import GlassSurface from './GlassSurface.js';
import { GLASS } from '../theme.js';

export default function Input({ label, error, className = '', style, onFocus, onBlur, ...props }) {
  const [focused, setFocused] = useState(false);

  return (
    <View className="mb-3 w-full">
      {label ? (
        <Text className="mb-1.5 text-sm font-medium text-ink">{label}</Text>
      ) : null}
      <GlassSurface
        className="w-full"
        variant="field"
        innerClassName={error ? 'border-2' : ''}
        borderColor={error || focused ? '#000000' : GLASS.border}
        intensity={35}
        shadow={false}
      >
        <TextInput
          placeholderTextColor="#525252"
          className={`w-full bg-transparent px-3.5 text-sm text-ink ${className}`}
          style={[{ minHeight: 46, paddingVertical: 11 }, style]}
          onFocus={(e) => {
            setFocused(true);
            if (onFocus) onFocus(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            if (onBlur) onBlur(e);
          }}
          {...props}
        />
      </GlassSurface>
      {error ? (
        <View className="mt-1.5 flex-row items-center gap-1.5">
          <AlertCircle size={14} color="#000000" />
          <Text className="flex-1 text-xs font-medium text-black">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}
