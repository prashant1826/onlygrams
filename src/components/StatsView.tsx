import { useMemo, useState } from 'react';
import { Check, Download, Plus, Trash2 } from 'lucide-react';
import { formatCompactDate } from '../lib/date';
import { computeAdaptiveTdee } from '../lib/adaptiveTdee';
import { displayToKg, fmtNum, kgToDisplay } from '../lib/nutrition';
import { computeDetailedStats, exportDailyStatsCsv } from '../lib/stats';
import type { MealEntry, MealType, NutritionGoals, StatsRange, WeightEntry } from '../types';
import { AdaptiveCoachCard } from './AdaptiveCoachCard';
import { MacroSplitDonut, WeeklyBarChart, WeightTrendChart } from './Charts';

interface StatsViewProps {
  selectedDate: string;
  goals: NutritionGoals;
  mealLogs: MealEntry[];
  waterLogs: Record<string, number>;
  weightLogs: WeightEntry[];
  onLogWeight: (date: string, weightKg: number) => void;
  onDeleteWeight: (id: string) => void;
  onApplyCalorieTarget: (suggestedCalories: number) => void;
  onLoadSample: () => void;
  onToast: (msg: string) => void;
}

type TrendMetric =
  | 'calories'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'waterMl'
  | 'fiber'
  | 'sugar'
  | 'sodiumMg';

type RankMode = 'count' | 'protein' | 'calories' | 'carbs' | 'fat' | 'fiber';

const METRIC_META: Record<
  TrendMetric,
  { label: string; unit: string; color: string; decimals: number }
> = {
  calories: { label: 'Calories', unit: 'kcal', color: 'var(--px-cal)', decimals: 0 },
  protein: { label: 'Protein', unit: 'g', color: 'var(--px-protein)', decimals: 1 },
  carbs: { label: 'Carbs', unit: 'g', color: 'var(--px-carbs)', decimals: 1 },
  fat: { label: 'Fat', unit: 'g', color: 'var(--px-fat)', decimals: 1 },
  waterMl: { label: 'Water', unit: 'ml', color: 'var(--px-water)', decimals: 0 },
  fiber: { label: 'Fiber', unit: 'g', color: 'var(--px-carbs)', decimals: 1 },
  sugar: { label: 'Sugar', unit: 'g', color: 'var(--px-cal)', decimals: 1 },
  sodiumMg: { label: 'Sodium', unit: 'mg', color: 'var(--px-on-surface-variant)', decimals: 0 },
};

const MEAL_NAMES: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks',
};

const MEAL_COLORS: Record<MealType, string> = {
  breakfast: 'var(--px-cal)',
  lunch: 'var(--px-carbs)',
  dinner: 'var(--px-protein)',
  snacks: 'var(--px-fat)',
};

