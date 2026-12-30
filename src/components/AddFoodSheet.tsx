import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Minus,
  Pencil,
  Plus,
  ScanBarcode,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { CATEGORY_LIST, getCategoryLabel } from '../data/foodDatabase';
import { fmtNum, recipeToFoodItem, round1, scaleFoodNutrients } from '../lib/nutrition';
import { searchFoodsLocal } from '../lib/search';
import { useSheetDismiss } from '../lib/useSheetDismiss';
import type { DietType, FoodCategory, FoodItem, MealEntry, MealType, RecipeItem } from '../types';
import { getDietLabel, getDietTextClass } from './DietMark';
import { UnifiedSearchPanel } from './UnifiedSearchPanel';

interface AddFoodSheetProps {
  open: boolean;
  initialMealType: MealType;
  editingEntry: MealEntry | null;
  preselectedFood: FoodItem | null;
  foods: FoodItem[];
  recipes?: RecipeItem[];
  recentFoodIds: string[];
  onClose: () => void;
  onSaveNew: (food: FoodItem, grams: number, mealType: MealType) => void;
  onUpdateEntry: (entryId: string, food: FoodItem | null, grams: number, mealType: MealType) => void;
  onDeleteEntry: (entryId: string) => void;
  onOpenNewProduct: (initialQuery?: string, initialBarcode?: string) => void;
  onEditProduct: (food: FoodItem) => void;
  onSaveWebFood: (food: FoodItem, logImmediately: boolean) => void;
  onOpenBarcodeScanner: () => void;
}

const MEAL_OPTIONS: Array<{ id: MealType; label: string }> = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

