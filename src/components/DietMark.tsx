import type { DietType } from '../types';

export function getDietLabel(diet: DietType): string {
  if (diet === 'veg') return 'Veg';
  if (diet === 'egg') return 'Egg';
  return 'Non-Veg';
}

export function getDietTextClass(diet: DietType): string {
  if (diet === 'veg') return 'text-[var(--px-carbs)]';
  if (diet === 'egg') return 'text-[var(--px-cal)]';
  return 'text-[var(--px-fat)]';
}
