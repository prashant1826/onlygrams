import type {
  MealEntry,
  MealType,
  NutrientTotals,
  NutritionGoals,
  StatsRange,
  WeightEntry,
} from '../types';
import { getDateRangeKeys, shiftDateKey } from './date';
import { EMPTY_TOTALS, round1, sumNutrients } from './nutrition';

export interface DailyStatRow extends NutrientTotals {
  date: string;
  waterMl: number;
  weightKg: number | null;
  weightRolling7Kg: number | null;
  hasMeals: boolean;
  entryCount: number;
  byMeal: Record<MealType, NutrientTotals>;
  deltaCalories: number;
}

export interface ContributorItem {
  foodName: string;
  brand?: string;
  count: number;
  totalGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface DetailedStatsResult {
  rangeKeys: string[];
  dailyRows: DailyStatRow[];
  loggedDaysCount: number;
  waterLoggedDaysCount: number;
  avg: NutrientTotals & { waterMl: number };
  avgDeltaCalories: number;
  macroSplitPct: { protein: number; carbs: number; fat: number };
  calorieHitDays: number;
  proteinHitDays: number;
  waterHitDays: number;
  streakDays: number;
  mealDistribution: Array<{
    mealType: MealType;
    avgCalories: number;
    avgProtein: number;
    avgCarbs: number;
    avgFat: number;
    sharePct: number;
  }>;
  topFoods: ContributorItem[];
  weightSummary: {
    latest: number | null;
    start: number | null;
    min: number | null;
    max: number | null;
    delta: number | null;
    weeklyRate: number | null;
    points: Array<{ date: string; weightKg: number; rolling7Kg: number }>;
  };
}

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

export function computeDetailedStats(
  mealLogs: MealEntry[],
  waterLogs: Record<string, number>,
  weightLogs: WeightEntry[],
  goals: NutritionGoals,
  endDateKey: string,
  rangeDays: StatsRange
): DetailedStatsResult {
  const rangeKeys = getDateRangeKeys(endDateKey, rangeDays);

  // Group meals by date
  const mealsByDate = new Map<string, MealEntry[]>();
  for (const m of mealLogs) {
    const arr = mealsByDate.get(m.date);
    if (arr) arr.push(m);
    else mealsByDate.set(m.date, [m]);
  }

  // Sort weight logs chronologically (latest entry wins if multiple per date)
  const weightByDate = new Map<string, number>();
  const sortedWeights = [...weightLogs].sort((a, b) => a.date.localeCompare(b.date));
  for (const w of sortedWeights) {
    weightByDate.set(w.date, w.weightKg);
  }

  const getRollingWeight = (dateKey: string): number | null => {
    const vals: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const k = shiftDateKey(dateKey, -i);
      const w = weightByDate.get(k);
      if (w !== undefined) vals.push(w);
    }
    if (vals.length === 0) return null;
    return round1(vals.reduce((s, v) => s + v, 0) / vals.length);
  };

  const dailyRows: DailyStatRow[] = rangeKeys.map((date) => {
    const entries = mealsByDate.get(date) ?? [];
    const total = entries.length > 0 ? sumNutrients(entries) : { ...EMPTY_TOTALS };
    const byMeal: Record<MealType, NutrientTotals> = {
      breakfast: { ...EMPTY_TOTALS },
      lunch: { ...EMPTY_TOTALS },
      dinner: { ...EMPTY_TOTALS },
      snacks: { ...EMPTY_TOTALS },
    };
    for (const type of MEAL_ORDER) {
      const group = entries.filter((e) => e.mealType === type);
      if (group.length > 0) byMeal[type] = sumNutrients(group);
    }

    const weightKg = weightByDate.get(date) ?? null;
    return {
      date,
      ...total,
      waterMl: waterLogs[date] || 0,
      weightKg,
      weightRolling7Kg: weightKg !== null ? getRollingWeight(date) : null,
      hasMeals: entries.length > 0,
      entryCount: entries.length,
      byMeal,
      deltaCalories: total.calories - goals.calories,
    };
  });

