// Bundled copies of the catalogue product photos in mobile/assets/products
// (the same 800x800 PNGs the backend serves at /media/products — see
// backend/public/products; keep the two folders in sync when photos change).
// ProductImage prefers these local copies so the 32 seeded catalogue photos
// render without waiting on the network; imageUrls with no local copy (e.g.
// an explicitly supplied external URL) still load from the API origin.
const PRODUCT_IMAGES = {
  '01-nestea-apple.png': require('../../assets/products/01-nestea-apple.png'),
  '02-nestea-lemon.png': require('../../assets/products/02-nestea-lemon.png'),
  '03-nestle-coffee-mate.png': require('../../assets/products/03-nestle-coffee-mate.png'),
  '04-nestle-bear-brand.png': require('../../assets/products/04-nestle-bear-brand.png'),
  '05-nestle-milo.png': require('../../assets/products/05-nestle-milo.png'),
  '06-nescafe-original.png': require('../../assets/products/06-nescafe-original.png'),
  '07-nescafe-creamy-white.png': require('../../assets/products/07-nescafe-creamy-white.png'),
  '08-nescafe-creamy-latte.png': require('../../assets/products/08-nescafe-creamy-latte.png'),
  '09-knorr-original-liquid-seasoning.png': require('../../assets/products/09-knorr-original-liquid-seasoning.png'),
  '10-knorr-sinigang-isda.png': require('../../assets/products/10-knorr-sinigang-isda.png'),
  '11-knorr-sinigang-sampalok-gabi.png': require('../../assets/products/11-knorr-sinigang-sampalok-gabi.png'),
  '12-knorr-original.png': require('../../assets/products/12-knorr-original.png'),
  '13-knorr-beef.png': require('../../assets/products/13-knorr-beef.png'),
  '14-knorr-chicken.png': require('../../assets/products/14-knorr-chicken.png'),
  '15-ajinomoto-seasoning-mix-pepper.png': require('../../assets/products/15-ajinomoto-seasoning-mix-pepper.png'),
  '16-ajinomoto-seasoning-mix-garlic.png': require('../../assets/products/16-ajinomoto-seasoning-mix-garlic.png'),
  '17-ajinomoto-oyster-sauce.png': require('../../assets/products/17-ajinomoto-oyster-sauce.png'),
  '18-ajinomoto-soup-mix.png': require('../../assets/products/18-ajinomoto-soup-mix.png'),
  '19-ajinomoto-flavor-seasoning-mix.png': require('../../assets/products/19-ajinomoto-flavor-seasoning-mix.png'),
  '20-ajinomoto-all-in-one-seasoning-mix.png': require('../../assets/products/20-ajinomoto-all-in-one-seasoning-mix.png'),
  '21-ajinomoto-umami-seasoning-mix.png': require('../../assets/products/21-ajinomoto-umami-seasoning-mix.png'),
  '22-ajinomoto-tasty-boy.png': require('../../assets/products/22-ajinomoto-tasty-boy.png'),
  '23-ajinomoto-crispy-fry-garlic.png': require('../../assets/products/23-ajinomoto-crispy-fry-garlic.png'),
  '24-ajinomoto-crispy-fry-spicy-party-pack.png': require('../../assets/products/24-ajinomoto-crispy-fry-spicy-party-pack.png'),
  '25-ajinomoto-crispy-fry-original-party-pack.png': require('../../assets/products/25-ajinomoto-crispy-fry-original-party-pack.png'),
  '26-mccormick-seasoning-mix.png': require('../../assets/products/26-mccormick-seasoning-mix.png'),
  '27-maggi-oyster-sauce.png': require('../../assets/products/27-maggi-oyster-sauce.png'),
  '28-mc-cody-chicken-seasoning-mix.png': require('../../assets/products/28-mc-cody-chicken-seasoning-mix.png'),
  '29-silver-swan-soy-sauce.png': require('../../assets/products/29-silver-swan-soy-sauce.png'),
  '30-datu-puti-vinegar.png': require('../../assets/products/30-datu-puti-vinegar.png'),
  '31-sweet-chili-sauce.png': require('../../assets/products/31-sweet-chili-sauce.png'),
  '32-barbeque-marinate.png': require('../../assets/products/32-barbeque-marinate.png'),
};

// Resolve an API imageUrl (media path, bare filename, or full URL) to its
// bundled copy by filename, or null when the catalogue has no local copy.
// Legacy .jpg paths fall back to the .png counterpart, mirroring the
// backend's resolveProductImage.
export function bundledProductImage(src) {
  if (!src || typeof src !== 'string') return null;
  const file = src.split(/[?#]/)[0].split('/').pop();
  if (!file) return null;
  if (PRODUCT_IMAGES[file]) return PRODUCT_IMAGES[file];
  if (/\.jpe?g$/i.test(file)) {
    return PRODUCT_IMAGES[file.replace(/\.jpe?g$/i, '.png')] ?? null;
  }
  return null;
}

export default PRODUCT_IMAGES;
