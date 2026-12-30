import { tupleToFood, type FoodItem, type FoodTuple } from '../types';

/**
 * Verified popular restaurant & QSR chain menu items in India.
 * Values normalized per 100g; defaultServingGrams matches 1 standard menu item/slice/portion.
 */
const CHAIN_TUPLES: FoodTuple[] = [
  // McDonald's India
  ['mcd-mcaloo-tikki', 'McAloo Tikki Burger', 'restaurant', 'veg', 'ready', 233, 5.8, 34.4, 7.7, 2.7, 4.1, 374, '1 burger', 146, "McDonald's India"],
  ['mcd-mcveggie', 'McVeggie Burger', 'restaurant', 'veg', 'ready', 239, 6.1, 33.6, 8.2, 2.5, 4.5, 460, '1 burger', 168, "McDonald's India"],
  ['mcd-mcchicken', 'McChicken Burger', 'restaurant', 'non-veg', 'ready', 232, 9.1, 27.7, 9.1, 1.4, 3.6, 443, '1 burger', 173, "McDonald's India"],
  ['mcd-maharaja-chicken', 'Chicken Maharaja Mac', 'restaurant', 'non-veg', 'ready', 233, 11.5, 18.7, 12.4, 1.9, 4.2, 627, '1 burger', 296, "McDonald's India"],
  ['mcd-maharaja-veg', 'Veg Maharaja Mac', 'restaurant', 'veg', 'ready', 272, 7.9, 30.7, 12.4, 2.4, 4.8, 500, '1 burger', 306, "McDonald's India"],
  ['mcd-filet-o-fish', 'Filet-O-Fish Burger', 'restaurant', 'non-veg', 'ready', 254, 11.3, 29.3, 10.4, 1.2, 3.7, 430, '1 burger', 136, "McDonald's India"],
  ['mcd-masala-mcegg', 'Masala McEgg Burger', 'restaurant', 'egg', 'ready', 228, 9.2, 22.8, 11.1, 1.5, 3.2, 465, '1 burger', 127, "McDonald's India"],
  ['mcd-pizza-mcpuff', 'Pizza McPuff', 'restaurant', 'veg', 'ready', 259, 5.5, 27.6, 14.0, 2.1, 2.9, 540, '1 puff', 87, "McDonald's India"],
  ['mcd-fries-med', 'French Fries (Medium)', 'restaurant', 'veg', 'ready', 264, 4.7, 27.3, 14.1, 2.6, 0.4, 240, '1 medium', 110, "McDonald's India"],
  ['mcd-mcflurry-oreo', 'McFlurry Oreo (Regular)', 'restaurant', 'veg', 'ready', 175, 4.0, 26.8, 5.8, 0.6, 20.5, 95, '1 cup', 142, "McDonald's India"],
  ['mcd-mcspicy-paneer', 'McSpicy Paneer Burger', 'restaurant', 'veg', 'ready', 328, 10.2, 26.3, 19.8, 2.0, 3.8, 540, '1 burger', 199, "McDonald's India"],
  ['mcd-mcspicy-chicken', 'McSpicy Chicken Burger', 'restaurant', 'non-veg', 'ready', 238, 12.1, 23.0, 10.8, 1.6, 3.4, 540, '1 burger', 186, "McDonald's India"],

  // KFC India
  ['kfc-classic-zinger', 'Classic Zinger Burger', 'restaurant', 'non-veg', 'ready', 272, 12.0, 28.0, 12.9, 1.5, 3.8, 560, '1 burger', 225, 'KFC India'],
  ['kfc-tandoori-zinger', 'Tandoori Zinger Burger', 'restaurant', 'non-veg', 'ready', 266, 11.4, 26.5, 12.7, 1.6, 4.1, 590, '1 burger', 235, 'KFC India'],
  ['kfc-veg-zinger', 'Veg Zinger Burger', 'restaurant', 'veg', 'ready', 252, 6.4, 30.2, 11.8, 2.5, 4.0, 510, '1 burger', 195, 'KFC India'],
  ['kfc-hot-crispy', 'Hot & Crispy Chicken', 'restaurant', 'non-veg', 'ready', 291, 17.3, 14.5, 18.2, 0.9, 0.5, 620, '1 piece', 110, 'KFC India'],
  ['kfc-hot-wings', 'Hot Wings', 'restaurant', 'non-veg', 'ready', 356, 16.2, 22.9, 22.9, 0.5, 0.5, 690, '3 pcs', 105, 'KFC India'],
  ['kfc-popcorn-reg', 'Popcorn Chicken', 'restaurant', 'non-veg', 'ready', 340, 18.9, 23.3, 20.0, 1.5, 0.6, 780, '1 regular', 90, 'KFC India'],
  ['kfc-chicken-strips', 'Peri Peri Chicken Strips', 'restaurant', 'non-veg', 'ready', 265, 20.0, 17.0, 13.0, 1.0, 0.8, 650, '3 pcs', 120, 'KFC India'],
  ['kfc-rice-bowl-chicken', 'Chicken Rice Bowlz', 'restaurant', 'non-veg', 'ready', 175, 8.8, 21.0, 6.2, 1.2, 1.6, 410, '1 bowl', 310, 'KFC India'],

  // Domino's India
  ['dom-margherita-reg', 'Margherita Pizza (Hand Tossed)', 'restaurant', 'veg', 'ready', 246, 8.5, 34.5, 8.2, 1.8, 3.0, 480, '1 regular slice', 70, "Domino's India"],
  ['dom-farmhouse-med', 'Farmhouse Pizza (Hand Tossed)', 'restaurant', 'veg', 'ready', 228, 7.8, 29.0, 8.9, 2.2, 3.2, 460, '1 medium slice', 85, "Domino's India"],
  ['dom-peppy-paneer', 'Peppy Paneer Pizza (Hand Tossed)', 'restaurant', 'veg', 'ready', 252, 9.6, 27.5, 11.4, 2.0, 3.1, 490, '1 medium slice', 88, "Domino's India"],
  ['dom-chicken-dominator', 'Chicken Dominator Pizza', 'restaurant', 'non-veg', 'ready', 268, 13.0, 26.2, 12.1, 1.6, 2.8, 560, '1 medium slice', 95, "Domino's India"],
  ['dom-garlic-bread', 'Garlic Breadsticks', 'restaurant', 'veg', 'ready', 286, 8.0, 38.5, 11.0, 2.1, 2.5, 470, '1 stick', 29, "Domino's India"],
  ['dom-stuffed-garlic', 'Stuffed Garlic Bread', 'restaurant', 'veg', 'ready', 295, 9.2, 34.0, 13.5, 2.0, 3.2, 520, '2 pcs', 120, "Domino's India"],
  ['dom-choco-lava', 'Choco Lava Cake', 'restaurant', 'veg', 'ready', 385, 7.1, 55.3, 15.3, 2.0, 31.8, 210, '1 cake', 85, "Domino's India"],
  ['dom-zingy-parcel-veg', 'Zingy Parcel (Veg)', 'restaurant', 'veg', 'ready', 278, 8.5, 34.0, 12.0, 2.2, 3.5, 495, '1 parcel', 95, "Domino's India"],

  // Haldiram's Restaurant Menu
  ['hal-rest-chole-bhature', 'Chole Bhature (Haldiram Style)', 'restaurant', 'veg', 'ready', 265, 6.8, 35.2, 10.7, 3.6, 2.8, 430, '1 plate', 320, "Haldiram's"],
  ['hal-rest-raj-kachori', 'Raj Kachori', 'restaurant', 'veg', 'ready', 218, 5.4, 31.8, 7.6, 3.8, 6.2, 380, '1 plate', 250, "Haldiram's"],
  ['hal-rest-pav-bhaji', 'Pav Bhaji (with Butter)', 'restaurant', 'veg', 'ready', 198, 4.5, 26.5, 8.2, 3.2, 3.4, 420, '1 plate', 310, "Haldiram's"],
  ['hal-rest-masala-dosa', 'Masala Dosa (Restaurant)', 'restaurant', 'veg', 'ready', 184, 4.1, 27.6, 6.3, 2.4, 1.5, 360, '1 dosa', 210, "Haldiram's"],
  ['hal-rest-aloo-tikki-chaat', 'Aloo Tikki Chaat', 'restaurant', 'veg', 'ready', 192, 4.2, 26.8, 7.5, 2.9, 5.4, 395, '1 plate', 220, "Haldiram's"],
  ['hal-rest-special-lassi', 'Sweet Punjabi Lassi', 'restaurant', 'veg', 'ready', 98, 3.2, 14.5, 3.0, 0, 11.8, 42, '1 glass', 300, "Haldiram's"],
  ['hal-rest-veg-thali', 'Veg Thali (Mixed Plate avg)', 'restaurant', 'veg', 'ready', 162, 5.1, 22.8, 5.5, 3.1, 2.2, 340, '1 thali', 550, "Haldiram's"],
  ['hal-rest-chana-masala', 'Chana Masala Bowl', 'restaurant', 'veg', 'ready', 142, 6.2, 19.5, 4.3, 4.6, 2.5, 390, '1 bowl', 250, "Haldiram's"],
];

export const INDIAN_CHAINS: FoodItem[] = CHAIN_TUPLES.map(tupleToFood);