  const loggedRows = dailyRows.filter((r) => r.hasMeals);
  const loggedDaysCount = loggedRows.length;
  const waterLoggedRows = dailyRows.filter((r) => r.waterMl > 0);
  const waterLoggedDaysCount = waterLoggedRows.length;

  const summed = sumNutrients(loggedRows);
  const denom = Math.max(1, loggedDaysCount);
  const waterDenom = Math.max(1, waterLoggedDaysCount);

  const avg = {
    calories: loggedDaysCount ? Math.round(summed.calories / denom) : 0,
    protein: loggedDaysCount ? round1(summed.protein / denom) : 0,
    carbs: loggedDaysCount ? round1(summed.carbs / denom) : 0,
    fat: loggedDaysCount ? round1(summed.fat / denom) : 0,
    fiber: loggedDaysCount ? round1(summed.fiber / denom) : 0,
    sugar: loggedDaysCount ? round1(summed.sugar / denom) : 0,
    sodiumMg: loggedDaysCount ? Math.round(summed.sodiumMg / denom) : 0,
    waterMl: waterLoggedDaysCount
      ? Math.round(waterLoggedRows.reduce((s, r) => s + r.waterMl, 0) / waterDenom)
      : 0,
  };

  const pKcal = avg.protein * 4;
  const cKcal = avg.carbs * 4;
  const fKcal = avg.fat * 9;
  const macroSumKcal = pKcal + cKcal + fKcal;

  const macroSplitPct =
    macroSumKcal > 0
      ? {
          protein: Math.round((pKcal / macroSumKcal) * 100),
          carbs: Math.round((cKcal / macroSumKcal) * 100),
          fat: Math.max(0, 100 - Math.round((pKcal / macroSumKcal) * 100) - Math.round((cKcal / macroSumKcal) * 100)),
        }
      : { protein: 0, carbs: 0, fat: 0 };

  const calorieTol = goals.calories * 0.1;
  const calorieHitDays = loggedRows.filter(
    (r) => Math.abs(r.calories - goals.calories) <= calorieTol
  ).length;
  const proteinHitDays = loggedRows.filter((r) => r.protein >= goals.protein * 0.9).length;
  const waterHitDays = dailyRows.filter((r) => r.waterMl >= goals.waterMl).length;

  // Logging streak ending at endDateKey (or yesterday if endDateKey isn't logged yet)
  let streakDays = 0;
  let cursor = mealsByDate.has(endDateKey) ? endDateKey : shiftDateKey(endDateKey, -1);
  while (mealsByDate.has(cursor) && streakDays < 365) {
    streakDays++;
    cursor = shiftDateKey(cursor, -1);
  }

  // Meal distribution across logged days
  const totalAvgKcal = Math.max(1, avg.calories);
  const mealDistribution = MEAL_ORDER.map((mealType) => {
    const mealSum = sumNutrients(loggedRows.map((r) => r.byMeal[mealType]));
    const avgCalories = loggedDaysCount ? Math.round(mealSum.calories / denom) : 0;
    return {
      mealType,
      avgCalories,
      avgProtein: loggedDaysCount ? round1(mealSum.protein / denom) : 0,
      avgCarbs: loggedDaysCount ? round1(mealSum.carbs / denom) : 0,
      avgFat: loggedDaysCount ? round1(mealSum.fat / denom) : 0,
      sharePct: loggedDaysCount ? Math.round((avgCalories / totalAvgKcal) * 100) : 0,
    };
  });

  // Top food contributors inside range
  const rangeSet = new Set(rangeKeys);
  const foodAgg = new Map<string, ContributorItem>();
  for (const m of mealLogs) {
    if (!rangeSet.has(m.date)) continue;
    const key = m.foodName.toLowerCase();
    const existing = foodAgg.get(key);
    if (existing) {
      existing.count += 1;
      existing.totalGrams += m.grams;
      existing.calories += m.calories;
      existing.protein = round1(existing.protein + m.protein);
      existing.carbs = round1(existing.carbs + m.carbs);
      existing.fat = round1(existing.fat + m.fat);
      existing.fiber = round1(existing.fiber + m.fiber);
    } else {
      foodAgg.set(key, {
        foodName: m.foodName,
        brand: m.brand,
        count: 1,
        totalGrams: m.grams,
        calories: m.calories,
        protein: round1(m.protein),
        carbs: round1(m.carbs),
        fat: round1(m.fat),
        fiber: round1(m.fiber),
      });
    }
  }

