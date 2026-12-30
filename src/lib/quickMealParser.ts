import { searchFoodsLocal } from './search';
import type { FoodItem, MealType } from '../types';

export interface LocalParsedDraft {
  name: string;
  grams: number;
  matchedFood: FoodItem;
  sourceClause: string;
}

export interface LocalMealParseResult {
  mealType?: MealType;
  matched: LocalParsedDraft[];
  unmatchedClauses: string[];
}

const WORD_NUMBERS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  half: 0.5,
  quarter: 0.25,
  couple: 2,
  few: 3,
  some: 1,
};

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '0.5',
  '¼': '0.25',
  '¾': '0.75',
  '⅓': '0.33',
  '⅔': '0.67',
};

const UNIT_ALIASES: Record<string, string> = {
  g: 'g',
  gm: 'g',
  gms: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  kgs: 'kg',
  ml: 'ml',
  l: 'l',
  ltr: 'l',
  liter: 'l',
  litre: 'l',
  katori: 'katori',
  katoris: 'katori',
  bowl: 'bowl',
  bowls: 'bowl',
  cup: 'cup',
  cups: 'cup',
  glass: 'glass',
  glasses: 'glass',
  plate: 'plate',
  plates: 'plate',
  tbsp: 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tsp: 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  scoop: 'scoop',
  scoops: 'scoop',
  slice: 'slice',
  slices: 'slice',
  pc: 'piece',
  pcs: 'piece',
  piece: 'piece',
  pieces: 'piece',
  serving: 'serving',
  servings: 'serving',
  handful: 'handful',
  handfuls: 'handful',
  packet: 'packet',
  pack: 'packet',
};

const UNIT_DEFAULT_GRAMS: Record<string, number> = {
  tbsp: 15,
  tsp: 5,
  handful: 28,
  katori: 150,
  bowl: 200,
  cup: 200,
  glass: 240,
  plate: 250,
  scoop: 32,
  slice: 30,
  packet: 50,
};

const SINGULAR_FIXES: Record<string, string> = {
  rotis: 'roti',
  chapatis: 'chapati',
  chapathis: 'chapathi',
  phulkas: 'phulka',
  parathas: 'paratha',
  paranthas: 'parantha',
  idlis: 'idli',
  dosas: 'dosa',
  eggs: 'egg',
  bananas: 'banana',
  apples: 'apple',
  oranges: 'orange',
  mangoes: 'mango',
  almonds: 'almond',
  walnuts: 'walnut',
  cashews: 'cashew',
  peanuts: 'peanut',
  dates: 'date',
  raisins: 'raisin',
  figs: 'fig',
  puris: 'puri',
  pooris: 'poori',
  samosas: 'samosa',
  pakoras: 'pakora',
  vadas: 'vada',
  bhakris: 'bhakri',
  theplas: 'thepla',
  toasts: 'toast',
  biscuits: 'biscuit',
  cookies: 'cookie',
  chocolates: 'chocolate',
  grapes: 'grapes',
  oats: 'oats',
  cornflakes: 'cornflakes',
  peas: 'peas',
  beans: 'beans',
};

/**
 * Preferred exact everyday catalog staples for bare generic Indian meal queries.
 * Evaluated before generic fuzzy scoring so "2 rotis" picks Phulka (not Roomali),
 * "1 bowl dal" picks cooked Dal Tadka/Toor Dal (not Dal Kachori), and
 * "150g curd" picks plain Curd / Dahi (not Curd Rice).
 */
