import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Images } from 'lucide-react-native';
import ProductImage from './ProductImage.js';
import GlassSurface from './GlassSurface.js';
import OnBgText from './OnBgText.js';
import { galleryColumns, useResponsive } from '../theme.js';

// Grid of every product photo visible to the signed-in user. Used on both the
// store-owner and supplier dashboards. It measures its own available width so
// the tiles stay square inside the responsive max-width page column.
export default function ProductGallery({
  images = [],
  title = 'Products',
  hint = 'Product photos will appear here once products have images.',
}) {
  const { contentWidth, isTablet } = useResponsive();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth || contentWidth;

  const columns = galleryColumns(width);
  const gap = isTablet ? 12 : 8;
  const tileWidth = (width - gap * (columns - 1)) / columns;
  const imageSize = Math.max(48, Math.round(tileWidth - 18));

  return (
    <View
      className="mb-5"
      onLayout={(e) => {
        const next = e.nativeEvent.layout.width;
        if (next && Math.abs(next - measuredWidth) > 0.5) setMeasuredWidth(next);
      }}
    >
      <OnBgText className={`${isTablet ? 'text-base' : 'text-sm'} mb-2 font-semibold`}>
        {title}
      </OnBgText>

      {images.length === 0 ? (
        <GlassSurface className="w-full" innerClassName="border-dashed">
          <View className="items-center justify-center px-6 py-10">
            <Images size={30} color="#525252" />
            <Text className="mt-3 text-sm font-semibold text-ink">No product images yet</Text>
            <Text className="mt-1 text-center text-xs text-gray600">{hint}</Text>
          </View>
        </GlassSurface>
      ) : (
        <View className="flex-row flex-wrap" style={{ gap }}>
          {images.map((image) => (
            <GlassSurface
              key={String(image.id)}
              innerClassName="p-2"
              style={{ width: tileWidth }}
            >
              <ProductImage
                src={image.imageUrl}
                alt={image.name}
                size={imageSize}
                className="rounded-lg"
                iconSize={22}
              />
              <Text className="mt-2 text-[11px] leading-tight text-gray600" numberOfLines={2}>
                {image.name}
              </Text>
            </GlassSurface>
          ))}
        </View>
      )}
    </View>
  );
}
