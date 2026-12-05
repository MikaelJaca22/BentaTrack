import { View, Text } from 'react-native';
import GlassSurface from './GlassSurface.js';

// Generic glass card. Pass optional title.
export default function Card({ title, className = '', children }) {
  return (
    <GlassSurface className={`w-full ${className}`}>
      <View className="p-4">
        {title ? (
          <Text className="text-sm font-semibold text-ink mb-3">{title}</Text>
        ) : null}
        {children}
      </View>
    </GlassSurface>
  );
}