export function AddFoodSheet({
  open,
  initialMealType,
  editingEntry,
  preselectedFood,
  foods,
  recipes = [],
  recentFoodIds,
  onClose,
  onSaveNew,
  onUpdateEntry,
  onDeleteEntry,
  onOpenNewProduct,
  onEditProduct,
  onSaveWebFood,
  onOpenBarcodeScanner,
}: AddFoodSheetProps) {
  const [query, setQuery] = useState('');
  const [dietFilter, setDietFilter] = useState<'all' | DietType>('all');
  const [catFilter, setCatFilter] = useState<'all' | 'recent' | 'recipes' | 'custom' | FoodCategory>('all');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState('100');
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [error, setError] = useState('');

  const { handleProps, sheetStyle } = useSheetDismiss(onClose);

  const foodsRef = useRef(foods);
  foodsRef.current = foods;

  useEffect(() => {
    if (!open) return;
    setError('');
    setMealType(editingEntry ? editingEntry.mealType : initialMealType);
    if (editingEntry) {
      const matched = foodsRef.current.find((f) => f.id === editingEntry.foodId) ?? null;
      setSelectedFood(matched);
      setGrams(String(editingEntry.grams));
    } else if (preselectedFood) {
      setSelectedFood(preselectedFood);
      setGrams(String(preselectedFood.defaultServingGrams || 100));
    } else {
      setSelectedFood(null);
      setGrams('100');
      setQuery('');
      setDietFilter('all');
      setCatFilter('all');
    }
  }, [open, editingEntry, initialMealType, preselectedFood]);

  const filteredFoods = useMemo(() => {
    if (catFilter === 'recipes') {
      const q = query.trim().toLowerCase();
      return recipes
        .filter((r) => {
          if (dietFilter !== 'all' && r.diet !== dietFilter) return false;
          if (!q) return true;
          return r.name.toLowerCase().includes(q);
        })
        .map(recipeToFoodItem);
    }
    const recentSet = new Set(recentFoodIds);
    const scoped = foods.filter((f) => {
      if (dietFilter !== 'all' && f.diet !== dietFilter) return false;
      if (catFilter === 'recent') return recentSet.has(f.id);
      if (catFilter === 'custom') return Boolean(f.isCustom || f.isOverridden);
      if (catFilter !== 'all' && f.category !== catFilter) return false;
      return true;
    });
    return searchFoodsLocal(scoped, query, recentFoodIds, 90);
  }, [foods, recipes, query, dietFilter, catFilter, recentFoodIds]);

  const liveSelectedFood = useMemo(() => {
    if (selectedFood) {
      return foods.find((f) => f.id === selectedFood.id) ?? selectedFood;
    }
    if (editingEntry) {
      return foods.find((f) => f.id === editingEntry.foodId) ?? null;
    }
    return null;
  }, [foods, selectedFood, editingEntry]);

  if (!open) return null;

  const numericGrams = Number(grams);
  const validGrams = Number.isFinite(numericGrams) && numericGrams > 0 && numericGrams <= 3000;

  const preview = (() => {
    if (editingEntry && !liveSelectedFood) {
      const ratio = validGrams ? numericGrams / Math.max(1, editingEntry.grams) : 0;
      return {
        calories: Math.round(editingEntry.calories * ratio),
        protein: round1(editingEntry.protein * ratio),
        carbs: round1(editingEntry.carbs * ratio),
        fat: round1(editingEntry.fat * ratio),
        fiber: round1(editingEntry.fiber * ratio),
        sugar: round1(editingEntry.sugar * ratio),
        sodiumMg: Math.round(editingEntry.sodiumMg * ratio),
      };
    }
    if (!liveSelectedFood || !validGrams) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodiumMg: 0 };
    }
    return scaleFoodNutrients(liveSelectedFood, numericGrams);
  })();

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validGrams) {
      setError('Enter a gram amount between 1 and 3,000.');
      return;
    }
    if (editingEntry) {
      onUpdateEntry(editingEntry.id, liveSelectedFood, Math.round(numericGrams), mealType);
      onClose();
      return;
    }
    if (liveSelectedFood) {
      onSaveNew(liveSelectedFood, Math.round(numericGrams), mealType);
      onClose();
    }
  };

  const adjustGrams = (delta: number) => {
    const base = Number.isFinite(numericGrams) && numericGrams > 0 ? numericGrams : 0;
    const next = Math.max(5, Math.min(3000, Math.round(base + delta)));
    setGrams(String(next));
    setError('');
  };

  const isDetailStep = Boolean(editingEntry || liveSelectedFood);
  const activeName =
    editingEntry && !liveSelectedFood ? editingEntry.foodName : liveSelectedFood?.name ?? '';
  const activeBrand =
    editingEntry && !liveSelectedFood ? editingEntry.brand : liveSelectedFood?.brand;
  const activeServingLabel = liveSelectedFood?.defaultServingLabel;
  const activeServingGrams = liveSelectedFood?.defaultServingGrams;

  const quickAmounts = (() => {
    const set = new Set<number>([50, 100, 150, 200]);
    if (activeServingGrams && activeServingGrams > 0) set.add(activeServingGrams);
    return Array.from(set).sort((a, b) => a - b).slice(0, 5);
  })();

  const sliderMax = Math.max(500, Math.ceil((validGrams ? numericGrams : 100) / 100) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingEntry ? 'Edit meal entry' : 'Add food'}
    >
      <div
        className="w-full sm:max-w-xl max-h-[90dvh] sm:max-h-[85vh] rounded-t-[28px] sm:rounded-[28px] bg-[var(--px-surface-container)] flex flex-col overflow-hidden animate-sheet-up shadow-2xl"
        style={sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pixel Pull-Down Drag Handle + Header */}
        <div {...handleProps} className="shrink-0 touch-none">
          <div className="sm:hidden pt-3 pb-1 flex justify-center">
            <div
              className="w-9 h-1 rounded-full bg-[var(--px-outline-variant)]"
              aria-hidden="true"
            />
          </div>

          <div className="px-5 py-3.5 border-b border-[var(--px-outline-variant)]/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {!editingEntry && selectedFood ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFood(null);
                    setError('');
                  }}
                  className="m3-press w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)] hover:text-[var(--px-on-surface)]"
                  aria-label="Back to search"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              ) : null}
              <h2 className="font-display text-lg font-semibold text-[var(--px-on-surface)] truncate">
                {editingEntry ? 'Edit logged food' : selectedFood ? 'Adjust portion' : 'Add food'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="m3-press w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)] hover:text-[var(--px-on-surface)]"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!isDetailStep ? (
          <>
            {/* Search Pill & M3 Filter Chips */}
            <div className="px-5 pt-4 pb-3 space-y-3 border-b border-[var(--px-outline-variant)]/40 shrink-0">
              <div className="relative flex items-center rounded-full bg-[var(--px-surface-container-high)] focus-within:ring-2 focus-within:ring-[var(--px-primary)] transition-shadow">
                <Search
                  className="w-[18px] h-[18px] text-[var(--px-on-surface-variant)] ml-4 shrink-0 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="dahi, palak, mcd, bhujia..."
                  autoFocus
                  className="flex-1 min-h-[48px] px-3 bg-transparent text-sm text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-none min-w-0"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="m3-press w-9 h-9 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] shrink-0"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onOpenBarcodeScanner}
                  className="m3-press w-10 h-10 mr-1 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] flex items-center justify-center shrink-0"
                  aria-label="Scan barcode"
                  title="Scan barcode"
                >
                  <ScanBarcode className="w-[18px] h-[18px]" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--px-surface-container-high)]">
                  {(['all', 'veg', 'egg', 'non-veg'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDietFilter(d)}
                      className={`m3-press px-3 min-h-[32px] rounded-full text-xs font-medium whitespace-nowrap shrink-0 ${
                        dietFilter === d
                          ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                          : 'text-[var(--px-on-surface-variant)]'
                      }`}
                    >
                      {d === 'all' ? 'All' : getDietLabel(d)}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenNewProduct(query.trim())}
                  className="m3-press min-h-[36px] px-3.5 rounded-full text-xs font-semibold text-[var(--px-on-primary-container)] bg-[var(--px-primary-container)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  Label OCR
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setCatFilter('all')}
                  className={`m3-press px-3.5 min-h-[32px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    catFilter === 'all'
                      ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                      : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)]'
                  }`}
                >
                  {catFilter === 'all' ? <Check className="w-3 h-3" /> : null}
                  All
                </button>
                {recentFoodIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCatFilter('recent')}
                    className={`m3-press px-3.5 min-h-[32px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      catFilter === 'recent'
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)]'
                    }`}
                  >
                    {catFilter === 'recent' ? <Check className="w-3 h-3" /> : null}
                    Recent
                  </button>
                ) : null}
                {recipes.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCatFilter('recipes')}
                    className={`m3-press px-3.5 min-h-[32px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      catFilter === 'recipes'
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)]'
                    }`}
                  >
                    <UtensilsCrossed className="w-3 h-3" aria-hidden="true" />
                    Recipes ({recipes.length})
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setCatFilter('custom')}
                  className={`m3-press px-3.5 min-h-[32px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    catFilter === 'custom'
                      ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                      : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)]'
                  }`}
                >
                  {catFilter === 'custom' ? <Check className="w-3 h-3" /> : null}
                  Custom
                </button>
                {CATEGORY_LIST.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCatFilter(cat.id)}
                    className={`m3-press px-3.5 min-h-[32px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      catFilter === cat.id
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)]'
                    }`}
                  >
                    {catFilter === cat.id ? <Check className="w-3 h-3" /> : null}
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Results List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--px-outline-variant)]/35">
              {catFilter !== 'recipes' && query.trim().length >= 2 ? (
                <div className="p-3.5">
                  <UnifiedSearchPanel
                    query={query}
                    onAddCustom={(name) => onOpenNewProduct(name)}
                    onEditBeforeSave={(food) => onEditProduct(food)}
                    onSaveAndUse={(food, logImmediately) => {
                      onSaveWebFood(food, false);
                      if (logImmediately) {
                        setSelectedFood(food);
                        setGrams(String(food.defaultServingGrams || 100));
                      }
                    }}
                  />
                </div>
              ) : null}

              {filteredFoods.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm text-[var(--px-on-surface-variant)]">
                    No local match for &ldquo;{query}&rdquo;. Search online above or scan its nutrition label.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenNewProduct(query.trim())}
                    className="m3-press min-h-[44px] px-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    Add manually or scan label
                  </button>
                </div>
              ) : (
                filteredFoods.map((food) => (
                  <div
                    key={food.id}
                    className="w-full px-5 py-3 min-h-[62px] flex items-center justify-between gap-2.5 hover:bg-[var(--px-surface-container-high)]/65 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFood(food);
                        setGrams(String(food.defaultServingGrams || 100));
                        setError('');
                      }}
                      className="m3-press min-w-0 flex-1 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-[14px] font-medium text-[var(--px-on-surface)] truncate">
                            {food.name}
                          </span>
                          {food.brand ? (
                            <span className="text-[11px] text-[var(--px-on-surface-variant)] truncate shrink-0">
                              {food.brand}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-xs text-[var(--px-on-surface-variant)] font-num mt-0.5 truncate">
                          <span className={getDietTextClass(food.diet)}>{getDietLabel(food.diet)}</span>
                          {' · '}
                          {food.protein}P · {food.carbs}C · {food.fat}F · per 100g
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-num text-sm font-semibold text-[var(--px-on-surface)]">
                          {food.calories}
                        </div>
                        <div className="text-[10px] text-[var(--px-on-surface-variant)]">kcal/100g</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditProduct(food)}
                      className="m3-press w-9 h-9 rounded-full bg-[var(--px-surface-container-high)] hover:bg-[var(--px-surface-container-highest)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center justify-center shrink-0"
                      aria-label={`Edit macros for ${food.name}`}
                      title="Edit macros"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <form onSubmit={handleConfirm} className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-xl font-bold text-[var(--px-on-surface)] leading-snug">
                  {activeName}
                </h3>
                <p className="text-xs text-[var(--px-on-surface-variant)] mt-0.5 font-num">
                  {activeBrand ? `${activeBrand} · ` : ''}
                  {liveSelectedFood
                    ? `${getCategoryLabel(liveSelectedFood.category)} · ${liveSelectedFood.state} · ${liveSelectedFood.calories} kcal / 100g`
                    : 'Logged snapshot'}
                </p>
              </div>
              {liveSelectedFood ? (
                <button
                  type="button"
                  onClick={() => onEditProduct(liveSelectedFood)}
                  className="m3-press min-h-[38px] px-3.5 rounded-full bg-[var(--px-surface-container-high)] hover:bg-[var(--px-surface-container-highest)] text-[var(--px-on-surface)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5 text-[var(--px-primary)]" aria-hidden="true" />
                  Edit macros
                </button>
              ) : null}
            </div>

            {/* Meal Selector Segmented Pills */}
            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-2">
                Meal
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[var(--px-surface-container-high)]">
                {MEAL_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMealType(m.id)}
                    className={`m3-press min-h-[38px] rounded-full text-xs font-medium whitespace-nowrap ${
                      mealType === m.id
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Expressive Gram Stepper + Pixel Slider + Quick Portion Chips */}
            <div className="space-y-3">
              <label
                htmlFor="food-grams-input"
                className="block text-xs font-medium text-[var(--px-on-surface-variant)]"
              >
                Weight in grams (or ml)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustGrams(-10)}
                  className="m3-press w-12 h-12 rounded-full bg-[var(--px-surface-container-high)] text-[var(--px-on-surface)] inline-flex items-center justify-center shrink-0"
                  aria-label="Decrease 10 grams"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <div className="relative flex-1">
                  <input
                    id="food-grams-input"
                    type="number"
                    min={1}
                    max={3000}
                    step={1}
                    value={grams}
                    onChange={(e) => {
                      setGrams(e.target.value);
                      setError('');
                    }}
                    className="w-full min-h-[50px] px-4 rounded-full bg-[var(--px-surface-container-high)] text-center text-xl font-num font-bold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--px-on-surface-variant)] pointer-events-none">
                    g
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => adjustGrams(10)}
                  className="m3-press w-12 h-12 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0"
                  aria-label="Increase 10 grams"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Expressive Material 3 Range Slider */}
              <input
                type="range"
                min={5}
                max={sliderMax}
                step={5}
                value={validGrams ? Math.min(sliderMax, Math.round(numericGrams)) : 100}
                onChange={(e) => {
                  setGrams(e.target.value);
                  setError('');
                }}
                aria-label="Slide to adjust grams"
                className="m3-slider w-full"
              />

              <div className="flex items-center gap-1.5 flex-wrap">
                {activeServingLabel && activeServingGrams ? (
                  <button
                    type="button"
                    onClick={() => setGrams(String(activeServingGrams))}
                    className={`m3-press px-3.5 min-h-[36px] rounded-full text-xs font-medium ${
                      Number(grams) === activeServingGrams
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface)]'
                    }`}
                  >
                    {activeServingLabel} ({activeServingGrams}g)
                  </button>
                ) : null}
                {quickAmounts
                  .filter((a) => a !== activeServingGrams)
                  .map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setGrams(String(amt))}
                      className={`m3-press px-3.5 min-h-[36px] rounded-full text-xs font-num font-medium ${
                        Number(grams) === amt
                          ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                          : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface)]'
                      }`}
                    >
                      {amt}g
                    </button>
                  ))}
              </div>
              {error ? (
                <p className="text-xs" style={{ color: 'var(--px-danger)' }}>
                  {error}
                </p>
              ) : null}
            </div>

            {/* Live Macro Preview Tonal Card */}
            <div className="rounded-[24px] bg-[var(--px-surface-container-high)] p-4 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-[var(--px-on-surface-variant)]">
                  Calories for {validGrams ? Math.round(numericGrams) : 0}g
                </span>
                <span
                  className="font-display text-2xl font-bold font-num"
                  style={{ color: 'var(--px-cal)' }}
                >
                  {fmtNum(preview.calories)} kcal
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-2.5 border-t border-[var(--px-outline-variant)]/60">
                <div>
                  <div className="text-[11px] text-[var(--px-on-surface-variant)]">Protein</div>
                  <div className="font-num text-sm font-semibold" style={{ color: 'var(--px-protein)' }}>
                    {preview.protein.toFixed(1)} g
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--px-on-surface-variant)]">Carbs</div>
                  <div className="font-num text-sm font-semibold" style={{ color: 'var(--px-carbs)' }}>
                    {preview.carbs.toFixed(1)} g
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--px-on-surface-variant)]">Fat</div>
                  <div className="font-num text-sm font-semibold" style={{ color: 'var(--px-fat)' }}>
                    {preview.fat.toFixed(1)} g
                  </div>
                </div>
              </div>
              <div className="text-[11px] font-num text-[var(--px-on-surface-variant)]">
                Fiber {preview.fiber.toFixed(1)}g · Sugar {preview.sugar.toFixed(1)}g · Sodium{' '}
                {fmtNum(preview.sodiumMg)}mg
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center gap-2.5 pt-1 pb-safe">
              {editingEntry ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteEntry(editingEntry.id);
                    onClose();
                  }}
                  className="m3-press min-h-[50px] px-5 rounded-full bg-[var(--px-danger)]/12 text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
                  style={{ color: 'var(--px-danger)' }}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  Delete
                </button>
              ) : null}
              <button
                type="submit"
                className="m3-press flex-1 min-h-[50px] rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-sm font-semibold"
              >
                {editingEntry
                  ? 'Save changes'
                  : `Add to ${MEAL_OPTIONS.find((m) => m.id === mealType)?.label}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
