// Opt-in sample data loader. Run with: npm run seed
//
// Seeds the store owner (Kael Jaca) and supplier (Jasmine) accounts plus the
// product catalogue from the provided list. Idempotent: existing rows are
// skipped rather than duplicated.

import db from './connection.js';
import { migrate } from './migrate.js';
import bcrypt from 'bcryptjs';

migrate();

const OWNER = { role: 'store_owner', name: 'Kael Jaca', username: 'kaeljaca', password: 'kael1234' };
const SUPPLIER = { role: 'supplier', name: 'Jasmine', username: 'jasmine', password: 'jasmine1234' };

// Product catalogue (brand + name) with configured price, cost, stock and
// reorder level. Values are stored as integer minor units (centavos) for
// money columns, matching the database convention. `unit` defaults to 'pc'
// for packaged goods; the vegetables & produce items carry their selling
// unit (kg, sack, basket, carton, bag).
const CATALOGUE = [
  { brand: 'NESTEA', name: 'Apple', category: 'Iced Tea', image: '01-nestea-apple.png', price: 2070, cost: 1650, stock: 50, reorder: 10 },
  { brand: 'NESTEA', name: 'Lemon', category: 'Iced Tea', image: '02-nestea-lemon.png', price: 2070, cost: 1650, stock: 50, reorder: 10 },
  { brand: 'NESTLE', name: 'Coffee Mate', category: 'Creamer', image: '03-nestle-coffee-mate.png', price: 12500, cost: 10000, stock: 50, reorder: 10 },
  { brand: 'NESTLE', name: 'Bear Brand', category: 'Milk', image: '04-nestle-bear-brand.png', price: 10000, cost: 8000, stock: 50, reorder: 10 },
  { brand: 'NESTLE', name: 'Milo', category: 'Chocolate Drink', image: '05-nestle-milo.png', price: 899, cost: 700, stock: 50, reorder: 10 },
  { brand: 'NESCAFE', name: 'Original', category: 'Coffee', image: '06-nescafe-original.png', price: 700, cost: 560, stock: 50, reorder: 10 },
  { brand: 'NESCAFE', name: 'Creamy White', category: 'Coffee', image: '07-nescafe-creamy-white.png', price: 790, cost: 630, stock: 50, reorder: 10 },
  { brand: 'NESCAFE', name: 'Creamy Latte', category: 'Coffee', image: '08-nescafe-creamy-latte.png', price: 790, cost: 630, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Original (Liquid Seasoning)', category: 'Condiments', image: '09-knorr-original-liquid-seasoning.png', price: 6480, cost: 5200, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Sinigang (Isda)', category: 'Soup Mixes', image: '10-knorr-sinigang-isda.png', price: 2200, cost: 1760, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Sinigang Sampalok Mix (Gabi)', category: 'Soup Mixes', image: '11-knorr-sinigang-sampalok-gabi.png', price: 2950, cost: 2360, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Original', category: 'Seasoning', image: '12-knorr-original.png', price: 575, cost: 460, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Beef', category: 'Seasoning', image: '13-knorr-beef.png', price: 575, cost: 460, stock: 50, reorder: 10 },
  { brand: 'KNORR', name: 'Chicken', category: 'Seasoning', image: '14-knorr-chicken.png', price: 575, cost: 460, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Seasoning Mix (Pepper)', category: 'Seasoning', image: '15-ajinomoto-seasoning-mix-pepper.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Seasoning Mix (Garlic)', category: 'Seasoning', image: '16-ajinomoto-seasoning-mix-garlic.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Oyster Sauce', category: 'Condiments', image: '17-ajinomoto-oyster-sauce.png', price: 8400, cost: 6700, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Soup Mix', category: 'Soup Mixes', image: '18-ajinomoto-soup-mix.png', price: 2000, cost: 1600, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Flavor Seasoning Mix', category: 'Seasoning', image: '19-ajinomoto-flavor-seasoning-mix.png', price: 500, cost: 400, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'All-in-One Seasoning Mix', category: 'Seasoning', image: '20-ajinomoto-all-in-one-seasoning-mix.png', price: 500, cost: 400, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Umami Seasoning Mix', category: 'Seasoning', image: '21-ajinomoto-umami-seasoning-mix.png', price: 1625, cost: 1300, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Tasty Boy All Purpose Breading Mix (Regular)', category: 'Breading Mixes', image: '22-ajinomoto-tasty-boy.png', price: 2500, cost: 2000, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Crispy Fry (Garlic)', category: 'Breading Mixes', image: '23-ajinomoto-crispy-fry-garlic.png', price: 2100, cost: 1680, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Crispy Fry (Spicy) Party Pack', category: 'Breading Mixes', image: '24-ajinomoto-crispy-fry-spicy-party-pack.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Crispy Fry (Original) Party Pack', category: 'Breading Mixes', image: '25-ajinomoto-crispy-fry-original-party-pack.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: 'MC CORMICK', name: 'Seasoning Mix', category: 'Seasoning', image: '26-mccormick-seasoning-mix.png', price: 1000, cost: 800, stock: 50, reorder: 10 },
  { brand: 'MAGGI', name: 'Oyster Sauce', category: 'Condiments', image: '27-maggi-oyster-sauce.png', price: 8000, cost: 6400, stock: 50, reorder: 10 },
  { brand: 'MC CODY', name: 'Chicken Seasoning Mix', category: 'Seasoning', image: '28-mc-cody-chicken-seasoning-mix.png', price: 4000, cost: 3200, stock: 50, reorder: 10 },
  { brand: 'Silver Swan', name: 'Soy Sauce', category: 'Condiments', image: '29-silver-swan-soy-sauce.png', price: 6500, cost: 5200, stock: 50, reorder: 10 },
  { brand: 'Datu Puti', name: 'Vinegar', category: 'Condiments', image: '30-datu-puti-vinegar.png', price: 6000, cost: 4800, stock: 50, reorder: 10 },
  { brand: null, name: 'Sweet Chili Sauce', category: 'Condiments', image: '31-sweet-chili-sauce.png', price: 4400, cost: 3500, stock: 50, reorder: 10 },
  { brand: null, name: 'Barbeque Marinate', category: 'Condiments', image: '32-barbeque-marinate.png', price: 4500, cost: 3600, stock: 50, reorder: 10 },
  // Vegetables & produce. Prices follow DA Bantay Presyo palengke monitoring
  // (late 2025-2026, Metro Manila); loose items are per kilo, sack/basket/
  // carton/bagged items per pack (garlic mesh sack ~10 kg, onion mesh sack
  // 9 kg, calamansi basket ~5 kg, banana carton 13.5 kg).
  { brand: null, name: 'Garlic (Bulk)', category: 'Vegetables & Produce', unit: 'kg', image: '33-garlic-bulk.png', price: 17000, cost: 13600, stock: 50, reorder: 10 },
  { brand: null, name: 'Garlic (Mesh Sack)', category: 'Vegetables & Produce', unit: 'sack', image: '34-garlic-mesh-sack.png', price: 150000, cost: 120000, stock: 50, reorder: 10 },
  { brand: null, name: 'Red Onions (Mesh Sack)', category: 'Vegetables & Produce', unit: 'sack', image: '35-red-onions-mesh-sack.png', price: 120000, cost: 96000, stock: 50, reorder: 10 },
  { brand: null, name: 'Bombay Onions', category: 'Vegetables & Produce', unit: 'kg', image: '36-bombay-onions.png', price: 16000, cost: 12800, stock: 50, reorder: 10 },
  { brand: null, name: 'Potatoes', category: 'Vegetables & Produce', unit: 'kg', image: '37-potatoes.png', price: 15000, cost: 12000, stock: 50, reorder: 10 },
  { brand: null, name: 'Ginger (Luya)', category: 'Vegetables & Produce', unit: 'kg', image: '38-ginger-luya.png', price: 20000, cost: 16000, stock: 50, reorder: 10 },
  { brand: null, name: 'Carrots', category: 'Vegetables & Produce', unit: 'kg', image: '39-carrots.png', price: 13000, cost: 10400, stock: 50, reorder: 10 },
  { brand: null, name: 'Cabbage', category: 'Vegetables & Produce', unit: 'kg', image: '40-cabbage.png', price: 10000, cost: 8000, stock: 50, reorder: 10 },
  { brand: null, name: 'Pechay (Bok Choy Type)', category: 'Vegetables & Produce', unit: 'kg', image: '41-pechay-bok-choy.png', price: 11000, cost: 8800, stock: 50, reorder: 10 },
  { brand: null, name: 'Green Onions', category: 'Vegetables & Produce', unit: 'kg', image: '42-green-onions.png', price: 15000, cost: 12000, stock: 50, reorder: 10 },
  { brand: null, name: 'String Beans (Sitaw)', category: 'Vegetables & Produce', unit: 'kg', image: '43-string-beans-sitaw.png', price: 11000, cost: 8800, stock: 50, reorder: 10 },
  { brand: null, name: 'Eggplant (Talong)', category: 'Vegetables & Produce', unit: 'kg', image: '44-eggplant-talong.png', price: 10000, cost: 8000, stock: 50, reorder: 10 },
  { brand: null, name: 'Bitter Gourd (Ampalaya)', category: 'Vegetables & Produce', unit: 'kg', image: '45-bitter-gourd-ampalaya.png', price: 12000, cost: 9600, stock: 50, reorder: 10 },
  { brand: null, name: 'Cucumber', category: 'Vegetables & Produce', unit: 'kg', image: '46-cucumber.png', price: 9000, cost: 7200, stock: 50, reorder: 10 },
  { brand: null, name: 'White Radish (Labanos)', category: 'Vegetables & Produce', unit: 'kg', image: '47-white-radish-labanos.png', price: 9000, cost: 7200, stock: 50, reorder: 10 },
  { brand: null, name: 'Chayote (Sayote)', category: 'Vegetables & Produce', unit: 'kg', image: '48-chayote-sayote.png', price: 7000, cost: 5600, stock: 50, reorder: 10 },
  { brand: null, name: 'Green Finger Chili (Siling Haba)', category: 'Vegetables & Produce', unit: 'kg', image: '49-green-finger-chili.png', price: 16000, cost: 12800, stock: 50, reorder: 10 },
  { brand: null, name: 'Red Chili (Siling Labuyo)', category: 'Vegetables & Produce', unit: 'kg', image: '50-red-chili-labuyo.png', price: 45000, cost: 36000, stock: 50, reorder: 10 },
  { brand: null, name: 'Calamansi (Basket)', category: 'Vegetables & Produce', unit: 'basket', image: '51-calamansi-basket.png', price: 60000, cost: 48000, stock: 50, reorder: 10 },
  { brand: null, name: 'Bananas (New Yorker Carton)', category: 'Vegetables & Produce', unit: 'carton', image: '52-bananas-new-yorker-carton.png', price: 95000, cost: 76000, stock: 50, reorder: 10 },
  { brand: null, name: 'Lettuce (Bagged)', category: 'Vegetables & Produce', unit: 'bag', image: '53-lettuce-bagged.png', price: 12000, cost: 9600, stock: 50, reorder: 10 },
  // Eggs, sold by the standard 30-pc tray (flat). DA/PSA medium eggs were
  // ₱8.34-9.24/pc in 2026, i.e. roughly ₱250-277 per tray of 30.
  { brand: null, name: 'Eggs (Tray)', category: 'Eggs', unit: 'tray', image: '54-eggs-tray.png', price: 26000, cost: 20800, stock: 50, reorder: 10 },
  // Grains, beans & dry goods (bulk). Sago/macaroni/mani pula prices are the
  // stall's tag prices; the rest follow DA palengke monitoring (monggo
  // ₱116.87/kg national avg, Dec 2026). The last three are unidentified in
  // the source photo and seeded generically - rename/reprice once known.
  { brand: null, name: 'Sago Pearls (Plain, Small)', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '55-sago-pearls-small.png', price: 12000, cost: 9600, stock: 50, reorder: 10 },
  { brand: null, name: 'Sago Pearls (Plain, Large)', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '56-sago-pearls-large.png', price: 12000, cost: 9600, stock: 50, reorder: 10 },
  { brand: null, name: 'Sago Pearls (Colored)', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '57-sago-pearls-colored.png', price: 12000, cost: 9600, stock: 50, reorder: 10 },
  { brand: null, name: 'Sago Dagko', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '58-sago-dagko.png', price: 12000, cost: 9600, stock: 50, reorder: 10 },
  { brand: null, name: 'Macaroni Salad', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '59-macaroni-salad.png', price: 10000, cost: 8000, stock: 50, reorder: 10 },
  { brand: null, name: 'Mani Pula (Peanuts)', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '60-mani-pula.png', price: 11500, cost: 9200, stock: 50, reorder: 10 },
  { brand: null, name: 'Popcorn Kernels', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '61-popcorn-kernels.png', price: 9000, cost: 7200, stock: 50, reorder: 10 },
  { brand: null, name: 'Mung Beans (Monggo)', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '62-mung-beans-monggo.png', price: 12000, cost: 9600, stock: 50, reorder: 10 },
  { brand: null, name: 'White Beans', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '63-white-beans.png', price: 9000, cost: 7200, stock: 50, reorder: 10 },
  { brand: null, name: 'Dried Chilies (Red, Bagged)', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '64-dried-chilies-red.png', price: 45000, cost: 36000, stock: 50, reorder: 10 },
  { brand: null, name: 'Dried Noodles (Yellow Bundles)', category: 'Grains, Beans & Dry Goods', unit: 'kg', image: '65-dried-noodles-yellow.png', price: 12000, cost: 9600, stock: 50, reorder: 10 },
  { brand: null, name: 'Dried Goods (Dark Bag)', category: 'Grains, Beans & Dry Goods', unit: 'bag', image: '66-dried-goods-dark-bag.png', price: 18000, cost: 14400, stock: 50, reorder: 10 },
  { brand: null, name: 'White Powder (Bag)', category: 'Grains, Beans & Dry Goods', unit: 'bag', image: '67-white-powder-bag.png', price: 15000, cost: 12000, stock: 50, reorder: 10 },
  { brand: null, name: 'Dry Goods (Burlap Sack)', category: 'Grains, Beans & Dry Goods', unit: 'sack', image: '68-dry-goods-burlap-sack.png', price: 45000, cost: 36000, stock: 50, reorder: 10 },
  // Canned goods, priced per can. RAM Pork & Beans 390 g was ₱61/can in a
  // 2026 Puregold price notice; Hunt's generic follows its 230 g Pork &
  // Beans at about ₱41; assorted is a generic placeholder per can.
  { brand: 'RAM', name: 'Pork & Beans', category: 'Canned Goods', unit: 'pc', image: '69-ram-pork-and-beans.png', price: 6100, cost: 4880, stock: 50, reorder: 10 },
  { brand: "Hunt's", name: 'Canned Goods', category: 'Canned Goods', unit: 'pc', image: '70-hunts-canned-goods.png', price: 4000, cost: 3200, stock: 50, reorder: 10 },
  { brand: null, name: 'Assorted Canned Goods', category: 'Canned Goods', unit: 'pc', image: '71-assorted-canned-goods.png', price: 4500, cost: 3600, stock: 50, reorder: 10 },
  // Coffee, tea & beverages: only the lines not already in the original 32
  // pack catalogue (the other six stall lines duplicate #01-03/#05-08).
  // Gold packs reuse the #08 Creamy Latte pack photo and the blue milk
  // packs reuse #04 Bear Brand - no distinct freely-licensed photos of
  // those packs were found. Prices: creamy twin pack ~₱18, milk 33 g
  // sachet ₱12.65 retail, bottled water 500 ml ₱13-16.
  { brand: 'NESCAFE', name: 'Creamy (Gold Pack)', category: 'Coffee, Tea & Beverages', unit: 'pc', image: '72-nescafe-creamy-gold-pack.png', price: 1800, cost: 1440, stock: 50, reorder: 10 },
  { brand: null, name: 'Milk Sachets (Blue Pack)', category: 'Coffee, Tea & Beverages', unit: 'pc', image: '73-milk-sachets-blue-pack.png', price: 1300, cost: 1040, stock: 50, reorder: 10 },
  { brand: null, name: 'Bottled Water', category: 'Coffee, Tea & Beverages', unit: 'pc', image: '74-bottled-water.png', price: 1500, cost: 1200, stock: 50, reorder: 10 },
  // Seasonings & condiments: only lines with no counterpart in the
  // original 32 (Ginisa/Aji-Shio/Aji-no-moto/Umami/Knorr Cubes/Datu Puti
  // already seeded there). Sarsaya sachets reuse the #17 Sarsaya pouch
  // photo - no freely-licensed Sarsaya sachet photo was found.
  { brand: 'AJINOMOTO', name: 'Pork Savor', category: 'Seasonings & Condiments', unit: 'pc', image: '75-pork-savor.png', price: 800, cost: 640, stock: 50, reorder: 10 },
  { brand: null, name: 'Sarsaya Oyster Sauce (Sachets)', category: 'Seasonings & Condiments', unit: 'pc', image: '76-sarsaya-oyster-sauce-sachets.png', price: 600, cost: 480, stock: 50, reorder: 10 },
  { brand: null, name: 'Sarsaya Oyster Sauce (Larger Pack)', category: 'Seasonings & Condiments', unit: 'pc', image: '77-sarsaya-oyster-sauce-larger.png', price: 9500, cost: 7600, stock: 50, reorder: 10 },
  { brand: null, name: 'Yellow Seasoning Sachets', category: 'Seasonings & Condiments', unit: 'pc', image: '78-yellow-seasoning-sachets.png', price: 700, cost: 560, stock: 50, reorder: 10 },
  { brand: null, name: 'Umami Burst', category: 'Seasonings & Condiments', unit: 'pc', image: '79-umami-burst.png', price: 800, cost: 640, stock: 50, reorder: 10 },
  { brand: null, name: 'Tasty Seasoning Packs', category: 'Seasonings & Condiments', unit: 'pc', image: '80-tasty-seasoning-packs.png', price: 1500, cost: 1200, stock: 50, reorder: 10 },
  { brand: null, name: 'Cooking Oil (Bottled)', category: 'Seasonings & Condiments', unit: 'pc', image: '81-cooking-oil-bottled.png', price: 10000, cost: 8000, stock: 50, reorder: 10 },
  { brand: null, name: 'Chili Sauce (Bottled)', category: 'Seasonings & Condiments', unit: 'pc', image: '82-chili-sauce-bottled.png', price: 4500, cost: 3600, stock: 50, reorder: 10 },
  // Breading mixes: regular-size counterparts of the seeded party packs
  // (their photos are reused from #24/#25 - no freely-licensed photos of
  // the regular packs were found). Crispy Fry Garlic (#23) and the party
  // packs themselves are already seeded, so they are not duplicated here.
  { brand: 'AJINOMOTO', name: 'Crispy Fry (Original)', category: 'Breading Mixes', unit: 'pc', image: '83-crispy-fry-original.png', price: 2100, cost: 1680, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Crispy Fry (Spicy)', category: 'Breading Mixes', unit: 'pc', image: '84-crispy-fry-spicy.png', price: 2200, cost: 1760, stock: 50, reorder: 10 },
  { brand: null, name: 'i-Crispy Fry', category: 'Breading Mixes', unit: 'pc', image: '85-i-crispy-fry.png', price: 1500, cost: 1200, stock: 50, reorder: 10 },
  { brand: 'AJINOMOTO', name: 'Tasty Boy All Purpose Breading Mix (Spicy)', category: 'Breading Mixes', unit: 'pc', image: '86-tasty-boy-spicy.png', price: 2500, cost: 2000, stock: 50, reorder: 10 },
  // Snacks & sweets. The last four are unidentified in the source photo
  // and seeded generically from sari-sari store imagery.
  { brand: null, name: 'Marshmallows', category: 'Snacks & Sweets', unit: 'pack', image: '87-marshmallows.png', price: 5000, cost: 4000, stock: 50, reorder: 10 },
  { brand: null, name: 'Snack Packs (Green)', category: 'Snacks & Sweets', unit: 'pack', image: '88-snack-packs-green.png', price: 3500, cost: 2800, stock: 50, reorder: 10 },
  { brand: null, name: 'Hanging Snack Bags', category: 'Snacks & Sweets', unit: 'pc', image: '89-hanging-snack-bags.png', price: 1500, cost: 1200, stock: 50, reorder: 10 },
  { brand: null, name: 'Foil-Wrapped Dried Items', category: 'Snacks & Sweets', unit: 'pack', image: '90-foil-wrapped-dried-items.png', price: 2000, cost: 1600, stock: 50, reorder: 10 },
  { brand: null, name: 'Blue-Wrapped Packs', category: 'Snacks & Sweets', unit: 'pack', image: '91-blue-wrapped-packs.png', price: 2000, cost: 1600, stock: 50, reorder: 10 },
  // Non-food household/packaging supplies.
  { brand: null, name: 'Cling Wrap (Rolls)', category: 'Non-Food', unit: 'pc', image: '92-cling-wrap-rolls.png', price: 6500, cost: 5200, stock: 50, reorder: 10 },
  { brand: null, name: 'Paper Cups', category: 'Non-Food', unit: 'pack', image: '93-paper-cups.png', price: 7500, cost: 6000, stock: 50, reorder: 10 },
  { brand: null, name: 'Plastic Food Containers (with Lids)', category: 'Non-Food', unit: 'pack', image: '94-plastic-food-containers.png', price: 8500, cost: 6800, stock: 50, reorder: 10 },
  { brand: null, name: 'Plastic Bags (Assorted Colors)', category: 'Non-Food', unit: 'pack', image: '95-plastic-bags-assorted.png', price: 4000, cost: 3200, stock: 50, reorder: 10 },
  { brand: null, name: 'Kraft Paper Bags', category: 'Non-Food', unit: 'pack', image: '96-kraft-paper-bags.png', price: 5000, cost: 4000, stock: 50, reorder: 10 },
  { brand: null, name: 'Insecticide Spray Can', category: 'Non-Food', unit: 'pc', image: '97-insecticide-spray-can.png', price: 16500, cost: 13200, stock: 50, reorder: 10 },
  { brand: null, name: 'Electric Kettle', category: 'Non-Food', unit: 'pc', image: '98-electric-kettle.png', price: 55000, cost: 44000, stock: 50, reorder: 10 },
];

function upsertUser({ role, name, username, password }) {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) return existing.id;
  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (role, name, username, password_hash) VALUES (?, ?, ?, ?)')
    .run(role, name, username, hash);
  return info.lastInsertRowid;
}

const ownerId = upsertUser(OWNER);
const supplierId = upsertUser(SUPPLIER);

// Link supplier to owner if not already linked.
const link = db
  .prepare('SELECT id FROM store_suppliers WHERE owner_id = ? AND supplier_id = ?')
  .get(ownerId, supplierId);
if (!link) {
  db.prepare('INSERT INTO store_suppliers (owner_id, supplier_id) VALUES (?, ?)').run(ownerId, supplierId);
}

// Seed products (idempotent by owner + name). Existing catalogue rows from
// databases created before product photos or product-type categories existed
// get their image_url/category filled in without duplicating the product.
const imageUrl = (item) => `/media/products/${item.image}`;
const insertProduct = db.prepare(
  `INSERT INTO products
     (owner_id, product_code, name, category, unit, price, cost, stock_qty, reorder_level, image_url, is_active)
   VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
);
const updateImage = db.prepare('UPDATE products SET image_url = ? WHERE id = ?');
const updateCategory = db.prepare(
  `UPDATE products
   SET category = ?
   WHERE id = ? AND (category IS NULL OR category = ?)`
);
const existingByName = new Map(
  db
    .prepare('SELECT id, name, category, image_url FROM products WHERE owner_id = ?')
    .all(ownerId)
    .map((r) => [r.name, r])
);

let inserted = 0;
let skipped = 0;
let imagesBackfilled = 0;
let categoriesBackfilled = 0;
const run = db.transaction(() => {
  for (const item of CATALOGUE) {
    const name = item.brand ? `${item.brand} ${item.name}` : item.name;
    const existing = existingByName.get(name);
    if (existing) {
      if (!existing.image_url) {
        updateImage.run(imageUrl(item), existing.id);
        existing.image_url = imageUrl(item);
        imagesBackfilled++;
      }
      // Older seeds stored the brand (or null) as the category. Only replace
      // those legacy values so owner-edited categories are left untouched.
      const legacyCategory = item.brand || null;
      if ((existing.category ?? null) !== item.category) {
        const info = updateCategory.run(item.category, existing.id, legacyCategory);
        if (info.changes > 0) {
          existing.category = item.category;
          categoriesBackfilled++;
        }
      }
      skipped++;
      continue;
    }
    insertProduct.run(
      ownerId,
      name,
      item.category,
      item.unit || 'pc',
      item.price,
      item.cost,
      item.stock,
      item.reorder,
      imageUrl(item)
    );
    existingByName.set(name, {
      id: null,
      name,
      category: item.category,
      image_url: imageUrl(item),
    });
    inserted++;
  }
});
run();

console.log(`Seed complete.`);
console.log(`  Owner: ${OWNER.username} (id ${ownerId})`);
console.log(`  Supplier: ${SUPPLIER.username} (id ${supplierId})`);
console.log(`  Products inserted: ${inserted}, skipped: ${skipped}`);
console.log(`  Product images backfilled: ${imagesBackfilled}`);
console.log(`  Product categories backfilled: ${categoriesBackfilled}`);
console.log(`  Total products for owner: ${db.prepare('SELECT COUNT(*) AS c FROM products WHERE owner_id = ?').get(ownerId).c}`);