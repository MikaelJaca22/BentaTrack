import React from 'react';
import { TextInput } from 'react-native';
import { Search } from 'lucide-react-native';
import GlassSurface from './GlassSurface.js';

// Search box with the shared glass-field treatment, matching the web app's
// rounded translucent inputs. The outer surface accepts layout classes so a
// screen can let it fill a row next to a button.
export default function SearchField({
  value,
  onChangeText,
  placeholder = 'Search',
  className = '',
  style,
}) {
  return (
    <GlassSurface
      className={`w-full ${className}`}
      variant="field"
      shadow={false}
      contentClassName="flex-row items-center px-3"
    >
      <Search size={16} color="#2563EB"  />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#525252"
        className="ml-2 flex-1 py-3 text-sm text-ink"
        style={style}
        accessibilityLabel={placeholder}
      />
    </GlassSurface>
  );
}