  // Weight summary for range
  const rangeWeightPoints = sortedWeights
    .filter((w) => rangeSet.has(w.date))
    .reduce<Array<{ date: string; weightKg: number; rolling7Kg: number }>>((acc, curr) => {
      const existingIdx = acc.findIndex((p) => p.date === curr.date);
      const rolling = getRollingWeight(curr.date) ?? curr.weightKg;
      const point = { date: curr.date, weightKg: curr.weightKg, rolling7Kg: rolling };
      if (existingIdx >= 0) acc[existingIdx] = point;
      else acc.push(point);
      return acc;
    }, []);

  const wVals = rangeWeightPoints.map((p) => p.weightKg);
  const latestAllWeight = sortedWeights.length ? sortedWeights[sortedWeights.length - 1].weightKg : null;
  const startWeight = wVals.length ? wVals[0] : null;
  const latestRangeWeight = wVals.length ? wVals[wVals.length - 1] : latestAllWeight;
  const deltaWeight =
    rangeWeightPoints.length >= 2 ? round1(wVals[wVals.length - 1] - wVals[0]) : null;

  let weeklyRate: number | null = null;
  if (rangeWeightPoints.length >= 2 && deltaWeight !== null) {
    const firstDt = new Date(`${rangeWeightPoints[0].date}T12:00:00`);
    const lastDt = new Date(`${rangeWeightPoints[rangeWeightPoints.length - 1].date}T12:00:00`);
    const daysSpan = Math.max(1, (lastDt.getTime() - firstDt.getTime()) / (1000 * 60 * 60 * 24));
    weeklyRate = round1((deltaWeight / daysSpan) * 7);
  }

  return {
    rangeKeys,
    dailyRows,
    loggedDaysCount,
    waterLoggedDaysCount,
    avg,
    avgDeltaCalories: loggedDaysCount ? avg.calories - goals.calories : 0,
    macroSplitPct,
    calorieHitDays,
    proteinHitDays,
    waterHitDays,
    streakDays,
    mealDistribution,
    topFoods: Array.from(foodAgg.values()),
    weightSummary: {
      latest: latestRangeWeight,
      start: startWeight,
      min: wVals.length ? Math.min(...wVals) : null,
      max: wVals.length ? Math.max(...wVals) : null,
      delta: deltaWeight,
      weeklyRate,
      points: rangeWeightPoints,
    },
  };
}

function escapeCsvCell(val: string | number | null): string {
  const str = val === null || val === undefined ? '' : String(val);
  // Protect spreadsheets against formula injection on untrusted text
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportDailyStatsCsv(rows: DailyStatRow[], goalCalories: number): void {
  const header = [
    'Date',
    'Calories (kcal)',
    'Delta vs Goal (kcal)',
    'Protein (g)',
    'Carbs (g)',
    'Fat (g)',
    'Fiber (g)',
    'Sugar (g)',
    'Sodium (mg)',
    'Water (ml)',
    'Weight (kg)',
    'Entries',
  ];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.date,
        r.hasMeals ? r.calories : '',
        r.hasMeals ? r.calories - goalCalories : '',
        r.hasMeals ? r.protein : '',
        r.hasMeals ? r.carbs : '',
        r.hasMeals ? r.fat : '',
        r.hasMeals ? r.fiber : '',
        r.hasMeals ? r.sugar : '',
        r.hasMeals ? r.sodiumMg : '',
        r.waterMl || '',
        r.weightKg ?? '',
        r.entryCount,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `onlygrams-nutrition-stats-${rows[0]?.date ?? 'export'}-to-${rows[rows.length - 1]?.date ?? 'today'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