const CANONICAL_STAPLE_PREFERENCES: Record<string, string[]> = {
  roti: ['whole wheat roti (phulka)', 'chapati'],
  chapati: ['whole wheat roti (phulka)', 'chapati'],
  phulka: ['whole wheat roti (phulka)'],
  dal: ['dal tadka', 'yellow dal', 'toor dal (cooked)', 'moong dal (cooked)'],
  curd: ['curd / dahi (regular)', 'curd (dahi)'],
  dahi: ['curd / dahi (regular)', 'curd (dahi)'],
  idli: ['steamed idli', 'plain idli'],
  dosa: ['plain dosa'],
  rajma: ['rajma masala (cooked)', 'rajma curry'],
  rice: ['steamed white rice', 'boiled rice', 'cooked white rice', 'white rice (cooked)'],
  egg: ['whole boiled egg', 'boiled egg'],
  'boiled egg': ['whole boiled egg', 'boiled egg'],
  banana: ['banana (robusta / cavendish)', 'banana'],
  apple: ['apple (seb)', 'apple'],
  paneer: ['paneer (regular/full fat)', 'paneer'],
  milk: ['toned milk', 'milk (toned)', 'full cream milk'],
  doodh: ['toned milk', 'milk (toned)', 'full cream milk'],
  chai: ['masala chai (milk + sugar)', 'masala chai'],
  tea: ['masala chai (milk + sugar)', 'masala chai'],
  whey: ['whey protein concentrate', 'whey protein isolate'],
  'brown bread': ['brown bread (whole wheat)', 'whole wheat brown bread'],
  'white bread': ['white sandwich bread'],
  oats: ['rolled oats'],
};

const MEAL_TYPE_MAP: Array<{ pattern: RegExp; mealType: MealType }> = [
  { pattern: /\b(?:for|in|my)?\s*breakfast[:\s-]*/i, mealType: 'breakfast' },
  { pattern: /\b(?:for|in|my)?\s*lunch[:\s-]*/i, mealType: 'lunch' },
  { pattern: /\b(?:for|in|my)?\s*dinner[:\s-]*/i, mealType: 'dinner' },
  { pattern: /\b(?:for|in|my)?\s*snacks?[:\s-]*/i, mealType: 'snacks' },
  { pattern: /\b(?:evening|morning|midday)\s+snack[:\s-]*/i, mealType: 'snacks' },
];

const STOP_WORDS = new Set([
  'i',
  'ate',
  'had',
  'have',
  'having',
  'eaten',
  'drank',
  'drink',
  'drinking',
  'just',
  'my',
  'the',
  'of',
  'in',
  'for',
  'on',
  'with',
  'and',
  'plus',
  'some',
  'small',
  'medium',
  'large',
  'big',
  'regular',
  'normal',
  'today',
  'this',
  'morning',
  'afternoon',
  'evening',
  'night',
]);

function normalizeText(raw: string): string {
  let text = raw;
  for (const [glyph, val] of Object.entries(UNICODE_FRACTIONS)) {
    text = text.replaceAll(glyph, ` ${val} `);
  }
  return text.replace(/\s+/g, ' ').trim();
}

function parseLeadingMealType(text: string): { mealType?: MealType; cleaned: string } {
  let mealType: MealType | undefined;
  let cleaned = text.trim();

  // Strip meal label first so "for lunch I had ..." exposes "I had ..." cleanly
  for (const { pattern, mealType: mt } of MEAL_TYPE_MAP) {
    const match = cleaned.match(pattern);
    if (match) {
      mealType = mt;
      if (match.index === 0 || match.index! + match[0].length >= cleaned.length - 1) {
        cleaned = cleaned.replace(pattern, ' ').replace(/\s+/g, ' ').trim();
      }
      break;
    }
  }

  // Strip conversational lead-in phrases (before or after meal label)
  cleaned = cleaned.replace(
    /^(?:today\s+)?(?:i\s+)?(?:ate|had|just\s+had|just\s+ate|drank|log|add)\s+/i,
    ''
  );

  return { mealType, cleaned: cleaned.replace(/^[,;:\-\s]+|[,;:\-\s]+$/g, '') };
}

function parseNumberToken(token: string): number | null {
  const lower = token.toLowerCase();
  if (lower in WORD_NUMBERS) return WORD_NUMBERS[lower];
  const fracMatch = lower.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const den = Number(fracMatch[2]);
    if (den > 0) return Number(fracMatch[1]) / den;
  }
  const num = Number(lower);
  if (Number.isFinite(num) && num > 0 && num <= 5000) return num;
  return null;
}

