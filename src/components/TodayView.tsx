import { useRef, useState } from 'react';
import type { TouchEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Droplets,
  Mic,
  Minus,
  Pencil,
  Plus,
  Scale,
  Sparkles,
} from 'lucide-react';
import {
  formatDayNumber,
  formatReadableDate,
  formatShortWeekday,
  getDayScrollerKeys,
  getTodayKey,
  shiftDateKey,
} from '../lib/date';
import { fmtNum, kgToDisplay, sumNutrients } from '../lib/nutrition';
import type { MealEntry, MealType, NutritionGoals } from '../types';
import { ProgressRing } from './ProgressRing';
import { getDietLabel } from './DietMark';

interface TodayViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  goals: NutritionGoals;
  dayEntries: MealEntry[];
  yesterdayEntries: MealEntry[];
  loggedDateSet: Set<string>;
  streakDays: number;
  waterMl: number;
  latestWeightKg: number | null;
  onUpdateWater: (nextMl: number) => void;
  onOpenAddFood: (mealType: MealType) => void;
  onOpenQuickLog: (mealType?: MealType) => void;
  onEditEntry: (entry: MealEntry) => void;
  onEditEntryMacros: (entry: MealEntry) => void;
  onCopyFromYesterday: (mealType?: MealType) => void;
  onNavigateStats: () => void;
}

const MEAL_SECTIONS: Array<{ id: MealType; title: string; subtitle: string }> = [
  { id: 'breakfast', title: 'Breakfast', subtitle: 'Morning fuel' },
  { id: 'lunch', title: 'Lunch', subtitle: 'Midday meal' },
  { id: 'dinner', title: 'Dinner', subtitle: 'Evening meal' },
  { id: 'snacks', title: 'Snacks', subtitle: 'Fruits, chai & extras' },
];

