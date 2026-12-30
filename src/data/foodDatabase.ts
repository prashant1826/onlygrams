import type { FoodCategory, FoodItem } from '../types';
import { INDIAN_STAPLES } from './indianStaples';
import { VEGETABLES_AND_FRUITS } from './vegetablesAndFruits';
import { SNACKS_AND_EXTRAS } from './snacksAndExtras';
import { INDIAN_BRANDS } from './indianBrands';
import { INDIAN_BRANDS_MORE } from './indianBrandsMore';
import { INDIAN_CHAINS } from './indianChains';
import { STREET_MITHAI_REGIONAL } from './streetMithaiRegional';
import { IFCT_2017_FOODS } from './ifct2017';

export const BASE_FOODS: FoodItem[] = [
  ...IFCT_2017_FOODS,
  ...INDIAN_CHAINS,
  ...INDIAN_BRANDS_MORE,
  ...INDIAN_BRANDS,
  ...STREET_MITHAI_REGIONAL,
  ...INDIAN_STAPLES,
  ...VEGETABLES_AND_FRUITS,
  ...SNACKS_AND_EXTRAS,
];

export interface CategoryMeta {
  id: FoodCategory;
  label: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  { id: 'restaurant', label: 'Restaurants & Chains' },
  { id: 'packaged', label: 'Packaged' },
  { id: 'dal', label: 'Dals & Beans' },
  { id: 'bread', label: 'Rotis & Bread' },
  { id: 'rice', label: 'Rice & Grains' },
  { id: 'tiffin', label: 'Tiffin & Oats' },
  { id: 'dairy', label: 'Dairy' },
  { id: 'protein', label: 'Protein' },
  { id: 'sabzi', label: 'Sabzis' },
  { id: 'vegetable', label: 'Vegetables' },
  { id: 'fruit', label: 'Fruits' },
  { id: 'snack', label: 'Snacks & Street' },
  { id: 'nut', label: 'Nuts & Seeds' },
  { id: 'sweet', label: 'Mithai & Sweets' },
  { id: 'oil', label: 'Oils & Sides' },
  { id: 'drink', label: 'Drinks' },
];

export function getCategoryLabel(id: FoodCategory): string {
  return CATEGORY_LIST.find((c) => c.id === id)?.label ?? id;
}

export function mergeFoodCatalog(
  customFoods: FoodItem[],
  foodOverrides: Record<string, Partial<FoodItem>>
): FoodItem[] {
  const overriddenBase = BASE_FOODS.map((food) => {
    const patch = foodOverrides[food.id];
    if (!patch) return food;
    return {
      ...food,
      ...patch,
      id: food.id,
      isOverridden: true,
    };
  });
  return [...customFoods, ...overriddenBase];
}
