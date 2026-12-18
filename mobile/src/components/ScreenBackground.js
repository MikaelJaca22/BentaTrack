import React from 'react';
import { StyleSheet, View } from 'react-native';

// The authenticated app (store owner and supplier) uses a plain white
// background with no storefront image.
export default function ScreenBackground({ children }) {
  return <View style={styles.fill}>{children}</View>;
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
});