function singularizeWord(w: string): string {
  const lower = w.toLowerCase();
  if (SINGULAR_FIXES[lower]) return SINGULAR_FIXES[lower];
  if (lower.length > 4 && lower.endsWith('ies')) return `${lower.slice(0, -3)}y`;
  if (lower.length > 3 && lower.endsWith('s') && !lower.endsWith('ss') && !lower.endsWith('us')) {
    return lower.slice(0, -1);
  }
  return lower;
}

interface ExtractedClause {
  qty: number;
  unit: string | null;
  foodQuery: string;
}

function extractQuantityAndFood(rawClause: string): ExtractedClause | null {
  let clause = rawClause
    .replace(/[.!?]+$/g, '')
    .replace(/^(?:i\s+)?(?:ate|had|just\s+had|just\s+ate|drank|of|some|a\s+bit\s+of|little)\s+/i, '')
    .trim();
  if (!clause) return null;

  let qty = 1;
  let unit: string | null = null;
  let qtyFound = false;

  // Pattern 1: leading compact qty+unit like "150g curd", "200ml milk", "1.5kg rice"
  const compactLead = clause.match(/^(\d+(?:\.\d+)?|\d+\/\d+)\s*([a-zA-Z]+)\b\s*(.*)$/);
  if (compactLead) {
    const possibleNum = parseNumberToken(compactLead[1]);
    const possibleUnit = UNIT_ALIASES[compactLead[2].toLowerCase()];
    if (possibleNum !== null && possibleUnit && compactLead[3].trim()) {
      qty = possibleNum;
      unit = possibleUnit;
      qtyFound = true;
      clause = compactLead[3].replace(/^of\s+/i, '').trim();
    }
  }

  // Pattern 2: leading qty + optional unit separated by spaces ("2 wheat rotis", "1 bowl dal", "one cup chai")
  if (!qtyFound) {
    const tokens = clause.split(/\s+/);
    const firstNum = parseNumberToken(tokens[0]);
    if (firstNum !== null && tokens.length >= 2) {
      qty = firstNum;
      qtyFound = true;
      let idx = 1;
      if (tokens[idx] && parseNumberToken(tokens[idx]) !== null && tokens[idx + 1]) {
        const extra = parseNumberToken(tokens[idx])!;
        if (extra < 1) {
          qty += extra;
          idx += 1;
        }
      }
      if (
        tokens[idx] &&
        ['small', 'medium', 'large', 'big', 'regular', 'full'].includes(tokens[idx].toLowerCase())
      ) {
        idx += 1;
      }
      const nextUnit = tokens[idx] ? UNIT_ALIASES[tokens[idx].toLowerCase()] : undefined;
      if (nextUnit && tokens.length > idx + 1) {
        unit = nextUnit;
        idx += 1;
      }
      if (tokens[idx]?.toLowerCase() === 'of') {
        idx += 1;
      }
      clause = tokens.slice(idx).join(' ').trim();
    }
  }

  // Pattern 3: trailing compact qty+unit like "curd 150g", "whey 1 scoop", "dal 2 bowls"
  if (!qtyFound) {
    const trail = clause.match(/^(.*?)\s+(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/);
    if (trail) {
      const possibleNum = parseNumberToken(trail[2]);
      const possibleUnit = UNIT_ALIASES[trail[3].toLowerCase()];
      if (possibleNum !== null && possibleUnit && trail[1].trim()) {
        qty = possibleNum;
        unit = possibleUnit;
        qtyFound = true;
        clause = trail[1].trim();
      }
    }
  }

  const cleanedTokens = clause
    .split(/\s+/)
    .map((t) => t.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ''))
    .filter((t) => t && !STOP_WORDS.has(t.toLowerCase()))
    .map(singularizeWord);

  const foodQuery = cleanedTokens.join(' ').trim();
  if (foodQuery.length < 2) return null;

  return { qty, unit, foodQuery };
}

