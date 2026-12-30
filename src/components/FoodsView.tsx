import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Camera,
  Check,
  Pencil,
  Plus,
  ScanBarcode,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { CATEGORY_LIST } from '../data/foodDatabase';
import { fmtNum, round1 } from '../lib/nutrition';
import { searchFoodsLocal } from '../lib/search';
import type { DietType, FoodCategory, FoodItem, RecipeItem } from '../types';
import { getDietLabel, getDietTextClass } from './DietMark';
import { UnifiedSearchPanel } from './UnifiedSearchPanel';

interface FoodsViewProps {
  foods: FoodItem[];
  recipes: RecipeItem[];
  onQuickLog: (food: FoodItem) => void;
  onEditFood: (food: FoodItem) => void;
  onNewProduct: (initialQuery?: string, initialBarcode?: string) => void;
  onSaveWebFood: (food: FoodItem, logImmediately: boolean) => void;
  onOpenBarcodeScanner: () => void;
  onNewRecipe: () => void;
  onEditRecipe: (recipe: RecipeItem) => void;
  onLogRecipe: (recipe: RecipeItem) => void;
}

export function FoodsView({
  foods,
  recipes,
  onQuickLog,
  onEditFood,
  onNewProduct,
  onSaveWebFood,
  onOpenBarcodeScanner,
  onNewRecipe,
  onEditRecipe,
  onLogRecipe,
}: FoodsViewProps) {
  const [section, setSection] = useState<'foods' | 'recipes'>('foods');
  const [query, setQuery] = useState('');
  const [dietFilter, setDietFilter] = useState<'all' | DietType>('all');
  const [catFilter, setCatFilter] = useState<'all' | 'custom' | FoodCategory>('all');
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const scoped = foods.filter((f) => {
      if (dietFilter !== 'all' && f.diet !== dietFilter) return false;
      if (catFilter === 'custom') return Boolean(f.isCustom || f.isOverridden);
      if (catFilter !== 'all' && f.category !== catFilter) return false;
      return true;
    });
    return searchFoodsLocal(scoped, query, [], scoped.length);
  }, [foods, query, dietFilter, catFilter]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (dietFilter !== 'all' && r.diet !== dietFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.ingredients.some((ing) => ing.foodName.toLowerCase().includes(q))
      );
    });
  }, [recipes, query, dietFilter]);

  const visible = showAll || query.trim() ? filtered : filtered.slice(0, 60);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight text-[var(--px-on-surface)]">
            {section === 'foods' ? 'Food Library' : 'Saved Recipes'}
          </h1>
          <p className="text-[13px] text-[var(--px-on-surface-variant)] font-num mt-0.5">
            {section === 'foods'
              ? `${foods.length} offline foods + unified live USDA, OFF & web search`
              : `${recipes.length} saved multi-item meal${recipes.length === 1 ? '' : 's'} ready to log in one tap`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {section === 'recipes' ? (
            <button
              type="button"
              onClick={onNewRecipe}
              className="m3-press min-h-[44px] px-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New recipe
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNewProduct(query.trim())}
              className="m3-press min-h-[44px] px-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              Scan label / Add
            </button>
          )}
        </div>
      </div>

      {/* Foods / Recipes Segmented Switch */}
      <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--px-surface-container)]">
        <button
          type="button"
          onClick={() => setSection('foods')}
          className={`m3-press min-h-[38px] px-5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
            section === 'foods'
              ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)]'
              : 'text-[var(--px-on-surface-variant)]'
          }`}
        >
          Foods ({foods.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('recipes')}
          className={`m3-press min-h-[38px] px-5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
            section === 'recipes'
              ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)]'
              : 'text-[var(--px-on-surface-variant)]'
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5" aria-hidden="true" />
          Recipes ({recipes.length})
        </button>
      </div>

      {/* Pixel Search Pill & Filter Chips */}
      <div className="rounded-[28px] bg-[var(--px-surface-container)] p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 flex items-center rounded-full bg-[var(--px-surface-container-high)] focus-within:ring-2 focus-within:ring-[var(--px-primary)] transition-shadow">
            <Search
              className="w-[18px] h-[18px] text-[var(--px-on-surface-variant)] ml-4 shrink-0 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowAll(false);
              }}
              placeholder={
                section === 'foods'
                  ? 'Search dahi, palak, mcd, amul, bhujia...'
                  : 'Search saved recipes or ingredients...'
              }
              className="flex-1 min-h-[48px] px-3 bg-transparent text-sm text-[var(--px-on-surface)] placeholder:text-[var(--px-on-surface-variant)] focus:outline-none min-w-0"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setShowAll(false);
                }}
                className="m3-press w-9 h-9 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] shrink-0"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
            {section === 'foods' ? (
              <button
                type="button"
                onClick={onOpenBarcodeScanner}
                className="m3-press w-10 h-10 mr-1 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] inline-flex items-center justify-center shrink-0"
                aria-label="Scan barcode"
                title="Scan barcode"
              >
                <ScanBarcode className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--px-surface-container-high)] shrink-0 self-start">
            {(['all', 'veg', 'egg', 'non-veg'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDietFilter(d)}
                className={`m3-press px-3.5 min-h-[38px] rounded-full text-xs font-medium whitespace-nowrap ${
                  dietFilter === d
                    ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                    : 'text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]'
                }`}
              >
                {d === 'all' ? 'All' : getDietLabel(d)}
              </button>
            ))}
          </div>
        </div>

        {section === 'foods' ? (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setCatFilter('all');
                  setShowAll(false);
                }}
                className={`m3-press px-3.5 min-h-[34px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  catFilter === 'all'
                    ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                    : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]'
                }`}
              >
                {catFilter === 'all' ? <Check className="w-3 h-3" aria-hidden="true" /> : null}
                All ({foods.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setCatFilter('custom');
                  setShowAll(false);
                }}
                className={`m3-press px-3.5 min-h-[34px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  catFilter === 'custom'
                    ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                    : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]'
                }`}
              >
                {catFilter === 'custom' ? <Check className="w-3 h-3" aria-hidden="true" /> : null}
                Custom / Edited
              </button>
              {CATEGORY_LIST.map((cat) => {
                const active = catFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCatFilter(cat.id);
                      setShowAll(false);
                    }}
                    className={`m3-press px-3.5 min-h-[34px] rounded-full text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                        : 'bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)]'
                    }`}
                  >
                    {active ? <Check className="w-3 h-3" aria-hidden="true" /> : null}
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <UnifiedSearchPanel
              query={query}
              onSaveAndUse={onSaveWebFood}
              onEditBeforeSave={onEditFood}
              onAddCustom={(name) => onNewProduct(name)}
            />
          </>
        ) : null}
      </div>

      {section === 'recipes' ? (
        <div className="rounded-[28px] bg-[var(--px-surface-container)] overflow-hidden">
          {filteredRecipes.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <UtensilsCrossed className="w-8 h-8 mx-auto text-[var(--px-on-surface-variant)] opacity-60" aria-hidden="true" />
              <p className="text-sm text-[var(--px-on-surface-variant)]">
                {recipes.length === 0
                  ? 'Combine homemade dishes like Dal Tadka, Khichdi, or Protein Oats once and log them in one tap.'
                  : 'No recipes matched your search.'}
              </p>
              <button
                type="button"
                onClick={onNewRecipe}
                className="m3-press min-h-[44px] px-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Create your first recipe
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--px-outline-variant)]/40">
              {filteredRecipes.map((recipe) => {
                const srv = Math.max(0.5, recipe.servings);
                return (
                  <div
                    key={recipe.id}
                    className="px-5 py-4 flex items-center justify-between gap-3 hover:bg-[var(--px-surface-container-high)]/55 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[15px] font-semibold text-[var(--px-on-surface)] truncate">
                          {recipe.name}
                        </span>
                        <span className="text-[11px] font-num text-[var(--px-on-surface-variant)] shrink-0">
                          {recipe.servings} srv · {recipe.ingredients.length} items
                        </span>
                      </div>
                      <div className="text-xs font-num text-[var(--px-on-surface-variant)] mt-0.5 truncate">
                        <span className={getDietTextClass(recipe.diet)}>{getDietLabel(recipe.diet)}</span>
                        {' · '}
                        <span className="font-semibold text-[var(--px-on-surface)]">
                          {fmtNum(Math.round(recipe.calories / srv))} kcal
                        </span>
                        {' · '}
                        {round1(recipe.protein / srv)}P · {round1(recipe.carbs / srv)}C ·{' '}
                        {round1(recipe.fat / srv)}F / serving
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditRecipe(recipe)}
                        className="m3-press min-h-[40px] px-3 rounded-full bg-[var(--px-surface-container-high)] hover:bg-[var(--px-surface-container-highest)] text-[var(--px-on-surface)] text-xs font-semibold inline-flex items-center gap-1.5"
                        aria-label={`Edit recipe ${recipe.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5 text-[var(--px-on-surface-variant)]" aria-hidden="true" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLogRecipe(recipe)}
                        className="m3-press min-h-[40px] px-3.5 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Log
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-[28px] bg-[var(--px-surface-container)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--px-outline-variant)]/50 flex items-center justify-between text-xs text-[var(--px-on-surface-variant)] font-num">
            <span>
              Showing {visible.length} of {filtered.length} matching products
            </span>
            <span className="hidden sm:inline">Tap edit to customize any product&apos;s macros</span>
          </div>

          {visible.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-[var(--px-on-surface-variant)]">
                No products matched your filter.
              </p>
              <button
                type="button"
                onClick={() => onNewProduct(query.trim())}
                className="m3-press min-h-[44px] px-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                Add or scan product
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--px-outline-variant)]/40">
              {visible.map((food) => (
                <div
                  key={food.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--px-surface-container-high)]/55 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {food.verified ? (
                        <BadgeCheck
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: 'var(--px-carbs)' }}
                          aria-label="Verified composition data"
                        />
                      ) : null}
                      <span className="text-[14px] font-medium text-[var(--px-on-surface)] truncate">
                        {food.name}
                      </span>
                      {food.brand ? (
                        <span className="text-[11px] text-[var(--px-on-surface-variant)] shrink-0 hidden sm:inline">
                          {food.brand}
                        </span>
                      ) : null}
                      {food.isCustom ? (
                        <span
                          className="text-[11px] font-medium shrink-0"
                          style={{ color: 'var(--px-primary)' }}
                        >
                          Custom
                        </span>
                      ) : food.isOverridden ? (
                        <span
                          className="text-[11px] font-medium shrink-0"
                          style={{ color: 'var(--px-primary)' }}
                        >
                          Edited
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs font-num text-[var(--px-on-surface-variant)] mt-0.5 truncate">
                      <span className={getDietTextClass(food.diet)}>{getDietLabel(food.diet)}</span>
                      {' · '}
                      {food.calories} kcal · {food.protein}P · {food.carbs}C · {food.fat}F
                      <span className="hidden md:inline">
                        {' · '}Fib {food.fiber}g · Sug {food.sugar}g · Na {food.sodiumMg}mg
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditFood(food)}
                      className="m3-press min-h-[40px] px-3 sm:px-3.5 rounded-full bg-[var(--px-surface-container-high)] hover:bg-[var(--px-surface-container-highest)] text-[var(--px-on-surface)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      aria-label={`Edit macros for ${food.name}`}
                      title="Edit macros"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[var(--px-on-surface-variant)]" aria-hidden="true" />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickLog(food)}
                      className="m3-press min-h-[40px] px-3.5 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Log
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!query.trim() && filtered.length > visible.length ? (
            <div className="p-4 border-t border-[var(--px-outline-variant)]/50 text-center">
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="m3-press min-h-[44px] px-6 rounded-full bg-[var(--px-surface-container-high)] hover:bg-[var(--px-surface-container-highest)] text-xs font-semibold text-[var(--px-on-surface)]"
              >
                Show all {filtered.length} products
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
