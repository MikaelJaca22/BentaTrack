import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { GLASS } from '../theme.js';
import { colorForIcon, toneForIcon } from '../utils/iconColors.js';

// Buttons are flat solid surfaces with no glass fill or shadow (matching the
// web app). Primary actions get a crisp black outline for hierarchy;
// secondary actions use a plain gray border. The `solid` prop keeps its
// border treatment from the auth screens.
export default function Button({
  variant = 'primary',
  icon: Icon,
  tinted = false,
  children,
  onPress,
  disabled,
  className = '',
  style,
  solid = false,
}) {
  const iconColor = colorForIcon(
    Icon,
    variant === 'ghostOnBg' ? '#0A0A0A' : variant === 'ghost' ? '#525252' : '#000000',
  );
  const tone = tinted && Icon ? toneForIcon(Icon) : null;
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
        tone ? null : styles[variant] || styles.primary,
        solidStyle,
        disabled ? styles.disabled : null,
        style,
      ]}
      className={`flex-row items-center justify-center gap-2 rounded-xl px-4 ${
        tone ? tone.surface : pressedClass
      } ${className}`}
    >
      {Icon ? <Icon size={16} color={iconColor} strokeWidth={1.5} /> : null}
      <Text
        className={`text-sm ${
          tone
            ? `font-medium ${tone.text}`
            : variant === 'ghostOnBg'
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
