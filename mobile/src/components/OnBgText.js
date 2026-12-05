import React from 'react';
import { StyleSheet, Text } from 'react-native';

// Text that sits directly on the shared store-photo backdrop. A white fill plus
// a soft dark shadow stays readable over the busy, mid-tone artwork without
// needing its own glass panel.
export default function OnBgText({ style, ...props }) {
  return <Text style={[styles.label, style]} {...props} />;
}

const styles = StyleSheet.create({
  label: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
