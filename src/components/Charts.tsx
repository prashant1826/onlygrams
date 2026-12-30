import { useState } from 'react';
import { formatCompactDate, formatDayNumber, formatShortWeekday } from '../lib/date';
import { fmtNum, kgToDisplay } from '../lib/nutrition';
import type { WeightUnit } from '../types';

export interface BarDatum {
  date: string;
  value: number;
  hasData: boolean;
}

interface WeeklyBarChartProps {
  data: BarDatum[];
  goal?: number;
  color: string;
  unit: string;
  decimals?: number;
  showAverageLine?: boolean;
  average?: number;
}

export function WeeklyBarChart({
  data,
  goal,
  color,
  unit,
  decimals = 0,
  showAverageLine = false,
  average = 0,
}: WeeklyBarChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const width = 640;
  const height = 220;
  const padLeft = 44;
  const padRight = 12;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(10, goal || 0, average || 0, ...data.map((d) => d.value));
  const yMax = Math.ceil(maxVal * 1.15);

  const yPos = (v: number) => padTop + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;
  const barGap = data.length > 14 ? 3 : data.length > 7 ? 5 : 10;
  const slotW = plotW / Math.max(1, data.length);
  const barW = Math.max(6, Math.min(38, slotW - barGap));

  const labelStep = data.length > 20 ? 5 : data.length > 10 ? 2 : 1;
  const active =
    selectedIdx !== null && selectedIdx >= 0 && selectedIdx < data.length
      ? data[selectedIdx]
      : data.length > 0
        ? data[data.length - 1]
        : null;

  const ticks = [0, 0.5, 1].map((t) => Math.round(yMax * t));

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-4 text-xs text-[var(--px-on-surface-variant)]">
        {active ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-[var(--px-on-surface)] whitespace-nowrap">
              {formatCompactDate(active.date)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-num font-semibold text-[var(--px-on-surface)] whitespace-nowrap">
              {active.hasData ? `${fmtNum(active.value, decimals)} ${unit}` : 'No log'}
            </span>
            {goal && goal > 0 && active.hasData ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-num whitespace-nowrap">
                  {active.value >= goal
                    ? `+${fmtNum(active.value - goal, decimals)} ${unit} over`
                    : `${fmtNum(goal - active.value, decimals)} ${unit} under`}
                </span>
              </>
            ) : null}
          </div>
        ) : (
          <span>No data in selected range</span>
        )}
        <div className="hidden sm:flex items-center gap-3 shrink-0">
          {goal && goal > 0 ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-3 border-t border-dashed border-[var(--px-on-surface)]"
                aria-hidden="true"
              />
              Target
            </span>
          ) : null}
          {showAverageLine && average > 0 ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-3 border-t border-[var(--px-on-surface-variant)]"
                aria-hidden="true"
              />
              Avg
            </span>
          ) : null}
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[210px] sm:h-[230px] select-none"
          role="img"
          aria-label={`Daily ${unit} trend chart`}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={yPos(tick)}
                y2={yPos(tick)}
                stroke="currentColor"
                strokeWidth={1}
                className="text-[var(--px-outline-variant)]/60"
              />
              <text
                x={padLeft - 8}
                y={yPos(tick) + 4}
                textAnchor="end"
                className="fill-[var(--px-on-surface-variant)] text-[10px] font-mono"
              >
                {tick >= 1000 ? `${(tick / 1000).toFixed(tick % 1000 === 0 ? 0 : 1)}k` : tick}
              </text>
            </g>
          ))}

          {showAverageLine && average > 0 ? (
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yPos(average)}
              y2={yPos(average)}
              stroke="currentColor"
              strokeWidth={1.25}
              strokeOpacity={0.5}
              className="text-[var(--px-on-surface-variant)]"
            />
          ) : null}

          {data.map((d, i) => {
            const x = padLeft + i * slotW + (slotW - barW) / 2;
            const barH = d.hasData ? Math.max(6, padTop + plotH - yPos(d.value)) : 4;
            const y = padTop + plotH - barH;
            const isSelected = active?.date === d.date;
            const showLabel = i % labelStep === 0 || i === data.length - 1;

            return (
              <g
                key={d.date}
                onClick={() => setSelectedIdx(i)}
                onMouseEnter={() => setSelectedIdx(i)}
                className="cursor-pointer"
              >
                <rect
                  x={padLeft + i * slotW}
                  y={padTop}
                  width={slotW}
                  height={plotH + padBottom}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={Math.min(10, barW / 2)}
                  fill={d.hasData ? color : 'var(--px-surface-container-highest)'}
                  fillOpacity={d.hasData ? (isSelected ? 1 : 0.65) : 0.65}
                  style={{ transition: 'fill-opacity 180ms cubic-bezier(0.2, 0, 0, 1)' }}
                />
                {showLabel ? (
                  <text
                    x={padLeft + i * slotW + slotW / 2}
                    y={height - 12}
                    textAnchor="middle"
                    className={`text-[10px] font-mono ${
                      isSelected
                        ? 'fill-[var(--px-on-surface)] font-semibold'
                        : 'fill-[var(--px-on-surface-variant)]'
                    }`}
                  >
                    {data.length <= 7
                      ? `${formatShortWeekday(d.date).slice(0, 2)} ${formatDayNumber(d.date)}`
                      : formatDayNumber(d.date)}
                  </text>
                ) : null}
              </g>
            );
          })}

          {goal && goal > 0 ? (
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yPos(goal)}
              y2={yPos(goal)}
              stroke="var(--px-on-surface)"
              strokeWidth={1.35}
              strokeDasharray="5 4"
              strokeOpacity={0.75}
            />
          ) : null}
        </svg>
      </div>
    </div>
  );
}

