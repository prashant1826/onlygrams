import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  Cloud,
  CloudOff,
  Home,
  LogOut,
  Moon,
  Plus,
  ScanBarcode,
  Sun,
  Target,
} from 'lucide-react';
import { AddFoodSheet } from './components/AddFoodSheet';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { FoodsView } from './components/FoodsView';
import { GoalsView } from './components/GoalsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProductEditorModal } from './components/ProductEditorModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickLogMealSheet } from './components/QuickLogMealSheet';
import { RecipeBuilderModal } from './components/RecipeBuilderModal';
import { StatsView } from './components/StatsView';
import { TodayView } from './components/TodayView';
import { mergeFoodCatalog } from './data/foodDatabase';
import { getTodayKey, shiftDateKey } from './lib/date';
import { auth, isQuotaError, signInWithGoogle, signOutAccount } from './lib/firebase';
import {
  deleteCustomFoodFromDb,
  deleteFoodOverrideFromDb,
  loadUserFoodLibrary,
  sanitizeFoodId,
  saveCustomFoodToDb,
  saveFoodOverrideToDb,
} from './lib/foodDb';
import { tapHaptic } from './lib/haptics';
import { createMealEntry, recipeToFoodItem, scaleFoodNutrients } from './lib/nutrition';
import { buildSampleHistory, DEFAULT_STATE, loadAppState, saveAppState } from './lib/storage';
import {
  deleteMealLogFromDb,
  deleteRecipeFromDb,
  deleteWeightLogFromDb,
  loadUserSyncSnapshot,
  saveMealLogToDb,
  saveProfileSettingsToDb,
  saveRecipeToDb,
  saveWaterLogToDb,
  saveWeightLogToDb,
} from './lib/syncDb';
import type {
  AccentPalette,
  AppState,
  FoodItem,
  MealEntry,
  MealType,
  NutritionGoals,
  RecipeItem,
  TabId,
  ThemeMode,
} from './types';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Home }> = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'foods', label: 'Foods', icon: BookOpen },
  { id: 'goals', label: 'Goals', icon: Target },
];

