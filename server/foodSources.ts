export type ExternalSourceId = 'usda' | 'off';

export interface NormalizedSourceItem {
  id: string;
  barcode?: string;
  name: string;
  brand?: string;
  category:
    | 'dal'
    | 'bread'
    | 'rice'
    | 'tiffin'
    | 'dairy'
    | 'protein'
    | 'sabzi'
    | 'vegetable'
    | 'fruit'
    | 'snack'
    | 'nut'
    | 'sweet'
    | 'oil'
    | 'drink'
    | 'packaged'
    | 'restaurant';
  diet: 'veg' | 'egg' | 'non-veg';
  state: 'raw' | 'cooked' | 'packaged' | 'ready';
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
  source: ExternalSourceId;
  sourceLabel: string;
  verified: boolean;
  priority: number;
  mergedSources: string[];
}

export interface SourceStatusEntry {
  id: string;
  label: string;
  mode: 'live' | 'offline' | 'web_grounded';
  active: boolean;
  supportsBarcode: boolean;
  note: string;
}

const DEFAULT_TIMEOUT_MS = 6500;
const CACHE_TTL_MS = 10 * 60 * 1000;
const OFF_USER_AGENT = 'OnlyGramsNutritionTracker - Web - Version 1.2 - https://openfoodfacts.org';

const multiCache = new Map<string, { expiresAt: number; payload: unknown }>();

function getCache<T>(key: string): T | null {
  const hit = multiCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    multiCache.delete(key);
    return null;
  }
  return hit.payload as T;
}

function setCache(key: string, payload: unknown): void {
  if (multiCache.size > 300) {
    const oldest = multiCache.keys().next().value;
    if (oldest) multiCache.delete(oldest);
  }
  multiCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
}

export function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function clampNum(val: unknown, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(Math.min(n, max) * 10) / 10;
}

function numOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normBarcode(code?: string): string {
  if (!code) return '';
  const digits = code.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 14) return '';
  return digits.replace(/^0+/, '') || digits;
}

function nameFingerprint(name: string, brand?: string): string {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const n = clean(name);
  const b = brand ? clean(brand) : '';
  return b && !n.includes(b) ? `${b}|${n}` : n;
}

function inferCategory(text: string): NormalizedSourceItem['category'] {
  const s = text.toLowerCase();
  if (/(milk|yogurt|curd|dahi|cheese|butter|paneer|dairy|ghee|lassi|chaas|buttermilk)/.test(s)) return 'dairy';
  if (/(juice|soda|drink|beverage|tea|coffee|chai|shake|cola|water)/.test(s)) return 'drink';
  if (/(sweet|chocolate|candy|mithai|cake|dessert|ice cream|cookie|biscuit|jamun|rasgulla|barfi|ladoo)/.test(s)) return 'sweet';
  if (/(nut|seed|almond|cashew|peanut|walnut|pistachio|flax|chia|sesame)/.test(s)) return 'nut';
  if (/(oil|mayo|dressing|margarine|lard)/.test(s)) return 'oil';
  if (/(chip|crisp|namkeen|bhujia|sev|mixture|popcorn|puff|cracker|snack|pretzel)/.test(s)) return 'snack';
  if (/(oat|cereal|muesli|granola|breakfast|noodle|pasta|poha|upma|idli|dosa)/.test(s)) return 'tiffin';
  if (/(bread|roti|chapati|naan|paratha|bun|tortilla|bagel|toast)/.test(s)) return 'bread';
  if (/(rice|grain|flour|atta|millet|quinoa|wheat|barley|bajra|jowar|ragi)/.test(s)) return 'rice';
  if (/(lentil|dal|bean|legume|chickpea|chana|rajma|moong|urad|toor|masoor|soy)/.test(s)) return 'dal';
  if (/(whey|protein|chicken|turkey|beef|fish|tuna|salmon|egg|prawn|shrimp|mutton|tofu)/.test(s)) return 'protein';
  if (/(apple|banana|mango|orange|grape|berry|papaya|guava|melon|pineapple|fruit)/.test(s)) return 'fruit';
  if (/(spinach|palak|okra|bhindi|potato|aloo|tomato|onion|carrot|broccoli|cabbage|cauliflower|vegetable)/.test(s)) return 'vegetable';
  if (/(burger|pizza|fries|zinger|wrap|roll|sandwich|menu)/.test(s)) return 'restaurant';
  return 'packaged';
}