interface MacroSplitDonutProps {
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  avgCalories: number;
}

export function MacroSplitDonut({
  proteinPct,
  carbsPct,
  fatPct,
  avgCalories,
}: MacroSplitDonutProps) {
  const size = 152;
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;

  const hasData = avgCalories > 0;
  const segments = [
    { key: 'protein', pct: proteinPct, color: 'var(--px-protein)' },
    { key: 'carbs', pct: carbsPct, color: 'var(--px-carbs)' },
    { key: 'fat', pct: fatPct, color: 'var(--px-fat)' },
  ];

  let cumulative = 0;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--px-surface-container-highest)"
          strokeWidth={stroke}
        />
        {hasData &&
          segments.map((seg) => {
            if (seg.pct <= 0) return null;
            const dash = (seg.pct / 100) * circ;
            const gap = Math.max(0, circ - dash);
            const dashOffset = -((cumulative / 100) * circ);
            cumulative += seg.pct;
            return (
              <circle
                key={seg.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${gap}`}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dasharray 440ms cubic-bezier(0.2, 0, 0, 1)' }}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="font-display text-2xl font-bold tracking-tight text-[var(--px-on-surface)] font-num">
          {hasData ? fmtNum(avgCalories) : '—'}
        </span>
        <span className="text-[11px] text-[var(--px-on-surface-variant)]">avg kcal</span>
      </div>
    </div>
  );
}

interface WeightTrendChartProps {
  points: Array<{ date: string; weightKg: number; rolling7Kg: number }>;
  unit: WeightUnit;
}

export function WeightTrendChart({ points, unit }: WeightTrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="h-[190px] flex items-center justify-center text-sm text-[var(--px-on-surface-variant)]">
        Log your first weigh-in to see your trend line.
      </div>
    );
  }

  const width = 640;
  const height = 210;
  const padLeft = 46;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const converted = points.map((p) => ({
    date: p.date,
    raw: kgToDisplay(p.weightKg, unit),
    avg: kgToDisplay(p.rolling7Kg, unit),
  }));

  const allVals = converted.flatMap((c) => [c.raw, c.avg]);
  const minRaw = Math.min(...allVals);
  const maxRaw = Math.max(...allVals);
  const span = Math.max(1.5, maxRaw - minRaw);
  const yMin = Math.floor((minRaw - span * 0.2) * 2) / 2;
  const yMax = Math.ceil((maxRaw + span * 0.2) * 2) / 2;

  const xPos = (i: number) =>
    converted.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (converted.length - 1)) * plotW;
  const yPos = (v: number) => padTop + plotH - ((v - yMin) / Math.max(0.5, yMax - yMin)) * plotH;

  const rawPath = converted
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(p.raw).toFixed(1)}`)
    .join(' ');
  const avgPath = converted
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(p.avg).toFixed(1)}`)
    .join(' ');

  const ticks = [yMin, (yMin + yMax) / 2, yMax];
  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < converted.length
      ? hoverIdx
      : converted.length - 1;
  const active = converted[activeIdx];
  const labelStep = converted.length > 14 ? 4 : converted.length > 7 ? 2 : 1;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4 text-xs text-[var(--px-on-surface-variant)]">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[var(--px-on-surface)]">
            {formatCompactDate(active.date)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-num font-semibold text-[var(--px-on-surface)]">
            {active.raw.toFixed(1)} {unit}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-num">
            7d trend {active.avg.toFixed(1)} {unit}
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[var(--px-on-surface-variant)]" aria-hidden="true" />
            Scale
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[var(--px-primary)]" aria-hidden="true" />
            Trend
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[200px] sm:h-[220px] select-none"
        role="img"
        aria-label={`Body weight trend chart in ${unit}`}
      >
        {ticks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yPos(tick)}
              y2={yPos(tick)}
              stroke="currentColor"
              strokeWidth={1}
              className="text-[var(--px-outline-variant)]/60"
            />
            <text
              x={padLeft - 8}
              y={yPos(tick) + 4}
              textAnchor="end"
              className="fill-[var(--px-on-surface-variant)] text-[10px] font-mono"
            >
              {tick.toFixed(1)}
            </text>
          </g>
        ))}

        {converted.length > 1 ? (
          <>
            <path
              d={rawPath}
              fill="none"
              stroke="var(--px-on-surface-variant)"
              strokeWidth={1.35}
              strokeOpacity={0.45}
            />
            <path
              d={avgPath}
              fill="none"
              stroke="var(--px-primary)"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : null}

        {converted.map((p, i) => {
          const isActive = i === activeIdx;
          const showLabel = i % labelStep === 0 || i === converted.length - 1;
          return (
            <g
              key={p.date}
              onClick={() => setHoverIdx(i)}
              onMouseEnter={() => setHoverIdx(i)}
              className="cursor-pointer"
            >
              <circle cx={xPos(i)} cy={yPos(p.raw)} r={16} fill="transparent" />
              <circle
                cx={xPos(i)}
                cy={yPos(p.raw)}
                r={isActive ? 5.5 : 3.2}
                fill={isActive ? 'var(--px-primary)' : 'var(--px-on-surface-variant)'}
              />
              {showLabel ? (
                <text
                  x={xPos(i)}
                  y={height - 12}
                  textAnchor="middle"
                  className={`text-[10px] font-mono ${
                    isActive
                      ? 'fill-[var(--px-on-surface)] font-semibold'
                      : 'fill-[var(--px-on-surface-variant)]'
                  }`}
                >
                  {formatCompactDate(p.date)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