interface SnackbarState {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());

  // Add/Edit food log sheet
  const [logSheetOpen, setLogSheetOpen] = useState(false);
  const [logSheetMeal, setLogSheetMeal] = useState<MealType>('breakfast');
  const [editingEntry, setEditingEntry] = useState<MealEntry | null>(null);
  const [preselectedFood, setPreselectedFood] = useState<FoodItem | null>(null);

  // Product editor / Nutrition label scanner modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<FoodItem | null>(null);
  const [productInitialName, setProductInitialName] = useState('');
  const [productInitialBarcode, setProductInitialBarcode] = useState('');

  // Barcode scanner modal
  const [barcodeScannerOpen, setBarcodeScannerOpen] = useState(false);

  // Recipe builder modal
  const [recipeModalOpen, setRecipeModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeItem | null>(null);

  // Voice/text natural-language meal quick-log sheet
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [quickLogMeal, setQuickLogMeal] = useState<MealType>('lunch');

  // Material 3 inverse-surface snackbar with optional Undo action
  const [snackbar, setSnackbar] = useState<SnackbarState | null>(null);

  // Firebase Auth state for permanent Firestore storage
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const syncedUidRef = useRef<string | null>(null);
  const localStateRef = useRef(state);
  localStateRef.current = state;

  const isCloudReady = Boolean(user && user.emailVerified);
  const accent: AccentPalette = state.accent || 'blue';

  const showSnackbar = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      setSnackbar({ id: Date.now(), message, actionLabel, onAction });
    },
    []
  );

  useEffect(() => {
    if (!snackbar) return;
    const ms = snackbar.onAction ? 4200 : 2800;
    const t = window.setTimeout(() => setSnackbar(null), ms);
    return () => window.clearTimeout(t);
  }, [snackbar]);

  // Persist all local data automatically
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Sync dark mode + Material You dynamic accent palette on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accent);
  }, [accent]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        syncedUidRef.current = null;
      }
    });
    return unsubscribe;
  }, []);

  // Load and merge all synced cloud collections once per sign-in
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    if (syncedUidRef.current === user.uid) return;
    syncedUidRef.current = user.uid;
    const uid = user.uid;

    let cancelled = false;
    (async () => {
      try {
        const [cloudFoods, cloudSync] = await Promise.all([
          loadUserFoodLibrary(uid),
          loadUserSyncSnapshot(uid),
        ]);
        if (cancelled) return;

        const local = localStateRef.current;

        const cloudCustomIds = new Set(cloudFoods.customFoods.map((f) => f.id));
        const cloudOverrideIds = new Set(Object.keys(cloudFoods.foodOverrides));
        const localOnlyCustom = local.customFoods.filter((f) => !cloudCustomIds.has(f.id));
        const localOnlyOverrides = Object.entries(local.foodOverrides).filter(
          ([id]) => !cloudOverrideIds.has(id)
        );

        const cloudMealIds = new Set(cloudSync.mealLogs.map((m) => m.id));
        const localOnlyMeals = local.mealLogs.filter((m) => !cloudMealIds.has(m.id));
        const mergedMeals = [...cloudSync.mealLogs, ...localOnlyMeals].sort(
          (a, b) => a.createdAt - b.createdAt
        );

        const mergedWater: Record<string, number> = { ...local.waterLogs };
        for (const [dateKey, ml] of Object.entries(cloudSync.waterLogs)) {
          mergedWater[dateKey] = Math.max(mergedWater[dateKey] || 0, ml);
        }
        const localOnlyWater = Object.entries(local.waterLogs).filter(
          ([dateKey, ml]) => ml > 0 && !(dateKey in cloudSync.waterLogs)
        );

        const cloudWeightIds = new Set(cloudSync.weightLogs.map((w) => w.id));
        const cloudWeightDates = new Set(cloudSync.weightLogs.map((w) => w.date));
        const localOnlyWeights = local.weightLogs.filter(
          (w) => !cloudWeightIds.has(w.id) && !cloudWeightDates.has(w.date)
        );
        const mergedWeights = [...cloudSync.weightLogs, ...localOnlyWeights].sort((a, b) =>
          a.date.localeCompare(b.date)
        );

        const cloudRecipeIds = new Set(cloudSync.recipes.map((r) => r.id));
        const localOnlyRecipes = local.recipes.filter((r) => !cloudRecipeIds.has(r.id));
        const mergedRecipes = [...cloudSync.recipes, ...localOnlyRecipes].sort(
          (a, b) => b.updatedAt - a.updatedAt
        );

        const nextGoals = cloudSync.profile ? cloudSync.profile.goals : local.goals;
        const nextTheme = cloudSync.profile ? cloudSync.profile.theme : local.theme;
        const nextAccent = cloudSync.profile ? cloudSync.profile.accent : (local.accent || 'blue');

        setState((prev) => ({
          ...prev,
          theme: nextTheme,
          accent: nextAccent,
          goals: nextGoals,
          mealLogs: mergedMeals,
          waterLogs: mergedWater,
          weightLogs: mergedWeights,
          recipes: mergedRecipes,
          customFoods: [...cloudFoods.customFoods, ...localOnlyCustom],
          foodOverrides: { ...local.foodOverrides, ...cloudFoods.foodOverrides },
        }));

        // Upload local-only records created before sign-in (capped safely)
        for (const item of localOnlyCustom.slice(0, 50)) {
          await saveCustomFoodToDb(uid, item);
        }
        for (const [id, patch] of localOnlyOverrides.slice(0, 50)) {
          if (patch.name) {
            await saveFoodOverrideToDb(uid, { ...(patch as FoodItem), id });
          }
        }
        for (const entry of localOnlyMeals.slice(0, 80)) {
          await saveMealLogToDb(uid, entry);
        }
        for (const [dateKey, ml] of localOnlyWater.slice(0, 30)) {
          await saveWaterLogToDb(uid, dateKey, ml);
        }
        for (const wt of localOnlyWeights.slice(0, 30)) {
          await saveWeightLogToDb(uid, wt);
        }
        for (const recipe of localOnlyRecipes.slice(0, 30)) {
          await saveRecipeToDb(uid, recipe);
        }
        if (!cloudSync.profile) {
          await saveProfileSettingsToDb(uid, local.goals, local.theme, local.accent || 'blue');
        }
      } catch (err) {
        if (!cancelled) {
          showSnackbar(
            isQuotaError(err)
              ? 'Database quota exceeded. Resets midnight Pacific.'
              : 'Could not sync database. Working offline.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, showSnackbar]);

  const handleSignIn = useCallback(async () => {
    tapHaptic(8);
    try {
      const cred = await signInWithGoogle();
      if (cred.user && !cred.user.emailVerified) {
        showSnackbar('Please verify your Google email to sync permanently.');
        return;
      }
      showSnackbar('Signed in — food edits now save permanently');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      showSnackbar('Could not sign in right now. Please try again.');
    }
  }, [showSnackbar]);

  const handleSignOut = useCallback(async () => {
    tapHaptic(6);
    try {
      await signOutAccount();
      showSnackbar('Signed out');
    } catch {
      showSnackbar('Could not sign out');
    }
  }, [showSnackbar]);

  const allFoods = useMemo(
    () => mergeFoodCatalog(state.customFoods, state.foodOverrides),
    [state.customFoods, state.foodOverrides]
  );

  const dayEntries = useMemo(
    () => state.mealLogs.filter((e) => e.date === selectedDate),
    [state.mealLogs, selectedDate]
  );

  const yesterdayEntries = useMemo(() => {
    const prevKey = shiftDateKey(selectedDate, -1);
    return state.mealLogs.filter((e) => e.date === prevKey);
  }, [state.mealLogs, selectedDate]);

  const loggedDateSet = useMemo(() => {
    const set = new Set<string>();
    for (const e of state.mealLogs) set.add(e.date);
    return set;
  }, [state.mealLogs]);

  const streakDays = useMemo(() => {
    const today = getTodayKey();
    let cursor = loggedDateSet.has(today) ? today : shiftDateKey(today, -1);
    let streak = 0;
    while (loggedDateSet.has(cursor) && streak < 365) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
    }
    return streak;
  }, [loggedDateSet]);

  const recentFoodIds = useMemo(() => {
    const seen = new Set<string>();
    const ids: string[] = [];
    const sorted = [...state.mealLogs].sort((a, b) => b.createdAt - a.createdAt);
    for (const entry of sorted) {
      if (!seen.has(entry.foodId)) {
        seen.add(entry.foodId);
        ids.push(entry.foodId);
        if (ids.length >= 16) break;
      }
    }
    return ids;
  }, [state.mealLogs]);

  const latestWeightKg = useMemo(() => {
    if (state.weightLogs.length === 0) return null;
    const sorted = [...state.weightLogs].sort((a, b) => b.date.localeCompare(a.date));
    return sorted[0].weightKg;
  }, [state.weightLogs]);

  const handleToggleTheme = (next: ThemeMode) => {
    tapHaptic(6);
    setState((prev) => ({ ...prev, theme: next }));
    if (user && user.emailVerified) {
      saveProfileSettingsToDb(user.uid, state.goals, next, accent).catch(persistCloudError);
    }
  };

  const handleChangeAccent = (next: AccentPalette) => {
    tapHaptic(6);
    setState((prev) => ({ ...prev, accent: next }));
    if (user && user.emailVerified) {
      saveProfileSettingsToDb(user.uid, state.goals, state.theme, next).catch(persistCloudError);
    }
  };

  const handleSelectTab = (next: TabId) => {
    if (next !== activeTab) tapHaptic(6);
    setActiveTab(next);
  };

  const handleOpenAddFood = (mealType: MealType = 'lunch') => {
    tapHaptic(8);
    setEditingEntry(null);
    setPreselectedFood(null);
    setLogSheetMeal(mealType);
    setLogSheetOpen(true);
  };

  const handleQuickLogFood = (food: FoodItem) => {
    tapHaptic(8);
    setEditingEntry(null);
    setPreselectedFood(food);
    setLogSheetMeal('lunch');
    setLogSheetOpen(true);
  };

  const handleEditEntry = (entry: MealEntry) => {
    tapHaptic(6);
    setPreselectedFood(null);
    setEditingEntry(entry);
    setLogSheetMeal(entry.mealType);
    setLogSheetOpen(true);
  };

  const persistCloudError = (err: unknown) => {
    showSnackbar(
      isQuotaError(err)
        ? 'Database quota exceeded. Saved locally for now.'
        : 'Saved locally — cloud sync failed.'
    );
  };

  const handleSaveNewEntry = (food: FoodItem, grams: number, mealType: MealType) => {
    tapHaptic(10);
    const entry = createMealEntry(food, grams, selectedDate, mealType);
    setState((prev) => ({ ...prev, mealLogs: [...prev.mealLogs, entry] }));
    if (user && user.emailVerified) {
      saveMealLogToDb(user.uid, entry).catch(persistCloudError);
    }
    showSnackbar(`Added ${food.name} (${grams}g)`, 'Undo', () => {
      setState((prev) => ({
        ...prev,
        mealLogs: prev.mealLogs.filter((e) => e.id !== entry.id),
      }));
      if (user && user.emailVerified) {
        deleteMealLogFromDb(user.uid, entry.id).catch(persistCloudError);
      }
    });
  };

  const handleQuickLogBatch = (
    items: Array<{ food: FoodItem; grams: number }>,
    mealType: MealType
  ) => {
    if (items.length === 0) return;
    tapHaptic(10);
    const now = Date.now();
    const entries: MealEntry[] = items.map((it, idx) => ({
      ...createMealEntry(it.food, it.grams, selectedDate, mealType),
      id: `log_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now + idx,
    }));
    const addedIds = new Set(entries.map((e) => e.id));
    setState((prev) => ({ ...prev, mealLogs: [...prev.mealLogs, ...entries] }));
    if (user && user.emailVerified) {
      entries.forEach((entry) => {
        saveMealLogToDb(user.uid, entry).catch(persistCloudError);
      });
    }
    showSnackbar(`Logged ${entries.length} item${entries.length === 1 ? '' : 's'} to ${mealType}`, 'Undo', () => {
      setState((prev) => ({
        ...prev,
        mealLogs: prev.mealLogs.filter((e) => !addedIds.has(e.id)),
      }));
      if (user && user.emailVerified) {
        entries.forEach((entry) => {
          deleteMealLogFromDb(user.uid, entry.id).catch(persistCloudError);
        });
      }
    });
  };

  const handleCopyFromYesterday = (mealType?: MealType) => {
    const source = mealType
      ? yesterdayEntries.filter((e) => e.mealType === mealType)
      : yesterdayEntries;
    if (source.length === 0) return;

    tapHaptic(10);
    const now = Date.now();
    const cloned: MealEntry[] = source.map((entry, idx) => ({
      ...entry,
      id: `meal_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      createdAt: now + idx,
    }));
    const clonedIds = new Set(cloned.map((c) => c.id));

    setState((prev) => ({ ...prev, mealLogs: [...prev.mealLogs, ...cloned] }));
    if (user && user.emailVerified) {
      cloned.forEach((entry) => {
        saveMealLogToDb(user.uid, entry).catch(persistCloudError);
      });
    }
    const label = mealType
      ? `Copied ${cloned.length} ${mealType} item${cloned.length === 1 ? '' : 's'}`
      : `Copied ${cloned.length} item${cloned.length === 1 ? '' : 's'} from yesterday`;
    showSnackbar(label, 'Undo', () => {
      setState((prev) => ({
        ...prev,
        mealLogs: prev.mealLogs.filter((e) => !clonedIds.has(e.id)),
      }));
      if (user && user.emailVerified) {
        cloned.forEach((entry) => {
          deleteMealLogFromDb(user.uid, entry.id).catch(persistCloudError);
        });
      }
    });
  };

  const handleUpdateEntry = (
    entryId: string,
    food: FoodItem | null,
    grams: number,
    mealType: MealType
  ) => {
    tapHaptic(8);
    let updatedEntry: MealEntry | null = null;
    setState((prev) => ({
      ...prev,
      mealLogs: prev.mealLogs.map((entry) => {
        if (entry.id !== entryId) return entry;
        if (food) {
          const scaled = scaleFoodNutrients(food, grams);
          updatedEntry = {
            ...entry,
            foodName: food.name,
            brand: food.brand,
            diet: food.diet,
            grams,
            mealType,
            ...scaled,
          };
          return updatedEntry;
        }
        const ratio = grams / Math.max(1, entry.grams);
        updatedEntry = {
          ...entry,
          grams,
          mealType,
          calories: Math.round(entry.calories * ratio),
          protein: Math.round(entry.protein * ratio * 10) / 10,
          carbs: Math.round(entry.carbs * ratio * 10) / 10,
          fat: Math.round(entry.fat * ratio * 10) / 10,
          fiber: Math.round(entry.fiber * ratio * 10) / 10,
          sugar: Math.round(entry.sugar * ratio * 10) / 10,
          sodiumMg: Math.round(entry.sodiumMg * ratio),
        };
        return updatedEntry;
      }),
    }));
    const existing = state.mealLogs.find((e) => e.id === entryId);
    if (user && user.emailVerified && existing) {
      const next: MealEntry = food
        ? {
            ...existing,
            foodName: food.name,
            brand: food.brand,
            diet: food.diet,
            grams,
            mealType,
            ...scaleFoodNutrients(food, grams),
          }
        : (() => {
            const ratio = grams / Math.max(1, existing.grams);
            return {
              ...existing,
              grams,
              mealType,
              calories: Math.round(existing.calories * ratio),
              protein: Math.round(existing.protein * ratio * 10) / 10,
              carbs: Math.round(existing.carbs * ratio * 10) / 10,
              fat: Math.round(existing.fat * ratio * 10) / 10,
              fiber: Math.round(existing.fiber * ratio * 10) / 10,
              sugar: Math.round(existing.sugar * ratio * 10) / 10,
              sodiumMg: Math.round(existing.sodiumMg * ratio),
            };
          })();
      saveMealLogToDb(user.uid, next).catch(persistCloudError);
    }
    void updatedEntry;
    showSnackbar('Updated meal entry');
  };

  const handleDeleteEntry = (entryId: string) => {
    const removed = state.mealLogs.find((e) => e.id === entryId);
    if (!removed) return;
    tapHaptic(10);
    setState((prev) => ({
      ...prev,
      mealLogs: prev.mealLogs.filter((e) => e.id !== entryId),
    }));
    if (user && user.emailVerified) {
      deleteMealLogFromDb(user.uid, entryId).catch(persistCloudError);
    }
    showSnackbar(`Removed ${removed.foodName}`, 'Undo', () => {
      setState((prev) => ({
        ...prev,
        mealLogs: [...prev.mealLogs, removed],
      }));
      if (user && user.emailVerified) {
        saveMealLogToDb(user.uid, removed).catch(persistCloudError);
      }
    });
  };

  const handleUpdateWater = (nextMl: number) => {
    const prevMl = state.waterLogs[selectedDate] || 0;
    const clamped = Math.max(0, Math.min(15000, Math.round(nextMl)));
    if (clamped === prevMl) return;
    tapHaptic(6);
    setState((prev) => ({
      ...prev,
      waterLogs: { ...prev.waterLogs, [selectedDate]: clamped },
    }));
    if (user && user.emailVerified) {
      saveWaterLogToDb(user.uid, selectedDate, clamped).catch(persistCloudError);
    }
    const diff = clamped - prevMl;
    showSnackbar(
      `${diff > 0 ? '+' : ''}${diff} ml water`,
      'Undo',
      () => {
        setState((prev) => ({
          ...prev,
          waterLogs: { ...prev.waterLogs, [selectedDate]: prevMl },
        }));
        if (user && user.emailVerified) {
          saveWaterLogToDb(user.uid, selectedDate, prevMl).catch(persistCloudError);
        }
      }
    );
  };

  const handleLogWeight = (date: string, weightKg: number) => {
    tapHaptic(10);
    const existing = state.weightLogs.find((w) => w.date === date);
    const entry = existing ? { ...existing, weightKg } : { id: `wt_${Date.now()}`, date, weightKg };
    setState((prev) => {
      const existingIdx = prev.weightLogs.findIndex((w) => w.date === date);
      const nextLogs = [...prev.weightLogs];
      if (existingIdx >= 0) {
        nextLogs[existingIdx] = entry;
      } else {
        nextLogs.push(entry);
      }
      return {
        ...prev,
        weightLogs: nextLogs,
      };
    });
    if (user && user.emailVerified) {
      saveWeightLogToDb(user.uid, entry).catch(persistCloudError);
    }
    showSnackbar('Weight logged');
  };

  const handleDeleteWeight = (id: string) => {
    const removed = state.weightLogs.find((w) => w.id === id);
    if (!removed) return;
    tapHaptic(8);
    setState((prev) => ({
      ...prev,
      weightLogs: prev.weightLogs.filter((w) => w.id !== id),
    }));
    if (user && user.emailVerified) {
      deleteWeightLogFromDb(user.uid, id).catch(persistCloudError);
    }
    showSnackbar('Weight entry removed', 'Undo', () => {
      setState((prev) => ({
        ...prev,
        weightLogs: [...prev.weightLogs, removed],
      }));
      if (user && user.emailVerified) {
        saveWeightLogToDb(user.uid, removed).catch(persistCloudError);
      }
    });
  };

  const handleSaveGoals = (nextGoals: NutritionGoals) => {
    tapHaptic(8);
    setState((prev) => ({ ...prev, goals: nextGoals }));
    if (user && user.emailVerified) {
      saveProfileSettingsToDb(user.uid, nextGoals, state.theme, accent).catch(persistCloudError);
    }
    showSnackbar('Daily goals saved');
  };

  const handleApplyAdaptiveTarget = (suggestedCalories: number) => {
    const current = state.goals;
    const protein = current.protein;
    const fat = current.fat;
    const remainingKcal = Math.max(200, suggestedCalories - protein * 4 - fat * 9);
    const carbs = Math.round(remainingKcal / 4);
    handleSaveGoals({ ...current, calories: suggestedCalories, carbs });
    showSnackbar(`Updated target to ${suggestedCalories} kcal/day`);
  };

  const handleSaveRecipe = (recipe: RecipeItem) => {
    tapHaptic(10);
    setState((prev) => {
      const exists = prev.recipes.some((r) => r.id === recipe.id);
      const recipes = exists
        ? prev.recipes.map((r) => (r.id === recipe.id ? recipe : r))
        : [recipe, ...prev.recipes];
      return { ...prev, recipes };
    });
    if (user && user.emailVerified) {
      saveRecipeToDb(user.uid, recipe).catch(persistCloudError);
      showSnackbar(`Saved recipe "${recipe.name}" permanently`);
    } else {
      showSnackbar(`Saved recipe "${recipe.name}" locally`, 'Sign in', handleSignIn);
    }
  };

  const handleDeleteRecipe = (recipeId: string) => {
    const removed = state.recipes.find((r) => r.id === recipeId);
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.filter((r) => r.id !== recipeId),
    }));
    if (user && user.emailVerified) {
      deleteRecipeFromDb(user.uid, recipeId).catch(persistCloudError);
    }
    if (removed) {
      showSnackbar(`Deleted recipe "${removed.name}"`, 'Undo', () => {
        setState((prev) => ({ ...prev, recipes: [removed, ...prev.recipes] }));
        if (user && user.emailVerified) {
          saveRecipeToDb(user.uid, removed).catch(persistCloudError);
        }
      });
    }
  };

  const handleLogRecipe = (recipe: RecipeItem) => {
    tapHaptic(8);
    const food = recipeToFoodItem(recipe);
    setEditingEntry(null);
    setPreselectedFood(food);
    setLogSheetMeal('lunch');
    setLogSheetOpen(true);
  };

  const handleSaveProduct = (
    food: FoodItem,
    mode: 'create' | 'edit-custom' | 'override-base'
  ) => {
    tapHaptic(10);
    const normalized: FoodItem = { ...food, id: sanitizeFoodId(food.id) };

    if (mode === 'create') {
      setState((prev) => ({ ...prev, customFoods: [normalized, ...prev.customFoods] }));
      if (logSheetOpen) {
        setPreselectedFood(normalized);
      }
      if (user && user.emailVerified) {
        saveCustomFoodToDb(user.uid, normalized).catch(persistCloudError);
        showSnackbar(`Saved ${normalized.name} permanently`);
      } else {
        showSnackbar(`Saved ${normalized.name} locally`, 'Sign in', handleSignIn);
      }
      return;
    }

    if (mode === 'edit-custom') {
      setState((prev) => ({
        ...prev,
        customFoods: prev.customFoods.map((f) => (f.id === normalized.id ? normalized : f)),
        mealLogs: prev.mealLogs.map((entry) =>
          entry.foodId === normalized.id && entry.date === selectedDate
            ? {
                ...entry,
                foodName: normalized.name,
                brand: normalized.brand,
                diet: normalized.diet,
                ...scaleFoodNutrients(normalized, entry.grams),
              }
            : entry
        ),
      }));
      if (user && user.emailVerified) {
        saveCustomFoodToDb(user.uid, normalized).catch(persistCloudError);
        showSnackbar(`Updated ${normalized.name} permanently`);
      } else {
        showSnackbar(`Updated ${normalized.name} locally`, 'Sign in', handleSignIn);
      }
      return;
    }

    const { isCustom: _ignoredCustom, isOverridden: _ignoredOverridden, ...patch } = normalized;
    setState((prev) => ({
      ...prev,
      foodOverrides: { ...prev.foodOverrides, [normalized.id]: patch },
      mealLogs: prev.mealLogs.map((entry) =>
        entry.foodId === normalized.id && entry.date === selectedDate
          ? {
              ...entry,
              foodName: normalized.name,
              brand: normalized.brand,
              diet: normalized.diet,
              ...scaleFoodNutrients(normalized, entry.grams),
            }
          : entry
      ),
    }));
    if (user && user.emailVerified) {
      saveFoodOverrideToDb(user.uid, normalized).catch(persistCloudError);
      showSnackbar(`Saved macros for ${normalized.name} permanently`);
    } else {
      showSnackbar(`Saved ${normalized.name} locally`, 'Sign in', handleSignIn);
    }
  };

  const handleDeleteCustomFood = (foodId: string) => {
    const removed = state.customFoods.find((f) => f.id === foodId);
    setState((prev) => ({
      ...prev,
      customFoods: prev.customFoods.filter((f) => f.id !== foodId),
    }));
    if (user && user.emailVerified) {
      deleteCustomFoodFromDb(user.uid, foodId).catch(persistCloudError);
    }
    if (removed) {
      showSnackbar(`Deleted ${removed.name}`, 'Undo', () => {
        setState((prev) => ({
          ...prev,
          customFoods: [removed, ...prev.customFoods],
        }));
        if (user && user.emailVerified) {
          saveCustomFoodToDb(user.uid, removed).catch(persistCloudError);
        }
      });
    } else {
      showSnackbar('Deleted custom product');
    }
  };

  const handleResetBaseOverride = (foodId: string) => {
    const previous = state.foodOverrides[foodId];
    setState((prev) => {
      const next = { ...prev.foodOverrides };
      delete next[foodId];
      return { ...prev, foodOverrides: next };
    });
    if (user && user.emailVerified) {
      deleteFoodOverrideFromDb(user.uid, foodId).catch(persistCloudError);
    }
    showSnackbar('Restored default product values', previous ? 'Undo' : undefined, previous
      ? () => {
          setState((prev) => ({
            ...prev,
            foodOverrides: { ...prev.foodOverrides, [foodId]: previous },
          }));
          if (user && user.emailVerified && previous.name) {
            saveFoodOverrideToDb(user.uid, { ...(previous as FoodItem), id: foodId }).catch(
              persistCloudError
            );
          }
        }
      : undefined);
  };

  const handleLoadSample = () => {
    tapHaptic(10);
    const sample = buildSampleHistory();
    setState((prev) => ({
      ...prev,
      mealLogs: sample.mealLogs,
      waterLogs: sample.waterLogs,
      weightLogs: sample.weightLogs,
    }));
    setSelectedDate(getTodayKey());
    showSnackbar('Loaded 14 days of Indian sample logs');
  };

  const handleResetAllData = () => {
    tapHaptic(12);
    setState((prev) => ({
      ...DEFAULT_STATE,
      theme: prev.theme,
      accent: prev.accent || 'blue',
    }));
    setSelectedDate(getTodayKey());
    showSnackbar('All local logs cleared');
  };

  const openNewProductModal = (initialQuery = '', initialBarcode = '') => {
    setEditingProduct(null);
    setProductInitialName(initialQuery);
    setProductInitialBarcode(initialBarcode);
    setProductModalOpen(true);
  };

  const openEditProductModal = (food: FoodItem) => {
    setEditingProduct(food);
    setProductInitialName('');
    setProductInitialBarcode('');
    setProductModalOpen(true);
  };

  const handleEditEntryMacros = (entry: MealEntry) => {
    tapHaptic(6);
    const matched = allFoods.find((f) => f.id === entry.foodId);
    if (matched) {
      openEditProductModal(matched);
      return;
    }
    // Fallback if a logged entry came from a removed food: open pre-filled per 100g
    const factor = 100 / Math.max(1, entry.grams);
    openEditProductModal({
      id: sanitizeFoodId(entry.foodId || `custom_${Date.now()}`),
      name: entry.foodName,
      brand: entry.brand,
      category: 'packaged',
      diet: entry.diet,
      state: 'ready',
      calories: Math.round(entry.calories * factor * 10) / 10,
      protein: Math.round(entry.protein * factor * 10) / 10,
      carbs: Math.round(entry.carbs * factor * 10) / 10,
      fat: Math.round(entry.fat * factor * 10) / 10,
      fiber: Math.round(entry.fiber * factor * 10) / 10,
      sugar: Math.round(entry.sugar * factor * 10) / 10,
      sodiumMg: Math.round(entry.sodiumMg * factor),
      defaultServingLabel: '1 serving',
      defaultServingGrams: entry.grams,
      isCustom: true,
      source: 'custom',
    });
  };

  const handleSaveWebFood = (food: FoodItem, logImmediately: boolean) => {
    tapHaptic(10);
    const normalized: FoodItem = { ...food, id: sanitizeFoodId(food.id), isCustom: true };
    const exists = state.customFoods.some((f) =>
      normalized.barcode && f.barcode
        ? f.barcode === normalized.barcode
        : f.name.toLowerCase() === normalized.name.toLowerCase() &&
          (f.brand || '') === (normalized.brand || '')
    );
    if (!exists) {
      setState((prev) => ({ ...prev, customFoods: [normalized, ...prev.customFoods] }));
      if (user && user.emailVerified) {
        saveCustomFoodToDb(user.uid, normalized).catch(persistCloudError);
      }
    }
    showSnackbar(
      user && user.emailVerified
        ? `Saved ${normalized.name} permanently`
        : `Saved ${normalized.name} locally`,
      user && user.emailVerified ? undefined : 'Sign in',
      user && user.emailVerified ? undefined : handleSignIn
    );
    if (logImmediately) {
      setEditingEntry(null);
      setPreselectedFood(normalized);
      setLogSheetOpen(true);
    }
  };

  const anyModalOpen =
    logSheetOpen || barcodeScannerOpen || productModalOpen || recipeModalOpen || quickLogOpen;

  return (
    <div className="min-h-dvh bg-[var(--px-surface)] text-[var(--px-on-surface)] transition-colors">
      {/* Pixel Desktop Top App Bar (Material 3) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[var(--px-surface)]/92 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-[72px] flex items-center justify-between gap-6">
          <a
            href="#today"
            onClick={(e) => {
              e.preventDefault();
              handleSelectTab('today');
            }}
            className="text-[var(--px-on-surface)] whitespace-nowrap shrink-0 flex items-center"
          >
            <span className="font-wordmark text-[31px] font-normal leading-none tracking-[0.01em] pt-0.5">
              OnlyGrams
            </span>
          </a>

          <nav
            className="flex items-center gap-1 p-1.5 rounded-full bg-[var(--px-surface-container)]"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`m3-press min-h-[40px] px-4 rounded-full text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] font-semibold'
                      : 'text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)] hover:text-[var(--px-on-surface)]'
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            {isCloudReady ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="m3-press min-h-[40px] px-3 rounded-full bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center gap-1.5 text-xs font-medium"
                title={`Signed in as ${user?.email || 'Google user'} (click to sign out)`}
                aria-label="Sign out of database sync"
              >
                <Cloud className="w-4 h-4" style={{ color: 'var(--px-carbs)' }} aria-hidden="true" />
                <span className="hidden lg:inline">Synced</span>
                <LogOut className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="m3-press min-h-[40px] px-3.5 rounded-full bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center gap-1.5 text-xs font-semibold"
                title="Sign in with Google to save food edits permanently"
              >
                <CloudOff className="w-4 h-4" aria-hidden="true" />
                <span className="hidden lg:inline">Sign in</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                tapHaptic(8);
                setBarcodeScannerOpen(true);
              }}
              className="m3-press w-10 h-10 rounded-full bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center justify-center"
              aria-label="Scan barcode"
              title="Scan barcode"
            >
              <ScanBarcode className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => handleToggleTheme(state.theme === 'dark' ? 'light' : 'dark')}
              className="m3-press w-10 h-10 rounded-full bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center justify-center"
              aria-label={`Switch to ${state.theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {state.theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px]" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleOpenAddFood('lunch')}
              className="m3-press min-h-[42px] pl-4 pr-5 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-sm font-semibold hover:brightness-95 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
              Add food
            </button>
          </div>
        </div>
      </header>

      {/* Pixel Mobile Top App Bar */}
      <header className="md:hidden sticky top-0 z-30 h-14 px-4 bg-[var(--px-surface)]/92 backdrop-blur-md flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => handleSelectTab('today')}
          className="text-[var(--px-on-surface)] flex items-center whitespace-nowrap shrink-0"
        >
          <span className="font-wordmark text-[28px] font-normal leading-none tracking-[0.01em] pt-0.5">
            OnlyGrams
          </span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={isCloudReady ? handleSignOut : handleSignIn}
            className="m3-press w-10 h-10 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)]"
            aria-label={isCloudReady ? 'Database synced (tap to sign out)' : 'Sign in to sync database'}
            title={isCloudReady ? `Synced (${user?.email || ''})` : 'Sign in with Google'}
          >
            {isCloudReady ? (
              <Cloud className="w-5 h-5" style={{ color: 'var(--px-carbs)' }} />
            ) : (
              <CloudOff className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              tapHaptic(8);
              setBarcodeScannerOpen(true);
            }}
            className="m3-press w-10 h-10 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)]"
            aria-label="Scan barcode"
          >
            <ScanBarcode className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleTheme(state.theme === 'dark' ? 'light' : 'dark')}
            className="m3-press w-10 h-10 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)]"
            aria-label={`Switch to ${state.theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {state.theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Content Canvas with M3 Tab Enter Motion */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-36 md:py-6">
        <div key={activeTab} className="animate-view-in">
          {activeTab === 'today' ? (
            <TodayView
              selectedDate={selectedDate}
              onSelectDate={(nextKey) => {
                tapHaptic(5);
                setSelectedDate(nextKey);
              }}
              goals={state.goals}
              dayEntries={dayEntries}
              yesterdayEntries={yesterdayEntries}
              loggedDateSet={loggedDateSet}
              streakDays={streakDays}
              waterMl={state.waterLogs[selectedDate] || 0}
              latestWeightKg={latestWeightKg}
              onUpdateWater={handleUpdateWater}
              onOpenAddFood={handleOpenAddFood}
              onOpenQuickLog={(mealType) => {
                tapHaptic(8);
                setQuickLogMeal(mealType || 'lunch');
                setQuickLogOpen(true);
              }}
              onEditEntry={handleEditEntry}
              onEditEntryMacros={handleEditEntryMacros}
              onCopyFromYesterday={handleCopyFromYesterday}
              onNavigateStats={() => handleSelectTab('stats')}
            />
          ) : null}

          {activeTab === 'stats' ? (
            <StatsView
              selectedDate={selectedDate}
              goals={state.goals}
              mealLogs={state.mealLogs}
              waterLogs={state.waterLogs}
              weightLogs={state.weightLogs}
              onLogWeight={handleLogWeight}
              onDeleteWeight={handleDeleteWeight}
              onApplyCalorieTarget={handleApplyAdaptiveTarget}
              onLoadSample={handleLoadSample}
              onToast={(msg) => showSnackbar(msg)}
            />
          ) : null}

          {activeTab === 'foods' ? (
            <FoodsView
              foods={allFoods}
              recipes={state.recipes}
              onQuickLog={handleQuickLogFood}
              onEditFood={openEditProductModal}
              onNewProduct={openNewProductModal}
              onSaveWebFood={handleSaveWebFood}
              onOpenBarcodeScanner={() => {
                tapHaptic(8);
                setBarcodeScannerOpen(true);
              }}
              onNewRecipe={() => {
                tapHaptic(8);
                setEditingRecipe(null);
                setRecipeModalOpen(true);
              }}
              onEditRecipe={(recipe) => {
                tapHaptic(6);
                setEditingRecipe(recipe);
                setRecipeModalOpen(true);
              }}
              onLogRecipe={handleLogRecipe}
            />
          ) : null}

          {activeTab === 'goals' ? (
            <GoalsView
              goals={state.goals}
              theme={state.theme}
              accent={accent}
              onSaveGoals={handleSaveGoals}
              onToggleTheme={handleToggleTheme}
              onChangeAccent={handleChangeAccent}
              onLoadSample={handleLoadSample}
              onResetAllData={handleResetAllData}
            />
          ) : null}
        </div>
      </main>

      {/* Pixel Stacked FAB Cluster (Mobile — thumb-reachable quick logging + barcode scan) */}
      {!anyModalOpen ? (
        <div className="md:hidden fixed bottom-[92px] right-4 z-30 flex flex-col items-center gap-3">
          {activeTab === 'today' || activeTab === 'foods' ? (
            <button
              type="button"
              onClick={() => {
                tapHaptic(8);
                setBarcodeScannerOpen(true);
              }}
              className="m3-press w-11 h-11 rounded-[14px] bg-[var(--px-surface-container-highest)] text-[var(--px-on-surface)] shadow-[0_3px_10px_rgba(0,0,0,0.22)] flex items-center justify-center"
              aria-label="Quick scan barcode"
            >
              <ScanBarcode className="w-5 h-5" strokeWidth={2} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() =>
              activeTab === 'foods' ? openNewProductModal('') : handleOpenAddFood('lunch')
            }
            className="m3-press w-14 h-14 rounded-[18px] bg-[var(--px-fab-bg)] text-[var(--px-fab-fg)] shadow-[0_6px_18px_rgba(0,0,0,0.26)] flex items-center justify-center"
            aria-label={activeTab === 'foods' ? 'Add custom product' : 'Add food'}
          >
            <Plus className="w-6 h-6" strokeWidth={2.4} />
          </button>
        </div>
      ) : null}

      {/* Authentic Google Pixel / Material 3 Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--px-surface-container-low)]/96 backdrop-blur-md pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 items-center h-[72px] px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className="flex flex-col items-center justify-center gap-1 min-h-[56px] group"
                aria-current={active ? 'page' : undefined}
              >
                <span className="relative w-16 h-8 flex items-center justify-center">
                  {active ? (
                    <span
                      className="absolute inset-0 rounded-full bg-[var(--px-primary-container)] animate-pill-expand"
                      aria-hidden="true"
                    />
                  ) : null}
                  <Icon
                    className={`relative w-5 h-5 transition-colors ${
                      active
                        ? 'text-[var(--px-on-primary-container)]'
                        : 'text-[var(--px-on-surface-variant)]'
                    }`}
                    strokeWidth={active ? 2.4 : 1.9}
                    aria-hidden="true"
                  />
                </span>
                <span
                  className={`text-[12px] leading-none tracking-[0.01em] transition-colors ${
                    active
                      ? 'font-semibold text-[var(--px-on-surface)]'
                      : 'font-medium text-[var(--px-on-surface-variant)]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Add / Edit Logged Food Sheet */}
      <AddFoodSheet
        open={logSheetOpen}
        initialMealType={logSheetMeal}
        editingEntry={editingEntry}
        preselectedFood={preselectedFood}
        foods={allFoods}
        recipes={state.recipes}
        recentFoodIds={recentFoodIds}
        onClose={() => {
          setLogSheetOpen(false);
          setEditingEntry(null);
          setPreselectedFood(null);
        }}
        onSaveNew={handleSaveNewEntry}
        onUpdateEntry={handleUpdateEntry}
        onDeleteEntry={handleDeleteEntry}
        onOpenNewProduct={(q, bc) => openNewProductModal(q || '', bc || '')}
        onEditProduct={openEditProductModal}
        onSaveWebFood={handleSaveWebFood}
        onOpenBarcodeScanner={() => setBarcodeScannerOpen(true)}
      />

      {/* Voice / Text Quick-Log Full Meal Sheet */}
      <QuickLogMealSheet
        open={quickLogOpen}
        initialMealType={quickLogMeal}
        foods={allFoods}
        onClose={() => setQuickLogOpen(false)}
        onLogBatch={handleQuickLogBatch}
      />

      {/* Saved Recipe Builder Modal */}
      <RecipeBuilderModal
        open={recipeModalOpen}
        editingRecipe={editingRecipe}
        foods={allFoods}
        onClose={() => {
          setRecipeModalOpen(false);
          setEditingRecipe(null);
        }}
        onSave={handleSaveRecipe}
        onDelete={handleDeleteRecipe}
      />

      {/* Live Camera + Manual Barcode Scanner Modal */}
      <BarcodeScannerModal
        open={barcodeScannerOpen}
        foods={allFoods}
        onClose={() => setBarcodeScannerOpen(false)}
        onSaveAndUse={handleSaveWebFood}
        onEditProduct={openEditProductModal}
        onOpenNewProduct={(name, bc) => openNewProductModal(name || '', bc || '')}
      />

      {/* Product Editor & Nutrition Label Photo Scanner Modal */}
      <ProductEditorModal
        open={productModalOpen}
        editingFood={editingProduct}
        initialName={productInitialName}
        initialBarcode={productInitialBarcode}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
          setProductInitialBarcode('');
        }}
        onSaveProduct={handleSaveProduct}
        onDeleteCustom={handleDeleteCustomFood}
        onResetOverride={handleResetBaseOverride}
        isSignedIn={isCloudReady}
        onSignIn={handleSignIn}
      />

      {/* Subtle offline status pill when disconnected */}
      <OfflineIndicator />

      {/* Material 3 Inverse-Surface Snackbar with Undo */}
      {snackbar ? (
        <div
          key={snackbar.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-[164px] md:bottom-6 left-4 right-20 md:left-auto md:right-6 md:max-w-sm z-50 px-4 py-3 rounded-2xl bg-[var(--px-inverse-surface)] text-[var(--px-inverse-on-surface)] text-[13px] font-medium shadow-[0_6px_20px_rgba(0,0,0,0.28)] flex items-center justify-between gap-4 animate-snackbar-in"
        >
          <span className="truncate">{snackbar.message}</span>
          {snackbar.actionLabel && snackbar.onAction ? (
            <button
              type="button"
              onClick={() => {
                snackbar.onAction?.();
                setSnackbar(null);
              }}
              className="m3-press text-[var(--px-inverse-primary)] font-semibold text-[13px] shrink-0 px-1 py-0.5 rounded-md hover:opacity-85"
            >
              {snackbar.actionLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
