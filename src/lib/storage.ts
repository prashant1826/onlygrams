import { BASE_FOODS } from '../data/foodDatabase';
import type { AppState, MealEntry, MealType, WeightEntry } from '../types';
import { getTodayKey, shiftDateKey } from './date';
import { createMealEntry } from './nutrition';

export const STORAGE_KEY = 'sutra_nutrition_v1';

export const DEFAULT_STATE: AppState = {
  version: 1,
  theme: 'dark',
  accent: 'blue',
  goals: {
    calories: 2200,
    protein: 140,
    carbs: 240,
    fat: 70,
    fiber: 30,
    sugarLimit: 50,
    sodiumLimitMg: 2300,
    waterMl: 3000,
    weightUnit: 'kg',
    profile: {
      sex: 'male',
      age: 26,
      heightCm: 175,
      weightKg: 74,
      activity: 'moderate',
      objective: 'gentle_cut',
    },
  },
  mealLogs: [],
  waterLogs: {},
  weightLogs: [],
  recipes: [],
  customFoods: [],
  foodOverrides: {},
};

const VALID_ACCENTS = new Set(['blue', 'sage', 'lavender', 'peach']);

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const accent = parsed.accent && VALID_ACCENTS.has(parsed.accent) ? parsed.accent : 'blue';
    const loadedGoals: Partial<AppState['goals']> = parsed.goals ?? {};
    return {
      version: 1,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      accent,
      goals: {
        ...DEFAULT_STATE.goals,
        ...loadedGoals,
        fiber:
          typeof loadedGoals.fiber === 'number' && Number.isFinite(loadedGoals.fiber)
            ? loadedGoals.fiber
            : DEFAULT_STATE.goals.fiber,
        sugarLimit:
          typeof loadedGoals.sugarLimit === 'number' && Number.isFinite(loadedGoals.sugarLimit)
            ? loadedGoals.sugarLimit
            : DEFAULT_STATE.goals.sugarLimit,
        sodiumLimitMg:
          typeof loadedGoals.sodiumLimitMg === 'number' && Number.isFinite(loadedGoals.sodiumLimitMg)
            ? loadedGoals.sodiumLimitMg
            : DEFAULT_STATE.goals.sodiumLimitMg,
        profile: {
          ...DEFAULT_STATE.goals.profile,
          ...(loadedGoals.profile ?? {}),
        },
      },
      mealLogs: Array.isArray(parsed.mealLogs) ? parsed.mealLogs : [],
      waterLogs: parsed.waterLogs && typeof parsed.waterLogs === 'object' ? parsed.waterLogs : {},
      weightLogs: Array.isArray(parsed.weightLogs) ? parsed.weightLogs : [],
      recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
      customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : [],
      foodOverrides:
        parsed.foodOverrides && typeof parsed.foodOverrides === 'object' ? parsed.foodOverrides : {},
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist state to localStorage:', err);
  }
}

function findFood(id: string) {
  return BASE_FOODS.find((f) => f.id === id);
}

