import { tupleToFood, type FoodItem, type FoodTuple } from '../types';

/**
 * Indian street food, mithai, namkeen, and regional home-cooked & tiffin staples.
 * All values canonical per 100g.
 */
const STREET_MITHAI_REGIONAL_TUPLES: FoodTuple[] = [
  // Street Food & Chaats
  ['sf-pani-puri', 'Pani Puri / Golgappe (with Aloo & Water)', 'snack', 'veg', 'ready', 168, 3.6, 26.8, 5.2, 2.4, 2.8, 460, '6 pcs', 150],
  ['sf-dahi-puri', 'Dahi Puri / Dahi Batata Puri', 'snack', 'veg', 'ready', 194, 5.2, 28.4, 6.5, 2.2, 7.2, 410, '1 plate (6 pcs)', 180],
  ['sf-sev-puri', 'Sev Puri', 'snack', 'veg', 'ready', 248, 5.4, 34.0, 9.8, 2.8, 4.6, 480, '1 plate (6 pcs)', 160],
  ['sf-bhel-puri', 'Bhel Puri', 'snack', 'veg', 'ready', 198, 4.8, 32.0, 5.8, 3.2, 4.2, 440, '1 plate', 150],
  ['sf-vada-pav', 'Vada Pav (Mumbai Style)', 'snack', 'veg', 'ready', 252, 5.8, 35.6, 9.6, 2.6, 2.4, 490, '1 vada pav', 120],
  ['sf-dabeli', 'Kutchi Dabeli', 'snack', 'veg', 'ready', 246, 5.4, 34.8, 9.4, 2.8, 5.8, 470, '1 dabeli', 125],
  ['sf-kachori-dal', 'Dal Kachori', 'snack', 'veg', 'ready', 368, 8.2, 41.0, 19.0, 3.4, 2.0, 520, '1 kachori', 75],
  ['sf-mirchi-vada', 'Mirchi Vada / Mirchi Bhajiya', 'snack', 'veg', 'ready', 265, 5.6, 27.5, 14.8, 3.2, 2.4, 460, '1 piece', 85],
  ['sf-bread-pakora', 'Bread Pakora (Stuffed Aloo)', 'snack', 'veg', 'ready', 274, 6.4, 29.8, 14.5, 2.4, 1.8, 485, '1 piece', 110],
  ['sf-ragda-pattice', 'Ragda Pattice', 'snack', 'veg', 'ready', 165, 5.0, 23.2, 5.8, 3.6, 2.8, 390, '1 plate', 250],
  ['sf-papdi-chaat', 'Dahi Papdi Chaat', 'snack', 'veg', 'ready', 210, 5.6, 29.5, 7.6, 2.4, 6.8, 420, '1 plate', 200],
  ['sf-momos-veg-steam', 'Veg Momos (Steamed)', 'snack', 'veg', 'cooked', 152, 4.8, 25.0, 3.5, 2.2, 1.8, 390, '6 pcs', 150],
  ['sf-momos-chicken-steam', 'Chicken Momos (Steamed)', 'snack', 'non-veg', 'cooked', 176, 11.5, 21.5, 4.8, 1.2, 1.5, 420, '6 pcs', 150],
  ['sf-momos-veg-fried', 'Veg Momos (Fried)', 'snack', 'veg', 'cooked', 248, 5.0, 28.0, 12.8, 2.4, 1.9, 430, '6 pcs', 160],
  ['sf-kathi-roll-paneer', 'Paneer Kathi Roll', 'snack', 'veg', 'ready', 238, 8.8, 26.5, 10.6, 2.0, 2.2, 470, '1 roll', 200],
  ['sf-kathi-roll-egg', 'Double Egg Kathi Roll', 'snack', 'egg', 'ready', 242, 10.2, 26.0, 10.8, 1.8, 2.0, 480, '1 roll', 190],
  ['sf-kathi-roll-chicken', 'Chicken Tikka Kathi Roll', 'snack', 'non-veg', 'ready', 228, 13.5, 23.0, 9.0, 1.8, 2.2, 510, '1 roll', 210],
  ['sf-chicken-shawarma', 'Chicken Shawarma Roll', 'snack', 'non-veg', 'ready', 224, 12.8, 22.0, 9.4, 1.5, 2.0, 520, '1 roll', 220],
  ['sf-bun-maska', 'Bun Maska (Irani Cafe Style)', 'snack', 'veg', 'ready', 322, 6.8, 41.5, 14.2, 1.8, 6.5, 390, '1 bun', 95],

  // Mithai (Indian Sweets)
  ['mit-rasmalai', 'Rasmalai', 'sweet', 'veg', 'ready', 198, 5.8, 25.0, 8.2, 0, 21.5, 42, '2 pcs', 120],
  ['mit-jalebi', 'Jalebi (Syrup)', 'sweet', 'veg', 'ready', 385, 3.0, 68.5, 11.2, 0.4, 48.0, 25, '2 coils', 60],
  ['mit-imarti', 'Imarti (Urad Dal Jalebi)', 'sweet', 'veg', 'ready', 392, 4.8, 64.0, 12.8, 0.8, 45.0, 28, '1 piece', 45],
  ['mit-motichoor-ladoo', 'Motichoor Ladoo', 'sweet', 'veg', 'ready', 382, 5.4, 57.5, 14.5, 1.2, 38.0, 18, '1 ladoo', 45],
  ['mit-besan-ladoo', 'Besan Ladoo', 'sweet', 'veg', 'ready', 472, 8.6, 52.0, 25.5, 3.2, 34.0, 15, '1 ladoo', 40],
  ['mit-kalakand', 'Kalakand / Milk Cake', 'sweet', 'veg', 'ready', 342, 8.5, 42.0, 15.6, 0, 34.0, 65, '1 piece', 40],
  ['mit-mysore-pak', 'Mysore Pak (Ghee)', 'sweet', 'veg', 'ready', 498, 5.2, 54.0, 29.0, 1.8, 38.0, 20, '1 piece', 35],
  ['mit-peda', 'Mathura / Malai Peda', 'sweet', 'veg', 'ready', 368, 9.2, 52.0, 13.8, 0, 42.0, 72, '1 peda', 25],
  ['mit-gajar-halwa', 'Gajar ka Halwa (Ghee)', 'sweet', 'veg', 'cooked', 248, 4.2, 34.0, 10.6, 2.2, 26.5, 45, '1 katori', 120],
  ['mit-moong-dal-halwa', 'Moong Dal Halwa', 'sweet', 'veg', 'cooked', 342, 6.4, 38.5, 18.2, 2.4, 26.0, 32, '1 katori', 100],
  ['mit-rice-kheer', 'Rice Kheer / Payasam', 'sweet', 'veg', 'cooked', 142, 3.8, 22.8, 4.0, 0.3, 15.5, 38, '1 katori', 150],
  ['mit-ghevar', 'Malai Ghevar', 'sweet', 'veg', 'ready', 445, 5.6, 54.0, 23.0, 0.8, 35.0, 40, '1 slice', 80],

  // Namkeen & Dry Snacks
  ['nam-mixture', 'South Indian Spicy Mixture', 'snack', 'veg', 'packaged', 548, 12.0, 47.0, 34.5, 5.2, 2.8, 690, '1 katori', 30],
  ['nam-chana-jor-garam', 'Chana Jor Garam', 'snack', 'veg', 'packaged', 384, 18.6, 58.0, 8.2, 11.4, 2.5, 540, '1 katori', 30],
  ['nam-mathri', 'Punjabi Methi Mathri', 'snack', 'veg', 'packaged', 502, 7.6, 56.0, 27.4, 2.8, 1.5, 580, '2 pcs', 40],
  ['nam-chakli', 'Chakli / Murukku', 'snack', 'veg', 'packaged', 496, 8.0, 62.0, 24.0, 4.2, 1.2, 640, '2 pcs', 40],
  ['nam-khakhra-methi', 'Methi Khakhra (Roasted)', 'snack', 'veg', 'packaged', 428, 10.5, 65.0, 14.0, 8.2, 1.8, 610, '2 khakhras', 36],
  ['nam-banana-chips', 'Kerala Banana Chips (Coconut Oil)', 'snack', 'veg', 'packaged', 528, 2.3, 56.5, 32.5, 3.8, 4.2, 410, '1 small pack', 35],
  ['nam-makhana-roasted', 'Roasted Masala Makhana (Fox Nuts)', 'snack', 'veg', 'packaged', 368, 9.2, 71.0, 5.4, 7.6, 0.8, 480, '1 bowl', 25],

  // Regional Home-Cooked & Tiffin Staples (South, West, East, North)
  ['reg-pesarattu', 'Pesarattu (Moong Dosa)', 'tiffin', 'veg', 'cooked', 162, 8.4, 23.0, 4.0, 4.2, 1.2, 290, '1 dosa', 90],
  ['reg-appam', 'Appam (Kerala Rice Hopper)', 'tiffin', 'veg', 'cooked', 148, 2.4, 31.0, 1.4, 1.2, 2.8, 190, '2 appams', 100],
  ['reg-puttu', 'Puttu (Steamed Rice Cake)', 'tiffin', 'veg', 'cooked', 196, 3.6, 38.2, 3.2, 2.4, 1.0, 160, '1 cylinder', 120],
  ['reg-kadala-curry', 'Kerala Kadala Curry (Black Chana)', 'dal', 'veg', 'cooked', 132, 6.4, 17.0, 4.2, 4.8, 1.8, 310, '1 katori', 150],
  ['reg-sambar-sadam', 'Sambar Sadam / Bisi Bele Bath', 'rice', 'veg', 'cooked', 128, 3.8, 21.5, 3.0, 2.6, 1.4, 310, '1 bowl', 220],
  ['reg-ven-pongal', 'Ven Pongal (Ghee Rice-Dal)', 'rice', 'veg', 'cooked', 164, 4.5, 22.8, 6.1, 1.6, 0.6, 290, '1 bowl', 200],
  ['reg-curd-rice', 'Curd Rice (Thayir Sadam)', 'rice', 'veg', 'cooked', 112, 3.4, 19.0, 2.4, 0.6, 1.8, 240, '1 bowl', 200],
  ['reg-lemon-rice', 'Lemon Rice (Chitranna)', 'rice', 'veg', 'cooked', 168, 3.2, 26.5, 5.4, 1.5, 0.8, 320, '1 bowl', 180],
  ['reg-tamarind-rice', 'Tamarind Rice (Puliyodarai)', 'rice', 'veg', 'cooked', 182, 3.4, 28.0, 6.2, 1.8, 1.8, 360, '1 bowl', 180],
  ['reg-neer-dosa', 'Neer Dosa (Mangalorean)', 'tiffin', 'veg', 'cooked', 132, 2.2, 28.0, 1.1, 0.8, 0.4, 140, '2 dosas', 100],
  ['reg-akki-rotti', 'Akki Rotti (Karnataka Rice Flatbread)', 'bread', 'veg', 'cooked', 194, 3.6, 35.0, 4.5, 2.8, 1.2, 310, '1 rotti', 90],
  ['reg-thepla', 'Gujarati Methi Thepla', 'bread', 'veg', 'cooked', 268, 7.6, 39.5, 8.8, 5.2, 2.2, 360, '2 theplas', 80],
  ['reg-khandvi', 'Gujarati Khandvi', 'tiffin', 'veg', 'cooked', 134, 6.2, 16.5, 4.8, 2.0, 2.2, 340, '4 rolls', 100],
  ['reg-handvo', 'Gujarati Handvo', 'tiffin', 'veg', 'cooked', 198, 6.8, 27.5, 6.8, 3.4, 2.8, 330, '1 slice', 120],
  ['reg-indori-poha', 'Indori Poha (with Sev & Jeeravan)', 'tiffin', 'veg', 'cooked', 162, 3.4, 28.5, 3.8, 2.2, 2.4, 340, '1 plate', 180],
  ['reg-misal-pav', 'Kolhapuri Misal Pav', 'tiffin', 'veg', 'cooked', 188, 6.4, 25.0, 6.8, 4.2, 1.8, 460, '1 plate', 280],
  ['reg-jowar-bhakri', 'Jowar Bhakri', 'bread', 'veg', 'cooked', 216, 6.2, 43.0, 1.6, 6.0, 0.5, 90, '1 bhakri', 60],
  ['reg-bajra-bhakri', 'Bajra Bhakri', 'bread', 'veg', 'cooked', 228, 7.2, 41.5, 3.2, 6.8, 0.6, 85, '1 bhakri', 60],
  ['reg-ragi-bhakri', 'Ragi Bhakri / Ragi Mudde', 'bread', 'veg', 'cooked', 168, 3.8, 35.5, 0.9, 5.6, 0.4, 60, '1 ball', 120],
  ['reg-litti-chokha', 'Litti Chokha (Bihari, with Ghee)', 'tiffin', 'veg', 'cooked', 238, 8.2, 34.0, 7.8, 5.2, 1.4, 330, '2 littis + chokha', 220],
  ['reg-sattu-paratha', 'Sattu Paratha (Stuffed)', 'bread', 'veg', 'cooked', 268, 9.6, 38.0, 8.6, 5.4, 1.0, 320, '1 paratha', 110],
  ['reg-sattu-sharbat', 'Namkeen Sattu Drink', 'drink', 'veg', 'ready', 74, 4.8, 11.4, 1.0, 2.2, 0.4, 220, '1 glass', 300],
  ['reg-machher-jhol', 'Bengali Machher Jhol (Fish Curry)', 'protein', 'non-veg', 'cooked', 118, 13.5, 4.8, 5.0, 0.8, 1.2, 360, '1 bowl', 180],
  ['reg-bengali-khichuri', 'Bengali Bhoger Khichuri', 'rice', 'veg', 'cooked', 136, 4.2, 21.8, 3.4, 2.4, 1.5, 290, '1 bowl', 220],
  ['reg-dal-baati-churma', 'Dal Baati Churma (Rajasthani)', 'tiffin', 'veg', 'cooked', 274, 6.8, 35.5, 11.6, 3.8, 6.2, 310, '1 plate', 300],
  ['reg-gatte-ki-sabzi', 'Gatte ki Sabzi (Besan Curry)', 'sabzi', 'veg', 'cooked', 176, 6.2, 18.0, 8.8, 2.8, 1.6, 380, '1 katori', 150],
  ['reg-missi-roti', 'Missi Roti (Besan-Atta)', 'bread', 'veg', 'cooked', 258, 9.8, 41.0, 6.2, 5.8, 1.2, 310, '1 roti', 55],
  ['reg-tandoori-roti', 'Tandoori Roti (Plain)', 'bread', 'veg', 'cooked', 262, 8.2, 51.0, 2.4, 5.4, 1.0, 210, '1 roti', 55],
  ['reg-makki-roti', 'Makki di Roti (Cornmeal)', 'bread', 'veg', 'cooked', 254, 5.6, 46.5, 4.8, 4.6, 0.8, 140, '1 roti', 70],
  ['reg-sarson-saag', 'Sarson da Saag (with light ghee)', 'sabzi', 'veg', 'cooked', 98, 3.8, 8.2, 5.6, 3.6, 1.2, 320, '1 katori', 150],
];

export const STREET_MITHAI_REGIONAL: FoodItem[] = STREET_MITHAI_REGIONAL_TUPLES.map(tupleToFood);
