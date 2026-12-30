import { useEffect, useState } from 'react';
import { Calculator, Check, Moon, Palette, RotateCcw, Sun } from 'lucide-react';
import {
  ACTIVITY_OPTIONS,
  calculateGoalsFromProfile,
  fmtNum,
  macroCalories,
  OBJECTIVE_OPTIONS,
} from '../lib/nutrition';
import type {
  AccentPalette,
  ActivityLevel,
  CalculatorProfile,
  GoalObjective,
  NutritionGoals,
  ThemeMode,
  WeightUnit,
} from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface GoalsViewProps {
  goals: NutritionGoals;
  theme: ThemeMode;
  accent: AccentPalette;
  onSaveGoals: (next: NutritionGoals) => void;
  onToggleTheme: (next: ThemeMode) => void;
  onChangeAccent: (next: AccentPalette) => void;
  onLoadSample: () => void;
  onResetAllData: () => void;
}

const ACCENT_SWATCHES: Array<{
  id: AccentPalette;
  label: string;
  swatch: string;
  ring: string;
}> = [
  { id: 'blue', label: 'Pixel Blue', swatch: '#A8C7FA', ring: '#0B57D0' },
  { id: 'sage', label: 'Sage', swatch: '#8CD8A8', ring: '#146C2E' },
  { id: 'lavender', label: 'Iris', swatch: '#D0BCFF', ring: '#6750A4' },
  { id: 'peach', label: 'Terracotta', swatch: '#FFB59D', ring: '#A23B18' },
];

