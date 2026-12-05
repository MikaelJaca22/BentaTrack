import { View, Text, TextInput } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import GlassSurface from './GlassSurface.js';

export default function Input({ label, error, className = '', ...props }) {
  return (
    <View className="w-full mb-3">
      {label ? (
        <Text className="mb-1.5 text-sm font-medium text-ink">{label}</Text>
      ) : null}
      <GlassSurface
        className="w-full"
        innerClassName={error ? 'border-2' : ''}
        borderColor={error ? '#000000' : undefined}
        intensity={35}
        shadow={false}
      >
        <TextInput
          placeholderTextColor="#737373"
          className={`w-full bg-transparent px-3.5 py-3 text-sm text-ink ${className}`}
          {...props}
        />
      </GlassSurface>
      {error ? (
        <View className="flex-row items-center gap-1.5 mt-1.5">
          <AlertCircle size={14} color="#000000" />
          <Text className="text-xs font-medium text-black">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}
