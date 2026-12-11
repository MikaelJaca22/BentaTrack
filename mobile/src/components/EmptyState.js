import { View, Text } from 'react-native';
import GlassSurface from './GlassSurface.js';
import { colorForIcon } from '../utils/iconColors.js';

export default function EmptyState({ icon: Icon, title, hint, children }) {
  return (
    <GlassSurface className="w-full" innerClassName="border-dashed">
      <View className="items-center justify-center px-6 py-12">
        {Icon ? <Icon size={32} color={colorForIcon(Icon, '#525252')} strokeWidth={1.5} style={{ marginBottom: 12 }} /> : null}
        <Text className="text-sm font-semibold text-ink text-center">{title}</Text>
        {hint ? (
          <Text className="mt-1 max-w-[280px] text-center text-xs text-gray600">{hint}</Text>
        ) : null}
        {children ? <View className="mt-4">{children}</View> : null}
      </View>
    </GlassSurface>
  );
}
