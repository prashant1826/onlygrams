import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Minus, Plus, Sparkles, Trash2, X, Zap } from 'lucide-react';
import { apiUrl, hasConfiguredNativeApi, MISSING_API_BASE_MESSAGE } from '../lib/api';
import { fmtNum, round1, scaleFoodNutrients, sumNutrients } from '../lib/nutrition';
import { findCatalogMatch, parseMealLocally } from '../lib/quickMealParser';
import { useSheetDismiss } from '../lib/useSheetDismiss';
import type { DietType, FoodItem, MealType } from '../types';

interface ParsedMealDraft {
  id: string;
  name: string;
  grams: number;
  diet: DietType;
  matchedFood: FoodItem | null;
  caloriesPer100: number;
  proteinPer100: number;
  carbsPer100: number;
  fatPer100: number;
  fiberPer100: number;
  sugarPer100: number;
  sodiumMgPer100: number;
}

interface QuickLogMealSheetProps {
  open: boolean;
  initialMealType: MealType;
  foods: FoodItem[];
  onClose: () => void;
  onLogBatch: (items: Array<{ food: FoodItem; grams: number }>, mealType: MealType) => void;
}

const MEAL_OPTIONS: Array<{ id: MealType; label: string }> = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

const QUICK_EXAMPLES = [
  '2 rotis, 1 bowl dal, 150g curd',
  '3 boiled eggs, 2 brown bread',
  '1 scoop whey, 1 banana',
];

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function foodToDraft(food: FoodItem, grams: number, idSuffix: string): ParsedMealDraft {
  return {
    id: `ql_${Date.now()}_${idSuffix}`,
    name: food.name,
    grams: Math.max(5, Math.min(3000, Math.round(grams || food.defaultServingGrams || 100))),
    diet: food.diet,
    matchedFood: food,
    caloriesPer100: food.calories,
    proteinPer100: food.protein,
    carbsPer100: food.carbs,
    fatPer100: food.fat,
    fiberPer100: food.fiber,
    sugarPer100: food.sugar,
    sodiumMgPer100: food.sodiumMg,
  };
}

