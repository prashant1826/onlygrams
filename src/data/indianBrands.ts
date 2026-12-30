import { tupleToFood, type FoodItem, type FoodTuple } from '../types';

/**
 * Verified popular Indian branded packaged products (per 100g or 100ml).
 * Values are based on manufacturer nutrition labels and can be customized anytime in-app.
 */
const BRAND_TUPLES: FoodTuple[] = [
  // ── AMUL DAIRY & HIGH-PROTEIN RANGE ──────────────────────────────────────
  ['brd-amul-taaza', 'Amul Taaza Toned Milk', 'dairy', 'veg', 'packaged', 58, 3.0, 4.7, 3.0, 0, 4.7, 40, '1 glass', 250, 'Amul'],
  ['brd-amul-gold', 'Amul Gold Full Cream Milk', 'dairy', 'veg', 'packaged', 87, 3.2, 5.0, 6.0, 0, 5.0, 42, '1 glass', 250, 'Amul'],
  ['brd-amul-hp-milk', 'Amul High Protein Milk', 'dairy', 'veg', 'packaged', 90, 14.0, 8.0, 0.2, 0, 4.0, 55, '1 tetra pack', 250, 'Amul'],
  ['brd-amul-hp-lassi', 'Amul High Protein Lassi (Plain)', 'dairy', 'veg', 'packaged', 54, 7.5, 6.0, 0.9, 0, 0, 32, '1 pack', 200, 'Amul'],
  ['brd-amul-hp-buttermilk', 'Amul High Protein Buttermilk', 'dairy', 'veg', 'packaged', 54, 7.5, 4.0, 0.5, 0, 0, 210, '1 pack', 200, 'Amul'],
  ['brd-amul-masti-buttermilk', 'Amul Masti Spiced Buttermilk', 'dairy', 'veg', 'packaged', 23, 1.3, 2.5, 0.7, 0, 2.5, 30, '1 pack', 200, 'Amul'],
  ['brd-amul-masti-dahi', 'Amul Masti Dahi (Curd)', 'dairy', 'veg', 'packaged', 61, 3.5, 4.2, 3.1, 0, 4.2, 48, '1 katori', 150, 'Amul'],
  ['brd-amul-paneer', 'Amul Fresh Malai Paneer', 'dairy', 'veg', 'packaged', 312, 20.0, 4.0, 24.0, 0, 2.0, 24, '1 serving', 100, 'Amul'],
  ['brd-amul-butter', 'Amul Pasteurized Salted Butter', 'dairy', 'veg', 'packaged', 722, 0.5, 0, 80.0, 0, 0, 836, '1 tbsp', 14, 'Amul'],
  ['brd-epigamia-greek', 'Epigamia Natural Greek Yogurt', 'dairy', 'veg', 'packaged', 77, 8.0, 6.2, 2.2, 0, 2.9, 55, '1 cup', 90, 'Epigamia'],

  // ── BREAKFAST, ATTA & BATTERS ────────────────────────────────────────────
  ['brd-kelloggs-cornflakes', "Kellogg's Corn Flakes (Original)", 'packaged', 'veg', 'packaged', 378, 7.0, 84.0, 1.0, 3.0, 8.0, 440, '1 bowl', 30, "Kellogg's"],
  ['brd-kelloggs-chocos', "Kellogg's Chocos", 'packaged', 'veg', 'packaged', 373, 9.0, 81.0, 3.0, 7.0, 27.5, 250, '1 bowl', 30, "Kellogg's"],
  ['brd-quaker-oats', 'Quaker Rolled Oats', 'tiffin', 'veg', 'packaged', 407, 11.8, 68.5, 9.5, 10.0, 1.8, 10, '1 serving', 40, 'Quaker'],
  ['brd-saffola-masala-oats', 'Saffola Classic Masala Oats', 'packaged', 'veg', 'packaged', 366, 8.7, 71.0, 7.6, 9.0, 3.5, 960, '1 serve dry', 38, 'Saffola'],
  ['brd-aashirvaad-multigrain', 'Aashirvaad Multigrain Atta', 'bread', 'veg', 'raw', 338, 14.2, 70.0, 2.6, 13.0, 4.8, 18, '100g raw', 100, 'Aashirvaad'],
  ['brd-id-batter', 'iD Fresh Idli & Dosa Batter', 'tiffin', 'veg', 'packaged', 139, 1.8, 27.8, 1.6, 1.9, 0.5, 150, '100g batter', 100, 'iD Fresh'],
  ['brd-id-protein-batter', 'iD Fresh Protein-Rich Batter', 'tiffin', 'veg', 'packaged', 177, 15.2, 28.4, 0.3, 3.2, 0.8, 190, '100g batter', 100, 'iD Fresh'],

  // ── NOODLES, BISCUITS, CHIPS & NAMKEEN ───────────────────────────────────
  ['brd-maggi-masala', 'Maggi 2-Minute Masala Noodles', 'packaged', 'veg', 'packaged', 384, 8.2, 59.6, 12.5, 3.2, 2.4, 1180, '1 pack dry', 70, 'Nestlé Maggi'],
  ['brd-yippee-magic', 'Sunfeast YiPPee! Magic Masala', 'packaged', 'veg', 'packaged', 459, 9.0, 62.6, 20.1, 3.0, 3.0, 1247, '1 pack dry', 60, 'Sunfeast'],
  ['brd-parle-g', 'Parle-G Glucose Biscuits', 'packaged', 'veg', 'packaged', 457, 6.8, 77.3, 13.0, 1.8, 25.0, 360, '4 biscuits', 26, 'Parle'],
  ['brd-britannia-marie', 'Britannia Marie Gold', 'packaged', 'veg', 'packaged', 443, 7.9, 79.5, 10.6, 2.2, 21.2, 430, '4 biscuits', 24, 'Britannia'],
  ['brd-britannia-goodday', 'Britannia Good Day (Cashew/Butter)', 'packaged', 'veg', 'packaged', 506, 6.7, 68.2, 22.6, 2.1, 21.1, 380, '3 biscuits', 30, 'Britannia'],
  ['brd-oreo-vanilla', 'Cadbury Oreo Vanilla Creme', 'packaged', 'veg', 'packaged', 482, 5.3, 71.2, 19.7, 1.5, 36.5, 420, '3 biscuits', 29, 'Cadbury Oreo'],
  ['brd-dark-fantasy', 'Sunfeast Dark Fantasy Choco Fills', 'packaged', 'veg', 'packaged', 507, 7.3, 61.1, 27.3, 2.2, 35.7, 182, '2 cookies', 25, 'Sunfeast'],
  ['brd-cadbury-dairymilk', 'Cadbury Dairy Milk Chocolate', 'packaged', 'veg', 'packaged', 532, 7.5, 58.0, 30.5, 1.0, 56.0, 83, '1 small bar', 24, 'Cadbury'],
  ['brd-cadbury-bournvita', 'Cadbury Bournvita Drink Mix', 'packaged', 'veg', 'packaged', 381, 7.0, 86.0, 1.8, 3.5, 46.0, 175, '2 tbsp', 20, 'Cadbury'],
  ['brd-haldiram-aloo-bhujia', "Haldiram's Aloo Bhujia", 'packaged', 'veg', 'packaged', 588, 13.6, 41.2, 40.5, 4.8, 2.2, 860, '1 small bowl', 30, "Haldiram's"],
  ['brd-haldiram-moong-dal', "Haldiram's Moong Dal", 'packaged', 'veg', 'packaged', 462, 20.2, 51.9, 19.2, 6.5, 1.0, 740, '1 small bowl', 30, "Haldiram's"],
  ['brd-lays-salted', "Lay's Classic Salted Chips", 'packaged', 'veg', 'packaged', 548, 7.0, 52.6, 35.5, 4.2, 0.8, 560, '1 small pack', 28, "Lay's"],
  ['brd-lays-magic-masala', "Lay's India's Magic Masala", 'packaged', 'veg', 'packaged', 544, 7.0, 53.0, 34.8, 4.4, 2.6, 750, '1 small pack', 28, "Lay's"],
  ['brd-kurkure-masala', 'Kurkure Masala Munch', 'packaged', 'veg', 'packaged', 556, 6.4, 56.8, 33.7, 3.2, 1.7, 810, '1 small pack', 30, 'Kurkure'],

  // ── PROTEIN SUPPLEMENTS, BARS & PEANUT BUTTERS ───────────────────────────
  ['brd-mb-biozyme', 'MuscleBlaze Biozyme Performance/Gold Whey', 'protein', 'veg', 'packaged', 400, 75.0, 16.5, 3.8, 1.0, 1.8, 220, '1 scoop', 36, 'MuscleBlaze'],
  ['brd-on-gold-whey', 'ON Gold Standard 100% Whey', 'protein', 'veg', 'packaged', 395, 78.9, 9.9, 4.9, 0.8, 3.3, 190, '1 scoop', 31, 'Optimum Nutrition'],
  ['brd-avvatar-whey', 'Avvatar Whey Protein', 'protein', 'veg', 'packaged', 388, 78.5, 8.0, 5.1, 0.6, 2.5, 210, '1 scoop', 35, 'Avvatar'],
  ['brd-pintola-pb', 'Pintola All Natural Peanut Butter', 'nut', 'veg', 'packaged', 639, 30.0, 18.0, 49.0, 9.0, 3.0, 12, '2 tbsp', 32, 'Pintola'],
  ['brd-myfitness-pb', 'MyFitness Natural Unsweetened Peanut Butter', 'nut', 'veg', 'packaged', 632, 31.0, 18.0, 48.5, 7.5, 3.0, 15, '2 tbsp', 32, 'MyFitness'],
  ['brd-yogabar-pb', 'Yogabar 100% Unsweetened Peanut Butter', 'nut', 'veg', 'packaged', 625, 28.0, 14.5, 50.5, 8.0, 4.0, 10, '2 tbsp', 32, 'Yogabar'],
  ['brd-ritebite-bar', 'RiteBite Max Protein Daily Bar', 'packaged', 'veg', 'packaged', 356, 20.0, 46.0, 9.6, 10.0, 8.0, 310, '1 bar', 50, 'RiteBite'],
  ['brd-twt-bar', 'The Whole Truth Protein Bar (Double Cocoa)', 'packaged', 'veg', 'packaged', 392, 25.0, 36.0, 16.5, 6.0, 20.0, 85, '1 bar', 52, 'The Whole Truth'],
];

export const INDIAN_BRANDS: FoodItem[] = BRAND_TUPLES.map(tupleToFood);
