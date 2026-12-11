import React from 'react';
import { StyleSheet, Text } from 'react-native';

// Text that sits directly on the shared store-photo backdrop. The backdrop
// now shows the full-color blurred photo, so a white fill plus a soft dark
// halo stays readable without needing its own glass panel.
export default function OnBgText({ style, ...props }) {
  return <Text style={[styles.label, style]} {...props} />;
}

const styles = StyleSheet.create({
  label: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