export function QuickLogMealSheet({
  open,
  initialMealType,
  foods,
  onClose,
  onLogBatch,
}: QuickLogMealSheetProps) {
  const [inputText, setInputText] = useState('');
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingAiCount, setPendingAiCount] = useState(0);
  const [usedLocalOnly, setUsedLocalOnly] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<ParsedMealDraft[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const { handleProps, sheetStyle } = useSheetDismiss(onClose);

  const speechSupported = typeof window !== 'undefined' && Boolean(getSpeechRecognitionCtor());

  const cancelInFlight = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopListening();
      cancelInFlight();
      return;
    }
    setMealType(initialMealType);
    setError('');
    setDrafts([]);
    setLoading(false);
    setPendingAiCount(0);
    setUsedLocalOnly(false);
  }, [open, initialMealType, stopListening, cancelInFlight]);

  const fetchParsedFromServer = useCallback(
    async (textToParse: string, append: boolean, signal: AbortSignal) => {
      try {
        if (!hasConfiguredNativeApi()) {
          setError(MISSING_API_BASE_MESSAGE);
          setLoading(false);
          setPendingAiCount(0);
          return;
        }
        const res = await fetch(apiUrl('/api/parse-meal'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: textToParse }),
          signal,
        });
        const data = (await res.json().catch(() => ({}))) as {
          items?: Array<{
            name: string;
            grams: number;
            diet: DietType;
            calories: number;
            protein: number;
            carbs: number;
            fat: number;
            fiber: number;
            sugar: number;
            sodiumMg: number;
          }>;
          mealType?: MealType;
          error?: string;
        };
        if (signal.aborted) return;

        if (!res.ok) {
          setError(data.error || 'Could not parse remaining items right now.');
          return;
        }
        if (data.mealType && MEAL_OPTIONS.some((m) => m.id === data.mealType)) {
          setMealType(data.mealType);
        }
        const rawItems = Array.isArray(data.items) ? data.items : [];
        if (rawItems.length === 0) {
          if (!append) {
            setError('No foods detected. Try phrasing like "2 rotis, 1 bowl dal tadka, 150g curd".');
          }
          return;
        }

        const mapped: ParsedMealDraft[] = rawItems.map((item, idx) => {
          const topMatch = findCatalogMatch(foods, item.name);
          if (topMatch) {
            return foodToDraft(topMatch, item.grams, `ai_${idx}`);
          }
          return {
            id: `ql_${Date.now()}_ai_${idx}`,
            name: item.name,
            grams: Math.max(5, Math.min(3000, Math.round(item.grams || 100))),
            diet: item.diet === 'egg' || item.diet === 'non-veg' ? item.diet : 'veg',
            matchedFood: null,
            caloriesPer100: item.calories,
            proteinPer100: item.protein,
            carbsPer100: item.carbs,
            fatPer100: item.fat,
            fiberPer100: item.fiber,
            sugarPer100: item.sugar,
            sodiumMgPer100: item.sodiumMg,
          };
        });

        setDrafts((prev) => (append ? [...prev, ...mapped] : mapped));
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setError('Network error while parsing meal. Please try again.');
      } finally {
        if (!signal.aborted) {
          setLoading(false);
          setPendingAiCount(0);
        }
      }
    },
    [foods]
  );

  const runParse = useCallback(
    async (rawText: string, forceAi = false) => {
      const cleaned = rawText.trim();
      if (cleaned.length < 2) {
        setError('Describe at least one food item to parse.');
        return;
      }

      stopListening();
      cancelInFlight();
      setError('');
      setUsedLocalOnly(false);

      if (!forceAi) {
        const local = parseMealLocally(cleaned, foods);
        if (local.mealType && MEAL_OPTIONS.some((m) => m.id === local.mealType)) {
          setMealType(local.mealType);
        }

        if (local.matched.length > 0) {
          const instantDrafts = local.matched.map((item, idx) =>
            foodToDraft(item.matchedFood, item.grams, `loc_${idx}`)
          );
          setDrafts(instantDrafts);

          // Full catalog hit: instant 0ms result with zero network request
          if (local.unmatchedClauses.length === 0) {
            setLoading(false);
            setPendingAiCount(0);
            setUsedLocalOnly(true);
            return;
          }

          // Partial hit: show instant catalog matches now, fetch only unmatched items
          const controller = new AbortController();
          abortRef.current = controller;
          setLoading(true);
          setPendingAiCount(local.unmatchedClauses.length);
          await fetchParsedFromServer(local.unmatchedClauses.join(', '), true, controller.signal);
          return;
        }
      }

      // No local matches or explicit AI re-parse
      const controller = new AbortController();
      abortRef.current = controller;
      setDrafts([]);
      setLoading(true);
      setPendingAiCount(0);
      await fetchParsedFromServer(cleaned, false, controller.signal);
    },
    [foods, stopListening, cancelInFlight, fetchParsedFromServer]
  );

  if (!open) return null;

  const toggleVoice = () => {
    if (listening) {
      stopListening();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Voice input is not supported on this browser. Please type your meal below.');
      return;
    }
    setError('');
    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (ev) => {
      const parts: string[] = [];
      for (let i = 0; i < ev.results.length; i++) {
        parts.push(ev.results[i][0].transcript);
      }
      const transcript = parts.join(' ').trim();
      if (transcript) {
        const nextText = inputText.trim() ? `${inputText.trim()}, ${transcript}` : transcript;
        setInputText(nextText);
        // Auto-parse spoken meal immediately for zero extra taps
        void runParse(nextText, false);
      }
    };
    rec.onerror = () => {
      setListening(false);
      setError('Could not capture voice. Check microphone permission or type your meal.');
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setError('Could not start microphone.');
    }
  };

  const handleParse = (e: React.FormEvent) => {
    e.preventDefault();
    void runParse(inputText, false);
  };

  const adjustDraftGrams = (id: string, delta: number) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, grams: Math.max(5, Math.min(3000, Math.round(d.grams + delta))) } : d
      )
    );
  };

  const setDraftGrams = (id: string, val: number) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, grams: Math.max(1, Math.min(3000, Math.round(val || 0))) } : d
      )
    );
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const previewItems = drafts.map((d) => {
    const tempFood: FoodItem = d.matchedFood ?? {
      id: `quick_${d.id}`,
      name: d.name,
      category: 'packaged',
      diet: d.diet,
      state: 'ready',
      calories: d.caloriesPer100,
      protein: d.proteinPer100,
      carbs: d.carbsPer100,
      fat: d.fatPer100,
      fiber: d.fiberPer100,
      sugar: d.sugarPer100,
      sodiumMg: d.sodiumMgPer100,
      defaultServingLabel: '1 serving',
      defaultServingGrams: d.grams,
      isCustom: true,
      source: 'custom',
    };
    return { draft: d, food: tempFood, scaled: scaleFoodNutrients(tempFood, d.grams) };
  });

  const batchTotals = sumNutrients(previewItems.map((p) => p.scaled));

  const handleConfirmLog = () => {
    if (previewItems.length === 0) return;
    onLogBatch(
      previewItems.map((p) => ({ food: p.food, grams: p.draft.grams })),
      mealType
    );
    setInputText('');
    setDrafts([]);
    setUsedLocalOnly(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick-log full meal"
    >
      <div
        className="w-full sm:max-w-xl max-h-[92dvh] rounded-t-[28px] sm:rounded-[28px] bg-[var(--px-surface-container)] flex flex-col overflow-hidden animate-sheet-up shadow-2xl"
        style={sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div {...handleProps} className="shrink-0 touch-none">
          <div className="sm:hidden pt-3 pb-1 flex justify-center">
            <div className="w-9 h-1 rounded-full bg-[var(--px-outline-variant)]" aria-hidden="true" />
          </div>
          <div className="px-5 py-3.5 border-b border-[var(--px-outline-variant)]/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0">
                <Sparkles className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--px-on-surface)]">
                  Quick-log meal
                </h2>
                <p className="text-[11px] text-[var(--px-on-surface-variant)]">
                  Type or speak a full meal to parse and review
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="m3-press w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)]"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Meal Selector */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[var(--px-surface-container-high)]">
            {MEAL_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMealType(m.id)}
                className={`m3-press min-h-[38px] rounded-full text-xs font-medium whitespace-nowrap ${
                  mealType === m.id
                    ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                    : 'text-[var(--px-on-surface-variant)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleParse} className="space-y-3">
            <div className="relative">
              <textarea
                rows={3}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  setError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    void runParse(inputText, false);
                  }
                }}
                placeholder="e.g. 2 wheat rotis, 1 bowl dal tadka, 150g curd, and a banana"
                className="w-full p-4 pr-14 rounded-[24px] bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] resize-none focus:outline-2 focus:outline-[var(--px-primary)]"
              />
              {speechSupported ? (
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`m3-press absolute right-3 bottom-3 w-11 h-11 rounded-full flex items-center justify-center ${
                    listening
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)]'
                  }`}
                  aria-label={listening ? 'Stop listening' : 'Speak meal'}
                  title={listening ? 'Stop listening' : 'Speak meal'}
                >
                  {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              ) : null}
            </div>

            {previewItems.length === 0 && !loading ? (
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setInputText(example);
                      void runParse(example, false);
                    }}
                    className="m3-press px-3 py-1.5 rounded-full bg-[var(--px-surface-container-high)] text-[11px] font-medium text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]"
                  >
                    {example}
                  </button>
                ))}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading && pendingAiCount === 0}
              className="m3-press w-full min-h-[46px] rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && pendingAiCount === 0 ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Zap className="w-4 h-4" aria-hidden="true" />
              )}
              {loading && pendingAiCount === 0
                ? 'Parsing meal…'
                : drafts.length > 0
                  ? 'Parse again'
                  : 'Parse meal'}
            </button>
          </form>

          {error ? (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--px-danger)' }}>
              {error}
            </p>
          ) : null}

          {previewItems.length > 0 || pendingAiCount > 0 ? (
            <div className="space-y-3">
              {previewItems.length > 0 ? (
                <div className="rounded-[24px] bg-[var(--px-surface-container-high)] p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[var(--px-on-surface-variant)]">
                        Total ({previewItems.length} item{previewItems.length === 1 ? '' : 's'})
                      </span>
                      {usedLocalOnly ? (
                        <button
                          type="button"
                          onClick={() => void runParse(inputText, true)}
                          className="text-[11px] font-medium underline underline-offset-2 text-[var(--px-primary)]"
                        >
                          Smart re-parse
                        </button>
                      ) : null}
                    </div>
                    <div className="text-xs font-num mt-0.5 text-[var(--px-on-surface-variant)]">
                      <span style={{ color: 'var(--px-protein)' }}>{round1(batchTotals.protein)}P</span>
                      {' · '}
                      <span style={{ color: 'var(--px-carbs)' }}>{round1(batchTotals.carbs)}C</span>
                      {' · '}
                      <span style={{ color: 'var(--px-fat)' }}>{round1(batchTotals.fat)}F</span>
                    </div>
                  </div>
                  <div className="font-display text-xl font-bold font-num" style={{ color: 'var(--px-cal)' }}>
                    {fmtNum(batchTotals.calories)} kcal
                  </div>
                </div>
              ) : null}

              <div className="divide-y divide-[var(--px-outline-variant)]/40 rounded-2xl bg-[var(--px-surface-container-high)] overflow-hidden">
                {previewItems.map(({ draft, scaled }) => (
                  <div key={draft.id} className="px-3.5 py-3 flex items-center gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-semibold text-[var(--px-on-surface)] truncate">
                          {draft.name}
                        </span>
                        <span
                          className="text-[10px] font-medium shrink-0"
                          style={{
                            color: draft.matchedFood ? 'var(--px-carbs)' : 'var(--px-cal)',
                          }}
                        >
                          {draft.matchedFood ? 'Catalog' : 'Estimate'}
                        </span>
                      </div>
                      <div className="text-[11px] font-num text-[var(--px-on-surface-variant)]">
                        {fmtNum(scaled.calories)} kcal · {scaled.protein}P · {scaled.carbs}C · {scaled.fat}F
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustDraftGrams(draft.id, -15)}
                        className="m3-press w-7 h-7 rounded-full bg-[var(--px-surface-container)] flex items-center justify-center"
                        aria-label="Decrease grams"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={3000}
                        value={draft.grams}
                        onChange={(e) => setDraftGrams(draft.id, Number(e.target.value))}
                        className="w-14 min-h-[30px] px-1.5 rounded-xl bg-[var(--px-surface-container)] text-center text-xs font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                        aria-label={`Grams for ${draft.name}`}
                      />
                      <button
                        type="button"
                        onClick={() => adjustDraftGrams(draft.id, 15)}
                        className="m3-press w-7 h-7 rounded-full bg-[var(--px-surface-container)] flex items-center justify-center"
                        aria-label="Increase grams"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDraft(draft.id)}
                        className="m3-press w-7 h-7 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:text-[var(--px-danger)]"
                        aria-label={`Remove ${draft.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {loading && pendingAiCount > 0 ? (
                  <div className="px-3.5 py-3 flex items-center gap-2 text-xs text-[var(--px-on-surface-variant)]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      Matching {pendingAiCount} more item{pendingAiCount === 1 ? '' : 's'}…
                    </span>
                  </div>
                ) : null}
              </div>

              {previewItems.length > 0 ? (
                <button
                  type="button"
                  onClick={handleConfirmLog}
                  disabled={loading}
                  className="m3-press w-full min-h-[50px] rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-sm font-semibold disabled:opacity-60"
                >
                  Log all {previewItems.length} item{previewItems.length === 1 ? '' : 's'} to{' '}
                  {MEAL_OPTIONS.find((m) => m.id === mealType)?.label}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
