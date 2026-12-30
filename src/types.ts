export type FoodCategory =
  | 'dal'
  | 'bread'
  | 'rice'
  | 'tiffin'
  | 'dairy'
  | 'protein'
  | 'sabzi'
  | 'vegetable'
  | 'fruit'
  | 'snack'
  | 'nut'
  | 'sweet'
  | 'oil'
  | 'drink'
  | 'packaged'
  | 'restaurant';

export type DietType = 'veg' | 'egg' | 'non-veg';
export type PrepState = 'raw' | 'cooked' | 'packaged' | 'ready';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export type ThemeMode = 'dark' | 'light';
export type AccentPalette = 'blue' | 'sage' | 'lavender' | 'peach';
export type WeightUnit = 'kg' | 'lb';
export type TabId = 'today' | 'stats' | 'foods' | 'goals';
export type StatsRange = 7 | 14 | 30;
export type FoodSource =
  | 'ifct2017'
  | 'usda'
  | 'off'
  | 'web'
  | 'builtin'
  | 'custom';

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  aliases?: string[];
  source?: FoodSource;
  verified?: boolean;
  mergedSources?: string[];
  category: FoodCategory;
  diet: DietType;
  state: PrepState;
  /** All nutrient values are canonical per 100g (or 100ml for liquids). */
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
  defaultServingLabel: string;
  defaultServingGrams: number;
  isCustom?: boolean;
  isOverridden?: boolean;
}

export interface NutrientTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
}

export interface MealEntry extends NutrientTotals {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  foodId: string;
  foodName: string;
  brand?: string;
  diet: DietType;
  grams: number;
  recipeId?: string;
  createdAt: number;
}

export interface RecipeIngredient {
  foodId: string;
  foodName: string;
  brand?: string;
  diet: DietType;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
}

export interface RecipeItem extends NutrientTotals {
  id: string;
  name: string;
  diet: DietType;
  servings: number;
  totalGrams: number;
  ingredients: RecipeIngredient[];
  updatedAt: number;
}

export interface WeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  note?: string;
}

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type GoalObjective = 'cut' | 'gentle_cut' | 'maintain' | 'lean_bulk' | 'bulk';

export interface CalculatorProfile {
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  objective: GoalObjective;
}

export interface NutritionGoals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugarLimit: number;
  sodiumLimitMg: number;
  waterMl: number;
  weightUnit: WeightUnit;
  profile: CalculatorProfile;
}

export interface AppState {
  version: number;
  theme: ThemeMode;
  accent?: AccentPalette;
  goals: NutritionGoals;
  mealLogs: MealEntry[];
  waterLogs: Record<string, number>; // date -> ml
  weightLogs: WeightEntry[];
  recipes: RecipeItem[];
  customFoods: FoodItem[];
  foodOverrides: Record<string, Partial<FoodItem>>;
}

export type FoodTuple = [
  id: string,
  name: string,
  category: FoodCategory,
  diet: DietType,
  state: PrepState,
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  fiber: number,
  sugar: number,
  sodiumMg: number,
  servingLabel: string,
  servingGrams: number,
  brand?: string,
];

export function tupleToFood(t: FoodTuple): FoodItem {
  return {
    id: t[0],
    name: t[1],
    category: t[2],
    diet: t[3],
    state: t[4],
    calories: t[5],
    protein: t[6],
    carbs: t[7],
    fat: t[8],
    fiber: t[9],
    sugar: t[10],
    sodiumMg: t[11],
    defaultServingLabel: t[12],
    defaultServingGrams: t[13],
    brand: t[14],
  };
}