export function TodayView({
  selectedDate,
  onSelectDate,
  goals,
  dayEntries,
  yesterdayEntries,
  loggedDateSet,
  streakDays,
  waterMl,
  latestWeightKg,
  onUpdateWater,
  onOpenAddFood,
  onOpenQuickLog,
  onEditEntry,
  onEditEntryMacros,
  onCopyFromYesterday,
  onNavigateStats,
}: TodayViewProps) {
  const [customWater, setCustomWater] = useState('');
  const [showCustomWater, setShowCustomWater] = useState(false);
  const swipeStartX = useRef<number | null>(null);

  const todayKey = getTodayKey();
  const scrollerDays = getDayScrollerKeys(selectedDate);
  const consumed = sumNutrients(dayEntries);

  const calRemaining = Math.round(goals.calories - consumed.calories);
  const calOver = calRemaining < 0;
  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, goals.waterMl)) * 100));

  const macroBars = [
    {
      label: 'Protein',
      consumed: consumed.protein,
      goal: goals.protein,
      color: 'var(--px-protein)',
    },
    {
      label: 'Carbs',
      consumed: consumed.carbs,
      goal: goals.carbs,
      color: 'var(--px-carbs)',
    },
    {
      label: 'Fat',
      consumed: consumed.fat,
      goal: goals.fat,
      color: 'var(--px-fat)',
    },
  ];

  // Pixel At-a-Glance contextual status line
  const atAGlance = (() => {
    const parts: string[] = [];
    if (streakDays > 0) parts.push(`${streakDays}d streak`);
    if (dayEntries.length === 0) {
      parts.push('Nothing logged yet');
    } else if (calOver) {
      parts.push(`${fmtNum(Math.abs(calRemaining))} kcal over`);
    } else if (Math.abs(calRemaining) <= goals.calories * 0.1) {
      parts.push('Right on target');
    } else {
      parts.push(`${fmtNum(calRemaining)} kcal left`);
    }
    if (waterPct >= 100) parts.push('Hydrated');
    else if (goals.waterMl - waterMl > 0) {
      parts.push(`${fmtNum(goals.waterMl - waterMl)} ml water left`);
    }
    return parts.join(' · ');
  })();

  const handleHeroTouchStart = (e: TouchEvent) => {
    swipeStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleHeroTouchEnd = (e: TouchEvent) => {
    if (swipeStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? swipeStartX.current;
    const dx = endX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) > 58) {
      onSelectDate(shiftDateKey(selectedDate, dx < 0 ? 1 : -1));
    }
  };

  const handleCustomWaterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customWater);
    if (Number.isFinite(val) && val > 0 && val <= 5000) {
      onUpdateWater(waterMl + Math.round(val));
      setCustomWater('');
      setShowCustomWater(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Pixel "At a Glance" Date Header & Expressive 7-Day Strip */}
      <div className="space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectDate(shiftDateKey(selectedDate, -1))}
                className="m3-press w-9 h-9 -ml-2 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)] hover:text-[var(--px-on-surface)]"
                aria-label="Previous day"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight leading-tight text-[var(--px-on-surface)] truncate">
                {formatReadableDate(selectedDate)}
              </h1>
              <button
                type="button"
                onClick={() => onSelectDate(shiftDateKey(selectedDate, 1))}
                className="m3-press w-9 h-9 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)] hover:text-[var(--px-on-surface)]"
                aria-label="Next day"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13px] text-[var(--px-on-surface-variant)] pl-0.5 mt-0.5 font-medium truncate">
              {atAGlance}
            </p>
          </div>

          {selectedDate !== todayKey ? (
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className="m3-press min-h-[38px] px-4 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-semibold whitespace-nowrap shrink-0 mt-1"
            >
              Today
            </button>
          ) : null}
        </div>

        <div
          className="grid grid-cols-7 gap-1.5"
          role="group"
          aria-label="Select date"
        >
          {scrollerDays.map((key) => {
            const active = key === selectedDate;
            const hasLogs = loggedDateSet.has(key);
            const isToday = key === todayKey;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectDate(key)}
                className={`m3-press min-h-[60px] rounded-full flex flex-col items-center justify-center gap-0.5 focus-visible:outline-2 focus-visible:outline-[var(--px-primary)] ${
                  active
                    ? 'bg-[var(--px-primary)] text-[var(--px-on-primary)] font-semibold shadow-xs'
                    : isToday
                      ? 'bg-[var(--px-primary-container)]/65 text-[var(--px-on-primary-container)] font-semibold'
                      : 'bg-[var(--px-surface-container)] text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)] hover:text-[var(--px-on-surface)]'
                }`}
              >
                <span className="text-[10px] leading-none opacity-80 font-medium">
                  {formatShortWeekday(key).slice(0, 2)}
                </span>
                <span className="font-num text-[14px] leading-none font-semibold mt-0.5">
                  {formatDayNumber(key)}
                </span>
                <span
                  className={`w-1 h-1 rounded-full mt-0.5 transition-opacity ${
                    hasLogs
                      ? active
                        ? 'bg-[var(--px-on-primary)] opacity-90'
                        : 'bg-[var(--px-primary)] opacity-90'
                      : 'opacity-0'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Pixel Tonal Nutrition Hero + 2-Up Utility Tiles */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-[88px]">
          <section
            onTouchStart={handleHeroTouchStart}
            onTouchEnd={handleHeroTouchEnd}
            className="rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6 space-y-6 select-none sm:select-auto"
          >
            {/* Hero Calorie Row */}
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[var(--px-on-surface-variant)]">
                  {calOver ? 'Calories over target' : 'Calories remaining'}
                </div>
                <div
                  className="font-display text-[50px] sm:text-[56px] font-bold tracking-tight leading-none font-num mt-1.5"
                  style={{ color: calOver ? 'var(--px-danger)' : 'var(--px-on-surface)' }}
                >
                  {fmtNum(Math.abs(calRemaining))}
                </div>
                <div className="text-xs font-num text-[var(--px-on-surface-variant)] mt-2.5">
                  {fmtNum(consumed.calories)} eaten · {fmtNum(goals.calories)} target
                </div>
              </div>

              <ProgressRing
                value={consumed.calories}
                max={goals.calories}
                size={100}
                strokeWidth={10}
                color={calOver ? 'var(--px-danger)' : 'var(--px-cal)'}
                ariaLabel={`Calories consumed ${consumed.calories} of ${goals.calories}`}
              >
                <span className="font-num text-[15px] font-semibold text-[var(--px-on-surface)]">
                  {Math.round(Math.min(999, (consumed.calories / Math.max(1, goals.calories)) * 100))}%
                </span>
                <span className="text-[10px] text-[var(--px-on-surface-variant)] mt-0.5">kcal</span>
              </ProgressRing>
            </div>

            {/* Expressive Material 3 Linear Macro Indicators with End Stop Dot */}
            <div className="space-y-4 pt-5 border-t border-[var(--px-outline-variant)]/60">
              {macroBars.map((m) => {
                const rem = Math.round((m.goal - m.consumed) * 10) / 10;
                const isOver = rem < 0;
                const pct = Math.min(100, Math.max(0, (m.consumed / Math.max(1, m.goal)) * 100));
                const activeColor = isOver ? 'var(--px-danger)' : m.color;

                return (
                  <div key={m.label} className="space-y-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-[var(--px-on-surface)]">
                          {m.label}
                        </span>
                        <span className="text-[11px] font-num text-[var(--px-on-surface-variant)]">
                          {Math.round(m.consumed)} / {m.goal}g
                        </span>
                      </div>
                      <span
                        className="font-num text-[15px] font-semibold leading-none"
                        style={{ color: activeColor }}
                      >
                        {Math.round(Math.abs(rem))}g{' '}
                        <span className="text-[11px] font-normal text-[var(--px-on-surface-variant)]">
                          {isOver ? 'over' : 'left'}
                        </span>
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full rounded-full bg-[var(--px-surface-container-highest)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-out"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: activeColor,
                        }}
                      />
                      {pct < 96 ? (
                        <span
                          className="absolute right-1 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full"
                          style={{ backgroundColor: activeColor, opacity: 0.7 }}
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Daily Fiber, Sugar & Sodium Goals */}
            <div className="pt-4 border-t border-[var(--px-outline-variant)]/60 grid grid-cols-3 gap-2.5">
              {[
                {
                  label: 'Fiber',
                  value: consumed.fiber,
                  goal: goals.fiber || 30,
                  unit: 'g',
                  isLimit: false,
                  color: 'var(--px-carbs)',
                },
                {
                  label: 'Sugar',
                  value: consumed.sugar,
                  goal: goals.sugarLimit || 50,
                  unit: 'g',
                  isLimit: true,
                  color: 'var(--px-cal)',
                },
                {
                  label: 'Sodium',
                  value: consumed.sodiumMg,
                  goal: goals.sodiumLimitMg || 2300,
                  unit: 'mg',
                  isLimit: true,
                  color: 'var(--px-water)',
                },
              ].map((micro) => {
                const over = micro.isLimit && micro.value > micro.goal;
                const met = !micro.isLimit && micro.value >= micro.goal;
                const pct = Math.min(100, Math.round((micro.value / Math.max(1, micro.goal)) * 100));
                const barColor = over ? 'var(--px-danger)' : micro.color;
                return (
                  <div
                    key={micro.label}
                    className="rounded-[20px] bg-[var(--px-surface-container-high)] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-medium text-[var(--px-on-surface-variant)]">
                        {micro.label}
                      </span>
                      <span
                        className="text-[10px] font-semibold"
                        style={{
                          color: over
                            ? 'var(--px-danger)'
                            : met
                              ? 'var(--px-carbs)'
                              : 'var(--px-on-surface-variant)',
                        }}
                      >
                        {over ? 'Over' : met ? 'Hit' : micro.isLimit ? 'Max' : 'Goal'}
                      </span>
                    </div>
                    <div className="font-num text-[13px] font-bold text-[var(--px-on-surface)] leading-none">
                      {micro.unit === 'mg' ? fmtNum(Math.round(micro.value)) : micro.value.toFixed(1)}
                      <span className="text-[10px] font-normal text-[var(--px-on-surface-variant)]">
                        /{micro.unit === 'mg' ? fmtNum(micro.goal) : micro.goal}
                        {micro.unit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--px-surface-container-highest)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2-Column Pixel Quick-Tile Row (Water + Scale Weight) */}
          <div className="grid grid-cols-2 gap-3.5">
            <section className="rounded-[24px] bg-[var(--px-surface-container)] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--px-on-surface-variant)]">
                  <Droplets
                    className="w-4 h-4"
                    style={{ color: 'var(--px-water)' }}
                    aria-hidden="true"
                  />
                  Water
                </div>
                <div className="font-display text-[22px] font-bold font-num text-[var(--px-on-surface)] mt-1.5 leading-tight">
                  {fmtNum(waterMl)}
                  <span className="text-xs font-normal text-[var(--px-on-surface-variant)]"> ml</span>
                </div>
                <div className="text-[11px] font-num text-[var(--px-on-surface-variant)] mt-0.5">
                  of {fmtNum(goals.waterMl)} ml · {waterPct}%
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-[var(--px-surface-container-highest)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${waterPct}%`, backgroundColor: 'var(--px-water)' }}
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateWater(Math.max(0, waterMl - 250))}
                  disabled={waterMl === 0}
                  className="m3-press min-h-[36px] rounded-full bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] disabled:opacity-35 inline-flex items-center justify-center"
                  aria-label="Remove 250 ml water"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateWater(waterMl + 250)}
                  className="m3-press min-h-[36px] rounded-full bg-[var(--px-surface-container-high)] text-[11px] font-num font-semibold text-[var(--px-on-surface)] hover:bg-[var(--px-surface-container-highest)]"
                >
                  +250
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateWater(waterMl + 500)}
                  className="m3-press min-h-[36px] rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-[11px] font-num font-semibold"
                >
                  +500
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomWater((v) => !v)}
                className="text-[11px] font-medium text-[var(--px-primary)] text-left hover:underline underline-offset-2"
              >
                {showCustomWater ? 'Hide custom' : '+ Custom amount'}
              </button>
            </section>

            <button
              type="button"
              onClick={onNavigateStats}
              className="m3-press rounded-[24px] bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-high)] p-4 flex flex-col justify-between gap-3 text-left"
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--px-on-surface-variant)]">
                  <Scale className="w-4 h-4 text-[var(--px-primary)]" aria-hidden="true" />
                  Scale weight
                </div>
                <div className="font-display text-[22px] font-bold font-num text-[var(--px-on-surface)] mt-1.5 leading-tight">
                  {latestWeightKg !== null
                    ? kgToDisplay(latestWeightKg, goals.weightUnit).toFixed(1)
                    : '—'}
                  <span className="text-xs font-normal text-[var(--px-on-surface-variant)]">
                    {' '}
                    {goals.weightUnit}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--px-on-surface-variant)] mt-0.5">
                  {latestWeightKg !== null ? 'Latest recorded' : 'No weigh-ins yet'}
                </div>
              </div>

              <div className="pt-2.5 border-t border-[var(--px-outline-variant)]/60 flex items-center justify-between text-xs font-semibold text-[var(--px-primary)]">
                <span>Trend &amp; stats</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </div>
            </button>
          </div>

          {showCustomWater ? (
            <form
              onSubmit={handleCustomWaterSubmit}
              className="rounded-[24px] bg-[var(--px-surface-container)] p-3 flex gap-2 animate-fade-in"
            >
              <input
                type="number"
                min={10}
                max={5000}
                step={10}
                value={customWater}
                onChange={(e) => setCustomWater(e.target.value)}
                placeholder="Amount in ml (e.g. 350)"
                className="flex-1 min-h-[44px] rounded-full px-4 text-sm bg-[var(--px-surface-container-high)] text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] font-num focus:outline-2 focus:outline-[var(--px-primary)]"
              />
              <button
                type="submit"
                className="m3-press min-h-[44px] px-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Add
              </button>
            </form>
          ) : null}
        </div>

        {/* RIGHT COLUMN: Quick-Log Trigger + Pixel Grouped Meal Cards */}
        <div className="lg:col-span-7 space-y-3.5">
          <button
            type="button"
            onClick={() => onOpenQuickLog()}
            className="m3-press w-full rounded-[24px] bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-high)] px-5 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--px-on-surface)] truncate">
                  Quick-log a full meal
                </div>
                <div className="text-xs text-[var(--px-on-surface-variant)] truncate">
                  Type or speak &ldquo;2 rotis, 1 bowl dal, 150g curd&rdquo;
                </div>
              </div>
            </div>
            <span className="w-9 h-9 rounded-full bg-[var(--px-surface-container-high)] text-[var(--px-primary)] inline-flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" aria-hidden="true" />
            </span>
          </button>

          {dayEntries.length === 0 && yesterdayEntries.length > 0 ? (
            <div className="rounded-[24px] bg-[var(--px-primary-container)]/45 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--px-on-surface)]">
                  Repeat yesterday&apos;s meals?
                </div>
                <div className="text-xs text-[var(--px-on-surface-variant)] font-num">
                  {yesterdayEntries.length} items ready to copy in one tap
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCopyFromYesterday()}
                className="m3-press min-h-[40px] px-4 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy day
              </button>
            </div>
          ) : null}

          {MEAL_SECTIONS.map((meal) => {
            const entries = dayEntries.filter((e) => e.mealType === meal.id);
            const prevEntries = yesterdayEntries.filter((e) => e.mealType === meal.id);
            const mealTotals = sumNutrients(entries);

            return (
              <section
                key={meal.id}
                className="rounded-[24px] bg-[var(--px-surface-container)] overflow-hidden"
              >
                <div className="px-5 py-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <h2 className="text-[16px] font-semibold text-[var(--px-on-surface)]">
                        {meal.title}
                      </h2>
                      <span className="text-xs font-num text-[var(--px-on-surface-variant)]">
                        {entries.length > 0 ? `${fmtNum(mealTotals.calories)} kcal` : meal.subtitle}
                      </span>
                    </div>
                    {entries.length > 0 ? (
                      <p className="text-[11px] font-num text-[var(--px-on-surface-variant)] mt-0.5">
                        <span style={{ color: 'var(--px-protein)' }}>
                          {mealTotals.protein.toFixed(0)}P
                        </span>
                        {' · '}
                        <span style={{ color: 'var(--px-carbs)' }}>
                          {mealTotals.carbs.toFixed(0)}C
                        </span>
                        {' · '}
                        <span style={{ color: 'var(--px-fat)' }}>
                          {mealTotals.fat.toFixed(0)}F
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {entries.length === 0 && prevEntries.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => onCopyFromYesterday(meal.id)}
                        className="m3-press min-h-[38px] px-3 rounded-full bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] text-[11px] font-semibold inline-flex items-center gap-1"
                        aria-label={`Copy yesterday's ${meal.title}`}
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        Repeat
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onOpenAddFood(meal.id)}
                      className="m3-press w-10 h-10 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0"
                      aria-label={`Add food to ${meal.title}`}
                    >
                      <Plus className="w-[18px] h-[18px]" strokeWidth={2.4} />
                    </button>
                  </div>
                </div>

                {entries.length > 0 ? (
                  <div className="border-t border-[var(--px-outline-variant)]/50 divide-y divide-[var(--px-outline-variant)]/40">
                    {entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="px-5 py-3 min-h-[60px] flex items-center justify-between gap-2.5 hover:bg-[var(--px-surface-container-high)]/70 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onEditEntry(entry)}
                          className="m3-press min-w-0 flex-1 flex items-center justify-between gap-3 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[14px] font-medium text-[var(--px-on-surface)] truncate">
                              {entry.foodName}
                            </div>
                            <div className="text-xs text-[var(--px-on-surface-variant)] font-num mt-0.5 truncate">
                              {entry.grams}g · {getDietLabel(entry.diet)} · {entry.protein.toFixed(1)}P ·{' '}
                              {entry.carbs.toFixed(1)}C · {entry.fat.toFixed(1)}F
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-num text-[15px] font-semibold text-[var(--px-on-surface)]">
                              {fmtNum(entry.calories)}
                            </div>
                            <div className="text-[10px] text-[var(--px-on-surface-variant)]">kcal</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditEntryMacros(entry)}
                          className="m3-press w-9 h-9 rounded-full bg-[var(--px-surface-container-high)] hover:bg-[var(--px-surface-container-highest)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center justify-center shrink-0"
                          aria-label={`Edit macros for ${entry.foodName}`}
                          title="Edit macros"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
