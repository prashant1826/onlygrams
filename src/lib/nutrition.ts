import type {
  ActivityLevel,
  CalculatorProfile,
  FoodItem,
  GoalObjective,
  MealEntry,
  NutrientTotals,
  WeightUnit,
} from '../types';

export const EMPTY_TOTALS: NutrientTotals = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
  sodiumMg: 0,
};

export function scaleFoodNutrients(food: FoodItem, grams: number): NutrientTotals {
  const factor = Math.max(0, grams) / 100;
  return {
    calories: Math.round(food.calories * factor),
    protein: round1(food.protein * factor),
    carbs: round1(food.carbs * factor),
    fat: round1(food.fat * factor),
    fiber: round1(food.fiber * factor),
    sugar: round1(food.sugar * factor),
    sodiumMg: Math.round(food.sodiumMg * factor),
  };
}

export function sumNutrients(items: Array<Partial<NutrientTotals>>): NutrientTotals {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;
  let sugar = 0;
  let sodiumMg = 0;

  for (const item of items) {
    calories += item.calories || 0;
    protein += item.protein || 0;
    carbs += item.carbs || 0;
    fat += item.fat || 0;
    fiber += item.fiber || 0;
    sugar += item.sugar || 0;
    sodiumMg += item.sodiumMg || 0;
  }

  return {
    calories: Math.round(calories),
    protein: round1(protein),
    carbs: round1(carbs),
    fat: round1(fat),
    fiber: round1(fiber),
    sugar: round1(sugar),
    sodiumMg: Math.round(sodiumMg),
  };
}

export function createMealEntry(
  food: FoodItem,
  grams: number,
  date: string,
  mealType: MealEntry['mealType']
): MealEntry {
  const scaled = scaleFoodNutrients(food, grams);
  return {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date,
    mealType,
    foodId: food.id,
    foodName: food.name,
    brand: food.brand,
    diet: food.diet,
    grams: Math.round(grams),
    ...scaled,
    createdAt: Date.now(),
  };
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function fmtNum(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? round1(kg * 2.20462) : round1(kg);
}

export function displayToKg(val: number, unit: WeightUnit): number {
  return unit === 'lb' ? round1(val / 2.20462) : round1(val);
}

export function macroCalories(protein: number, carbs: number, fat: number): number {
  return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, { factor: number; label: string; desc: string }> = {
  sedentary: { factor: 1.2, label: 'Sedentary', desc: 'Desk job, little exercise' },
  light: { factor: 1.375, label: 'Lightly active', desc: '1–3 workouts/week' },
  moderate: { factor: 1.55, label: 'Moderate', desc: '3–5 workouts/week' },
  active: { factor: 1.725, label: 'Very active', desc: '6–7 workouts/week' },
  very_active: { factor: 1.9, label: 'Athlete', desc: 'Hard daily training + active job' },
};

const OBJECTIVE_ADJUSTMENTS: Record<GoalObjective, { delta: number; label: string; proteinPerKg: number }> = {
  cut: { delta: -450, label: 'Fat Loss (-450)', proteinPerKg: 2.0 },
  gentle_cut: { delta: -250, label: 'Gentle Cut (-250)', proteinPerKg: 1.9 },
  maintain: { delta: 0, label: 'Maintain', proteinPerKg: 1.7 },
  lean_bulk: { delta: 250, label: 'Lean Gain (+250)', proteinPerKg: 1.8 },
  bulk: { delta: 450, label: 'Mass Gain (+450)', proteinPerKg: 1.8 },
};

export const ACTIVITY_OPTIONS = (Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]).map((k) => ({
  id: k,
  ...ACTIVITY_MULTIPLIERS[k],
}));

export const OBJECTIVE_OPTIONS = (Object.keys(OBJECTIVE_ADJUSTMENTS) as GoalObjective[]).map((k) => ({
  id: k,
  ...OBJECTIVE_ADJUSTMENTS[k],
}));

export function calculateGoalsFromProfile(profile: CalculatorProfile): {
  bmr: number;
  tdee: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugarLimit: number;
  sodiumLimitMg: number;
  waterMl: number;
} {
  const baseBmr =
    10 * profile.weightKg +
    6.25 * profile.heightCm -
    5 * profile.age +
    (profile.sex === 'male' ? 5 : -161);
  const bmr = Math.round(Math.max(1100, baseBmr));
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[profile.activity].factor);
  const obj = OBJECTIVE_ADJUSTMENTS[profile.objective];
  const calories = Math.max(1200, Math.round((tdee + obj.delta) / 10) * 10);

  const protein = Math.round(Math.min((calories * 0.4) / 4, Math.max(60, profile.weightKg * obj.proteinPerKg)));
  const fat = Math.round(Math.max(35, (calories * 0.26) / 9));
  const remainingKcal = Math.max(200, calories - protein * 4 - fat * 9);
  const carbs = Math.round(remainingKcal / 4);
  const fiber = Math.round(Math.max(25, Math.min(48, (calories / 1000) * 14)));
  const sugarLimit = Math.round(Math.max(25, Math.min(75, (calories * 0.1) / 4)));
  const sodiumLimitMg = 2300;
  const waterMl = Math.round(Math.max(1800, Math.min(5000, profile.weightKg * 38)) / 100) * 100;

  return { bmr, tdee, calories, protein, carbs, fat, fiber, sugarLimit, sodiumLimitMg, waterMl };
}

export function recipeToFoodItem(recipe: {
  id: string;
  name: string;
  diet: FoodItem['diet'];
  servings: number;
  totalGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
}): FoodItem {
  const safeGrams = Math.max(1, recipe.totalGrams);
  const per100 = 100 / safeGrams;
  const servingGrams = Math.max(1, Math.round(safeGrams / Math.max(0.5, recipe.servings)));
  return {
    id: recipe.id,
    name: recipe.name,
    brand: 'Saved recipe',
    category: 'sabzi',
    diet: recipe.diet,
    state: 'cooked',
    calories: round1(recipe.calories * per100),
    protein: round1(recipe.protein * per100),
    carbs: round1(recipe.carbs * per100),
    fat: round1(recipe.fat * per100),
    fiber: round1(recipe.fiber * per100),
    sugar: round1(recipe.sugar * per100),
    sodiumMg: Math.round(recipe.sodiumMg * per100),
    defaultServingLabel: '1 serving',
    defaultServingGrams: servingGrams,
    source: 'custom',
    isCustom: true,
  };
}
