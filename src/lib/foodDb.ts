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
  type FieldValue,
  type Timestamp,
} from 'firebase/firestore';
import type { FoodCategory, FoodItem, FoodSource } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

const VALID_CATEGORIES = new Set<FoodCategory>([
  'dal',
  'bread',
  'rice',
  'tiffin',
  'dairy',
  'protein',
  'sabzi',
  'vegetable',
  'fruit',
  'snack',
  'nut',
  'sweet',
  'oil',
  'drink',
  'packaged',
  'restaurant',
]);

const VALID_SOURCES = new Set<FoodSource>([
  'ifct2017',
  'usda',
  'off',
  'web',
  'builtin',
  'custom',
]);

const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export function sanitizeFoodId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_\-]/g, '_').replace(/_+/g, '_').slice(0, 128);
  if (cleaned && ID_PATTERN.test(cleaned)) return cleaned;
  return `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

interface FoodDocPayload {
  ownerId: string;
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  category: FoodCategory;
  diet: 'veg' | 'egg' | 'non-veg';
  state: 'raw' | 'cooked' | 'packaged' | 'ready';
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
  defaultServingLabel: string;
  defaultServingGrams: number;
  isCustom: boolean;
  source?: FoodSource;
  verified?: boolean;
  createdAt: FieldValue | Timestamp;
  updatedAt: FieldValue;
}

function buildFoodPayload(
  uid: string,
  food: FoodItem,
  isCustom: boolean,
  existingCreatedAt?: Timestamp
): FoodDocPayload {
  const id = sanitizeFoodId(food.id);
  const name = food.name.trim().slice(0, 140) || 'Unnamed food';
  const defaultServingLabel = (food.defaultServingLabel || '1 serving').trim().slice(0, 60) || '1 serving';
  const category: FoodCategory = VALID_CATEGORIES.has(food.category) ? food.category : 'packaged';
  const diet = food.diet === 'egg' || food.diet === 'non-veg' ? food.diet : 'veg';
  const state =
    food.state === 'raw' || food.state === 'cooked' || food.state === 'ready'
      ? food.state
      : 'packaged';

  const payload: FoodDocPayload = {
    ownerId: uid,
    id,
    name,
    category,
    diet,
    state,
    calories: round1(clamp(Number(food.calories), 0, 950)),
    protein: round1(clamp(Number(food.protein), 0, 100)),
    carbs: round1(clamp(Number(food.carbs), 0, 100)),
    fat: round1(clamp(Number(food.fat), 0, 100)),
    fiber: round1(clamp(Number(food.fiber), 0, 100)),
    sugar: round1(clamp(Number(food.sugar), 0, 100)),
    sodiumMg: Math.round(clamp(Number(food.sodiumMg), 0, 20000)),
    defaultServingLabel,
    defaultServingGrams: Math.round(clamp(Number(food.defaultServingGrams), 1, 2000)),
    isCustom,
    createdAt: existingCreatedAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const brand = food.brand?.trim().slice(0, 80);
  if (brand) payload.brand = brand;

  const barcode = food.barcode?.replace(/\D/g, '').slice(0, 14);
  if (barcode) payload.barcode = barcode;

  if (food.source && VALID_SOURCES.has(food.source)) {
    payload.source = food.source;
  }

  if (typeof food.verified === 'boolean') {
    payload.verified = food.verified;
  }

  return payload;
}

function docDataToFood(data: Record<string, unknown>, isCustom: boolean): FoodItem {
  const category =
    typeof data.category === 'string' && VALID_CATEGORIES.has(data.category as FoodCategory)
      ? (data.category as FoodCategory)
      : 'packaged';
  const diet = data.diet === 'egg' || data.diet === 'non-veg' ? data.diet : 'veg';
  const state =
    data.state === 'raw' || data.state === 'cooked' || data.state === 'ready'
      ? data.state
      : 'packaged';
  const source =
    typeof data.source === 'string' && VALID_SOURCES.has(data.source as FoodSource)
      ? (data.source as FoodSource)
      : undefined;

  return {
    id: String(data.id ?? ''),
    name: String(data.name ?? 'Unnamed food'),
    brand: typeof data.brand === 'string' && data.brand ? data.brand : undefined,
    barcode: typeof data.barcode === 'string' && data.barcode ? data.barcode : undefined,
    category,
    diet,
    state,
    calories: Number(data.calories ?? 0),
    protein: Number(data.protein ?? 0),
    carbs: Number(data.carbs ?? 0),
    fat: Number(data.fat ?? 0),
    fiber: Number(data.fiber ?? 0),
    sugar: Number(data.sugar ?? 0),
    sodiumMg: Number(data.sodiumMg ?? 0),
    defaultServingLabel: String(data.defaultServingLabel ?? '1 serving'),
    defaultServingGrams: Number(data.defaultServingGrams ?? 100),
    isCustom,
    isOverridden: isCustom ? undefined : true,
    source,
    verified: typeof data.verified === 'boolean' ? data.verified : undefined,
  };
}

export async function loadUserFoodLibrary(uid: string): Promise<{
  customFoods: FoodItem[];
  foodOverrides: Record<string, Partial<FoodItem>>;
}> {
  const customPath = `users/${uid}/customFoods`;
  const overridePath = `users/${uid}/foodOverrides`;

  let customSnap;
  try {
    const q = query(collection(db, customPath), where('ownerId', '==', uid), limit(500));
    customSnap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, customPath);
  }

  let overrideSnap;
  try {
    const q = query(collection(db, overridePath), where('ownerId', '==', uid), limit(500));
    overrideSnap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, overridePath);
  }

  const customFoods: FoodItem[] = [];
  customSnap.forEach((d) => {
    customFoods.push(docDataToFood(d.data() as Record<string, unknown>, true));
  });

  const foodOverrides: Record<string, Partial<FoodItem>> = {};
  overrideSnap.forEach((d) => {
    const item = docDataToFood(d.data() as Record<string, unknown>, false);
    const { isCustom: _ignoredC, isOverridden: _ignoredO, ...patch } = item;
    if (patch.id) foodOverrides[patch.id] = patch;
  });

  return { customFoods, foodOverrides };
}

export async function saveCustomFoodToDb(uid: string, food: FoodItem): Promise<void> {
  const id = sanitizeFoodId(food.id);
  const path = `users/${uid}/customFoods/${id}`;
  const ref = doc(db, `users/${uid}/customFoods`, id);

  try {
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? ((snap.data().createdAt as Timestamp | undefined) ?? undefined)
      : undefined;
    const payload = buildFoodPayload(uid, { ...food, id }, true, existingCreatedAt);
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomFoodFromDb(uid: string, foodId: string): Promise<void> {
  const id = sanitizeFoodId(foodId);
  const path = `users/${uid}/customFoods/${id}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/customFoods`, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveFoodOverrideToDb(uid: string, food: FoodItem): Promise<void> {
  const id = sanitizeFoodId(food.id);
  const path = `users/${uid}/foodOverrides/${id}`;
  const ref = doc(db, `users/${uid}/foodOverrides`, id);

  try {
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? ((snap.data().createdAt as Timestamp | undefined) ?? undefined)
      : undefined;
    const payload = buildFoodPayload(uid, { ...food, id }, false, existingCreatedAt);
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFoodOverrideFromDb(uid: string, foodId: string): Promise<void> {
  const id = sanitizeFoodId(foodId);
  const path = `users/${uid}/foodOverrides/${id}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/foodOverrides`, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
