import React from 'react';
import { StyleSheet, Text } from 'react-native';

// Text that sits directly on the shared store-photo backdrop. The backdrop
// is washed out to near-white, so an ink fill plus a soft white halo stays
// readable without needing its own glass panel.
export default function OnBgText({ style, ...props }) {
  return <Text style={[styles.label, style]} {...props} />;
}

const styles = StyleSheet.create({
  label: {
    color: '#0A0A0A',
    textShadowColor: 'rgba(255, 255, 255, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
