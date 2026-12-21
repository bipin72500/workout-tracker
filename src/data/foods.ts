export type FoodCategory =
  | 'Rotis & Grains'
  | 'Dal & Pulses'
  | 'Dairy & Paneer'
  | 'Eggs & Meat'
  | 'Protein & Gym'
  | 'Vegetables'
  | 'Fruits'
  | 'Nuts & Fats'
  | 'Snacks & Drinks'
  | 'Custom'

export const FOOD_CATEGORIES: FoodCategory[] = [
  'Rotis & Grains',
  'Dal & Pulses',
  'Dairy & Paneer',
  'Eggs & Meat',
  'Protein & Gym',
  'Vegetables',
  'Fruits',
  'Nuts & Fats',
  'Snacks & Drinks',
  'Custom',
]

export interface FoodItem {
  id: string
  name: string
  category: FoodCategory
  servingLabel: string
  calories: number
  protein_g: number
  carbs_g: number
  fats_g: number
  aliases?: string[]
  isCustom?: boolean
  customId?: string
}

// Tuple: [name, category, servingLabel, calories, protein_g, carbs_g, fats_g, aliases?]
type FoodTuple = [string, FoodCategory, string, number, number, number, number, string[]?]

const RAW_FOODS: FoodTuple[] = [
  // ── ROTIS, BREADS & GRAINS (36) ────────────────────────────────────
  ['Whole Wheat Roti (Chapati)', 'Rotis & Grains', '1 piece (35g)', 104, 3.1, 20.0, 1.2, ['roti', 'chapati', 'phulka']],
  ['Phulka (No Ghee)', 'Rotis & Grains', '1 piece (30g)', 80, 2.8, 16.5, 0.4, ['roti', 'dry chapati']],
  ['Roti with Ghee', 'Rotis & Grains', '1 piece (40g)', 140, 3.1, 20.0, 5.2, ['ghee roti', 'chapati']],
  ['Multigrain Roti', 'Rotis & Grains', '1 piece (40g)', 115, 4.2, 19.5, 1.8, ['roti']],
  ['Jowar Bhakri', 'Rotis & Grains', '1 piece (50g)', 145, 4.5, 29.0, 1.1, ['sorghum', 'roti']],
  ['Bajra Roti', 'Rotis & Grains', '1 piece (50g)', 150, 4.8, 28.0, 2.0, ['millet roti']],
  ['Ragi Roti', 'Rotis & Grains', '1 piece (50g)', 142, 3.5, 29.5, 1.0, ['finger millet']],
  ['Makki ki Roti', 'Rotis & Grains', '1 piece (60g)', 170, 3.8, 34.0, 2.2, ['corn roti']],
  ['Plain Paratha', 'Rotis & Grains', '1 piece (60g)', 185, 4.4, 27.0, 6.8, ['paratha']],
  ['Aloo Paratha', 'Rotis & Grains', '1 piece (110g)', 290, 6.0, 41.0, 11.2, ['paratha']],
  ['Paneer Paratha', 'Rotis & Grains', '1 piece (120g)', 330, 13.5, 36.0, 14.5, ['paratha']],
  ['Gobhi Paratha', 'Rotis & Grains', '1 piece (110g)', 260, 6.2, 36.0, 10.0, ['paratha']],
  ['Methi Thepla', 'Rotis & Grains', '1 piece (45g)', 135, 3.8, 19.0, 4.8, ['thepla']],
  ['Naan (Plain)', 'Rotis & Grains', '1 piece (90g)', 260, 8.2, 46.0, 4.8, ['naan']],
  ['Tandoori Roti', 'Rotis & Grains', '1 piece (60g)', 165, 5.2, 33.0, 1.5, ['roti']],
  ['Cooked White Rice', 'Rotis & Grains', '100g', 130, 2.7, 28.2, 0.3, ['chawal', 'rice']],
  ['Cooked Basmati Rice', 'Rotis & Grains', '100g', 121, 3.0, 25.2, 0.4, ['chawal', 'rice']],
  ['Cooked Brown Rice', 'Rotis & Grains', '100g', 112, 2.6, 23.5, 0.9, ['chawal', 'rice']],
  ['Raw White Rice', 'Rotis & Grains', '100g', 360, 6.8, 79.0, 0.6, ['rice']],
  ['Jeera Rice', 'Rotis & Grains', '100g', 165, 3.1, 26.5, 5.0, ['rice']],
  ['Veg Pulao', 'Rotis & Grains', '1 katori (150g)', 210, 4.8, 35.0, 5.5, ['pulao']],
  ['Chicken Biryani', 'Rotis & Grains', '100g', 180, 9.5, 22.0, 6.0, ['biryani']],
  ['Moong Dal Khichdi', 'Rotis & Grains', '1 katori (180g)', 195, 7.2, 33.0, 3.6, ['khichdi']],
  ['Rolled Oats (Dry)', 'Rotis & Grains', '100g', 389, 16.9, 66.3, 6.9, ['oats', 'oatmeal']],
  ['Masala Oats (Dry)', 'Rotis & Grains', '100g', 365, 11.5, 65.0, 6.5, ['oats']],
  ['Cooked Oatmeal (Water)', 'Rotis & Grains', '100g', 71, 2.5, 12.0, 1.5, ['oats']],
  ['Dalia (Broken Wheat, Cooked)', 'Rotis & Grains', '1 katori (150g)', 135, 4.2, 27.5, 0.8, ['dalia', 'porridge']],
  ['Cooked Quinoa', 'Rotis & Grains', '100g', 120, 4.4, 21.3, 1.9, ['quinoa']],
  ['Poha (Cooked)', 'Rotis & Grains', '1 katori (150g)', 180, 3.5, 31.0, 4.8, ['poha', 'flattened rice']],
  ['Upma (Rava, Cooked)', 'Rotis & Grains', '1 katori (150g)', 190, 4.6, 30.0, 5.6, ['upma', 'suji']],
  ['Idli (Steamed)', 'Rotis & Grains', '1 piece (40g)', 58, 2.0, 11.5, 0.3, ['idli']],
  ['Plain Dosa', 'Rotis & Grains', '1 piece (80g)', 168, 3.9, 29.0, 3.7, ['dosa']],
  ['Masala Dosa', 'Rotis & Grains', '1 piece (150g)', 310, 6.2, 48.0, 10.5, ['dosa']],
  ['Uttapam (Onion/Veg)', 'Rotis & Grains', '1 piece (120g)', 210, 5.2, 36.0, 4.8, ['uttapam']],
  ['Whole Wheat Bread', 'Rotis & Grains', '1 slice (28g)', 72, 2.8, 13.0, 1.0, ['bread', 'brown bread']],
  ['White Bread', 'Rotis & Grains', '1 slice (25g)', 68, 2.2, 12.8, 0.8, ['bread']],
  ['Puri (Fried)', 'Rotis & Grains', '1 piece (30g)', 105, 2.0, 13.5, 4.8, ['puri']],
  ['Pesarattu (Moong Dosa)', 'Rotis & Grains', '1 piece (100g)', 165, 8.5, 24.0, 3.8, ['dosa', 'moong']],

  // ── DAL, LEGUMES & PULSES (24) ─────────────────────────────────────
  ['Toor Dal (Cooked)', 'Dal & Pulses', '1 katori (150g)', 140, 8.2, 22.0, 2.2, ['arhar dal', 'dal']],
  ['Yellow Moong Dal (Cooked)', 'Dal & Pulses', '1 katori (150g)', 125, 8.5, 19.5, 1.5, ['moong dal', 'dal']],
  ['Masoor Dal (Cooked)', 'Dal & Pulses', '1 katori (150g)', 130, 8.8, 20.0, 1.6, ['red lentil', 'dal']],
  ['Chana Dal (Cooked)', 'Dal & Pulses', '1 katori (150g)', 165, 9.0, 24.5, 3.2, ['dal']],
  ['Urad Dal (Cooked)', 'Dal & Pulses', '1 katori (150g)', 155, 9.2, 23.0, 2.6, ['dal']],
  ['Dal Tadka', 'Dal & Pulses', '1 katori (150g)', 170, 7.8, 20.5, 6.2, ['dal']],
  ['Dal Makhani', 'Dal & Pulses', '1 katori (150g)', 240, 8.0, 22.0, 13.0, ['dal']],
  ['Rajma Curry', 'Dal & Pulses', '1 katori (150g)', 185, 8.8, 25.0, 5.2, ['kidney beans', 'rajma']],
  ['Rajma (Boiled)', 'Dal & Pulses', '100g', 127, 8.7, 22.8, 0.5, ['kidney beans']],
  ['Chole (Chickpea Curry)', 'Dal & Pulses', '1 katori (150g)', 210, 8.5, 28.0, 7.0, ['chana', 'chole']],
  ['Kabuli Chana (Boiled)', 'Dal & Pulses', '100g', 164, 8.9, 27.4, 2.6, ['chickpeas']],
  ['Kala Chana (Boiled)', 'Dal & Pulses', '100g', 150, 8.8, 25.0, 2.0, ['black chickpeas']],
  ['Lobia (Black-Eyed Peas, Boiled)', 'Dal & Pulses', '100g', 116, 7.7, 20.8, 0.5, ['lobia']],
  ['Sambar', 'Dal & Pulses', '1 katori (150g)', 110, 4.8, 16.5, 2.8, ['sambar']],
  ['Moong Sprouts (Raw/Steamed)', 'Dal & Pulses', '100g', 95, 7.0, 16.0, 0.5, ['sprouts']],
  ['Soya Chunks (Dry)', 'Dal & Pulses', '100g', 345, 52.0, 33.0, 0.5, ['soy', 'soya']],
  ['Soya Chunks (Boiled)', 'Dal & Pulses', '100g', 120, 18.0, 11.5, 0.2, ['soy', 'soya']],
  ['Tofu (Firm)', 'Dal & Pulses', '100g', 144, 15.8, 3.0, 8.7, ['tofu', 'soy paneer']],
  ['Besan (Chickpea Flour, Dry)', 'Dal & Pulses', '100g', 387, 22.4, 57.8, 6.7, ['besan']],
  ['Besan Chilla', 'Dal & Pulses', '1 piece (80g)', 155, 7.8, 18.5, 5.2, ['chilla', 'besan']],
  ['Moong Dal Chilla', 'Dal & Pulses', '1 piece (80g)', 140, 8.2, 18.0, 3.8, ['chilla', 'moong']],
  ['Edamame (Shelled, Boiled)', 'Dal & Pulses', '100g', 121, 11.9, 8.9, 5.2, ['edamame']],
  ['Hummus', 'Dal & Pulses', '1 tbsp (15g)', 25, 1.2, 2.2, 1.4, ['hummus']],
  ['Tempeh', 'Dal & Pulses', '100g', 193, 19.0, 9.4, 10.8, ['tempeh']],

  // ── DAIRY & PANEER (26) ────────────────────────────────────────────
  ['Paneer (Full Fat)', 'Dairy & Paneer', '100g', 296, 18.3, 3.4, 22.8, ['paneer', 'cottage cheese']],
  ['Low-Fat Paneer', 'Dairy & Paneer', '100g', 175, 22.0, 4.0, 7.5, ['paneer', 'malai free']],
  ['Malai Paneer', 'Dairy & Paneer', '100g', 320, 17.0, 3.2, 26.5, ['paneer']],
  ['Whole Milk (Full Cream)', 'Dairy & Paneer', '100ml', 62, 3.2, 4.8, 3.5, ['doodh', 'milk']],
  ['Toned Milk', 'Dairy & Paneer', '100ml', 58, 3.0, 4.8, 3.0, ['doodh', 'milk']],
  ['Double Toned Milk', 'Dairy & Paneer', '100ml', 46, 3.0, 4.9, 1.5, ['doodh', 'milk']],
  ['Skimmed Milk', 'Dairy & Paneer', '100ml', 35, 3.4, 5.0, 0.2, ['doodh', 'milk']],
  ['Milk (1 Glass)', 'Dairy & Paneer', '1 glass (250ml)', 145, 7.5, 12.0, 7.5, ['doodh', 'milk']],
  ['Curd / Dahi (Full Cream)', 'Dairy & Paneer', '100g', 68, 3.5, 4.6, 4.0, ['dahi', 'curd', 'yogurt']],
  ['Curd / Dahi (Low Fat)', 'Dairy & Paneer', '100g', 48, 3.8, 4.8, 1.5, ['dahi', 'curd']],
  ['Greek Yogurt (Plain, Unsweetened)', 'Dairy & Paneer', '100g', 59, 10.0, 3.6, 0.4, ['yogurt', 'dahi', 'hung curd']],
  ['Hung Curd (Dahi)', 'Dairy & Paneer', '100g', 105, 8.5, 4.0, 6.0, ['dahi', 'greek']],
  ['High-Protein Dahi / Skyr', 'Dairy & Paneer', '100g', 65, 11.0, 4.0, 0.5, ['skyr', 'dahi', 'protein curd']],
  ['Buttermilk (Chaas)', 'Dairy & Paneer', '1 glass (250ml)', 42, 2.2, 3.5, 2.0, ['chaas', 'mattha']],
  ['Sweet Lassi', 'Dairy & Paneer', '1 glass (250ml)', 185, 6.0, 26.0, 6.2, ['lassi']],
  ['Cheddar Cheese', 'Dairy & Paneer', '1 slice (20g)', 80, 5.0, 0.3, 6.6, ['cheese']],
  ['Mozzarella Cheese', 'Dairy & Paneer', '100g', 280, 22.0, 3.1, 19.5, ['cheese']],
  ['Cheese Cube (Processed)', 'Dairy & Paneer', '1 cube (25g)', 78, 5.0, 0.5, 6.2, ['amul cheese']],
  ['Ghee (Clarified Butter)', 'Dairy & Paneer', '1 tsp (5g)', 45, 0.0, 0.0, 5.0, ['ghee']],
  ['Ghee (Clarified Butter)', 'Dairy & Paneer', '1 tbsp (14g)', 126, 0.0, 0.0, 14.0, ['ghee']],
  ['Butter', 'Dairy & Paneer', '1 tbsp (14g)', 102, 0.1, 0.0, 11.5, ['makkhan', 'butter']],
  ['White Butter (Makkhan)', 'Dairy & Paneer', '1 tbsp (14g)', 95, 0.2, 0.1, 10.5, ['makkhan']],
  ['Almond Milk (Unsweetened)', 'Dairy & Paneer', '100ml', 15, 0.6, 0.3, 1.2, ['milk']],
  ['Soy Milk (Unsweetened)', 'Dairy & Paneer', '100ml', 33, 3.3, 1.8, 1.6, ['milk']],
  ['Paneer Bhurji', 'Dairy & Paneer', '1 katori (150g)', 285, 16.5, 6.5, 21.5, ['paneer']],
  ['Khoya / Mawa', 'Dairy & Paneer', '100g', 420, 15.0, 24.0, 29.0, ['khoya']],

  // ── EGGS, POULTRY, MEAT & SEAFOOD (30) ─────────────────────────────
  ['Whole Egg (Boiled)', 'Eggs & Meat', '1 large egg (50g)', 78, 6.3, 0.6, 5.3, ['anda', 'egg']],
  ['Whole Egg (Omelette)', 'Eggs & Meat', '1 egg (55g)', 95, 6.3, 0.8, 7.2, ['anda', 'omelet']],
  ['Egg White (Boiled)', 'Eggs & Meat', '1 large white (33g)', 17, 3.6, 0.2, 0.1, ['anda', 'egg']],
  ['Egg Bhurji (2 Eggs)', 'Eggs & Meat', '1 serving (140g)', 225, 13.5, 4.5, 17.0, ['anda', 'egg']],
  ['Egg Curry (2 Eggs)', 'Eggs & Meat', '1 bowl (220g)', 280, 14.0, 9.0, 20.5, ['anda', 'egg']],
  ['Chicken Breast (Raw)', 'Eggs & Meat', '100g', 120, 22.5, 0.0, 2.6, ['chicken', 'murgh']],
  ['Chicken Breast (Cooked/Grilled)', 'Eggs & Meat', '100g', 165, 31.0, 0.0, 3.6, ['chicken', 'grilled']],
  ['Chicken Breast (Boiled)', 'Eggs & Meat', '100g', 150, 29.5, 0.0, 3.0, ['chicken']],
  ['Chicken Thigh (Cooked, Boneless)', 'Eggs & Meat', '100g', 209, 26.0, 0.0, 10.9, ['chicken']],
  ['Chicken Leg / Drumstick (Cooked)', 'Eggs & Meat', '100g', 185, 24.0, 0.0, 9.2, ['chicken']],
  ['Chicken Tikka (Tandoori)', 'Eggs & Meat', '100g', 165, 26.0, 3.0, 5.2, ['chicken', 'tikka']],
  ['Chicken Curry (Home-style)', 'Eggs & Meat', '100g', 175, 16.5, 5.5, 9.5, ['chicken']],
  ['Butter Chicken', 'Eggs & Meat', '100g', 220, 15.0, 8.0, 14.5, ['chicken']],
  ['Chicken Keema (Cooked)', 'Eggs & Meat', '100g', 190, 23.0, 3.0, 9.2, ['keema', 'mince']],
  ['Mutton / Lamb (Lean, Cooked)', 'Eggs & Meat', '100g', 250, 25.5, 0.0, 16.0, ['mutton', 'gosht']],
  ['Mutton Curry', 'Eggs & Meat', '100g', 270, 19.0, 6.0, 19.0, ['mutton']],
  ['Mutton Keema (Cooked)', 'Eggs & Meat', '100g', 265, 22.0, 2.5, 18.5, ['keema']],
  ['Beef Steak (Lean, Cooked)', 'Eggs & Meat', '100g', 217, 26.1, 0.0, 11.8, ['beef', 'steak']],
  ['Turkey Breast (Cooked)', 'Eggs & Meat', '100g', 135, 30.0, 0.0, 1.0, ['turkey']],
  ['Rohu Fish (Cooked)', 'Eggs & Meat', '100g', 120, 19.5, 0.0, 4.2, ['machli', 'fish']],
  ['Surmai / Kingfish (Cooked)', 'Eggs & Meat', '100g', 134, 21.0, 0.0, 5.0, ['fish']],
  ['Pomfret (Cooked)', 'Eggs & Meat', '100g', 142, 20.0, 0.0, 6.5, ['fish']],
  ['Salmon (Cooked)', 'Eggs & Meat', '100g', 208, 20.4, 0.0, 13.4, ['fish', 'salmon']],
  ['Tuna (Canned in Water)', 'Eggs & Meat', '100g', 116, 25.5, 0.0, 0.8, ['tuna', 'fish']],
  ['Tilapia / Basa Fillet (Cooked)', 'Eggs & Meat', '100g', 128, 26.0, 0.0, 2.7, ['basa', 'fish']],
  ['Bangda / Mackerel (Cooked)', 'Eggs & Meat', '100g', 205, 19.0, 0.0, 13.9, ['fish']],
  ['Prawns / Shrimp (Cooked)', 'Eggs & Meat', '100g', 99, 24.0, 0.2, 0.3, ['jhinga', 'prawns']],
  ['Fish Curry (Home-style)', 'Eggs & Meat', '100g', 155, 16.0, 4.0, 8.2, ['fish']],
  ['Sardines (Cooked)', 'Eggs & Meat', '100g', 208, 24.6, 0.0, 11.5, ['fish']],
  ['Duck Egg (Whole)', 'Eggs & Meat', '1 egg (70g)', 130, 9.0, 1.0, 9.6, ['egg']],

  // ── PROTEIN & GYM SUPPLEMENTS (18) ─────────────────────────────────
  ['Whey Protein Concentrate', 'Protein & Gym', '1 scoop (30g)', 120, 24.0, 3.0, 1.5, ['whey', 'protein']],
  ['Whey Protein Isolate', 'Protein & Gym', '1 scoop (30g)', 110, 26.0, 1.0, 0.5, ['whey', 'iso', 'protein']],
  ['Whey Hydrolysate', 'Protein & Gym', '1 scoop (30g)', 112, 25.5, 1.5, 0.5, ['whey', 'protein']],
  ['Casein Protein', 'Protein & Gym', '1 scoop (33g)', 120, 24.0, 3.5, 1.0, ['casein', 'protein']],
  ['Plant / Pea Protein', 'Protein & Gym', '1 scoop (35g)', 130, 24.0, 3.0, 2.0, ['vegan protein', 'pea']],
  ['Brown Rice Protein', 'Protein & Gym', '1 scoop (30g)', 115, 23.0, 2.0, 1.0, ['vegan protein']],
  ['Mass Gainer', 'Protein & Gym', '1 scoop (100g)', 380, 18.0, 72.0, 2.5, ['gainer']],
  ['Protein Bar (Standard)', 'Protein & Gym', '1 bar (60g)', 215, 20.0, 22.0, 7.0, ['bar']],
  ['Creatine Monohydrate', 'Protein & Gym', '1 scoop (5g)', 0, 0.0, 0.0, 0.0, ['creatine']],
  ['Peanut Butter (Unsweetened)', 'Protein & Gym', '1 tbsp (16g)', 94, 4.0, 3.2, 8.0, ['pb', 'peanut butter']],
  ['Peanut Butter (Unsweetened)', 'Protein & Gym', '100g', 588, 25.0, 20.0, 50.0, ['pb']],
  ['Almond Butter', 'Protein & Gym', '1 tbsp (16g)', 98, 3.4, 3.0, 8.9, ['almond butter']],
  ['High-Protein Oats', 'Protein & Gym', '100g', 380, 22.0, 58.0, 6.0, ['protein oats']],
  ['Protein Muesli', 'Protein & Gym', '100g', 390, 20.0, 58.0, 8.0, ['muesli']],
  ['Sattu (Roasted Gram Flour)', 'Protein & Gym', '100g', 380, 20.6, 62.0, 5.0, ['sattu', 'bihar']],
  ['Sattu Drink (1 Glass)', 'Protein & Gym', '1 glass (30g sattu)', 114, 6.2, 18.6, 1.5, ['sattu']],
  ['Rice Cakes (Plain)', 'Protein & Gym', '1 cake (9g)', 35, 0.7, 7.3, 0.3, ['rice cake']],
  ['Electrolyte / ORS Drink', 'Protein & Gym', '1 glass (250ml)', 45, 0.0, 11.0, 0.0, ['ors', 'hydration']],

  // ── VEGETABLES & SABZIS (30) ───────────────────────────────────────
  ['Potato (Boiled)', 'Vegetables', '100g', 87, 1.9, 20.1, 0.1, ['aloo', 'potato']],
  ['Sweet Potato (Boiled)', 'Vegetables', '100g', 90, 2.0, 20.7, 0.2, ['shakarkandi', 'sweet potato']],
  ['Aloo Gobi (Sabzi)', 'Vegetables', '1 katori (150g)', 140, 3.2, 18.0, 6.5, ['aloo', 'gobhi', 'sabzi']],
  ['Bhindi Masala (Okra)', 'Vegetables', '1 katori (150g)', 125, 2.8, 12.0, 7.2, ['bhindi', 'ladyfinger']],
  ['Palak Paneer', 'Vegetables', '1 katori (180g)', 255, 13.0, 9.5, 18.5, ['palak', 'paneer']],
  ['Mixed Veg Sabzi', 'Vegetables', '1 katori (150g)', 135, 3.5, 14.0, 7.2, ['sabzi']],
  ['Matar Paneer', 'Vegetables', '1 katori (180g)', 270, 12.5, 14.0, 18.5, ['matar', 'paneer']],
  ['Lauki / Bottle Gourd (Sabzi)', 'Vegetables', '1 katori (150g)', 75, 1.5, 8.0, 4.0, ['lauki', 'dudhi']],
  ['Baingan Bharta', 'Vegetables', '1 katori (150g)', 130, 2.4, 12.5, 7.8, ['baingan', 'brinjal']],
  ['Kadhai Paneer', 'Vegetables', '1 katori (180g)', 295, 14.0, 10.5, 22.0, ['paneer']],
  ['Broccoli (Steamed)', 'Vegetables', '100g', 35, 2.4, 7.2, 0.4, ['broccoli']],
  ['Spinach / Palak (Raw)', 'Vegetables', '100g', 23, 2.9, 3.6, 0.4, ['palak', 'spinach']],
  ['Cauliflower / Gobi', 'Vegetables', '100g', 25, 1.9, 5.0, 0.3, ['gobhi']],
  ['Cabbage / Patta Gobi', 'Vegetables', '100g', 25, 1.3, 5.8, 0.1, ['cabbage']],
  ['Cucumber / Kheera', 'Vegetables', '100g', 15, 0.7, 3.6, 0.1, ['kheera', 'salad']],
  ['Tomato', 'Vegetables', '100g', 18, 0.9, 3.9, 0.2, ['tamatar']],
  ['Onion', 'Vegetables', '100g', 40, 1.1, 9.3, 0.1, ['pyaz']],
  ['Carrot / Gajar', 'Vegetables', '100g', 41, 0.9, 9.6, 0.2, ['gajar']],
  ['Beetroot / Chukandar', 'Vegetables', '100g', 43, 1.6, 9.6, 0.2, ['beet']],
  ['Green Peas / Matar (Boiled)', 'Vegetables', '100g', 84, 5.4, 15.6, 0.2, ['matar']],
  ['Capsicum / Bell Pepper', 'Vegetables', '100g', 26, 0.9, 6.0, 0.2, ['shimla mirch']],
  ['Mushrooms (Raw)', 'Vegetables', '100g', 22, 3.1, 3.3, 0.3, ['mushroom']],
  ['Green Beans / French Beans', 'Vegetables', '100g', 31, 1.8, 7.0, 0.2, ['beans']],
  ['Zucchini', 'Vegetables', '100g', 17, 1.2, 3.1, 0.3, ['zucchini']],
  ['Corn / Bhutta (Boiled)', 'Vegetables', '100g', 96, 3.4, 21.0, 1.5, ['corn', 'makka']],
  ['Pumpkin / Kaddu', 'Vegetables', '100g', 26, 1.0, 6.5, 0.1, ['kaddu']],
  ['Bitter Gourd / Karela', 'Vegetables', '100g', 17, 1.0, 3.7, 0.2, ['karela']],
  ['Radish / Mooli', 'Vegetables', '100g', 16, 0.7, 3.4, 0.1, ['mooli']],
  ['Salad Bowl (Mixed Raw)', 'Vegetables', '1 bowl (150g)', 35, 1.4, 7.5, 0.3, ['salad']],
  ['Drumstick / Moringa', 'Vegetables', '100g', 37, 2.1, 8.5, 0.2, ['moringa']],

  // ── FRUITS (22) ────────────────────────────────────────────────────
  ['Banana (Medium)', 'Fruits', '1 medium (118g)', 105, 1.3, 27.0, 0.4, ['kela', 'banana']],
  ['Banana (Per 100g)', 'Fruits', '100g', 89, 1.1, 22.8, 0.3, ['kela']],
  ['Apple (Medium)', 'Fruits', '1 medium (182g)', 95, 0.5, 25.1, 0.3, ['seb', 'apple']],
  ['Mango (Ripe)', 'Fruits', '100g', 60, 0.8, 15.0, 0.4, ['aam', 'mango']],
  ['Papaya', 'Fruits', '100g', 43, 0.5, 11.0, 0.3, ['papita']],
  ['Orange (Medium)', 'Fruits', '1 medium (131g)', 62, 1.2, 15.4, 0.2, ['santra']],
  ['Watermelon', 'Fruits', '100g', 30, 0.6, 7.6, 0.2, ['tarbooz']],
  ['Muskmelon / Kharbuja', 'Fruits', '100g', 34, 0.8, 8.2, 0.2, ['melon']],
  ['Pomegranate / Anar', 'Fruits', '100g', 83, 1.7, 18.7, 1.2, ['anar']],
  ['Guava / Amrood', 'Fruits', '100g', 68, 2.6, 14.3, 1.0, ['amrood']],
  ['Grapes', 'Fruits', '100g', 69, 0.7, 18.1, 0.2, ['angoor']],
  ['Pineapple', 'Fruits', '100g', 50, 0.5, 13.1, 0.1, ['ananas']],
  ['Kiwi', 'Fruits', '1 medium (69g)', 42, 0.8, 10.1, 0.4, ['kiwi']],
  ['Strawberries', 'Fruits', '100g', 32, 0.7, 7.7, 0.3, ['berries']],
  ['Blueberries', 'Fruits', '100g', 57, 0.7, 14.5, 0.3, ['berries']],
  ['Dates (Khajoor)', 'Fruits', '1 piece (24g)', 66, 0.4, 18.0, 0.0, ['khajoor', 'dates']],
  ['Raisins (Kishmish)', 'Fruits', '1 tbsp (10g)', 30, 0.3, 7.9, 0.0, ['kishmish']],
  ['Avocado', 'Fruits', '100g', 160, 2.0, 8.5, 14.7, ['avocado']],
  ['Pear / Nashpati', 'Fruits', '1 medium (178g)', 101, 0.6, 27.0, 0.2, ['pear']],
  ['Chikoo (Sapota)', 'Fruits', '1 medium (100g)', 83, 0.4, 20.0, 1.1, ['chikoo']],
  ['Mosambi (Sweet Lime)', 'Fruits', '1 medium (120g)', 43, 0.8, 10.5, 0.2, ['mosambi']],
  ['Fig / Anjeer (Dried)', 'Fruits', '1 piece (15g)', 37, 0.5, 9.6, 0.1, ['anjeer']],

  // ── NUTS, SEEDS & OILS (18) ────────────────────────────────────────
  ['Almonds (Badam)', 'Nuts & Fats', '10 pieces (12g)', 70, 2.5, 2.6, 6.0, ['badam', 'almond']],
  ['Almonds (Per 100g)', 'Nuts & Fats', '100g', 579, 21.2, 21.6, 49.9, ['badam']],
  ['Walnuts (Akhrot)', 'Nuts & Fats', '100g', 654, 15.2, 13.7, 65.2, ['akhrot']],
  ['Cashews (Kaju)', 'Nuts & Fats', '100g', 553, 18.2, 30.2, 43.9, ['kaju']],
  ['Peanuts (Roasted)', 'Nuts & Fats', '100g', 567, 25.8, 16.1, 49.2, ['moongfali']],
  ['Pistachios (Pista)', 'Nuts & Fats', '100g', 562, 20.2, 27.2, 45.3, ['pista']],
  ['Chia Seeds', 'Nuts & Fats', '1 tbsp (12g)', 58, 2.0, 5.1, 3.7, ['chia']],
  ['Flax Seeds (Alsi)', 'Nuts & Fats', '1 tbsp (10g)', 53, 1.8, 2.9, 4.2, ['alsi', 'flax']],
  ['Pumpkin Seeds', 'Nuts & Fats', '1 tbsp (10g)', 56, 3.0, 1.1, 4.9, ['seeds']],
  ['Sunflower Seeds', 'Nuts & Fats', '1 tbsp (10g)', 58, 2.1, 2.0, 5.1, ['seeds']],
  ['Sesame Seeds (Til)', 'Nuts & Fats', '1 tbsp (9g)', 52, 1.6, 2.1, 4.5, ['til']],
  ['Olive Oil', 'Nuts & Fats', '1 tbsp (14g)', 119, 0.0, 0.0, 13.5, ['oil']],
  ['Coconut Oil', 'Nuts & Fats', '1 tbsp (14g)', 121, 0.0, 0.0, 13.5, ['oil']],
  ['Mustard Oil (Sarson)', 'Nuts & Fats', '1 tbsp (14g)', 124, 0.0, 0.0, 14.0, ['sarson', 'oil']],
  ['Sunflower / Cooking Oil', 'Nuts & Fats', '1 tbsp (14g)', 124, 0.0, 0.0, 14.0, ['oil']],
  ['Fresh Coconut (Grated)', 'Nuts & Fats', '100g', 354, 3.3, 15.2, 33.5, ['nariyal']],
  ['Desiccated Coconut', 'Nuts & Fats', '1 tbsp (10g)', 66, 0.7, 2.4, 6.4, ['nariyal']],
  ['Trail Mix / Mixed Dry Fruits', 'Nuts & Fats', '100g', 485, 14.0, 38.0, 32.0, ['dry fruits']],

  // ── SNACKS, BEVERAGES & EXTRAS (18) ────────────────────────────────
  ['Makhana (Fox Nuts, Dry Roasted)', 'Snacks & Drinks', '100g', 347, 9.7, 76.9, 0.1, ['makhana', 'lotus']],
  ['Roasted Chana (Bhuna)', 'Snacks & Drinks', '100g', 369, 22.0, 58.0, 5.0, ['chana', 'snack']],
  ['Murmura (Puffed Rice)', 'Snacks & Drinks', '100g', 402, 6.3, 89.0, 0.9, ['murmura']],
  ['Popcorn (Air-Popped)', 'Snacks & Drinks', '100g', 387, 13.0, 78.0, 4.5, ['popcorn']],
  ['Masala Chai (Milk + 1 tsp Sugar)', 'Snacks & Drinks', '1 cup (150ml)', 75, 2.2, 10.5, 2.5, ['tea', 'chai']],
  ['Black Coffee (Unsweetened)', 'Snacks & Drinks', '1 cup (240ml)', 2, 0.3, 0.0, 0.0, ['coffee']],
  ['Milk Coffee (1 tsp Sugar)', 'Snacks & Drinks', '1 cup (180ml)', 85, 3.0, 11.0, 3.2, ['coffee']],
  ['Green Tea (Unsweetened)', 'Snacks & Drinks', '1 cup (240ml)', 0, 0.0, 0.0, 0.0, ['tea']],
  ['Coconut Water (Fresh)', 'Snacks & Drinks', '1 glass (250ml)', 48, 1.8, 9.2, 0.5, ['nariyal pani']],
  ['Lemon Water (Unsweetened)', 'Snacks & Drinks', '1 glass (250ml)', 8, 0.1, 2.5, 0.0, ['nimbu pani']],
  ['Honey', 'Snacks & Drinks', '1 tbsp (21g)', 64, 0.1, 17.3, 0.0, ['shahad']],
  ['Jaggery (Gud)', 'Snacks & Drinks', '1 tbsp (15g)', 57, 0.1, 14.5, 0.0, ['gud']],
  ['Sugar', 'Snacks & Drinks', '1 tsp (4g)', 16, 0.0, 4.2, 0.0, ['cheeni']],
  ['Dark Chocolate (70%+)', 'Snacks & Drinks', '1 square (10g)', 60, 0.8, 4.6, 4.3, ['chocolate']],
  ['Samosa (Fried)', 'Snacks & Drinks', '1 piece (85g)', 262, 4.5, 32.0, 13.0, ['samosa']],
  ['Dhokla (Khaman)', 'Snacks & Drinks', '2 pieces (80g)', 125, 4.8, 19.0, 3.2, ['dhokla']],
  ['Raita (Curd + Cucumber)', 'Snacks & Drinks', '1 katori (120g)', 68, 3.4, 5.5, 3.5, ['raita', 'dahi']],
  ['Peanut Chikki', 'Snacks & Drinks', '1 piece (30g)', 145, 4.5, 16.0, 7.2, ['chikki']],
]

