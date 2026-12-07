import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { GLASS } from '../theme.js';

// Buttons use the same glass-field treatment as the web app instead of solid
// black slabs, so the photo backdrop shows through. Primary actions get a
// crisp black outline for hierarchy; secondary actions use the soft glass
// border. Pass `solid` on the auth screens instead for an opaque white fill
// (primary keeps its black outline; other variants get a gray-300 border).
export default function Button({
  variant = 'primary',
  icon: Icon,
  children,
  onPress,
  disabled,
  className = '',
  style,
  solid = false,
}) {
  const iconColor =
    variant === 'ghostOnBg'
      ? '#0A0A0A'
      : variant === 'ghost'
        ? '#525252'
        : '#000000';
  const pressedClass =
    variant === 'ghost' || variant === 'ghostOnBg'
      ? 'active:bg-black/10'
      : 'active:bg-white/[0.85]';
  const solidStyle = solid
    ? {
        backgroundColor: '#FFFFFF',
        borderColor: variant === 'primary' ? '#000000' : '#D4D4D4',
      }
    : null;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[
        styles.base,
        styles[variant] || styles.primary,
        solidStyle,
        disabled ? styles.disabled : null,
        style,
      ]}
      className={`flex-row items-center justify-center gap-2 rounded-xl px-4 ${pressedClass} ${className}`}
    >
      {Icon ? <Icon size={16} color={iconColor} strokeWidth={1.5} /> : null}
      <Text
        className={`text-sm ${
          variant === 'ghostOnBg'
            ? 'font-medium text-ink'
            : variant === 'ghost'
              ? 'font-medium text-gray600'
              : 'font-medium text-ink'
        }`}
        style={variant === 'ghostOnBg' ? styles.onBgText : undefined}
      >
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderWidth: 1,
  },
  primary: {
    backgroundColor: GLASS.backgroundField,
    borderColor: '#000000',
    shadowColor: 'rgba(15, 23, 42, 0.16)',
    shadowOpacity: 1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  secondary: {
    backgroundColor: GLASS.backgroundField,
    borderColor: GLASS.border,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  ghostOnBg: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  disabled: {
    opacity: 0.5,
  },
  onBgText: {
    textShadowColor: 'rgba(255, 255, 255, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