function scoreCatalogMatch(food: FoodItem, query: string): number {
  const nameLower = food.name.toLowerCase();
  const qLower = query.toLowerCase();
  const qTokens = qLower.split(/\s+/).filter(Boolean);
  const wantsRaw = qTokens.some((t) => t === 'raw' || t === 'dry' || t === 'uncooked');
  const wantsPackaged = qTokens.some((t) => t === 'mtr' || t === 'amul' || t === 'britannia' || t === 'pack');

  if (nameLower === qLower) return 240;
  const baseName = nameLower.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (baseName === qLower) return 210;

  let score = 0;

  // Strongly boost canonical plain staples when user types generic dish names
  const prefs = CANONICAL_STAPLE_PREFERENCES[qLower];
  if (prefs) {
    const prefIdx = prefs.findIndex((p) => nameLower === p || nameLower.includes(p));
    if (prefIdx !== -1) {
      score += 180 - prefIdx * 15;
    }
  }

  if (nameLower.startsWith(qLower)) score += 85;
  else if (nameLower.includes(qLower)) score += 55;

  const baseWords = baseName.split(/\s+/);
  for (const qt of qTokens) {
    if (baseWords.includes(qt)) score += 30;
    else if (nameLower.includes(qt)) score += 12;
  }

  // Prefer cooked/ready foods over raw/dry IFCT ingredients unless user asked for raw/dry
  if (!wantsRaw) {
    if (food.state === 'cooked' || food.state === 'ready') score += 26;
    if (
      food.state === 'raw' &&
      food.category !== 'fruit' &&
      food.category !== 'vegetable' &&
      food.category !== 'nut'
    ) {
      score -= 35;
    }
    if (nameLower.includes('(ifct dry)') || nameLower.includes('raw)') || nameLower.includes(' dry)')) {
      score -= 32;
    }
  }

  // Avoid matching a plain staple query to fried snacks / rice combos / restaurant meals
  if (food.category === 'restaurant' && qTokens.length <= 2 && !nameLower.startsWith(qLower)) {
    score -= 28;
  }
  if (!wantsPackaged && food.brand && qTokens.length <= 2 && food.category === 'packaged') {
    score -= 14;
  }
  if (qLower === 'curd' && nameLower.includes('rice')) score -= 60;
  if (qLower === 'dal' && (nameLower.includes('kachori') || nameLower.includes('vada'))) score -= 60;
  if (qLower === 'rice' && (nameLower.includes('kheer') || nameLower.includes('curd'))) score -= 60;

  if (food.isCustom || food.isOverridden) score += 10;

  score -= Math.min(24, Math.max(0, baseWords.length - qTokens.length) * 5);

  return score;
}

export function findCatalogMatch(foods: FoodItem[], query: string): FoodItem | null {
  const cleaned = query.trim().toLowerCase();
  if (cleaned.length < 2) return null;

  // Check canonical exact matches first (handles dishes where fuzzy limit could push them out)
  const prefs = CANONICAL_STAPLE_PREFERENCES[cleaned];
  if (prefs) {
    for (const target of prefs) {
      const exact = foods.find((f) => f.name.toLowerCase() === target);
      if (exact) return exact;
    }
  }

  const candidates = searchFoodsLocal(foods, cleaned, [], 30);
  if (candidates.length === 0) return null;

  const ranked = candidates
    .map((food) => ({ food, score: scoreCatalogMatch(food, cleaned) }))
    .sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length);

  const best = ranked[0];
  if (!best) return null;

  const queryTokens = cleaned.split(/\s+/).filter(Boolean);
  const nameLower = best.food.name.toLowerCase();
  const aliasLower = (best.food.aliases ?? []).join(' ').toLowerCase();
  const hasDirectWordMatch = queryTokens.some(
    (t) => nameLower.includes(t) || aliasLower.includes(t)
  );
  if (!hasDirectWordMatch && best.score < 20) return null;

  return best.food;
}