export const BUILTIN_FOODS: FoodItem[] = RAW_FOODS.map(
  ([name, category, servingLabel, calories, protein_g, carbs_g, fats_g, aliases], idx) => ({
    id: `food_${idx + 1}`,
    name,
    category,
    servingLabel,
    calories,
    protein_g,
    carbs_g,
    fats_g,
    aliases,
  })
)

export function searchFoods(
  foods: FoodItem[],
  query: string,
  category: FoodCategory | 'All' = 'All',
  limit = 60
): FoodItem[] {
  const q = query.trim().toLowerCase()
  const tokens = q ? q.split(/\s+/).filter(Boolean) : []

  const filtered = foods.filter((food) => {
    if (category !== 'All' && food.category !== category) return false
    if (tokens.length === 0) return true
    const haystack = [food.name, food.category, food.servingLabel, ...(food.aliases ?? [])]
      .join(' ')
      .toLowerCase()
    return tokens.every((t) => haystack.includes(t))
  })

  if (tokens.length === 0) return filtered.slice(0, limit)

  filtered.sort((a, b) => {
    const aStarts = a.name.toLowerCase().startsWith(tokens[0]) ? 0 : 1
    const bStarts = b.name.toLowerCase().startsWith(tokens[0]) ? 0 : 1
    if (aStarts !== bStarts) return aStarts - bStarts
    return a.name.localeCompare(b.name)
  })

  return filtered.slice(0, limit)
}

export function calculateFoodMacros(
  food: Pick<FoodItem, 'calories' | 'protein_g' | 'carbs_g' | 'fats_g'>,
  quantity: number
): { calories: number; protein_g: number; carbs_g: number; fats_g: number } {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0
  return {
    calories: Math.round(food.calories * safeQty),
    protein_g: Math.round(food.protein_g * safeQty * 10) / 10,
    carbs_g: Math.round(food.carbs_g * safeQty * 10) / 10,
    fats_g: Math.round(food.fats_g * safeQty * 10) / 10,
  }
}
