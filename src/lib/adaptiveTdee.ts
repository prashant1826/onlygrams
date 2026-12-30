import type { GoalObjective, MealEntry, WeightEntry } from '../types';
import { getTodayKey, shiftDateKey } from './date';

export interface AdaptiveTdeeResult {
  confidence: 'insufficient' | 'moderate' | 'high';
  windowDays: number;
  loggedDays: number;
  weighIns: number;
  avgIntake: number | null;
  weightDeltaKgPerWeek: number | null;
  estimatedTdee: number | null;
  suggestedCalories: number | null;
  deltaFromCurrent: number | null;
  summary: string;
}

const OBJECTIVE_CAL_DELTA: Record<GoalObjective, number> = {
  cut: -450,
  gentle_cut: -250,
  maintain: 0,
  lean_bulk: 250,
  bulk: 450,
};

function parseDayMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y || 2025, (m || 1) - 1, d || 1);
}

/**
 * Computes estimated maintenance calories (Adaptive TDEE) from real logged
 * daily calorie intake and rolling body-weight change over the last 28 days.
 * Formula: TDEE ≈ avgDailyIntake - ((weightChangeKg / daysSpan) * 7700)
 */
export function computeAdaptiveTdee(
  mealLogs: MealEntry[],
  weightLogs: WeightEntry[],
  currentGoalCalories: number,
  objective: GoalObjective,
  referenceDate = getTodayKey()
): AdaptiveTdeeResult {
  const windowDays = 28;
  const startKey = shiftDateKey(referenceDate, -(windowDays - 1));

  // Aggregate daily calories across days inside the window (excluding future dates)
  const dayTotals = new Map<string, number>();
  for (const entry of mealLogs) {
    if (entry.date < startKey || entry.date > referenceDate) continue;
    dayTotals.set(entry.date, (dayTotals.get(entry.date) || 0) + entry.calories);
  }

  // Filter out obviously incomplete partial logs (< 600 kcal) for cleaner average
  const validDayCals = Array.from(dayTotals.entries())
    .filter(([, kcal]) => kcal >= 600)
    .map(([, kcal]) => kcal);
  const loggedDays = validDayCals.length;

  const recentWeights = weightLogs
    .filter((w) => w.date >= startKey && w.date <= referenceDate && Number.isFinite(w.weightKg))
    .sort((a, b) => a.date.localeCompare(b.date));
  const weighIns = recentWeights.length;

  if (loggedDays < 7 || weighIns < 3) {
    return {
      confidence: 'insufficient',
      windowDays,
      loggedDays,
      weighIns,
      avgIntake: validDayCals.length
        ? Math.round(validDayCals.reduce((s, v) => s + v, 0) / validDayCals.length)
        : null,
      weightDeltaKgPerWeek: null,
      estimatedTdee: null,
      suggestedCalories: null,
      deltaFromCurrent: null,
      summary: `Log at least 7 full food days (${loggedDays}/7) and 3 weigh-ins (${weighIns}/3) to unlock adaptive coaching.`,
    };
  }

  const spanDays = Math.max(
    4,
    (parseDayMs(recentWeights[recentWeights.length - 1].date) - parseDayMs(recentWeights[0].date)) /
      86_400_000
  );

  // Simple ordinary least-squares slope of weight (kg/day) reduces water-weight noise
  const xMean = recentWeights.reduce((s, w) => s + parseDayMs(w.date) / 86_400_000, 0) / weighIns;
  const yMean = recentWeights.reduce((s, w) => s + w.weightKg, 0) / weighIns;
  let num = 0;
  let den = 0;
  for (const w of recentWeights) {
    const x = parseDayMs(w.date) / 86_400_000 - xMean;
    num += x * (w.weightKg - yMean);
    den += x * x;
  }

  const rawKgPerDay =
    den > 0.5
      ? num / den
      : (recentWeights[recentWeights.length - 1].weightKg - recentWeights[0].weightKg) / spanDays;
  const clampedKgPerDay = Math.max(-0.22, Math.min(0.22, rawKgPerDay));
  const weightDeltaKgPerWeek = Math.round(clampedKgPerDay * 7 * 100) / 100;

  const avgIntake = Math.round(validDayCals.reduce((s, v) => s + v, 0) / validDayCals.length);
  const dailyEnergyBalance = clampedKgPerDay * 7700;
  const rawTdee = avgIntake - dailyEnergyBalance;
  const estimatedTdee = Math.max(1200, Math.min(5500, Math.round(rawTdee / 10) * 10));

  const targetDelta = OBJECTIVE_CAL_DELTA[objective] ?? 0;
  const rawSuggested = estimatedTdee + targetDelta;
  // Cap weekly adjustment gently at ±250 kcal from current goal to avoid jarring swings
  const gentleShift = Math.max(-250, Math.min(250, rawSuggested - currentGoalCalories));
  const suggestedCalories = Math.max(
    1200,
    Math.min(6000, Math.round((currentGoalCalories + gentleShift) / 10) * 10)
  );
  const deltaFromCurrent = suggestedCalories - currentGoalCalories;

  const confidence: AdaptiveTdeeResult['confidence'] =
    loggedDays >= 14 && weighIns >= 5 && spanDays >= 10 ? 'high' : 'moderate';

  const trendPhrase =
    Math.abs(weightDeltaKgPerWeek) < 0.08
      ? 'Weight held steady'
      : weightDeltaKgPerWeek < 0
        ? `Trending down ${Math.abs(weightDeltaKgPerWeek).toFixed(2)} kg/wk`
        : `Trending up ${weightDeltaKgPerWeek.toFixed(2)} kg/wk`;

  const actionPhrase =
    Math.abs(deltaFromCurrent) < 40
      ? 'Your current calorie target looks spot-on.'
      : `Suggesting ${deltaFromCurrent > 0 ? '+' : ''}${deltaFromCurrent} kcal/day to align with your goal.`;

  return {
    confidence,
    windowDays,
    loggedDays,
    weighIns,
    avgIntake,
    weightDeltaKgPerWeek,
    estimatedTdee,
    suggestedCalories,
    deltaFromCurrent,
    summary: `${trendPhrase}. ${actionPhrase}`,
  };
}
