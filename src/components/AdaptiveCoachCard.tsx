import { Activity, ArrowRight, Check } from 'lucide-react';
import type { AdaptiveTdeeResult } from '../lib/adaptiveTdee';
import { fmtNum, kgToDisplay } from '../lib/nutrition';
import type { WeightUnit } from '../types';

interface AdaptiveCoachCardProps {
  result: AdaptiveTdeeResult;
  currentGoalCalories: number;
  weightUnit: WeightUnit;
  onApplyTarget: (suggestedCalories: number) => void;
}

export function AdaptiveCoachCard({
  result,
  currentGoalCalories,
  weightUnit,
  onApplyTarget,
}: AdaptiveCoachCardProps) {
  const isReady = result.confidence !== 'insufficient' && result.suggestedCalories !== null;
  const isOnTarget =
    isReady && result.deltaFromCurrent !== null && Math.abs(result.deltaFromCurrent) < 40;

  const badgeLabel =
    result.confidence === 'high'
      ? 'High confidence'
      : result.confidence === 'moderate'
        ? 'Moderate confidence'
        : 'Building baseline';

  const weeklyDisplay =
    result.weightDeltaKgPerWeek !== null
      ? kgToDisplay(Math.abs(result.weightDeltaKgPerWeek), weightUnit).toFixed(2)
      : null;

  return (
    <section className="rounded-[28px] bg-[var(--px-surface-container)] p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0">
            <Activity className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-[var(--px-on-surface)]">
              Adaptive TDEE coach
            </h2>
            <p className="text-xs text-[var(--px-on-surface-variant)] truncate">
              28-day expenditure estimate from real logs
            </p>
          </div>
        </div>
        <span
          className="text-[11px] font-semibold shrink-0 px-2.5 py-1 rounded-full bg-[var(--px-surface-container-high)]"
          style={{
            color:
              result.confidence === 'high'
                ? 'var(--px-carbs)'
                : result.confidence === 'moderate'
                  ? 'var(--px-cal)'
                  : 'var(--px-on-surface-variant)',
          }}
        >
          {badgeLabel}
        </span>
      </div>

      <p className="text-[13px] text-[var(--px-on-surface-variant)] leading-relaxed">
        {result.summary}
      </p>

      {isReady ? (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[20px] bg-[var(--px-surface-container-high)] p-3">
              <div className="text-[11px] text-[var(--px-on-surface-variant)]">Est. TDEE</div>
              <div className="font-display text-lg font-bold font-num text-[var(--px-on-surface)] mt-0.5">
                {result.estimatedTdee !== null ? fmtNum(result.estimatedTdee) : '—'}
              </div>
              <div className="text-[10px] text-[var(--px-on-surface-variant)]">kcal / day</div>
            </div>

            <div className="rounded-[20px] bg-[var(--px-surface-container-high)] p-3">
              <div className="text-[11px] text-[var(--px-on-surface-variant)]">Avg intake</div>
              <div className="font-display text-lg font-bold font-num text-[var(--px-on-surface)] mt-0.5">
                {result.avgIntake !== null ? fmtNum(result.avgIntake) : '—'}
              </div>
              <div className="text-[10px] text-[var(--px-on-surface-variant)]">
                {result.loggedDays} days
              </div>
            </div>

            <div className="rounded-[20px] bg-[var(--px-surface-container-high)] p-3">
              <div className="text-[11px] text-[var(--px-on-surface-variant)]">Weight rate</div>
              <div
                className="font-display text-lg font-bold font-num mt-0.5"
                style={{
                  color:
                    result.weightDeltaKgPerWeek === null || Math.abs(result.weightDeltaKgPerWeek) < 0.08
                      ? 'var(--px-on-surface)'
                      : result.weightDeltaKgPerWeek < 0
                        ? 'var(--px-carbs)'
                        : 'var(--px-cal)',
                }}
              >
                {weeklyDisplay !== null && result.weightDeltaKgPerWeek !== null
                  ? `${result.weightDeltaKgPerWeek > 0 ? '+' : result.weightDeltaKgPerWeek < 0 ? '-' : ''}${weeklyDisplay}`
                  : '—'}
              </div>
              <div className="text-[10px] text-[var(--px-on-surface-variant)]">
                {weightUnit} / week
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--px-outline-variant)]/50">
            <div className="text-xs font-num text-[var(--px-on-surface-variant)]">
              Current goal <strong className="text-[var(--px-on-surface)]">{fmtNum(currentGoalCalories)}</strong>
              {' → '}
              Suggested{' '}
              <strong style={{ color: 'var(--px-cal)' }}>
                {fmtNum(result.suggestedCalories!)} kcal
              </strong>
            </div>
            {isOnTarget ? (
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: 'var(--px-carbs)' }}
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                Target aligned
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onApplyTarget(result.suggestedCalories!)}
                className="m3-press min-h-[42px] px-4 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                Apply weekly target
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3 text-xs font-num">
          <div className="rounded-[18px] bg-[var(--px-surface-container-high)] p-3">
            <div className="text-[var(--px-on-surface-variant)]">Full food days</div>
            <div className="text-base font-bold text-[var(--px-on-surface)] mt-0.5">
              {result.loggedDays} / 7
            </div>
          </div>
          <div className="rounded-[18px] bg-[var(--px-surface-container-high)] p-3">
            <div className="text-[var(--px-on-surface-variant)]">Weigh-ins logged</div>
            <div className="text-base font-bold text-[var(--px-on-surface)] mt-0.5">
              {result.weighIns} / 3
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