function getPerUnitServingGrams(food: FoodItem): number {
  const defaultG = food.defaultServingGrams || 100;
  const label = (food.defaultServingLabel || '').trim().toLowerCase();
  // If defaultServingLabel says e.g. "2 idlis", "2 slices", "2 small", return per-1 weight
  const leadCount = label.match(/^(\d+)\s+([a-z]+)/);
  if (leadCount) {
    const count = Number(leadCount[1]);
    if (count > 1 && count <= 12) {
      return defaultG / count;
    }
  }
  return defaultG;
}

function estimateGrams(food: FoodItem, qty: number, unit: string | null): number {
  const clamp = (n: number) => Math.max(5, Math.min(3000, Math.round(n)));

  if (unit === 'g' || unit === 'ml') return clamp(qty);
  if (unit === 'kg' || unit === 'l') return clamp(qty * 1000);
  if (unit === 'tbsp') return clamp(qty * UNIT_DEFAULT_GRAMS.tbsp);
  if (unit === 'tsp') return clamp(qty * UNIT_DEFAULT_GRAMS.tsp);
  if (unit === 'handful') return clamp(qty * UNIT_DEFAULT_GRAMS.handful);

  const labelLower = (food.defaultServingLabel || '').toLowerCase();
  const defaultG = food.defaultServingGrams || 100;

  if (unit === 'katori' || unit === 'bowl') {
    if (labelLower.includes('katori') || labelLower.includes('bowl')) {
      return clamp(qty * defaultG);
    }
    if (
      food.category === 'dal' ||
      food.category === 'rice' ||
      food.name.toLowerCase().includes('curd')
    ) {
      return clamp(qty * (unit === 'katori' ? 150 : 200));
    }
    return clamp(qty * UNIT_DEFAULT_GRAMS[unit]);
  }

  if (unit === 'cup' || unit === 'glass') {
    if (labelLower.includes(unit)) return clamp(qty * defaultG);
    return clamp(qty * UNIT_DEFAULT_GRAMS[unit]);
  }

  if (unit === 'scoop') {
    if (labelLower.includes('scoop')) return clamp(qty * defaultG);
    return clamp(qty * UNIT_DEFAULT_GRAMS.scoop);
  }

  if (unit === 'slice') {
    if (labelLower.includes('slice')) return clamp(qty * getPerUnitServingGrams(food));
    return clamp(qty * UNIT_DEFAULT_GRAMS.slice);
  }

  if (unit === 'plate') {
    if (labelLower.includes('plate')) return clamp(qty * defaultG);
    return clamp(qty * UNIT_DEFAULT_GRAMS.plate);
  }

  // bare number / piece / serving -> divide by serving count if label says "2 idlis" / "2 slices"
  return clamp(qty * getPerUnitServingGrams(food));
}

export function parseMealLocally(rawText: string, foods: FoodItem[]): LocalMealParseResult {
  const normalized = normalizeText(rawText);
  if (normalized.length < 2 || foods.length === 0) {
    return { matched: [], unmatchedClauses: normalized ? [normalized] : [] };
  }

  const { mealType, cleaned } = parseLeadingMealType(normalized);
  if (!cleaned) {
    return { mealType, matched: [], unmatchedClauses: [] };
  }

  const rawClauses = cleaned
    .split(/(?:[,;\n+&]|\s+and\s+|\s+with\s+)/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 2);

  if (rawClauses.length === 0) {
    return { mealType, matched: [], unmatchedClauses: [cleaned] };
  }

  const matched: LocalParsedDraft[] = [];
  const unmatchedClauses: string[] = [];

  for (const clause of rawClauses.slice(0, 12)) {
    const extracted = extractQuantityAndFood(clause);
    if (!extracted) {
      unmatchedClauses.push(clause);
      continue;
    }

    const match = findCatalogMatch(foods, extracted.foodQuery);
    if (!match) {
      unmatchedClauses.push(clause);
      continue;
    }

    const grams = estimateGrams(match, extracted.qty, extracted.unit);
    matched.push({
      name: match.name,
      grams,
      matchedFood: match,
      sourceClause: clause,
    });
  }

  return { mealType, matched, unmatchedClauses };
}
