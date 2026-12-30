import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type {
  AccentPalette,
  ActivityLevel,
  GoalObjective,
  MealEntry,
  MealType,
  NutritionGoals,
  RecipeIngredient,
  RecipeItem,
  ThemeMode,
  WeightEntry,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { sanitizeFoodId } from './foodDb';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function isValidMealType(val: unknown): val is MealType {
  return val === 'breakfast' || val === 'lunch' || val === 'dinner' || val === 'snacks';
}

function isValidDiet(val: unknown): 'veg' | 'egg' | 'non-veg' {
  return val === 'egg' || val === 'non-veg' ? val : 'veg';
}

export interface CloudUserSnapshot {
  mealLogs: MealEntry[];
  waterLogs: Record<string, number>;
  weightLogs: WeightEntry[];
  recipes: RecipeItem[];
  profile: {
    theme: ThemeMode;
    accent: AccentPalette;
    goals: NutritionGoals;
  } | null;
}

export async function loadUserSyncSnapshot(uid: string): Promise<CloudUserSnapshot> {
  const mealsPath = `users/${uid}/mealLogs`;
  const waterPath = `users/${uid}/waterLogs`;
  const weightPath = `users/${uid}/weightLogs`;
  const recipesPath = `users/${uid}/recipes`;
  const profilePath = `users/${uid}/settings/profile`;

  let mealsSnap;
  try {
    mealsSnap = await getDocs(query(collection(db, mealsPath), where('ownerId', '==', uid), limit(1500)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, mealsPath);
  }

  let waterSnap;
  try {
    waterSnap = await getDocs(query(collection(db, waterPath), where('ownerId', '==', uid), limit(365)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, waterPath);
  }

  let weightSnap;
  try {
    weightSnap = await getDocs(query(collection(db, weightPath), where('ownerId', '==', uid), limit(365)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, weightPath);
  }

  let recipesSnap;
  try {
    recipesSnap = await getDocs(query(collection(db, recipesPath), where('ownerId', '==', uid), limit(200)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, recipesPath);
  }

  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, `users/${uid}/settings`, 'profile'));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const mealLogs: MealEntry[] = [];
  mealsSnap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    const date = typeof data.date === 'string' && DATE_RE.test(data.date) ? data.date : '';
    if (!date) return;
    mealLogs.push({
      id: String(data.id ?? d.id),
      date,
      mealType: isValidMealType(data.mealType) ? data.mealType : 'lunch',
      foodId: String(data.foodId ?? 'custom'),
      foodName: String(data.foodName ?? 'Unnamed food'),
      brand: typeof data.brand === 'string' && data.brand ? data.brand : undefined,
      diet: isValidDiet(data.diet),
      grams: Number(data.grams ?? 100),
      calories: Number(data.calories ?? 0),
      protein: Number(data.protein ?? 0),
      carbs: Number(data.carbs ?? 0),
      fat: Number(data.fat ?? 0),
      fiber: Number(data.fiber ?? 0),
      sugar: Number(data.sugar ?? 0),
      sodiumMg: Number(data.sodiumMg ?? 0),
      recipeId: typeof data.recipeId === 'string' && data.recipeId ? data.recipeId : undefined,
      createdAt: Number(data.loggedAtMs ?? Date.now()),
    });
  });

  const waterLogs: Record<string, number> = {};
  waterSnap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    const date = typeof data.date === 'string' && DATE_RE.test(data.date) ? data.date : d.id;
    if (DATE_RE.test(date)) {
      waterLogs[date] = Math.round(clamp(Number(data.ml ?? 0), 0, 20000));
    }
  });

  const weightLogs: WeightEntry[] = [];
  weightSnap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    const date = typeof data.date === 'string' && DATE_RE.test(data.date) ? data.date : '';
    if (!date) return;
    weightLogs.push({
      id: String(data.id ?? d.id),
      date,
      weightKg: round1(clamp(Number(data.weightKg ?? 70), 20, 350)),
      note: typeof data.note === 'string' && data.note ? data.note : undefined,
    });
  });

  const recipes: RecipeItem[] = [];
  recipesSnap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    const rawIngredients = Array.isArray(data.ingredients) ? data.ingredients : [];
    const ingredients: RecipeIngredient[] = rawIngredients
      .slice(0, 25)
      .map((item) => {
        const it = item as Record<string, unknown>;
        return {
          foodId: String(it.foodId ?? 'custom'),
          foodName: String(it.foodName ?? 'Ingredient'),
          brand: typeof it.brand === 'string' && it.brand ? it.brand : undefined,
          diet: isValidDiet(it.diet),
          grams: Number(it.grams ?? 0),
          calories: Number(it.calories ?? 0),
          protein: Number(it.protein ?? 0),
          carbs: Number(it.carbs ?? 0),
          fat: Number(it.fat ?? 0),
          fiber: Number(it.fiber ?? 0),
          sugar: Number(it.sugar ?? 0),
          sodiumMg: Number(it.sodiumMg ?? 0),
        };
      });
    if (ingredients.length === 0) return;
    const updatedTs = data.updatedAt as Timestamp | undefined;
    recipes.push({
      id: String(data.id ?? d.id),
      name: String(data.name ?? 'Recipe'),
      diet: isValidDiet(data.diet),
      servings: clamp(Number(data.servings ?? 1), 0.5, 50),
      totalGrams: Math.round(clamp(Number(data.totalGrams ?? 100), 1, 20000)),
      calories: Math.round(Number(data.calories ?? 0)),
      protein: round1(Number(data.protein ?? 0)),
      carbs: round1(Number(data.carbs ?? 0)),
      fat: round1(Number(data.fat ?? 0)),
      fiber: round1(Number(data.fiber ?? 0)),
      sugar: round1(Number(data.sugar ?? 0)),
      sodiumMg: Math.round(Number(data.sodiumMg ?? 0)),
      ingredients,
      updatedAt: updatedTs?.toMillis ? updatedTs.toMillis() : Date.now(),
    });
  });

  let profile: CloudUserSnapshot['profile'] = null;
  if (profileSnap.exists()) {
    const data = profileSnap.data() as Record<string, unknown>;
    const validAccents = new Set<AccentPalette>(['blue', 'sage', 'lavender', 'peach']);
    const validActivity = new Set<ActivityLevel>([
      'sedentary', 'light', 'moderate', 'active', 'very_active',
    ]);
    const validObjective = new Set<GoalObjective>([
      'cut', 'gentle_cut', 'maintain', 'lean_bulk', 'bulk',
    ]);
    profile = {
      theme: data.theme === 'light' ? 'light' : 'dark',
      accent: validAccents.has(data.accent as AccentPalette) ? (data.accent as AccentPalette) : 'blue',
      goals: {
        calories: Math.round(clamp(Number(data.calories ?? 2200), 800, 8000)),
        protein: Math.round(clamp(Number(data.protein ?? 140), 20, 500)),
        carbs: Math.round(clamp(Number(data.carbs ?? 240), 10, 1000)),
        fat: Math.round(clamp(Number(data.fat ?? 70), 15, 350)),
        fiber: Math.round(clamp(Number(data.fiber ?? 30), 5, 150)),
        sugarLimit: Math.round(clamp(Number(data.sugarLimit ?? 50), 5, 300)),
        sodiumLimitMg: Math.round(clamp(Number(data.sodiumLimitMg ?? 2300), 500, 10000)),
        waterMl: Math.round(clamp(Number(data.waterMl ?? 3000), 500, 15000)),
        weightUnit: data.weightUnit === 'lb' ? 'lb' : 'kg',
        profile: {
          sex: data.sex === 'female' ? 'female' : 'male',
          age: Math.round(clamp(Number(data.age ?? 26), 12, 110)),
          heightCm: Math.round(clamp(Number(data.heightCm ?? 175), 100, 250)),
          weightKg: round1(clamp(Number(data.weightKg ?? 74), 20, 350)),
          activity: validActivity.has(data.activity as ActivityLevel)
            ? (data.activity as ActivityLevel)
            : 'moderate',
          objective: validObjective.has(data.objective as GoalObjective)
            ? (data.objective as GoalObjective)
            : 'gentle_cut',
        },
      },
    };
  }

  return { mealLogs, waterLogs, weightLogs, recipes, profile };
}

