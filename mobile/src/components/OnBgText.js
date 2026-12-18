import React from 'react';
import { StyleSheet, Text } from 'react-native';

// Text that sits directly on the plain white page uses dark ink.
export default function OnBgText({ style, ...props }) {
  return <Text style={[styles.label, style]} {...props} />;
}

const styles = StyleSheet.create({
  label: {
    color: '#0A0A0A',
    textShadowColor: 'transparent',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 0,
  },
});
