import React, { useEffect, useState } from 'react';
import { View, Image } from 'react-native';
import { ImageOff } from 'lucide-react-native';
import { assetUrl } from '../config.js';
import { bundledProductImage } from '../utils/productImages.js';

// Product photo with a neutral fallback. Photos are transparent-background
// cutouts and the tile itself has no background fill and no border/outline,
// so the backdrop (glass panel / store background image) shows through
// around the pack — the pack sits directly on the surface with no square
// behind it. Contain keeps the whole pack visible at any thumbnail size.
export default function ProductImage({
  src,
  alt = 'Product photo',
  size = 48,
  className = '',
  iconSize,
}) {
  const [failed, setFailed] = useState(false);
  // Catalogue photos ship in the app bundle (see utils/productImages.js);
  // anything else falls back to the URL served from the API origin.
  const bundled = bundledProductImage(src);
  const uri = assetUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <View
      className={`items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {bundled || (uri && !failed) ? (
        <Image
          source={bundled ?? { uri }}
          accessibilityLabel={alt}
          resizeMode="contain"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <ImageOff size={iconSize || Math.max(14, Math.round(size / 3))} color="#475569"  />
      )}
    </View>
  );
}
