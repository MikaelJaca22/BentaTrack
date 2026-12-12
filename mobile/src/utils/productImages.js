// Bundled copies of the catalogue product photos in mobile/assets/products
// (the same 800x800 PNGs the backend serves at /media/products — see
// backend/public/products; keep the two folders in sync when photos change).
// ProductImage prefers these local copies so the catalogue photos, including
// the later additions (#33-98), render without waiting on the network;
// imageUrls with no local copy (e.g. an explicitly supplied external URL)
// still load from the API origin.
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
  '33-garlic-bulk.png': require('../../assets/products/33-garlic-bulk.png'),
  '34-garlic-mesh-sack.png': require('../../assets/products/34-garlic-mesh-sack.png'),
  '35-red-onions-mesh-sack.png': require('../../assets/products/35-red-onions-mesh-sack.png'),
  '36-bombay-onions.png': require('../../assets/products/36-bombay-onions.png'),
  '37-potatoes.png': require('../../assets/products/37-potatoes.png'),
  '38-ginger-luya.png': require('../../assets/products/38-ginger-luya.png'),
  '39-carrots.png': require('../../assets/products/39-carrots.png'),
  '40-cabbage.png': require('../../assets/products/40-cabbage.png'),
  '41-pechay-bok-choy.png': require('../../assets/products/41-pechay-bok-choy.png'),
  '42-green-onions.png': require('../../assets/products/42-green-onions.png'),
  '43-string-beans-sitaw.png': require('../../assets/products/43-string-beans-sitaw.png'),
  '44-eggplant-talong.png': require('../../assets/products/44-eggplant-talong.png'),
  '45-bitter-gourd-ampalaya.png': require('../../assets/products/45-bitter-gourd-ampalaya.png'),
  '46-cucumber.png': require('../../assets/products/46-cucumber.png'),
  '47-white-radish-labanos.png': require('../../assets/products/47-white-radish-labanos.png'),
  '48-chayote-sayote.png': require('../../assets/products/48-chayote-sayote.png'),
  '49-green-finger-chili.png': require('../../assets/products/49-green-finger-chili.png'),
  '50-red-chili-labuyo.png': require('../../assets/products/50-red-chili-labuyo.png'),
  '51-calamansi-basket.png': require('../../assets/products/51-calamansi-basket.png'),
  '52-bananas-new-yorker-carton.png': require('../../assets/products/52-bananas-new-yorker-carton.png'),
  '53-lettuce-bagged.png': require('../../assets/products/53-lettuce-bagged.png'),
  '54-eggs-tray.png': require('../../assets/products/54-eggs-tray.png'),
  '55-sago-pearls-small.png': require('../../assets/products/55-sago-pearls-small.png'),
  '56-sago-pearls-large.png': require('../../assets/products/56-sago-pearls-large.png'),
  '57-sago-pearls-colored.png': require('../../assets/products/57-sago-pearls-colored.png'),
  '58-sago-dagko.png': require('../../assets/products/58-sago-dagko.png'),
  '59-macaroni-salad.png': require('../../assets/products/59-macaroni-salad.png'),
  '60-mani-pula.png': require('../../assets/products/60-mani-pula.png'),
  '61-popcorn-kernels.png': require('../../assets/products/61-popcorn-kernels.png'),
  '62-mung-beans-monggo.png': require('../../assets/products/62-mung-beans-monggo.png'),
  '63-white-beans.png': require('../../assets/products/63-white-beans.png'),
  '64-dried-chilies-red.png': require('../../assets/products/64-dried-chilies-red.png'),
  '65-dried-noodles-yellow.png': require('../../assets/products/65-dried-noodles-yellow.png'),
  '66-dried-goods-dark-bag.png': require('../../assets/products/66-dried-goods-dark-bag.png'),
  '67-white-powder-bag.png': require('../../assets/products/67-white-powder-bag.png'),
  '68-dry-goods-burlap-sack.png': require('../../assets/products/68-dry-goods-burlap-sack.png'),
  '69-ram-pork-and-beans.png': require('../../assets/products/69-ram-pork-and-beans.png'),
  '70-hunts-canned-goods.png': require('../../assets/products/70-hunts-canned-goods.png'),
  '71-assorted-canned-goods.png': require('../../assets/products/71-assorted-canned-goods.png'),
  '72-nescafe-creamy-gold-pack.png': require('../../assets/products/72-nescafe-creamy-gold-pack.png'),
  '73-milk-sachets-blue-pack.png': require('../../assets/products/73-milk-sachets-blue-pack.png'),
  '74-bottled-water.png': require('../../assets/products/74-bottled-water.png'),
  '75-pork-savor.png': require('../../assets/products/75-pork-savor.png'),
  '76-sarsaya-oyster-sauce-sachets.png': require('../../assets/products/76-sarsaya-oyster-sauce-sachets.png'),
  '77-sarsaya-oyster-sauce-larger.png': require('../../assets/products/77-sarsaya-oyster-sauce-larger.png'),
  '78-yellow-seasoning-sachets.png': require('../../assets/products/78-yellow-seasoning-sachets.png'),
  '79-umami-burst.png': require('../../assets/products/79-umami-burst.png'),
  '80-tasty-seasoning-packs.png': require('../../assets/products/80-tasty-seasoning-packs.png'),
  '81-cooking-oil-bottled.png': require('../../assets/products/81-cooking-oil-bottled.png'),
  '82-chili-sauce-bottled.png': require('../../assets/products/82-chili-sauce-bottled.png'),
  '83-crispy-fry-original.png': require('../../assets/products/83-crispy-fry-original.png'),
  '84-crispy-fry-spicy.png': require('../../assets/products/84-crispy-fry-spicy.png'),
  '85-i-crispy-fry.png': require('../../assets/products/85-i-crispy-fry.png'),
  '86-tasty-boy-spicy.png': require('../../assets/products/86-tasty-boy-spicy.png'),
  '87-marshmallows.png': require('../../assets/products/87-marshmallows.png'),
  '88-snack-packs-green.png': require('../../assets/products/88-snack-packs-green.png'),
  '89-hanging-snack-bags.png': require('../../assets/products/89-hanging-snack-bags.png'),
  '90-foil-wrapped-dried-items.png': require('../../assets/products/90-foil-wrapped-dried-items.png'),
  '91-blue-wrapped-packs.png': require('../../assets/products/91-blue-wrapped-packs.png'),
  '92-cling-wrap-rolls.png': require('../../assets/products/92-cling-wrap-rolls.png'),
  '93-paper-cups.png': require('../../assets/products/93-paper-cups.png'),
  '94-plastic-food-containers.png': require('../../assets/products/94-plastic-food-containers.png'),
  '95-plastic-bags-assorted.png': require('../../assets/products/95-plastic-bags-assorted.png'),
  '96-kraft-paper-bags.png': require('../../assets/products/96-kraft-paper-bags.png'),
  '97-insecticide-spray-can.png': require('../../assets/products/97-insecticide-spray-can.png'),
  '98-electric-kettle.png': require('../../assets/products/98-electric-kettle.png'),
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