export function GoalsView({
  goals,
  theme,
  accent,
  onSaveGoals,
  onToggleTheme,
  onChangeAccent,
  onLoadSample,
  onResetAllData,
}: GoalsViewProps) {
  const [calories, setCalories] = useState(String(goals.calories));
  const [protein, setProtein] = useState(String(goals.protein));
  const [carbs, setCarbs] = useState(String(goals.carbs));
  const [fat, setFat] = useState(String(goals.fat));
  const [fiber, setFiber] = useState(String(goals.fiber ?? 30));
  const [sugarLimit, setSugarLimit] = useState(String(goals.sugarLimit ?? 50));
  const [sodiumLimitMg, setSodiumLimitMg] = useState(String(goals.sodiumLimitMg ?? 2300));
  const [waterMl, setWaterMl] = useState(String(goals.waterMl));
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(goals.weightUnit);
  const [profile, setProfile] = useState<CalculatorProfile>(goals.profile);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setCalories(String(goals.calories));
    setProtein(String(goals.protein));
    setCarbs(String(goals.carbs));
    setFat(String(goals.fat));
    setFiber(String(goals.fiber ?? 30));
    setSugarLimit(String(goals.sugarLimit ?? 50));
    setSodiumLimitMg(String(goals.sodiumLimitMg ?? 2300));
    setWaterMl(String(goals.waterMl));
    setWeightUnit(goals.weightUnit);
    setProfile(goals.profile);
  }, [goals]);

  const calc = calculateGoalsFromProfile(profile);
  const manualMacroKcal = macroCalories(
    Number(protein) || 0,
    Number(carbs) || 0,
    Number(fat) || 0
  );

  const handleApplyCalculated = () => {
    setCalories(String(calc.calories));
    setProtein(String(calc.protein));
    setCarbs(String(calc.carbs));
    setFat(String(calc.fat));
    setFiber(String(calc.fiber));
    setSugarLimit(String(calc.sugarLimit));
    setSodiumLimitMg(String(calc.sodiumLimitMg));
    setWaterMl(String(calc.waterMl));
    onSaveGoals({
      calories: calc.calories,
      protein: calc.protein,
      carbs: calc.carbs,
      fat: calc.fat,
      fiber: calc.fiber,
      sugarLimit: calc.sugarLimit,
      sodiumLimitMg: calc.sodiumLimitMg,
      waterMl: calc.waterMl,
      weightUnit,
      profile,
    });
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const cal = Math.round(Number(calories));
    const pro = Math.round(Number(protein));
    const carb = Math.round(Number(carbs));
    const f = Math.round(Number(fat));
    const fib = Math.round(Number(fiber));
    const sug = Math.round(Number(sugarLimit));
    const sod = Math.round(Number(sodiumLimitMg));
    const water = Math.round(Number(waterMl));

    if (!Number.isFinite(cal) || cal < 800 || cal > 8000) {
      setError('Daily calories must be between 800 and 8,000 kcal.');
      return;
    }
    if (pro < 20 || pro > 500 || carb < 10 || carb > 1000 || f < 15 || f > 350) {
      setError('Check your macro gram inputs to make sure they are realistic.');
      return;
    }
    if (fib < 5 || fib > 150 || sug < 5 || sug > 300 || sod < 500 || sod > 10000) {
      setError('Check fiber (5–150g), sugar limit (5–300g), and sodium limit (500–10,000mg).');
      return;
    }
    if (water < 500 || water > 10000) {
      setError('Daily water goal must be between 500 and 10,000 ml.');
      return;
    }

    setError('');
    onSaveGoals({
      calories: cal,
      protein: pro,
      carbs: carb,
      fat: f,
      fiber: fib,
      sugarLimit: sug,
      sodiumLimitMg: sod,
      waterMl: water,
      weightUnit,
      profile,
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight text-[var(--px-on-surface)]">
          Goals &amp; Style
        </h1>
        <p className="text-[13px] text-[var(--px-on-surface-variant)] mt-0.5">
          Tune daily targets and customize your Material You accent palette.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Built-in TDEE & Macro Calculator */}
        <section className="lg:col-span-7 rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0">
              <Calculator className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[17px] font-semibold text-[var(--px-on-surface)]">
                Goal calculator
              </h2>
              <p className="text-xs text-[var(--px-on-surface-variant)]">
                Mifflin-St Jeor maintenance &amp; macro split
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Sex
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[var(--px-surface-container-high)]">
                {(['male', 'female'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setProfile((p) => ({ ...p, sex: s }))}
                    className={`m3-press min-h-[36px] rounded-full text-xs font-medium ${
                      profile.sex === s
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'text-[var(--px-on-surface-variant)]'
                    }`}
                  >
                    {s === 'male' ? 'Male' : 'Female'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Age
              </label>
              <input
                type="number"
                min={14}
                max={95}
                value={profile.age}
                onChange={(e) => setProfile((p) => ({ ...p, age: Number(e.target.value) || 25 }))}
                className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Height (cm)
              </label>
              <input
                type="number"
                min={120}
                max={230}
                value={profile.heightCm}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, heightCm: Number(e.target.value) || 170 }))
                }
                className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Weight (kg)
              </label>
              <input
                type="number"
                min={30}
                max={220}
                step="0.5"
                value={profile.weightKg}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, weightKg: Number(e.target.value) || 70 }))
                }
                className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Activity level
              </label>
              <select
                value={profile.activity}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, activity: e.target.value as ActivityLevel }))
                }
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              >
                {ACTIVITY_OPTIONS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} — {a.desc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Objective
              </label>
              <select
                value={profile.objective}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, objective: e.target.value as GoalObjective }))
                }
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              >
                {OBJECTIVE_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Calculated Preview */}
          <div className="rounded-[24px] bg-[var(--px-surface-container-high)] p-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-num text-[var(--px-on-surface-variant)]">
              <span>
                BMR {fmtNum(calc.bmr)} · TDEE {fmtNum(calc.tdee)} kcal
              </span>
              <span className="font-semibold text-[15px]" style={{ color: 'var(--px-cal)' }}>
                Target {fmtNum(calc.calories)} kcal
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-[var(--px-outline-variant)]/60 text-center font-num">
              <div>
                <div className="text-[11px] text-[var(--px-on-surface-variant)]">Protein</div>
                <div className="text-sm font-semibold mt-0.5" style={{ color: 'var(--px-protein)' }}>
                  {calc.protein}g
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--px-on-surface-variant)]">Carbs</div>
                <div className="text-sm font-semibold mt-0.5" style={{ color: 'var(--px-carbs)' }}>
                  {calc.carbs}g
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--px-on-surface-variant)]">Fat</div>
                <div className="text-sm font-semibold mt-0.5" style={{ color: 'var(--px-fat)' }}>
                  {calc.fat}g
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--px-on-surface-variant)]">Water</div>
                <div className="text-sm font-semibold mt-0.5" style={{ color: 'var(--px-water)' }}>
                  {fmtNum(calc.waterMl)}ml
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleApplyCalculated}
            className="m3-press w-full min-h-[50px] rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-sm font-semibold"
          >
            Apply calculated goals
          </button>
        </section>

        {/* Manual Targets + Pixel Wallpaper & Style */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pixel Wallpaper & Style Accent Picker */}
          <section className="rounded-[28px] bg-[var(--px-surface-container)] p-5 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0">
                <Palette className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--px-on-surface)]">
                  Wallpaper &amp; style
                </h2>
                <p className="text-xs text-[var(--px-on-surface-variant)]">
                  Material You dynamic accent color
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {ACCENT_SWATCHES.map((s) => {
                const selected = accent === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onChangeAccent(s.id)}
                    className={`m3-press rounded-[20px] p-3 flex flex-col items-center gap-2 ${
                      selected
                        ? 'bg-[var(--px-primary-container)]'
                        : 'bg-[var(--px-surface-container-high)] hover:bg-[var(--px-surface-container-highest)]'
                    }`}
                  >
                    <span
                      className="w-9 h-9 rounded-full flex items-center justify-center shadow-xs"
                      style={{
                        background: `linear-gradient(135deg, ${s.swatch} 52%, ${s.ring} 52%)`,
                      }}
                    >
                      {selected ? (
                        <Check className="w-4 h-4 text-white drop-shadow" strokeWidth={3} />
                      ) : null}
                    </span>
                    <span className="text-[11px] font-medium text-[var(--px-on-surface)] whitespace-nowrap">
                      {s.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--px-outline-variant)]/50">
              <span className="text-sm font-medium text-[var(--px-on-surface)]">Theme</span>
              <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--px-surface-container-high)]">
                <button
                  type="button"
                  onClick={() => onToggleTheme('dark')}
                  className={`m3-press min-h-[36px] px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                    theme === 'dark'
                      ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                      : 'text-[var(--px-on-surface-variant)]'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => onToggleTheme('light')}
                  className={`m3-press min-h-[36px] px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                    theme === 'light'
                      ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                      : 'text-[var(--px-on-surface-variant)]'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  Light
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-[var(--px-on-surface)]">Weight unit</span>
              <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--px-surface-container-high)]">
                {(['kg', 'lb'] as WeightUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => {
                      setWeightUnit(u);
                      onSaveGoals({ ...goals, weightUnit: u });
                    }}
                    className={`m3-press min-h-[36px] px-4 rounded-full text-xs font-num font-medium ${
                      weightUnit === u
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'text-[var(--px-on-surface-variant)]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t border-[var(--px-outline-variant)]/50 empty:hidden">
              <PWAInstallButton />
            </div>
          </section>

          <form
            onSubmit={handleSaveManual}
            className="rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-[var(--px-on-surface)]">
                Manual daily targets
              </h2>
              <span className="text-[11px] font-num text-[var(--px-on-surface-variant)]">
                Macros = {fmtNum(manualMacroKcal)} kcal
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--px-cal)' }}>
                  Daily calories (kcal)
                </label>
                <input
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--px-protein)' }}
                >
                  Protein (g)
                </label>
                <input
                  type="number"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--px-carbs)' }}
                >
                  Carbs (g)
                </label>
                <input
                  type="number"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--px-fat)' }}>
                  Fat (g)
                </label>
                <input
                  type="number"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--px-water)' }}
                >
                  Water (ml)
                </label>
                <input
                  type="number"
                  step="100"
                  value={waterMl}
                  onChange={(e) => setWaterMl(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--px-carbs)' }}
                >
                  Fiber goal (g)
                </label>
                <input
                  type="number"
                  value={fiber}
                  onChange={(e) => setFiber(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--px-cal)' }}
                >
                  Sugar limit (g)
                </label>
                <input
                  type="number"
                  value={sugarLimit}
                  onChange={(e) => setSugarLimit(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium mb-1 text-[var(--px-on-surface-variant)]">
                  Sodium limit (mg)
                </label>
                <input
                  type="number"
                  step="100"
                  value={sodiumLimitMg}
                  onChange={(e) => setSodiumLimitMg(e.target.value)}
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                />
              </div>
            </div>

            {error ? (
              <p className="text-xs" style={{ color: 'var(--px-danger)' }}>
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              className="m3-press w-full min-h-[46px] rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-sm font-semibold"
            >
              Save custom targets
            </button>
          </form>

          {/* Local Data Card */}
          <section className="rounded-[28px] bg-[var(--px-surface-container)] p-5 space-y-2.5">
            <h2 className="text-[15px] font-semibold text-[var(--px-on-surface)] mb-1">
              Local data
            </h2>
            <button
              type="button"
              onClick={onLoadSample}
              className="m3-press w-full min-h-[44px] rounded-full bg-[var(--px-surface-container-high)] hover:bg-[var(--px-surface-container-highest)] text-xs font-semibold text-[var(--px-on-surface)]"
            >
              Load sample 14-day history
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="m3-press w-full min-h-[44px] rounded-full bg-[var(--px-danger)]/10 hover:bg-[var(--px-danger)]/18 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                style={{ color: 'var(--px-danger)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Clear all local data
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="m3-press flex-1 min-h-[44px] rounded-full bg-[var(--px-surface-container-high)] text-xs font-semibold text-[var(--px-on-surface)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                  }}
                  className="m3-press flex-1 min-h-[44px] rounded-full bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500"
                >
                  Confirm clear
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
