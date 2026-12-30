import { tupleToFood, type FoodItem, type FoodTuple } from '../types';

/**
 * Extended verified Indian FMCG & kirana packaged brands (per 100g / 100ml):
 * Dabur, Patanjali, MTR, ITC (Bingo!/Sunfeast/Aashirvaad/B Natural),
 * Nestle India, Britannia, Parle, Haldiram's, Amul, and MuscleBlaze.
 */
const MORE_BRAND_TUPLES: FoodTuple[] = [
  // Dabur
  ['dabur-honey', 'Dabur Honey', 'sweet', 'veg', 'packaged', 320, 0.2, 80.0, 0, 0, 79.5, 4, '1 tbsp', 21, 'Dabur'],
  ['dabur-chyawanprash', 'Dabur Chyawanprash', 'packaged', 'veg', 'packaged', 320, 1.0, 74.0, 2.0, 3.0, 58.0, 50, '1 tbsp', 12, 'Dabur'],
  ['dabur-real-orange', 'Real Fruit Power Orange Juice', 'drink', 'veg', 'packaged', 60, 0.4, 14.5, 0, 0.2, 12.6, 12, '1 glass', 200, 'Dabur'],
  ['dabur-real-mixed', 'Real Mixed Fruit Juice', 'drink', 'veg', 'packaged', 58, 0.3, 14.0, 0, 0.2, 12.5, 10, '1 glass', 200, 'Dabur'],
  ['dabur-real-guava', 'Real Guava Juice', 'drink', 'veg', 'packaged', 56, 0.3, 13.5, 0, 0.5, 11.8, 14, '1 glass', 200, 'Dabur'],

  // Patanjali
  ['patanjali-cow-ghee', 'Patanjali Cow Ghee', 'oil', 'veg', 'packaged', 897, 0, 0, 99.7, 0, 0, 0, '1 tsp', 5, 'Patanjali'],
  ['patanjali-atta-noodles', 'Patanjali Atta Noodles', 'tiffin', 'veg', 'packaged', 470, 10.2, 62.0, 19.4, 6.0, 4.5, 1340, '1 pack', 70, 'Patanjali'],
  ['patanjali-amla-juice', 'Patanjali Amla Juice', 'drink', 'veg', 'packaged', 24, 0.5, 5.4, 0, 0.8, 1.8, 8, '1 shot', 20, 'Patanjali'],
  ['patanjali-honey', 'Patanjali Honey', 'sweet', 'veg', 'packaged', 320, 0.3, 80.0, 0, 0, 79.0, 5, '1 tbsp', 21, 'Patanjali'],
  ['patanjali-oats', 'Patanjali Rolled Oats', 'tiffin', 'veg', 'packaged', 376, 12.2, 66.5, 7.1, 10.0, 1.1, 4, '1 bowl dry', 40, 'Patanjali'],

  // MTR
  ['mtr-dal-makhani', 'MTR Ready to Eat Dal Makhani', 'dal', 'veg', 'ready', 88, 3.1, 7.2, 5.2, 1.8, 1.0, 232, '1 pack', 300, 'MTR'],
  ['mtr-paneer-butter-masala', 'MTR Paneer Butter Masala', 'sabzi', 'veg', 'ready', 106, 3.5, 3.8, 8.5, 1.2, 1.4, 373, '1 pack', 300, 'MTR'],
  ['mtr-palak-paneer', 'MTR Palak Paneer', 'sabzi', 'veg', 'ready', 103, 3.1, 3.7, 8.5, 1.6, 0.8, 326, '1 pack', 300, 'MTR'],
  ['mtr-rajma-masala', 'MTR Rajma Masala', 'dal', 'veg', 'ready', 82, 4.7, 11.2, 2.1, 3.1, 0.8, 480, '1 pack', 300, 'MTR'],
  ['mtr-rava-idli-mix', 'MTR Rava Idli Mix (Dry)', 'tiffin', 'veg', 'packaged', 388, 8.5, 68.5, 8.5, 5.0, 1.5, 860, '1 serving dry', 50, 'MTR'],
  ['mtr-upma-mix', 'MTR Breakfast Upma Mix (Dry)', 'tiffin', 'veg', 'packaged', 412, 8.4, 66.0, 12.2, 3.5, 2.4, 820, '1 serving dry', 50, 'MTR'],
  ['mtr-gulab-jamun-mix', 'MTR Gulab Jamun Mix (Dry)', 'sweet', 'veg', 'packaged', 415, 11.2, 54.0, 17.0, 1.5, 14.0, 310, '1 serve dry', 35, 'MTR'],

  // ITC (Aashirvaad, Bingo!, Sunfeast, B Natural)
  ['itc-aashirvaad-chakki-atta', 'Aashirvaad Shudh Chakki Atta', 'bread', 'veg', 'raw', 364, 11.0, 74.0, 1.7, 11.0, 1.5, 5, '1 roti dry', 30, 'Aashirvaad'],
  ['itc-bingo-mad-angles', 'Bingo! Mad Angles Achaari Masti', 'snack', 'veg', 'packaged', 538, 5.8, 59.5, 31.5, 2.5, 6.0, 758, '1 small pack', 35, 'ITC Bingo!'],
  ['itc-bingo-tedhe-medhe', 'Bingo! Tedhe Medhe Masala', 'snack', 'veg', 'packaged', 545, 6.2, 56.0, 33.0, 2.2, 4.5, 810, '1 small pack', 36, 'ITC Bingo!'],
  ['itc-moms-magic-cashew', "Sunfeast Mom's Magic Cashew Almond", 'packaged', 'veg', 'packaged', 505, 7.1, 62.5, 24.0, 2.0, 29.0, 210, '2 cookies', 24, 'Sunfeast'],
  ['itc-farmlite-digestive', 'Sunfeast Farmlite Digestive', 'packaged', 'veg', 'packaged', 468, 8.6, 67.0, 18.2, 6.5, 14.0, 340, '2 biscuits', 25, 'Sunfeast'],
  ['itc-b-natural-mixed', 'B Natural Mixed Fruit Juice', 'drink', 'veg', 'packaged', 55, 0.3, 13.5, 0, 0.6, 11.5, 10, '1 glass', 200, 'B Natural'],

  // Nestle India
  ['nestle-kitkat', 'KitKat Chocolate Wafer', 'sweet', 'veg', 'packaged', 498, 6.4, 62.0, 24.8, 1.8, 42.0, 97, '1 4-finger', 37, 'Nestle'],
  ['nestle-munch', 'Munch Wafer Bar', 'sweet', 'veg', 'packaged', 483, 7.0, 63.0, 22.6, 1.5, 38.0, 150, '1 pack', 18, 'Nestle'],
  ['nestle-milkmaid', 'Milkmaid Condensed Milk', 'dairy', 'veg', 'packaged', 303, 8.5, 58.4, 3.9, 0, 58.4, 110, '1 tbsp', 20, 'Nestle'],
  ['nestle-maggi-atta', 'Maggi Nutri-Licious Masala Atta', 'tiffin', 'veg', 'packaged', 416, 10.6, 60.4, 14.6, 6.4, 3.2, 1080, '1 pack', 72, 'Nestle'],
  ['nestle-milo-powder', 'Milo Active-Go Malt Powder', 'drink', 'veg', 'packaged', 410, 11.0, 69.0, 10.0, 3.2, 34.0, 180, '2 tbsp', 20, 'Nestle'],

  // Britannia
  ['brit-nutrichoice-digestive', 'NutriChoice Digestive Biscuit', 'packaged', 'veg', 'packaged', 483, 9.3, 68.0, 20.8, 6.7, 12.7, 362, '2 biscuits', 24, 'Britannia'],
  ['brit-bourbon', 'Bourbon Chocolate Cream Biscuit', 'sweet', 'veg', 'packaged', 494, 5.0, 72.7, 20.3, 1.6, 38.3, 119, '2 biscuits', 24, 'Britannia'],
  ['brit-goodday-butter', 'Good Day Butter Cookies', 'packaged', 'veg', 'packaged', 500, 6.8, 69.1, 21.8, 1.5, 20.4, 241, '2 cookies', 18, 'Britannia'],
  ['brit-5050', 'Britannia 50-50 Sweet & Salty', 'snack', 'veg', 'packaged', 487, 7.0, 72.0, 19.0, 1.8, 19.4, 458, '4 biscuits', 20, 'Britannia'],
  ['brit-milk-bikis', 'Milk Bikis Biscuit', 'packaged', 'veg', 'packaged', 474, 7.6, 73.5, 16.5, 1.4, 25.0, 260, '3 biscuits', 24, 'Britannia'],
  ['brit-cheese-slices', 'Britannia Processed Cheese Slices', 'dairy', 'veg', 'packaged', 312, 16.5, 4.5, 25.2, 0, 2.0, 880, '1 slice', 20, 'Britannia'],
  ['brit-brown-bread', 'Britannia Whole Wheat Brown Bread', 'bread', 'veg', 'packaged', 256, 9.0, 49.5, 2.4, 5.2, 4.0, 420, '2 slices', 56, 'Britannia'],

  // Parle
  ['parle-monaco', 'Parle Monaco Classic Salted', 'snack', 'veg', 'packaged', 495, 7.7, 68.9, 21.0, 1.5, 7.7, 680, '5 biscuits', 22, 'Parle'],
  ['parle-krackjack', 'Parle Krackjack Sweet & Salty', 'snack', 'veg', 'packaged', 489, 6.8, 70.5, 19.9, 1.6, 19.6, 371, '4 biscuits', 22, 'Parle'],
  ['parle-hide-seek', 'Parle Hide & Seek Choco Chip', 'sweet', 'veg', 'packaged', 484, 6.1, 73.4, 19.0, 2.0, 32.2, 195, '3 biscuits', 24, 'Parle'],
  ['parle-2020-cashew', 'Parle 20-20 Cashew Butter', 'packaged', 'veg', 'packaged', 498, 6.5, 68.0, 22.0, 1.4, 22.5, 230, '2 cookies', 18, 'Parle'],

  // Haldiram's Packaged Snacks & Sweets
  ['hal-bikaneri-bhujia', "Haldiram's Bikaneri Bhujia", 'snack', 'veg', 'packaged', 579, 14.1, 39.0, 40.8, 5.4, 3.1, 754, '1 small katori', 30, "Haldiram's"],
  ['hal-khatta-meetha', "Haldiram's Khatta Meetha", 'snack', 'veg', 'packaged', 529, 11.2, 57.8, 28.1, 4.2, 10.8, 427, '1 small katori', 30, "Haldiram's"],
  ['hal-navratan-mix', "Haldiram's Navratan Mix", 'snack', 'veg', 'packaged', 519, 20.3, 43.0, 29.5, 5.8, 2.7, 798, '1 small katori', 30, "Haldiram's"],
  ['hal-soan-papdi', "Haldiram's Soan Papdi", 'sweet', 'veg', 'packaged', 475, 4.5, 67.0, 21.0, 1.2, 45.0, 10, '1 piece', 30, "Haldiram's"],
  ['hal-rasgulla-tin', "Haldiram's Rasgulla (Syrup)", 'sweet', 'veg', 'packaged', 220, 3.8, 49.0, 1.0, 0, 35.2, 15, '1 piece', 50, "Haldiram's"],
  ['hal-gulab-jamun-tin', "Haldiram's Gulab Jamun (Syrup)", 'sweet', 'veg', 'packaged', 314, 5.4, 54.0, 8.2, 0.4, 39.0, 15, '1 piece', 45, "Haldiram's"],
  ['hal-kaju-katli', "Haldiram's Kaju Katli", 'sweet', 'veg', 'packaged', 479, 9.3, 56.8, 23.9, 1.8, 44.4, 13, '1 piece', 20, "Haldiram's"],

  // Amul Extended
  ['amul-cheese-slices', 'Amul Processed Cheese Slices', 'dairy', 'veg', 'packaged', 311, 20.0, 1.5, 25.0, 0, 0.5, 920, '1 slice', 20, 'Amul'],
  ['amul-cheese-block', 'Amul Processed Cheese Block', 'dairy', 'veg', 'packaged', 311, 20.0, 1.5, 25.0, 0, 0.5, 900, '1 cube', 25, 'Amul'],
  ['amul-kool-kesar', 'Amul Kool Kesar Flavoured Milk', 'drink', 'veg', 'packaged', 78, 2.8, 12.2, 2.0, 0, 10.5, 48, '1 bottle', 200, 'Amul'],
  ['amul-cow-ghee', 'Amul Pure Cow Ghee', 'oil', 'veg', 'packaged', 897, 0, 0, 99.7, 0, 0, 0, '1 tsp', 5, 'Amul'],
  ['amul-dark-choc-55', 'Amul Dark Chocolate 55%', 'sweet', 'veg', 'packaged', 540, 6.2, 51.0, 34.0, 6.5, 42.0, 20, '1 row', 20, 'Amul'],
  ['amul-shrikhand-kesar', 'Amul Kesar Shrikhand', 'sweet', 'veg', 'packaged', 258, 5.2, 43.0, 7.2, 0, 39.0, 42, '1 bowl', 100, 'Amul'],

  // MuscleBlaze Extended
  ['mb-hp-oats-choc', 'MuscleBlaze High Protein Oats (Dark Choco)', 'protein', 'veg', 'packaged', 370, 22.5, 58.0, 8.0, 12.5, 13.0, 120, '1 bowl dry', 50, 'MuscleBlaze'],
  ['mb-hp-oats-plain', 'MuscleBlaze High Protein Oats (Unflavoured)', 'protein', 'veg', 'packaged', 368, 22.5, 59.0, 7.9, 12.5, 2.0, 45, '1 bowl dry', 50, 'MuscleBlaze'],
  ['mb-peanut-butter', 'MuscleBlaze Peanut Butter Creamy', 'nut', 'veg', 'packaged', 595, 26.5, 23.0, 46.0, 9.8, 10.5, 140, '2 tbsp', 32, 'MuscleBlaze'],
  ['mb-protein-bar-20g', 'MuscleBlaze Protein Bar (20g Choco)', 'protein', 'veg', 'packaged', 375, 28.6, 38.0, 12.5, 7.5, 8.0, 260, '1 bar', 70, 'MuscleBlaze'],
  ['mb-raw-whey', 'MuscleBlaze Raw Whey 80%', 'protein', 'veg', 'packaged', 392, 80.0, 6.0, 5.5, 0, 4.0, 180, '1 scoop', 30, 'MuscleBlaze'],
];

export const INDIAN_BRANDS_MORE: FoodItem[] = MORE_BRAND_TUPLES.map(tupleToFood);