function inferDiet(text: string): NormalizedSourceItem['diet'] {
  const s = text.toLowerCase();
  if (/(chicken|turkey|beef|pork|mutton|lamb|fish|tuna|salmon|prawn|shrimp|meat|bacon|ham|non-veg)/.test(s)) {
    return 'non-veg';
  }
  if (/(^|[\s,(])(egg|eggs|omelette|mayonnaise|mayo)([\s,)]|$)/.test(s)) {
    return 'egg';
  }
  return 'veg';
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function parseServing(rawLabel: unknown, rawQty?: unknown): { label: string; grams: number } {
  const qty = numOrNull(rawQty);
  const label = cleanText(rawLabel, 40);
  if (qty && qty >= 1 && qty <= 2000) {
    return { label: label || `${Math.round(qty)}g`, grams: Math.round(qty) };
  }
  if (label) {
    const match = label.match(/(\d+(?:\.\d+)?)\s*(g|ml)\b/i);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n >= 1 && n <= 2000) {
        return { label, grams: Math.round(n) };
      }
    }
    return { label, grams: 100 };
  }
  return { label: '1 serving', grams: 100 };
}

function completenessScore(item: NormalizedSourceItem): number {
  let score = item.priority;
  if (item.verified) score += 25;
  if (item.barcode) score += 6;
  if (item.fiber > 0) score += 3;
  if (item.sugar > 0) score += 2;
  if (item.sodiumMg > 0) score += 2;
  if (item.brand) score += 2;
  if (item.imageUrl) score += 1;
  return score;
}

export function mergeAndDedupeItems(items: NormalizedSourceItem[]): NormalizedSourceItem[] {
  const byBarcode = new Map<string, NormalizedSourceItem>();
  const byName = new Map<string, NormalizedSourceItem>();
  const result: NormalizedSourceItem[] = [];

  const mergeInto = (
    primary: NormalizedSourceItem,
    secondary: NormalizedSourceItem
  ): NormalizedSourceItem => {
    const pWins = completenessScore(primary) >= completenessScore(secondary);
    const base = pWins ? { ...primary } : { ...secondary };
    const donor = pWins ? secondary : primary;

    if (!base.barcode && donor.barcode) base.barcode = donor.barcode;
    if (!base.brand && donor.brand) base.brand = donor.brand;
    if (!base.imageUrl && donor.imageUrl) base.imageUrl = donor.imageUrl;
    if (!base.sourceUrl && donor.sourceUrl) base.sourceUrl = donor.sourceUrl;
    if (base.fiber === 0 && donor.fiber > 0) base.fiber = donor.fiber;
    if (base.sugar === 0 && donor.sugar > 0) base.sugar = donor.sugar;
    if (base.sodiumMg === 0 && donor.sodiumMg > 0) base.sodiumMg = donor.sodiumMg;
    if (base.servingGrams === 100 && donor.servingGrams !== 100) {
      base.servingGrams = donor.servingGrams;
      base.servingLabel = donor.servingLabel;
    }

    base.verified = base.verified || donor.verified;
    base.mergedSources = Array.from(new Set([...primary.mergedSources, ...secondary.mergedSources]));
    return base;
  };

  for (const item of items) {
    if (!item.name || (item.calories <= 0 && item.protein <= 0 && item.carbs <= 0 && item.fat <= 0)) {
      continue;
    }

    const bc = normBarcode(item.barcode);
    const fp = nameFingerprint(item.name, item.brand);

    const existing = (bc ? byBarcode.get(bc) : undefined) ?? byName.get(fp);
    if (existing) {
      const merged = mergeInto(existing, item);
      const idx = result.indexOf(existing);
      if (idx >= 0) result[idx] = merged;
      if (bc) byBarcode.set(bc, merged);
      byName.set(fp, merged);
      const existingBc = normBarcode(existing.barcode);
      if (existingBc) byBarcode.set(existingBc, merged);
    } else {
      const copy = { ...item, mergedSources: [...item.mergedSources] };
      result.push(copy);
      if (bc) byBarcode.set(bc, copy);
      byName.set(fp, copy);
    }
  }

  return result.sort((a, b) => {
    if (a.verified !== b.verified) return a.verified ? -1 : 1;
    return completenessScore(b) - completenessScore(a);
  });
}

// ---------------------------------------------------------------------------
// Active Source Status Inventory (only working, zero-setup sources)
// ---------------------------------------------------------------------------