export async function saveMealLogToDb(uid: string, entry: MealEntry): Promise<void> {
  const id = sanitizeFoodId(entry.id);
  const path = `users/${uid}/mealLogs/${id}`;
  const ref = doc(db, `users/${uid}/mealLogs`, id);
  try {
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? ((snap.data().createdAt as Timestamp | undefined) ?? undefined)
      : undefined;
    const payload: Record<string, unknown> = {
      ownerId: uid,
      id,
      date: DATE_RE.test(entry.date) ? entry.date : new Date().toISOString().slice(0, 10),
      mealType: isValidMealType(entry.mealType) ? entry.mealType : 'lunch',
      foodId: String(entry.foodId || 'custom').slice(0, 128),
      foodName: String(entry.foodName || 'Unnamed food').trim().slice(0, 140) || 'Unnamed food',
      diet: isValidDiet(entry.diet),
      grams: Math.round(clamp(entry.grams, 1, 5000)),
      calories: Math.round(clamp(entry.calories, 0, 10000)),
      protein: round1(clamp(entry.protein, 0, 500)),
      carbs: round1(clamp(entry.carbs, 0, 1000)),
      fat: round1(clamp(entry.fat, 0, 500)),
      fiber: round1(clamp(entry.fiber, 0, 300)),
      sugar: round1(clamp(entry.sugar, 0, 500)),
      sodiumMg: Math.round(clamp(entry.sodiumMg, 0, 30000)),
      loggedAtMs: Math.round(clamp(entry.createdAt || Date.now(), 0, 9999999999999)),
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const brand = entry.brand?.trim().slice(0, 80);
    if (brand) payload.brand = brand;
    if (entry.recipeId) payload.recipeId = String(entry.recipeId).slice(0, 128);
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMealLogFromDb(uid: string, entryId: string): Promise<void> {
  const id = sanitizeFoodId(entryId);
  const path = `users/${uid}/mealLogs/${id}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/mealLogs`, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveWaterLogToDb(uid: string, dateKey: string, ml: number): Promise<void> {
  if (!DATE_RE.test(dateKey)) return;
  const path = `users/${uid}/waterLogs/${dateKey}`;
  const ref = doc(db, `users/${uid}/waterLogs`, dateKey);
  try {
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? ((snap.data().createdAt as Timestamp | undefined) ?? undefined)
      : undefined;
    await setDoc(ref, {
      ownerId: uid,
      date: dateKey,
      ml: Math.round(clamp(ml, 0, 20000)),
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveWeightLogToDb(uid: string, entry: WeightEntry): Promise<void> {
  const id = sanitizeFoodId(entry.id);
  const path = `users/${uid}/weightLogs/${id}`;
  const ref = doc(db, `users/${uid}/weightLogs`, id);
  try {
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? ((snap.data().createdAt as Timestamp | undefined) ?? undefined)
      : undefined;
    const payload: Record<string, unknown> = {
      ownerId: uid,
      id,
      date: DATE_RE.test(entry.date) ? entry.date : new Date().toISOString().slice(0, 10),
      weightKg: round1(clamp(entry.weightKg, 20, 350)),
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const note = entry.note?.trim().slice(0, 160);
    if (note) payload.note = note;
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteWeightLogFromDb(uid: string, weightId: string): Promise<void> {
  const id = sanitizeFoodId(weightId);
  const path = `users/${uid}/weightLogs/${id}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/weightLogs`, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRecipeToDb(uid: string, recipe: RecipeItem): Promise<void> {
  const id = sanitizeFoodId(recipe.id);
  const path = `users/${uid}/recipes/${id}`;
  const ref = doc(db, `users/${uid}/recipes`, id);
  try {
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? ((snap.data().createdAt as Timestamp | undefined) ?? undefined)
      : undefined;
    const safeIngredients = recipe.ingredients.slice(0, 25).map((ing) => ({
      foodId: String(ing.foodId || 'custom').slice(0, 128),
      foodName: String(ing.foodName || 'Ingredient').trim().slice(0, 120) || 'Ingredient',
      ...(ing.brand ? { brand: ing.brand.trim().slice(0, 80) } : {}),
      diet: isValidDiet(ing.diet),
      grams: Math.round(clamp(ing.grams, 1, 5000)),
      calories: Math.round(clamp(ing.calories, 0, 10000)),
      protein: round1(clamp(ing.protein, 0, 500)),
      carbs: round1(clamp(ing.carbs, 0, 1000)),
      fat: round1(clamp(ing.fat, 0, 500)),
      fiber: round1(clamp(ing.fiber, 0, 300)),
      sugar: round1(clamp(ing.sugar, 0, 500)),
      sodiumMg: Math.round(clamp(ing.sodiumMg, 0, 30000)),
    }));
    await setDoc(ref, {
      ownerId: uid,
      id,
      name: String(recipe.name || 'Recipe').trim().slice(0, 120) || 'Recipe',
      diet: isValidDiet(recipe.diet),
      servings: clamp(recipe.servings, 0.5, 50),
      totalGrams: Math.round(clamp(recipe.totalGrams, 1, 20000)),
      calories: Math.round(clamp(recipe.calories, 0, 50000)),
      protein: round1(clamp(recipe.protein, 0, 2000)),
      carbs: round1(clamp(recipe.carbs, 0, 5000)),
      fat: round1(clamp(recipe.fat, 0, 2000)),
      fiber: round1(clamp(recipe.fiber, 0, 1000)),
      sugar: round1(clamp(recipe.sugar, 0, 2000)),
      sodiumMg: Math.round(clamp(recipe.sodiumMg, 0, 100000)),
      ingredients: safeIngredients,
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRecipeFromDb(uid: string, recipeId: string): Promise<void> {
  const id = sanitizeFoodId(recipeId);
  const path = `users/${uid}/recipes/${id}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/recipes`, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveProfileSettingsToDb(
  uid: string,
  goals: NutritionGoals,
  theme: ThemeMode,
  accent: AccentPalette
): Promise<void> {
  const path = `users/${uid}/settings/profile`;
  const ref = doc(db, `users/${uid}/settings`, 'profile');
  try {
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? ((snap.data().createdAt as Timestamp | undefined) ?? undefined)
      : undefined;
    await setDoc(ref, {
      ownerId: uid,
      theme: theme === 'light' ? 'light' : 'dark',
      accent,
      calories: Math.round(clamp(goals.calories, 800, 8000)),
      protein: Math.round(clamp(goals.protein, 20, 500)),
      carbs: Math.round(clamp(goals.carbs, 10, 1000)),
      fat: Math.round(clamp(goals.fat, 15, 350)),
      fiber: Math.round(clamp(goals.fiber, 5, 150)),
      sugarLimit: Math.round(clamp(goals.sugarLimit, 5, 300)),
      sodiumLimitMg: Math.round(clamp(goals.sodiumLimitMg, 500, 10000)),
      waterMl: Math.round(clamp(goals.waterMl, 500, 15000)),
      weightUnit: goals.weightUnit === 'lb' ? 'lb' : 'kg',
      sex: goals.profile.sex === 'female' ? 'female' : 'male',
      age: Math.round(clamp(goals.profile.age, 12, 110)),
      heightCm: Math.round(clamp(goals.profile.heightCm, 100, 250)),
      weightKg: round1(clamp(goals.profile.weightKg, 20, 350)),
      activity: goals.profile.activity,
      objective: goals.profile.objective,
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
