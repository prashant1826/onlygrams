import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Search, Trash2, UtensilsCrossed, X } from 'lucide-react';
import { fmtNum, round1, scaleFoodNutrients, sumNutrients } from '../lib/nutrition';
import { searchFoodsLocal } from '../lib/search';
import { useSheetDismiss } from '../lib/useSheetDismiss';
import type { DietType, FoodItem, RecipeIngredient, RecipeItem } from '../types';
import { getDietLabel, getDietTextClass } from './DietMark';

interface RecipeBuilderModalProps {
  open: boolean;
  editingRecipe: RecipeItem | null;
  foods: FoodItem[];
  onClose: () => void;
  onSave: (recipe: RecipeItem) => void;
  onDelete?: (recipeId: string) => void;
}

const MAX_INGREDIENTS = 25;

function inferDietFromIngredients(items: RecipeIngredient[]): DietType {
  if (items.some((i) => i.diet === 'non-veg')) return 'non-veg';
  if (items.some((i) => i.diet === 'egg')) return 'egg';
  return 'veg';
}

export function RecipeBuilderModal({
  open,
  editingRecipe,
  foods,
  onClose,
  onSave,
  onDelete,
}: RecipeBuilderModalProps) {
  const [name, setName] = useState('');
  const [servings, setServings] = useState('2');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');

  const { handleProps, sheetStyle } = useSheetDismiss(onClose);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSearchQuery('');
    if (editingRecipe) {
      setName(editingRecipe.name);
      setServings(String(editingRecipe.servings));
      setIngredients(editingRecipe.ingredients);
    } else {
      setName('');
      setServings('2');
      setIngredients([]);
    }
  }, [open, editingRecipe]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return foods.slice(0, 18);
    return searchFoodsLocal(foods, searchQuery, [], 20);
  }, [foods, searchQuery]);

  if (!open) return null;

  const totals = sumNutrients(ingredients);
  const totalGrams = ingredients.reduce((s, i) => s + i.grams, 0);
  const servingsNum = Math.max(0.5, Math.min(50, Number(servings) || 1));

  const addIngredient = (food: FoodItem) => {
    if (ingredients.length >= MAX_INGREDIENTS) {
      setError(`A recipe can include up to ${MAX_INGREDIENTS} ingredients.`);
      return;
    }
    const defaultGrams = Math.max(10, Math.round(food.defaultServingGrams || 100));
    const scaled = scaleFoodNutrients(food, defaultGrams);
    setIngredients((prev) => [
      ...prev,
      {
        foodId: food.id,
        foodName: food.name,
        brand: food.brand,
        diet: food.diet,
        grams: defaultGrams,
        ...scaled,
      },
    ]);
    setSearchQuery('');
    setError('');
  };

  const updateIngredientGrams = (idx: number, nextGrams: number) => {
    const safeGrams = Math.max(1, Math.min(5000, Math.round(nextGrams || 0)));
    setIngredients((prev) =>
      prev.map((ing, i) => {
        if (i !== idx) return ing;
        const matched = foods.find((f) => f.id === ing.foodId);
        if (matched) {
          return { ...ing, grams: safeGrams, ...scaleFoodNutrients(matched, safeGrams) };
        }
        const ratio = safeGrams / Math.max(1, ing.grams);
        return {
          ...ing,
          grams: safeGrams,
          calories: Math.round(ing.calories * ratio),
          protein: round1(ing.protein * ratio),
          carbs: round1(ing.carbs * ratio),
          fat: round1(ing.fat * ratio),
          fiber: round1(ing.fiber * ratio),
          sugar: round1(ing.sugar * ratio),
          sodiumMg: Math.round(ing.sodiumMg * ratio),
        };
      })
    );
  };

  const removeIngredient = (idx: number) => {
    setIngredients((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Give your recipe a name.');
      return;
    }
    if (ingredients.length === 0) {
      setError('Add at least one ingredient.');
      return;
    }
    const parsedServings = Number(servings);
    if (!Number.isFinite(parsedServings) || parsedServings < 0.5 || parsedServings > 50) {
      setError('Servings must be between 0.5 and 50.');
      return;
    }

    const recipe: RecipeItem = {
      id: editingRecipe?.id ?? `rcp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName.slice(0, 120),
      diet: inferDietFromIngredients(ingredients),
      servings: round1(parsedServings),
      totalGrams: Math.max(1, Math.round(totalGrams)),
      ...totals,
      ingredients,
      updatedAt: Date.now(),
    };
    onSave(recipe);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingRecipe ? 'Edit recipe' : 'Create recipe'}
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
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <h2 className="font-display text-lg font-semibold text-[var(--px-on-surface)] truncate">
                {editingRecipe ? 'Edit recipe' : 'New recipe / meal'}
              </h2>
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Name & Servings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Recipe name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="e.g. Mom's Dal Tadka Bowl"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--px-on-surface-variant)] mb-1.5">
                Servings
              </label>
              <input
                type="number"
                min={0.5}
                max={50}
                step={0.5}
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--px-surface-container-high)] text-sm font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
              />
            </div>
          </div>

          {/* Live Per-Serving Summary */}
          {ingredients.length > 0 ? (
            <div className="rounded-[24px] bg-[var(--px-surface-container-high)] p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-[var(--px-on-surface-variant)]">
                  Per serving ({Math.round(totalGrams / servingsNum)}g of {totalGrams}g total)
                </span>
                <span className="font-display text-xl font-bold font-num" style={{ color: 'var(--px-cal)' }}>
                  {fmtNum(Math.round(totals.calories / servingsNum))} kcal
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs font-num">
                <span style={{ color: 'var(--px-protein)' }}>
                  {round1(totals.protein / servingsNum)}g P
                </span>
                <span style={{ color: 'var(--px-carbs)' }}>
                  {round1(totals.carbs / servingsNum)}g C
                </span>
                <span style={{ color: 'var(--px-fat)' }}>
                  {round1(totals.fat / servingsNum)}g F
                </span>
                <span className="text-[var(--px-on-surface-variant)]">
                  Fib {round1(totals.fiber / servingsNum)}g
                </span>
              </div>
            </div>
          ) : null}

          {/* Added Ingredients List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--px-on-surface)]">
                Ingredients ({ingredients.length}/{MAX_INGREDIENTS})
              </h3>
              {ingredients.length > 0 ? (
                <span className="text-[11px] font-num text-[var(--px-on-surface-variant)]">
                  Total {fmtNum(totals.calories)} kcal
                </span>
              ) : null}
            </div>

            {ingredients.length === 0 ? (
              <p className="rounded-2xl bg-[var(--px-surface-container-high)]/60 p-4 text-xs text-center text-[var(--px-on-surface-variant)]">
                Search below to add ingredients to your recipe.
              </p>
            ) : (
              <div className="divide-y divide-[var(--px-outline-variant)]/40 rounded-2xl bg-[var(--px-surface-container-high)] overflow-hidden">
                {ingredients.map((ing, idx) => (
                  <div key={`${ing.foodId}-${idx}`} className="px-3.5 py-2.5 flex items-center gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[var(--px-on-surface)] truncate">
                        {ing.foodName}
                      </div>
                      <div className="text-[11px] font-num text-[var(--px-on-surface-variant)]">
                        {fmtNum(ing.calories)} kcal · {ing.protein}P · {ing.carbs}C · {ing.fat}F
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateIngredientGrams(idx, ing.grams - 10)}
                        className="m3-press w-7 h-7 rounded-full bg-[var(--px-surface-container)] flex items-center justify-center text-[var(--px-on-surface)]"
                        aria-label="Decrease 10 grams"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={ing.grams}
                        onChange={(e) => updateIngredientGrams(idx, Number(e.target.value))}
                        className="w-14 min-h-[30px] px-1.5 rounded-xl bg-[var(--px-surface-container)] text-center text-xs font-num font-semibold text-[var(--px-on-surface)] focus:outline-2 focus:outline-[var(--px-primary)]"
                        aria-label={`Grams for ${ing.foodName}`}
                      />
                      <button
                        type="button"
                        onClick={() => updateIngredientGrams(idx, ing.grams + 10)}
                        className="m3-press w-7 h-7 rounded-full bg-[var(--px-surface-container)] flex items-center justify-center text-[var(--px-on-surface)]"
                        aria-label="Increase 10 grams"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeIngredient(idx)}
                        className="m3-press w-7 h-7 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:text-[var(--px-danger)]"
                        aria-label={`Remove ${ing.foodName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Search & Pick Ingredient */}
          <div className="space-y-2">
            <div className="relative flex items-center rounded-full bg-[var(--px-surface-container-high)] focus-within:ring-2 focus-within:ring-[var(--px-primary)]">
              <Search className="w-4 h-4 text-[var(--px-on-surface-variant)] ml-4 shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Add ingredient (toor dal, ghee, paneer, rice)..."
                className="flex-1 min-h-[44px] px-3 bg-transparent text-xs text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="w-8 h-8 mr-1 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)]"
                  aria-label="Clear ingredient search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-[var(--px-outline-variant)]/35 rounded-2xl bg-[var(--px-surface-container-high)]/60">
              {searchResults.map((food) => (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => addIngredient(food)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--px-surface-container-high)] transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[var(--px-on-surface)] truncate">
                      {food.name}
                    </div>
                    <div className="text-[10px] font-num text-[var(--px-on-surface-variant)]">
                      <span className={getDietTextClass(food.diet)}>{getDietLabel(food.diet)}</span>
                      {' · '}
                      {food.calories} kcal · {food.protein}P / 100g
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0">
                    <Plus className="w-3.5 h-3.5" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {error ? (
            <p className="text-xs" style={{ color: 'var(--px-danger)' }}>
              {error}
            </p>
          ) : null}

          <div className="flex items-center gap-2.5 pt-1 pb-safe">
            {editingRecipe && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingRecipe.id);
                  onClose();
                }}
                className="m3-press min-h-[48px] px-4 rounded-full bg-[var(--px-danger)]/12 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                style={{ color: 'var(--px-danger)' }}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Delete
              </button>
            ) : null}
            <button
              type="submit"
              className="m3-press flex-1 min-h-[48px] rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-sm font-semibold"
            >
              {editingRecipe ? 'Save recipe' : 'Create recipe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
