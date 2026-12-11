import React, { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import GlassSurface from './GlassSurface.js';
import { GLASS } from '../theme.js';
import { colorForIcon } from '../utils/iconColors.js';

/**
 * Default rendering is a flat solid field (no glass fill) on every screen.
 * Passing `icon` (a lucide component) and/or `trailing` (a node such as an
 * eye-toggle button) switches to the full pill field used by the auth
 * screens: leading icon, a thin divider, then the input.
 */
export default function Input({
  label,
  error,
  className = '',
  style,
  solid = false,
  icon: Icon,
  trailing,
  onFocus,
  onBlur,
  ...props
}) {
  const [focused, setFocused] = useState(false);
  const pill = Boolean(Icon || trailing);

  const handleFocus = (e) => {
    setFocused(true);
    if (onFocus) onFocus(e);
  };
  const handleBlur = (e) => {
    setFocused(false);
    if (onBlur) onBlur(e);
  };

  return (
    <View className="mb-3 w-full">
      {label ? (
        <Text className="mb-1.5 text-sm font-medium text-ink">{label}</Text>
      ) : null}
      {pill ? (
        <View
          className="flex-row items-center rounded-full border bg-white/85 px-4"
          style={{
            borderWidth: error ? 2 : 1.5,
            borderColor: error || focused ? '#000000' : '#171717',
            minHeight: 46,
          }}
        >
          {Icon ? (
            <>
              <Icon size={18} color={colorForIcon(Icon, '#000000')} strokeWidth={2} />
              <View className="mx-3 h-5 w-px bg-gray200" />
            </>
          ) : null}
          <TextInput
            placeholderTextColor="#737373"
            className={`flex-1 bg-transparent text-sm text-ink ${className}`}
            style={[{ paddingVertical: 9 }, style]}
            onFocus={handleFocus}
            onBlur={handleBlur}
            {...props}
          />
          {trailing}
        </View>
      ) : (
        <GlassSurface
          className="w-full"
          variant="field"
          innerClassName={error ? 'border-2' : ''}
          borderColor={error || focused ? '#000000' : GLASS.border}
          intensity={35}
          shadow={false}
          solid={solid}
        >
          <TextInput
            placeholderTextColor="#525252"
            className={`w-full bg-transparent px-3.5 text-sm text-ink ${className}`}
            style={[{ minHeight: 46, paddingVertical: 11 }, style]}
            onFocus={handleFocus}
            onBlur={handleBlur}
            {...props}
          />
        </GlassSurface>
      )}
      {error ? (
        <View className="mt-1.5 flex-row items-center gap-1.5">
          <AlertCircle size={14} color="#D97706"  />
          <Text className="flex-1 text-xs font-medium text-black">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}