export function StatsView({
  selectedDate,
  goals,
  mealLogs,
  waterLogs,
  weightLogs,
  onLogWeight,
  onDeleteWeight,
  onApplyCalorieTarget,
  onLoadSample,
  onToast,
}: StatsViewProps) {
  const [range, setRange] = useState<StatsRange>(7);
  const [metric, setMetric] = useState<TrendMetric>('calories');
  const [rankMode, setRankMode] = useState<RankMode>('protein');
  const [weightInput, setWeightInput] = useState('');
  const [weightDate, setWeightDate] = useState(selectedDate);
  const [weightErr, setWeightErr] = useState('');

  const stats = useMemo(
    () => computeDetailedStats(mealLogs, waterLogs, weightLogs, goals, selectedDate, range),
    [mealLogs, waterLogs, weightLogs, goals, selectedDate, range]
  );

  const adaptiveTdee = useMemo(
    () => computeAdaptiveTdee(mealLogs, weightLogs, goals.calories, goals.profile.objective, selectedDate),
    [mealLogs, weightLogs, goals.calories, goals.profile.objective, selectedDate]
  );

  const meta = METRIC_META[metric];
  const metricGoal =
    metric === 'calories'
      ? goals.calories
      : metric === 'protein'
        ? goals.protein
        : metric === 'carbs'
          ? goals.carbs
          : metric === 'fat'
            ? goals.fat
            : metric === 'waterMl'
              ? goals.waterMl
              : metric === 'fiber'
                ? goals.fiber
                : metric === 'sugar'
                  ? goals.sugarLimit
                  : metric === 'sodiumMg'
                    ? goals.sodiumLimitMg
                    : undefined;

  const barData = stats.dailyRows.map((r) => ({
    date: r.date,
    value: r[metric],
    hasData: metric === 'waterMl' ? r.waterMl > 0 : r.hasMeals,
  }));

  const metricAvg = stats.avg[metric];
  const activeVals = barData.filter((d) => d.hasData).map((d) => d.value);
  const metricMin = activeVals.length ? Math.min(...activeVals) : 0;
  const metricMax = activeVals.length ? Math.max(...activeVals) : 0;

  const rankedFoods = useMemo(() => {
    const list = [...stats.topFoods];
    list.sort((a, b) => b[rankMode] - a[rankMode]);
    return list.slice(0, 8);
  }, [stats.topFoods, rankMode]);

  const totalRankSum = useMemo(() => {
    if (rankMode === 'count') return Math.max(1, stats.topFoods.reduce((s, f) => s + f.count, 0));
    return Math.max(0.1, stats.topFoods.reduce((s, f) => s + f[rankMode], 0));
  }, [stats.topFoods, rankMode]);

  const sortedRecentWeights = useMemo(
    () => [...weightLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
    [weightLogs]
  );

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(weightInput);
    const min = goals.weightUnit === 'lb' ? 45 : 20;
    const max = goals.weightUnit === 'lb' ? 550 : 250;
    if (!Number.isFinite(num) || num < min || num > max) {
      setWeightErr(`Enter a valid weight (${min}–${max} ${goals.weightUnit}).`);
      return;
    }
    setWeightErr('');
    const kg = displayToKg(num, goals.weightUnit);
    onLogWeight(weightDate, kg);
    setWeightInput('');
  };

  const handleExport = () => {
    exportDailyStatsCsv(stats.dailyRows, goals.calories);
    onToast(`Exported ${range}-day stats CSV`);
  };

  const calHitPct = stats.loggedDaysCount
    ? Math.round((stats.calorieHitDays / stats.loggedDaysCount) * 100)
    : 0;
  const proHitPct = stats.loggedDaysCount
    ? Math.round((stats.proteinHitDays / stats.loggedDaysCount) * 100)
    : 0;
  const waterHitPct = Math.round((stats.waterHitDays / range) * 100);

  return (
    <div className="space-y-5">
      {/* Header & Material 3 Segmented Range Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight text-[var(--px-on-surface)]">
            Detailed Stats
          </h1>
          <p className="text-[13px] text-[var(--px-on-surface-variant)] font-num mt-0.5">
            {formatCompactDate(stats.rangeKeys[0])} –{' '}
            {formatCompactDate(stats.rangeKeys[stats.rangeKeys.length - 1])}
            {' · '}
            {stats.loggedDaysCount} of {range} days logged
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--px-surface-container)]">
            {([7, 14, 30] as StatsRange[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRange(d)}
                className={`m3-press px-4 min-h-[38px] rounded-full text-xs font-num inline-flex items-center gap-1 whitespace-nowrap ${
                  range === d
                    ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                    : 'text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]'
                }`}
              >
                {range === d ? <Check className="w-3 h-3" aria-hidden="true" /> : null}
                {d}d
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="m3-press min-h-[42px] px-4 rounded-full bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-high)] text-xs font-semibold text-[var(--px-on-surface)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Empty prompt helper */}
      {mealLogs.length === 0 && weightLogs.length === 0 ? (
        <div className="rounded-[24px] bg-[var(--px-primary-container)]/45 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-[var(--px-on-surface)]">
              Start logging meals to unlock your trends
            </div>
            <p className="text-xs text-[var(--px-on-surface-variant)] mt-0.5">
              Or load 14 realistic Indian sample days to preview all charts, rolling weight, and adherence metrics.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSample}
            className="m3-press min-h-[44px] px-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Load sample 14 days
          </button>
        </div>
      ) : null}

      {/* Consistency & Adherence KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-3.5">
        <div className="rounded-[24px] bg-[var(--px-surface-container)] p-4">
          <div className="text-xs text-[var(--px-on-surface-variant)]">Logging streak</div>
          <div className="font-display text-2xl font-bold font-num text-[var(--px-on-surface)] mt-1">
            {stats.streakDays}{' '}
            <span className="text-sm font-normal text-[var(--px-on-surface-variant)]">days</span>
          </div>
          <div className="text-[11px] text-[var(--px-on-surface-variant)] mt-0.5 font-num">
            {stats.loggedDaysCount}/{range} days logged
          </div>
        </div>

        <div className="rounded-[24px] bg-[var(--px-surface-container)] p-4">
          <div className="text-xs text-[var(--px-on-surface-variant)]">Avg vs goal</div>
          <div className="font-display text-2xl font-bold font-num text-[var(--px-on-surface)] mt-1">
            {stats.loggedDaysCount
              ? `${stats.avgDeltaCalories > 0 ? '+' : ''}${fmtNum(stats.avgDeltaCalories)}`
              : '—'}
          </div>
          <div className="text-[11px] text-[var(--px-on-surface-variant)] mt-0.5">
            {stats.loggedDaysCount
              ? stats.avgDeltaCalories <= 0
                ? 'kcal avg deficit'
                : 'kcal avg surplus'
              : 'No meal logs'}
          </div>
        </div>

        <div className="rounded-[24px] bg-[var(--px-surface-container)] p-4">
          <div className="text-xs text-[var(--px-on-surface-variant)]">Calorie target</div>
          <div
            className="font-display text-2xl font-bold font-num mt-1"
            style={{ color: 'var(--px-cal)' }}
          >
            {stats.loggedDaysCount ? `${calHitPct}%` : '—'}
          </div>
          <div className="text-[11px] text-[var(--px-on-surface-variant)] mt-0.5 font-num">
            {stats.calorieHitDays}/{stats.loggedDaysCount || 0} days (±10%)
          </div>
        </div>

        <div className="rounded-[24px] bg-[var(--px-surface-container)] p-4">
          <div className="text-xs text-[var(--px-on-surface-variant)]">Protein hit rate</div>
          <div
            className="font-display text-2xl font-bold font-num mt-1"
            style={{ color: 'var(--px-protein)' }}
          >
            {stats.loggedDaysCount ? `${proHitPct}%` : '—'}
          </div>
          <div className="text-[11px] text-[var(--px-on-surface-variant)] mt-0.5 font-num">
            {stats.proteinHitDays}/{stats.loggedDaysCount || 0} days (≥90% goal)
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-[24px] bg-[var(--px-surface-container)] p-4">
          <div className="text-xs text-[var(--px-on-surface-variant)]">Water target</div>
          <div
            className="font-display text-2xl font-bold font-num mt-1"
            style={{ color: 'var(--px-water)' }}
          >
            {waterHitPct}%
          </div>
          <div className="text-[11px] text-[var(--px-on-surface-variant)] mt-0.5 font-num">
            {stats.waterHitDays}/{range} days · avg {fmtNum(stats.avg.waterMl)} ml
          </div>
        </div>
      </div>

      {/* Adaptive TDEE Coaching Card */}
      <AdaptiveCoachCard
        result={adaptiveTdee}
        currentGoalCalories={goals.calories}
        weightUnit={goals.weightUnit}
        onApplyTarget={onApplyCalorieTarget}
      />

      {/* Multi-Metric Nutrient Trend Chart */}
      <section className="rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-[var(--px-on-surface)]">
              {meta.label} trend
            </h2>
            <p className="text-xs text-[var(--px-on-surface-variant)] font-num mt-0.5">
              Avg {fmtNum(metricAvg, meta.decimals)} {meta.unit}
              {activeVals.length > 0
                ? ` · Min ${fmtNum(metricMin, meta.decimals)} · Max ${fmtNum(metricMax, meta.decimals)}`
                : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(Object.keys(METRIC_META) as TrendMetric[]).map((m) => {
              const active = metric === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetric(m)}
                  className={`m3-press px-3.5 min-h-[34px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                      : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]'
                  }`}
                >
                  {active ? <Check className="w-3 h-3" aria-hidden="true" /> : null}
                  {METRIC_META[m].label}
                </button>
              );
            })}
          </div>
        </div>

        <WeeklyBarChart
          data={barData}
          goal={metricGoal}
          color={meta.color}
          unit={meta.unit}
          decimals={meta.decimals}
          showAverageLine
          average={metricAvg}
        />
      </section>

      {/* Macro Split + Meal Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold text-[var(--px-on-surface)] mb-5">
            Macro calorie split
          </h2>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <MacroSplitDonut
              proteinPct={stats.macroSplitPct.protein}
              carbsPct={stats.macroSplitPct.carbs}
              fatPct={stats.macroSplitPct.fat}
              avgCalories={stats.avg.calories}
            />
            <div className="flex-1 w-full space-y-3.5">
              {[
                {
                  label: 'Protein',
                  pct: stats.macroSplitPct.protein,
                  avg: stats.avg.protein,
                  goal: goals.protein,
                  color: 'var(--px-protein)',
                },
                {
                  label: 'Carbs',
                  pct: stats.macroSplitPct.carbs,
                  avg: stats.avg.carbs,
                  goal: goals.carbs,
                  color: 'var(--px-carbs)',
                },
                {
                  label: 'Fat',
                  pct: stats.macroSplitPct.fat,
                  avg: stats.avg.fat,
                  goal: goals.fat,
                  color: 'var(--px-fat)',
                },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-semibold text-[var(--px-on-surface)]">
                      {row.label} · <span className="font-num">{row.pct}%</span>
                    </span>
                    <span className="font-num text-[var(--px-on-surface-variant)]">
                      {row.avg.toFixed(1)} / {row.goal} g
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[var(--px-surface-container-highest)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (row.avg / Math.max(1, row.goal)) * 100)}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>
                </div>
              ))}
              <div className="pt-2.5 border-t border-[var(--px-outline-variant)]/60 text-[11px] font-num text-[var(--px-on-surface-variant)]">
                Avg Fiber {stats.avg.fiber.toFixed(1)}g · Sugar {stats.avg.sugar.toFixed(1)}g · Sodium{' '}
                {fmtNum(stats.avg.sodiumMg)}mg
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold text-[var(--px-on-surface)] mb-5">
            Meal distribution
          </h2>
          <div className="space-y-4">
            {stats.mealDistribution.map((m) => (
              <div key={m.mealType} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold text-[var(--px-on-surface)]">
                    {MEAL_NAMES[m.mealType]}
                  </span>
                  <span className="font-num text-xs text-[var(--px-on-surface-variant)]">
                    {fmtNum(m.avgCalories)} kcal · {m.avgProtein.toFixed(0)}g P · {m.sharePct}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--px-surface-container-highest)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, m.sharePct)}%`,
                      backgroundColor: MEAL_COLORS[m.mealType],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Weight Trend + Top Foods */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-[var(--px-on-surface)]">
                Weight log &amp; 7-day trend
              </h2>
              <p className="text-xs font-num text-[var(--px-on-surface-variant)] mt-0.5">
                {stats.weightSummary.latest !== null
                  ? `Latest ${kgToDisplay(stats.weightSummary.latest, goals.weightUnit).toFixed(1)} ${goals.weightUnit}`
                  : 'No weigh-ins recorded yet'}
                {stats.weightSummary.delta !== null
                  ? ` · Net ${stats.weightSummary.delta > 0 ? '+' : ''}${kgToDisplay(stats.weightSummary.delta, goals.weightUnit).toFixed(1)} ${goals.weightUnit}`
                  : ''}
                {stats.weightSummary.weeklyRate !== null
                  ? ` · ${stats.weightSummary.weeklyRate > 0 ? '+' : ''}${kgToDisplay(stats.weightSummary.weeklyRate, goals.weightUnit).toFixed(2)}/wk`
                  : ''}
              </p>
            </div>
            {stats.weightSummary.min !== null && stats.weightSummary.max !== null ? (
              <div className="text-xs font-num text-[var(--px-on-surface-variant)]">
                Low {kgToDisplay(stats.weightSummary.min, goals.weightUnit).toFixed(1)} · High{' '}
                {kgToDisplay(stats.weightSummary.max, goals.weightUnit).toFixed(1)} {goals.weightUnit}
              </div>
            ) : null}
          </div>

          <WeightTrendChart points={stats.weightSummary.points} unit={goals.weightUnit} />

          <form
            onSubmit={handleWeightSubmit}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-3 border-t border-[var(--px-outline-variant)]/50"
          >
            <input
              type="date"
              value={weightDate}
              onChange={(e) => setWeightDate(e.target.value)}
              className="sm:col-span-5 min-h-[44px] px-4 rounded-full bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
            />
            <input
              type="number"
              step="0.1"
              value={weightInput}
              onChange={(e) => {
                setWeightInput(e.target.value);
                setWeightErr('');
              }}
              placeholder={`Weight (${goals.weightUnit})`}
              className="sm:col-span-4 min-h-[44px] px-4 rounded-full bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-2 focus:outline-[var(--px-primary)]"
            />
            <button
              type="submit"
              className="m3-press sm:col-span-3 min-h-[44px] px-4 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Log
            </button>
            {weightErr ? (
              <p className="sm:col-span-12 text-xs px-2" style={{ color: 'var(--px-danger)' }}>
                {weightErr}
              </p>
            ) : null}
          </form>

          {sortedRecentWeights.length > 0 ? (
            <div className="divide-y divide-[var(--px-outline-variant)]/40 border-t border-[var(--px-outline-variant)]/50">
              {sortedRecentWeights.map((w) => (
                <div
                  key={w.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <span className="font-num text-[var(--px-on-surface-variant)]">
                    {formatCompactDate(w.date)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-num font-semibold text-[var(--px-on-surface)]">
                      {kgToDisplay(w.weightKg, goals.weightUnit).toFixed(1)} {goals.weightUnit}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteWeight(w.id)}
                      className="m3-press w-9 h-9 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-danger)]/15 hover:text-[var(--px-danger)]"
                      aria-label={`Delete weigh-in for ${w.date}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <section className="lg:col-span-5 rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6 space-y-4">
          <div className="space-y-3">
            <h2 className="text-[17px] font-semibold text-[var(--px-on-surface)]">
              Top foods ({range}d)
            </h2>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  ['protein', 'Protein'],
                  ['calories', 'Calories'],
                  ['count', 'Frequent'],
                  ['carbs', 'Carbs'],
                  ['fat', 'Fat'],
                  ['fiber', 'Fiber'],
                ] as Array<[RankMode, string]>
              ).map(([key, label]) => {
                const active = rankMode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRankMode(key)}
                    className={`m3-press px-3 min-h-[32px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]'
                    }`}
                  >
                    {active ? <Check className="w-3 h-3" aria-hidden="true" /> : null}
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {rankedFoods.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--px-on-surface-variant)]">
              No logged foods in this range yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--px-outline-variant)]/40">
              {rankedFoods.map((f) => {
                const val = f[rankMode];
                const share = Math.round((val / totalRankSum) * 100);
                const unitLabel =
                  rankMode === 'count' ? 'logs' : rankMode === 'calories' ? 'kcal' : 'g';
                return (
                  <div key={f.foodName} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[var(--px-on-surface)] truncate">
                        {f.foodName}
                      </div>
                      <div className="text-xs font-num text-[var(--px-on-surface-variant)] mt-0.5">
                        {f.count} {f.count === 1 ? 'log' : 'logs'} · {fmtNum(f.totalGrams)}g total ·{' '}
                        {share}% share
                      </div>
                    </div>
                    <div className="text-right font-num text-sm font-semibold text-[var(--px-on-surface)] shrink-0">
                      {rankMode === 'count' || rankMode === 'calories'
                        ? fmtNum(val)
                        : val.toFixed(1)}{' '}
                      <span className="text-[11px] font-normal text-[var(--px-on-surface-variant)]">
                        {unitLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Daily Breakdown Table */}
      <section className="rounded-[28px] bg-[var(--px-surface-container)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--px-outline-variant)]/50 flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold text-[var(--px-on-surface)]">
            Daily breakdown
          </h2>
          <span className="text-xs text-[var(--px-on-surface-variant)] font-num">
            {stats.dailyRows.length} days
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--px-outline-variant)]/50 text-[11px] font-semibold text-[var(--px-on-surface-variant)]">
                <th className="py-3 px-5 whitespace-nowrap">Date</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Calories</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Δ Goal</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Protein</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Carbs</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Fat</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Fiber</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Water</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Weight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--px-outline-variant)]/35 text-xs font-num">
              {[...stats.dailyRows].reverse().map((r) => (
                <tr key={r.date} className="hover:bg-[var(--px-surface-container-high)]/55 transition-colors">
                  <td className="py-3 px-5 font-sans font-medium text-[var(--px-on-surface)] whitespace-nowrap">
                    {formatCompactDate(r.date)}
                  </td>
                  <td className="py-3 px-3 text-right text-[var(--px-on-surface)] whitespace-nowrap">
                    {r.hasMeals ? fmtNum(r.calories) : '—'}
                  </td>
                  <td
                    className="py-3 px-3 text-right whitespace-nowrap font-medium"
                    style={{
                      color: !r.hasMeals
                        ? 'var(--px-on-surface-variant)'
                        : Math.abs(r.deltaCalories) <= goals.calories * 0.1
                          ? 'var(--px-carbs)'
                          : r.deltaCalories > 0
                            ? 'var(--px-danger)'
                            : 'var(--px-on-surface-variant)',
                    }}
                  >
                    {r.hasMeals
                      ? `${r.deltaCalories > 0 ? '+' : ''}${fmtNum(r.deltaCalories)}`
                      : '—'}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap" style={{ color: 'var(--px-protein)' }}>
                    {r.hasMeals ? `${r.protein.toFixed(1)}g` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap" style={{ color: 'var(--px-carbs)' }}>
                    {r.hasMeals ? `${r.carbs.toFixed(1)}g` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap" style={{ color: 'var(--px-fat)' }}>
                    {r.hasMeals ? `${r.fat.toFixed(1)}g` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right text-[var(--px-on-surface-variant)] whitespace-nowrap">
                    {r.hasMeals ? `${r.fiber.toFixed(1)}g` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap" style={{ color: 'var(--px-water)' }}>
                    {r.waterMl > 0 ? `${fmtNum(r.waterMl)} ml` : '—'}
                  </td>
                  <td className="py-3 px-5 text-right text-[var(--px-on-surface)] whitespace-nowrap">
                    {r.weightKg !== null
                      ? `${kgToDisplay(r.weightKg, goals.weightUnit).toFixed(1)} ${goals.weightUnit}`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
