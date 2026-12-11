import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { assetUrl } from '../config.js';

// Product photo with a neutral fallback. Generated photos are transparent-
// background cutouts and the tile itself has no background fill and no
// border/outline, so the backdrop (glass panel / store background image)
// shows through around the pack — the pack sits directly on the surface
// with no square behind it. object-contain keeps the whole pack visible
// at any tile size.
export default function ProductImage({
  src,
  alt = 'Product photo',
  className = '',
  iconSize = 18,
}) {
  const [failed, setFailed] = useState(false);
  const url = assetUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div
      className={`bg-transparent flex items-center justify-center ${className}`}
    >
      {url && !failed ? (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain"
        />
      ) : (
        <ImageOff size={iconSize} className="text-black" aria-hidden="true"  color="#475569" />
      )}
    </div>
  );
}