/** Generates 14 realistic Indian home + fitness days for users who want to preview Stats immediately. */
export function buildSampleHistory(): {
  mealLogs: MealEntry[];
  waterLogs: Record<string, number>;
  weightLogs: WeightEntry[];
} {
  const today = getTodayKey();
  const mealLogs: MealEntry[] = [];
  const waterLogs: Record<string, number> = {};
  const weightLogs: WeightEntry[] = [];

  const breakfastTemplates: Array<Array<[string, number]>> = [
    [
      ['pro-egg-boiled', 150],
      ['bread-brown', 60],
      ['fruit-banana-robusta', 118],
      ['drk-masala-chai', 150],
    ],
    [
      ['tiffin-poha', 200],
      ['dairy-curd', 150],
      ['nut-peanuts-roasted', 25],
      ['pro-whey-conc', 33],
    ],
    [
      ['tiffin-idli', 180],
      ['dal-sambar', 200],
      ['oil-coconut-chutney', 35],
      ['pro-egg-white', 100],
    ],
    [
      ['tiffin-besan-chilla', 170],
      ['dairy-paneer-lowfat', 80],
      ['drk-black-coffee', 240],
    ],
    [
      ['tiffin-oats-raw', 60],
      ['dairy-milk-toned', 250],
      ['pro-whey-iso', 30],
      ['fruit-apple', 140],
    ],
  ];

  const lunchTemplates: Array<Array<[string, number]>> = [
    [
      ['bread-roti', 105],
      ['dal-toor-cooked', 200],
      ['pro-chicken-breast-cooked', 150],
      ['veg-cucumber', 120],
    ],
    [
      ['rice-basmati-cooked', 220],
      ['dal-rajma-cooked', 220],
      ['dairy-curd', 150],
      ['veg-tomato', 100],
    ],
    [
      ['bread-roti', 105],
      ['sabzi-palak-paneer', 200],
      ['dal-moong-cooked', 150],
      ['veg-onion', 60],
    ],
    [
      ['rice-white-cooked', 200],
      ['pro-chicken-curry', 200],
      ['sabzi-bhindi-masala', 120],
      ['veg-carrot', 80],
    ],
  ];

  const dinnerTemplates: Array<Array<[string, number]>> = [
    [
      ['bread-roti', 70],
      ['pro-chicken-tikka', 180],
      ['sabzi-mixed-veg', 150],
      ['dairy-chaas', 200],
    ],
    [
      ['rice-jeera', 150],
      ['dal-masoor-cooked', 180],
      ['pro-egg-bhurji', 150],
      ['veg-spinach', 80],
    ],
    [
      ['bread-roti', 70],
      ['dairy-paneer-lowfat', 140],
      ['sabzi-aloo-gobi', 150],
      ['veg-cucumber', 100],
    ],
    [
      ['rice-khichdi', 260],
      ['dairy-curd-lowfat', 150],
      ['pro-soya-chunks-boiled', 150],
    ],
  ];

  const snackTemplates: Array<Array<[string, number]>> = [
    [
      ['snk-makhana-roasted', 30],
      ['fruit-guava', 120],
      ['nut-almonds', 20],
    ],
    [
      ['snk-roasted-chana', 35],
      ['fruit-pomegranate', 100],
      ['pro-whey-conc', 33],
    ],
    [
      ['dairy-greek-yogurt', 150],
      ['nut-peanut-butter-unsweet', 20],
      ['fruit-apple', 150],
    ],
    [
      ['snk-dhokla', 100],
      ['drk-coconut-water', 240],
      ['nut-walnuts', 15],
    ],
  ];

  const waterPattern = [2750, 3250, 3000, 2500, 3500, 3000, 2250, 3250, 3000, 3500, 2750, 3000, 3250, 1500];
  let currentWeight = 74.8;

  for (let i = 13; i >= 0; i--) {
    const dateKey = shiftDateKey(today, -i);
    const idx = 13 - i;

    const addGroup = (items: Array<[string, number]>, mealType: MealType) => {
      for (const [foodId, grams] of items) {
        const food = findFood(foodId);
        if (food) {
          mealLogs.push(createMealEntry(food, grams, dateKey, mealType));
        }
      }
    };

    // Keep today partial so remaining macros hero looks realistic right away
    addGroup(breakfastTemplates[idx % breakfastTemplates.length], 'breakfast');
    addGroup(lunchTemplates[idx % lunchTemplates.length], 'lunch');
    if (i > 0) {
      addGroup(dinnerTemplates[idx % dinnerTemplates.length], 'dinner');
      addGroup(snackTemplates[idx % snackTemplates.length], 'snacks');
    } else {
      addGroup([['fruit-apple', 140], ['nut-almonds', 20]], 'snacks');
    }

    waterLogs[dateKey] = waterPattern[idx];

    if (idx % 1 === 0) {
      const wobble = [0, -0.2, 0.15, -0.25, 0.05, -0.15, -0.1, 0.1, -0.2, -0.15, 0.05, -0.15, -0.1, -0.05][idx];
      currentWeight = Math.round((currentWeight + wobble) * 10) / 10;
      weightLogs.push({
        id: `wt_sample_${dateKey}`,
        date: dateKey,
        weightKg: currentWeight,
      });
    }
  }

  return { mealLogs, waterLogs, weightLogs };
}
