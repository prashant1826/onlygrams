import { useState } from 'react';
import {
  BadgeCheck,
  Check,
  Database,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  Plus,
} from 'lucide-react';
import { apiUrl, hasConfiguredNativeApi, MISSING_API_BASE_MESSAGE } from '../lib/api';
import { fmtNum } from '../lib/nutrition';
import type { DietType, FoodCategory, FoodItem, FoodSource, PrepState } from '../types';
import { getDietLabel, getDietTextClass } from './DietMark';

interface UnifiedResult {
  id: string;
  barcode?: string;
  name: string;
  brand?: string;
  category: FoodCategory;
  diet: DietType;
  state: PrepState;
  servingLabel: string;
  servingGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
  imageUrl?: string;
  sourceUrl?: string;
  source: FoodSource;
  sourceLabel: string;
  verified: boolean;
  mergedSources: string[];
}

interface WebSource {
  url: string;
  title: string;
}

interface UnifiedSearchPanelProps {
  query: string;
  onSaveAndUse: (food: FoodItem, logImmediately: boolean) => void;
  onEditBeforeSave?: (food: FoodItem) => void;
  onAddCustom?: (initialName?: string) => void;
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function UnifiedSearchPanel({
  query,
  onSaveAndUse,
  onEditBeforeSave,
  onAddCustom,
}: UnifiedSearchPanelProps) {
  const [liveStatus, setLiveStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [webStatus, setWebStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [lastQuery, setLastQuery] = useState('');
  const [liveItems, setLiveItems] = useState<UnifiedResult[]>([]);
  const [webItems, setWebItems] = useState<UnifiedResult[]>([]);
  const [webSources, setWebSources] = useState<WebSource[]>([]);
  const [queriedSources, setQueriedSources] = useState<string[]>([]);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [error, setError] = useState('');
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const trimmed = query.trim();
  const isStale = lastQuery !== trimmed;

  const runLiveSearch = async () => {
    if (trimmed.length < 2) return;
    setLiveStatus('loading');
    setWebStatus('idle');
    setError('');
    setLiveItems([]);
    setWebItems([]);
    setWebSources([]);
    setSavedIds({});

    try {
      if (!hasConfiguredNativeApi()) {
        setError(MISSING_API_BASE_MESSAGE);
        setLiveStatus('error');
        setLastQuery(trimmed);
        return;
      }
      const res = await fetch(apiUrl(`/api/foods/search?q=${encodeURIComponent(trimmed)}`));
      const data = (await res.json()) as {
        items?: UnifiedResult[];
        queriedSources?: string[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not query nutrition databases right now.');
        setLiveStatus('error');
        setLastQuery(trimmed);
        return;
      }
      setLiveItems(Array.isArray(data.items) ? data.items : []);
      setQueriedSources(Array.isArray(data.queriedSources) ? data.queriedSources : []);
      setLastQuery(trimmed);
      setLiveStatus('loaded');
    } catch {
      setError('Network error while querying online nutrition databases.');
      setLiveStatus('error');
      setLastQuery(trimmed);
    }
  };

  const runWebSearch = async () => {
    if (trimmed.length < 2) return;
    setWebStatus('loading');
    setError('');

    try {
      if (!hasConfiguredNativeApi()) {
        setError(MISSING_API_BASE_MESSAGE);
        setWebStatus('error');
        setLastQuery(trimmed);
        return;
      }
      const resp = await fetch(apiUrl('/api/search-product'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        items?: Array<Omit<UnifiedResult, 'id' | 'source' | 'sourceLabel' | 'verified' | 'mergedSources'>>;
        sources?: WebSource[];
        error?: string;
      };
      if (!resp.ok) {
        setError(data.error || 'Could not search the web right now.');
        setWebStatus('error');
        setLastQuery(trimmed);
        return;
      }
      const normalized: UnifiedResult[] = (Array.isArray(data.items) ? data.items : []).map((it, idx) => ({
        ...it,
        id: `web_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        source: 'web',
        sourceLabel: 'Web lookup',
        verified: false,
        mergedSources: ['Web lookup'],
      }));
      setWebItems(normalized);
      setWebSources(
        Array.isArray(data.sources) ? data.sources.filter((s) => isSafeHttpUrl(s.url)) : []
      );
      setLastQuery(trimmed);
      setWebStatus('loaded');
    } catch {
      setError('Network error while searching the web.');
      setWebStatus('error');
      setLastQuery(trimmed);
    }
  };

  if (trimmed.length < 2) return null;

  const combinedItems = isStale ? [] : [...liveItems, ...webItems];
  const visibleItems = verifiedOnly ? combinedItems.filter((i) => i.verified) : combinedItems;

  const toFoodItem = (item: UnifiedResult): FoodItem => ({
    id: item.id,
    barcode: item.barcode,
    name: item.name,
    brand: item.brand,
    category: item.category,
    diet: item.diet,
    state: item.state,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    fiber: item.fiber,
    sugar: item.sugar,
    sodiumMg: item.sodiumMg,
    defaultServingLabel: item.servingLabel || '1 serving',
    defaultServingGrams: item.servingGrams || 100,
    isCustom: true,
    source: item.source,
    verified: item.verified,
    mergedSources: item.mergedSources,
  });

  const handlePick = (item: UnifiedResult, logImmediately: boolean) => {
    setSavedIds((prev) => ({ ...prev, [item.id]: true }));
    onSaveAndUse(toFoodItem(item), logImmediately);
  };

  return (
    <div className="rounded-[24px] bg-[var(--px-surface-container-high)] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Database
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--px-carbs)' }}
            aria-hidden="true"
          />
          <p className="text-xs font-semibold text-[var(--px-on-surface)] truncate">
            Search online for &ldquo;{trimmed}&rdquo;
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void runLiveSearch()}
            disabled={liveStatus === 'loading'}
            className="m3-press min-h-[36px] px-3.5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
          >
            {liveStatus === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {liveStatus === 'loading' ? 'Searching…' : isStale ? 'USDA & OFF' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => void runWebSearch()}
            disabled={webStatus === 'loading'}
            className="m3-press min-h-[36px] px-3.5 rounded-full bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-highest)] text-[var(--px-on-surface)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
          >
            {webStatus === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Globe className="w-3.5 h-3.5" style={{ color: 'var(--px-cal)' }} aria-hidden="true" />
            )}
            Web
          </button>
        </div>
      </div>

      {error && !isStale ? (
        <p className="text-xs" style={{ color: 'var(--px-danger)' }}>
          {error}
        </p>
      ) : null}

      {!isStale && (liveStatus === 'loaded' || webStatus === 'loaded') ? (
        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-[var(--px-on-surface-variant)]">
          <span>
            {queriedSources.length > 0 ? queriedSources.join(' · ') : 'Online'}
            {webItems.length > 0 ? `${queriedSources.length > 0 ? ' + ' : ''}Web` : ''}
            {' · '}
            {visibleItems.length} result{visibleItems.length === 1 ? '' : 's'}
          </span>
          {combinedItems.some((i) => i.verified) && combinedItems.some((i) => !i.verified) ? (
            <button
              type="button"
              onClick={() => setVerifiedOnly((v) => !v)}
              className={`m3-press min-h-[28px] px-3 rounded-full font-semibold ${
                verifiedOnly
                  ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)]'
                  : 'bg-[var(--px-surface-container)] text-[var(--px-on-surface-variant)]'
              }`}
            >
              {verifiedOnly ? 'Verified only' : 'Filter verified'}
            </button>
          ) : null}
        </div>
      ) : null}

      {!isStale && liveStatus === 'loaded' && visibleItems.length === 0 && webStatus === 'idle' ? (
        <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
          <p className="text-xs text-[var(--px-on-surface-variant)]">
            No match in USDA/OFF. Try Web lookup for regional Indian brands.
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void runWebSearch()}
              className="m3-press min-h-[34px] px-3 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-semibold inline-flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              Search web
            </button>
            {onAddCustom ? (
              <button
                type="button"
                onClick={() => onAddCustom(trimmed)}
                className="m3-press min-h-[34px] px-3 rounded-full bg-[var(--px-surface-container)] text-xs font-semibold text-[var(--px-on-surface)] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Manual
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {!isStale && visibleItems.length > 0 ? (
        <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
          {visibleItems.map((item) => {
            const isSaved = Boolean(savedIds[item.id]);
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[var(--px-surface-container)] p-3 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {item.imageUrl && isSafeHttpUrl(item.imageUrl) ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-10 h-10 rounded-xl object-cover bg-white shrink-0"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {item.verified ? (
                        <BadgeCheck
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: 'var(--px-carbs)' }}
                          aria-label="Verified source"
                        />
                      ) : null}
                      <span className="text-xs font-semibold text-[var(--px-on-surface)] truncate">
                        {item.name}
                      </span>
                      {item.brand ? (
                        <span className="text-[11px] text-[var(--px-on-surface-variant)] truncate shrink-0 hidden sm:inline">
                          {item.brand}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-[var(--px-on-surface-variant)] font-num mt-0.5 truncate">
                      <span className={getDietTextClass(item.diet)}>{getDietLabel(item.diet)}</span>
                      {' · '}
                      <span className="font-semibold" style={{ color: 'var(--px-cal)' }}>
                        {fmtNum(item.calories)} kcal
                      </span>
                      {' · '}
                      {item.protein}P · {item.carbs}C · {item.fat}F
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-[var(--px-on-surface-variant)] font-num mt-0.5 truncate opacity-85">
                      <span>
                        {item.mergedSources.length > 1
                          ? item.mergedSources.join(', ')
                          : item.sourceLabel}
                      </span>
                      {item.sourceUrl && isSafeHttpUrl(item.sourceUrl) ? (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[var(--px-primary)] hover:underline shrink-0"
                        >
                          Source <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onEditBeforeSave ? (
                    <button
                      type="button"
                      onClick={() => onEditBeforeSave(toFoodItem(item))}
                      className="m3-press w-8 h-8 rounded-full bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center justify-center"
                      aria-label={`Edit macros for ${item.name}`}
                      title="Edit before saving"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handlePick(item, false)}
                    className="m3-press min-h-[34px] px-2.5 rounded-full bg-[var(--px-surface-container-high)] text-[11px] font-semibold text-[var(--px-on-surface)] inline-flex items-center gap-1"
                  >
                    {isSaved ? (
                      <Check
                        className="w-3 h-3"
                        style={{ color: 'var(--px-carbs)' }}
                        aria-hidden="true"
                      />
                    ) : null}
                    {isSaved ? 'Saved' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePick(item, true)}
                    className="m3-press min-h-[34px] px-3 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-[11px] font-semibold whitespace-nowrap"
                  >
                    Log
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {!isStale && webSources.length > 0 ? (
        <div className="pt-2 border-t border-[var(--px-outline-variant)]/50 flex items-center gap-2.5 flex-wrap">
          <span className="text-[10px] text-[var(--px-on-surface-variant)]">Web sources:</span>
          {webSources.map((src) => (
            <a
              key={src.url}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-[var(--px-primary)] hover:underline max-w-[180px] truncate"
            >
              <span className="truncate">{src.title}</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}