export function getSourcesStatus(): SourceStatusEntry[] {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const list: SourceStatusEntry[] = [
    {
      id: 'ifct2017',
      label: 'IFCT 2017 (NIN Hyderabad)',
      mode: 'offline',
      active: true,
      supportsBarcode: false,
      note: 'Verified raw Indian composition tables built in offline',
    },
    {
      id: 'off',
      label: 'Open Food Facts India',
      mode: 'live',
      active: true,
      supportsBarcode: true,
      note: 'Free live barcoded India catalog (100k+ packaged items)',
    },
    {
      id: 'usda',
      label: 'USDA FoodData Central',
      mode: 'live',
      active: true,
      supportsBarcode: true,
      note: 'Free live lab-verified nutrition database (uses public DEMO_KEY)',
    },
  ];

  if (hasGemini) {
    list.push({
      id: 'web_retail',
      label: 'GS1 India · Blinkit · Zepto · BigBasket · Amazon Fresh · Swiggy · Zomato',
      mode: 'web_grounded',
      active: true,
      supportsBarcode: false,
      note: 'Queried via Google Search grounding with clickable source links',
    });
  }

  return list;
}

// ---------------------------------------------------------------------------
// 1. Open Food Facts India
// ---------------------------------------------------------------------------

function normalizeOffRaw(
  raw: Record<string, unknown>,
  fallbackBarcode?: string
): NormalizedSourceItem | null {
  const barcode = cleanText(raw.code, 20).replace(/\D/g, '') || fallbackBarcode || '';
  const name =
    cleanText(raw.product_name_en, 100) ||
    cleanText(raw.product_name, 100) ||
    cleanText(raw.generic_name_en, 100);
  if (!name) return null;

  const nut = (raw.nutriments && typeof raw.nutriments === 'object'
    ? (raw.nutriments as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const serving = parseServing(raw.serving_size, raw.serving_quantity);
  const scaleFactor = serving.grams > 0 ? 100 / serving.grams : 1;

  const readPer100 = (key: string, max: number): number | null => {
    const v100 = numOrNull(nut[`${key}_100g`]);
    if (v100 !== null) return clampNum(v100, max);
    const vSrv = numOrNull(nut[`${key}_serving`]);
    if (vSrv !== null) return clampNum(vSrv * scaleFactor, max);
    return null;
  };

  let kcal = readPer100('energy-kcal', 950);
  if (kcal === null) {
    const kj = readPer100('energy', 4000);
    if (kj !== null) kcal = clampNum(kj / 4.184, 950);
  }
  const protein = readPer100('proteins', 100) ?? 0;
  const carbs = readPer100('carbohydrates', 100) ?? 0;
  const fat = readPer100('fat', 100) ?? 0;
  const fiber = readPer100('fiber', 100) ?? 0;
  const sugar = readPer100('sugars', 100) ?? 0;

  let sodiumMg = 0;
  const sod = readPer100('sodium', 25);
  if (sod !== null) sodiumMg = Math.round(clampNum(sod * 1000, 20000));
  else {
    const salt = readPer100('salt', 60);
    if (salt !== null) sodiumMg = Math.round(clampNum(salt * 400, 20000));
  }

  if (kcal === null && (protein > 0 || carbs > 0 || fat > 0)) {
    kcal = clampNum(protein * 4 + carbs * 4 + fat * 9, 950);
  }
  if (kcal === null || (kcal === 0 && protein === 0 && carbs === 0 && fat === 0)) return null;

  const img = cleanText(raw.image_front_small_url, 300) || cleanText(raw.image_small_url, 300);
  const tags = Array.isArray(raw.categories_tags) ? raw.categories_tags.join(' ') : '';
  const analysis = Array.isArray(raw.ingredients_analysis_tags)
    ? raw.ingredients_analysis_tags.join(' ')
    : '';

  return {
    id: barcode ? `off-${barcode}` : `off-${name.toLowerCase().replace(/\W+/g, '-')}`,
    barcode: barcode || undefined,
    name,
    brand: cleanText(raw.brands, 60).split(',')[0]?.trim() || undefined,
    category: inferCategory(`${tags} ${name}`),
    diet: analysis.includes('en:non-vegetarian') ? 'non-veg' : inferDiet(name),
    state: 'packaged',
    servingLabel: serving.label,
    servingGrams: serving.grams,
    calories: Math.round(kcal),
    protein,
    carbs,
    fat,
    fiber,
    sugar,
    sodiumMg,
    imageUrl: isSafeHttpUrl(img) ? img : undefined,
    sourceUrl: barcode ? `https://in.openfoodfacts.org/product/${encodeURIComponent(barcode)}` : undefined,
    source: 'off',
    sourceLabel: 'Open Food Facts',
    verified: false,
    priority: 58,
    mergedSources: ['Open Food Facts'],
  };
}

export async function searchOpenFoodFacts(
  query: string,
  page = 1
): Promise<NormalizedSourceItem[]> {
  const fields =
    'code,product_name,product_name_en,brands,serving_size,serving_quantity,categories_tags,ingredients_analysis_tags,image_front_small_url,image_small_url,nutriments';
  const url =
    `https://in.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page=${page}&page_size=14&fields=${fields}`;
  const res = await fetchWithTimeout(url, {
    headers: { 'User-Agent': OFF_USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`OFF HTTP ${res.status}`);
  const data = (await res.json()) as { products?: Array<Record<string, unknown>> };
  return (data.products ?? [])
    .map((p) => normalizeOffRaw(p))
    .filter((x): x is NormalizedSourceItem => x !== null)
    .slice(0, 10);
}

export async function lookupOpenFoodFactsBarcode(
  barcode: string
): Promise<NormalizedSourceItem | null> {
  const fields =
    'code,product_name,product_name_en,generic_name_en,brands,serving_size,serving_quantity,categories_tags,ingredients_analysis_tags,image_front_small_url,image_small_url,nutriments';
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${fields}`;
  const res = await fetchWithTimeout(url, {
    headers: { 'User-Agent': OFF_USER_AGENT, Accept: 'application/json' },
  });
  if (res.status === 404 || !res.ok) return null;
  const data = (await res.json()) as { status?: number; product?: Record<string, unknown> };
  if (data.status !== 1 || !data.product) return null;
  return normalizeOffRaw(data.product, barcode);
}

// ---------------------------------------------------------------------------
// 2. USDA FoodData Central (free DEMO_KEY by default; honors USDA_API_KEY if present)
// ---------------------------------------------------------------------------

function normalizeUsdaFood(raw: Record<string, unknown>): NormalizedSourceItem | null {
  const fdcId = raw.fdcId ? String(raw.fdcId) : '';
  const name = cleanText(raw.description, 100);
  if (!fdcId || !name) return null;

  const nutrients = Array.isArray(raw.foodNutrients)
    ? (raw.foodNutrients as Array<Record<string, unknown>>)
    : [];
  const getNut = (ids: number[], nameRegex: RegExp): number => {
    for (const n of nutrients) {
      const id = Number(n.nutrientId ?? n.nutrientNumber);
      const nName = typeof n.nutrientName === 'string' ? n.nutrientName : '';
      if (ids.includes(id) || nameRegex.test(nName)) {
        const val = numOrNull(n.value ?? n.amount);
        if (val !== null) return val;
      }
    }
    return 0;
  };

  let kcal = clampNum(getNut([1008, 208], /^energy$/i), 950);
  const protein = clampNum(getNut([1003, 203], /^protein/i), 100);
  const carbs = clampNum(getNut([1005, 205], /^carbohydrate/i), 100);
  const fat = clampNum(getNut([1004, 204], /^total lipid/i), 100);
  const fiber = clampNum(getNut([1079, 291], /^fiber/i), 100);
  const sugar = clampNum(getNut([2000, 269], /sugars,\s*total/i), 100);
  const sodiumMg = Math.round(clampNum(getNut([1093, 307], /^sodium/i), 20000));

  if (kcal === 0 && (protein > 0 || carbs > 0 || fat > 0)) {
    kcal = clampNum(protein * 4 + carbs * 4 + fat * 9, 950);
  }
  if (kcal === 0 && protein === 0 && carbs === 0 && fat === 0) return null;

  const dataType = cleanText(raw.dataType, 40);
  const isLabVerified =
    dataType === 'Foundation' || dataType === 'SR Legacy' || dataType === 'Survey (FNDDS)';
  const barcode = cleanText(raw.gtinUpc, 20).replace(/\D/g, '') || undefined;
  const brand = cleanText(raw.brandName, 60) || cleanText(raw.brandOwner, 60) || undefined;
  const servingGrams = numOrNull(raw.servingSize);
  const servingLabel =
    cleanText(raw.householdServingFullText, 40) ||
    (servingGrams ? `${Math.round(servingGrams)}g` : '100g');

  const formattedName =
    name === name.toUpperCase()
      ? name
          .toLowerCase()
          .replace(/\b([a-z])/g, (m) => m.toUpperCase())
          .slice(0, 100)
      : name;

  return {
    id: `usda-${fdcId}`,
    barcode,
    name: formattedName,
    brand:
      brand && brand === brand.toUpperCase()
        ? brand.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
        : brand,
    category: inferCategory(`${cleanText(raw.foodCategory, 50)} ${name}`),
    diet: inferDiet(name),
    state: dataType === 'Branded' ? 'packaged' : 'raw',
    servingLabel,
    servingGrams:
      servingGrams && servingGrams >= 1 && servingGrams <= 2000 ? Math.round(servingGrams) : 100,
    calories: Math.round(kcal),
    protein,
    carbs,
    fat,
    fiber,
    sugar,
    sodiumMg,
    sourceUrl: `https://fdc.nal.usda.gov/fdc-app.html#/food-details/${encodeURIComponent(fdcId)}/nutrients`,
    source: 'usda',
    sourceLabel: isLabVerified ? 'USDA FDC' : 'USDA Branded',
    verified: true,
    priority: isLabVerified ? 95 : 82,
    mergedSources: [isLabVerified ? 'USDA FDC' : 'USDA Branded'],
  };
}

export async function searchUsda(
  query: string,
  barcodeOnly = false
): Promise<NormalizedSourceItem[]> {
  const apiKey = process.env.USDA_API_KEY?.trim() || 'DEMO_KEY';
  const url =
    `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(query)}` +
    `&pageSize=${barcodeOnly ? 5 : 10}&api_key=${encodeURIComponent(apiKey)}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`USDA HTTP ${res.status}`);
  const data = (await res.json()) as { foods?: Array<Record<string, unknown>> };
  const items = (data.foods ?? [])
    .map(normalizeUsdaFood)
    .filter((x): x is NormalizedSourceItem => x !== null);
  if (barcodeOnly) {
    const target = normBarcode(query);
    return items.filter((i) => normBarcode(i.barcode) === target);
  }
  return items.slice(0, 8);
}

// ---------------------------------------------------------------------------
// Unified Parallel Merge (Open Food Facts India + USDA FoodData Central)
// ---------------------------------------------------------------------------

export async function searchAllSources(
  query: string,
  page = 1
): Promise<{ items: NormalizedSourceItem[]; queriedSources: string[]; failedSources: string[] }> {
  const key = `free:search:${query.toLowerCase()}:${page}`;
  const cached = getCache<{
    items: NormalizedSourceItem[];
    queriedSources: string[];
    failedSources: string[];
  }>(key);
  if (cached) return cached;

  const tasks: Array<{ label: string; run: () => Promise<NormalizedSourceItem[]> }> = [
    { label: 'Open Food Facts', run: () => searchOpenFoodFacts(query, page) },
  ];
  if (page === 1) {
    tasks.push({ label: 'USDA FDC', run: () => searchUsda(query, false) });
  }

  const settled = await Promise.allSettled(tasks.map((t) => t.run()));
  const collected: NormalizedSourceItem[] = [];
  const queriedSources: string[] = [];
  const failedSources: string[] = [];

  settled.forEach((res, idx) => {
    const label = tasks[idx].label;
    if (res.status === 'fulfilled') {
      queriedSources.push(label);
      collected.push(...res.value);
    } else {
      failedSources.push(label);
      console.warn(
        `Source ${label} search failed: ${res.reason instanceof Error ? res.reason.message : 'error'}`
      );
    }
  });

  const payload = {
    items: mergeAndDedupeItems(collected).slice(0, 20),
    queriedSources,
    failedSources,
  };
  setCache(key, payload);
  return payload;
}

export async function lookupBarcodeAllSources(
  barcode: string
): Promise<{
  product: NormalizedSourceItem | null;
  queriedSources: string[];
  failedSources: string[];
}> {
  const key = `free:barcode:${barcode}`;
  const cached = getCache<{
    product: NormalizedSourceItem | null;
    queriedSources: string[];
    failedSources: string[];
  }>(key);
  if (cached) return cached;

  const tasks: Array<{ label: string; run: () => Promise<NormalizedSourceItem | null> }> = [
    { label: 'Open Food Facts', run: () => lookupOpenFoodFactsBarcode(barcode) },
    { label: 'USDA FDC', run: async () => (await searchUsda(barcode, true))[0] ?? null },
  ];

  const settled = await Promise.allSettled(tasks.map((t) => t.run()));
  const collected: NormalizedSourceItem[] = [];
  const queriedSources: string[] = [];
  const failedSources: string[] = [];

  settled.forEach((res, idx) => {
    const label = tasks[idx].label;
    if (res.status === 'fulfilled') {
      queriedSources.push(label);
      if (res.value) collected.push(res.value);
    } else {
      failedSources.push(label);
      console.warn(
        `Source ${label} barcode failed: ${res.reason instanceof Error ? res.reason.message : 'error'}`
      );
    }
  });

  const merged = mergeAndDedupeItems(collected);
  const payload = {
    product: merged[0] ?? null,
    queriedSources,
    failedSources,
  };
  setCache(key, payload);
  return payload;
}
