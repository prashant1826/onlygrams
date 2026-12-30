import { tupleToFood, type FoodItem, type FoodTuple } from '../types';

/**
 * Verified raw edible-portion reference values from the
 * Indian Food Composition Tables (IFCT 2017), ICMR-NIN Hyderabad.
 * All values canonical per 100g. Note: IFCT 2017 carbohydrate values report
 * available (digestible) carbohydrate, tracked separately from dietary fiber.
 */
const IFCT_TUPLES: FoodTuple[] = [
  // Cereals & Millets
  ['ifct-bajra', 'Bajra / Pearl Millet (IFCT Raw)', 'rice', 'veg', 'raw', 348, 11.0, 61.8, 5.4, 11.5, 0.8, 4, '100g dry', 100, 'IFCT 2017'],
  ['ifct-jowar', 'Jowar / Sorghum (IFCT Raw)', 'rice', 'veg', 'raw', 334, 10.0, 67.7, 1.7, 10.2, 0.9, 5, '100g dry', 100, 'IFCT 2017'],
  ['ifct-ragi', 'Ragi / Finger Millet (IFCT Raw)', 'rice', 'veg', 'raw', 321, 7.2, 66.8, 1.9, 11.2, 0.6, 5, '100g dry', 100, 'IFCT 2017'],
  ['ifct-foxtail-millet', 'Foxtail Millet / Kangni (IFCT Raw)', 'rice', 'veg', 'raw', 331, 12.3, 60.9, 4.3, 8.0, 0.5, 5, '100g dry', 100, 'IFCT 2017'],
  ['ifct-barnyard-millet', 'Barnyard Millet / Sanwa (IFCT Raw)', 'rice', 'veg', 'raw', 346, 10.1, 65.6, 3.9, 12.6, 0.5, 6, '100g dry', 100, 'IFCT 2017'],
  ['ifct-little-millet', 'Little Millet / Samai (IFCT Raw)', 'rice', 'veg', 'raw', 346, 10.1, 65.5, 3.9, 7.7, 0.4, 5, '100g dry', 100, 'IFCT 2017'],
  ['ifct-kodo-millet', 'Kodo Millet / Varagu (IFCT Raw)', 'rice', 'veg', 'raw', 332, 8.9, 66.2, 2.6, 6.4, 0.5, 5, '100g dry', 100, 'IFCT 2017'],
  ['ifct-proso-millet', 'Proso Millet / Panivaragu (IFCT Raw)', 'rice', 'veg', 'raw', 369, 12.5, 70.0, 4.3, 8.5, 0.5, 5, '100g dry', 100, 'IFCT 2017'],
  ['ifct-amaranth-seed', 'Amaranth Seed / Rajgira (IFCT Raw)', 'rice', 'veg', 'raw', 356, 13.3, 61.5, 5.6, 7.5, 1.2, 4, '50g dry', 50, 'IFCT 2017'],
  ['ifct-wheat-atta', 'Whole Wheat Atta (IFCT Raw)', 'bread', 'veg', 'raw', 320, 10.6, 64.2, 1.5, 11.4, 1.1, 2, '1 roti dry', 30, 'IFCT 2017'],
  ['ifct-rice-milled', 'Rice Raw Milled / White (IFCT)', 'rice', 'veg', 'raw', 356, 7.9, 78.2, 0.5, 2.8, 0.2, 2, '1 katori dry', 50, 'IFCT 2017'],

  // Pulses & Legumes (Dry Raw)
  ['ifct-toor-dal', 'Toor Dal / Red Gram Split (IFCT Dry)', 'dal', 'veg', 'raw', 331, 21.7, 55.2, 1.6, 9.1, 2.4, 15, '1 katori dry', 40, 'IFCT 2017'],
  ['ifct-moong-dal', 'Moong Dal Split (IFCT Dry)', 'dal', 'veg', 'raw', 326, 23.9, 52.6, 1.4, 9.4, 2.0, 14, '1 katori dry', 40, 'IFCT 2017'],
  ['ifct-masoor-dal', 'Masoor Dal Split (IFCT Dry)', 'dal', 'veg', 'raw', 322, 24.4, 52.5, 0.8, 10.4, 2.0, 11, '1 katori dry', 40, 'IFCT 2017'],
  ['ifct-urad-dal', 'Urad Dal Split (IFCT Dry)', 'dal', 'veg', 'raw', 324, 23.1, 51.0, 1.7, 11.9, 1.5, 18, '1 katori dry', 40, 'IFCT 2017'],
  ['ifct-chana-dal', 'Chana Dal Split (IFCT Dry)', 'dal', 'veg', 'raw', 329, 21.6, 46.7, 5.3, 15.2, 2.4, 20, '1 katori dry', 40, 'IFCT 2017'],
  ['ifct-rajma-brown', 'Rajma / Kidney Beans Brown (IFCT Dry)', 'dal', 'veg', 'raw', 298, 19.5, 50.8, 1.7, 16.6, 2.1, 14, '1 katori dry', 45, 'IFCT 2017'],
  ['ifct-kala-chana', 'Bengal Gram Whole / Kala Chana (IFCT Dry)', 'dal', 'veg', 'raw', 287, 18.8, 39.6, 5.1, 25.2, 2.6, 26, '1 katori dry', 45, 'IFCT 2017'],
  ['ifct-moong-whole', 'Green Gram Whole / Moong (IFCT Dry)', 'dal', 'veg', 'raw', 294, 22.5, 46.1, 1.1, 17.0, 2.2, 16, '1 katori dry', 45, 'IFCT 2017'],
  ['ifct-urad-whole', 'Black Gram Whole / Urad (IFCT Dry)', 'dal', 'veg', 'raw', 291, 22.0, 44.0, 1.6, 20.4, 1.8, 22, '1 katori dry', 45, 'IFCT 2017'],
  ['ifct-horse-gram', 'Horse Gram / Kulthi (IFCT Dry)', 'dal', 'veg', 'raw', 330, 21.7, 57.2, 0.6, 7.9, 1.9, 12, '1 katori dry', 45, 'IFCT 2017'],
  ['ifct-moth-bean', 'Moth Bean / Matki (IFCT Dry)', 'dal', 'veg', 'raw', 309, 19.8, 52.1, 1.8, 15.1, 1.9, 18, '1 katori dry', 45, 'IFCT 2017'],
  ['ifct-lobia-white', 'Lobia / White Cowpea (IFCT Dry)', 'dal', 'veg', 'raw', 321, 21.3, 53.8, 1.1, 11.7, 2.2, 15, '1 katori dry', 45, 'IFCT 2017'],
  ['ifct-soyabean', 'Soyabean Brown (IFCT Dry)', 'protein', 'veg', 'raw', 381, 35.6, 12.8, 19.8, 9.3, 4.5, 6, '50g dry', 50, 'IFCT 2017'],

  // Nuts, Oilseeds & Spices
  ['ifct-groundnut', 'Groundnut / Peanut Raw (IFCT)', 'nut', 'veg', 'raw', 520, 23.7, 17.3, 39.6, 10.4, 3.8, 18, '1 handful', 30, 'IFCT 2017'],
  ['ifct-almond', 'Almond / Badam (IFCT)', 'nut', 'veg', 'raw', 609, 18.4, 3.0, 58.5, 13.1, 3.0, 1, '10 almonds', 12, 'IFCT 2017'],
  ['ifct-cashew', 'Cashew Nut / Kaju (IFCT)', 'nut', 'veg', 'raw', 583, 18.8, 25.5, 45.2, 3.9, 5.2, 12, '10 cashews', 15, 'IFCT 2017'],
  ['ifct-walnut', 'Walnut / Akhrot (IFCT)', 'nut', 'veg', 'raw', 671, 14.9, 10.1, 64.3, 5.4, 2.5, 2, '4 halves', 14, 'IFCT 2017'],
  ['ifct-sesame-white', 'Sesame Seeds White / Til (IFCT)', 'nut', 'veg', 'raw', 520, 21.7, 10.8, 43.1, 17.0, 0.3, 11, '1 tbsp', 10, 'IFCT 2017'],
  ['ifct-flaxseed', 'Flaxseed / Alsi (IFCT)', 'nut', 'veg', 'raw', 444, 18.6, 11.0, 35.7, 26.2, 1.5, 30, '1 tbsp', 10, 'IFCT 2017'],
  ['ifct-turmeric', 'Turmeric Powder / Haldi (IFCT)', 'oil', 'veg', 'raw', 281, 7.7, 49.2, 5.0, 21.4, 3.2, 27, '1 tsp', 3, 'IFCT 2017'],
  ['ifct-cumin', 'Cumin Seeds / Jeera (IFCT)', 'oil', 'veg', 'raw', 304, 13.9, 22.6, 16.6, 30.4, 2.2, 168, '1 tsp', 3, 'IFCT 2017'],
  ['ifct-coriander-seed', 'Coriander Seeds / Dhaniya (IFCT)', 'oil', 'veg', 'raw', 269, 10.7, 13.0, 17.5, 44.8, 0.8, 35, '1 tsp', 3, 'IFCT 2017'],

  // Leafy & Common Vegetables (IFCT 2017 Raw Edible)
  ['ifct-palak', 'Palak / Spinach Raw (IFCT)', 'vegetable', 'veg', 'raw', 24, 2.0, 2.9, 0.4, 2.6, 0.4, 79, '100g raw', 100, 'IFCT 2017'],
  ['ifct-bhindi', 'Bhindi / Okra Raw (IFCT)', 'vegetable', 'veg', 'raw', 33, 1.9, 6.4, 0.2, 3.2, 1.5, 7, '100g raw', 100, 'IFCT 2017'],
];

export const IFCT_2017_FOODS: FoodItem[] = IFCT_TUPLES.map((t) => ({
  ...tupleToFood(t),
  source: 'ifct2017' as const,
  verified: true,
  mergedSources: ['IFCT 2017 (NIN Hyderabad)'],
}));
