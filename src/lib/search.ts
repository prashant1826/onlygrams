import type { FoodItem } from '../types';
import { getCategoryLabel } from '../data/foodDatabase';

/**
 * Hinglish <-> English bidirectional synonym groups so users can type either
 * Hinglish ("dahi", "palak", "doodh", "gobhi", "bhindi", "anda", "mcd") or
 * English ("curd", "spinach", "milk", "cauliflower", "okra", "egg", "mcdonald's").
 */
const SYNONYM_GROUPS: string[][] = [
  ['dahi', 'curd', 'yogurt', 'yoghurt'],
  ['doodh', 'dudh', 'milk'],
  ['makkhan', 'makhan', 'butter'],
  ['ghee', 'clarified butter'],
  ['malai', 'cream'],
  ['paneer', 'cottage cheese', 'chhena', 'chena'],
  ['chaas', 'chaach', 'buttermilk', 'mattha'],
  ['palak', 'spinach'],
  ['aloo', 'alu', 'potato'],
  ['gobhi', 'gobi', 'cauliflower'],
  ['patta gobhi', 'band gobhi', 'cabbage'],
  ['bhindi', 'okra', 'ladyfinger', 'lady finger'],
  ['pyaz', 'pyaaz', 'onion', 'kanda'],
  ['tamatar', 'tomato'],
  ['lauki', 'ghiya', 'dudhi', 'bottle gourd'],
  ['tinda', 'apple gourd'],
  ['turai', 'tori', 'ridge gourd'],
  ['baingan', 'brinjal', 'eggplant'],
  ['matar', 'mutter', 'peas', 'green peas'],
  ['gajar', 'carrot'],
  ['mooli', 'radish'],
  ['kheera', 'kakdi', 'cucumber'],
  ['karela', 'bitter gourd'],
  ['shimla mirch', 'capsicum', 'bell pepper'],
  ['adrak', 'ginger'],
  ['lahsun', 'lasan', 'garlic'],
  ['dhaniya', 'coriander', 'cilantro'],
  ['pudina', 'mint'],
  ['nimbu', 'lemon', 'lime'],
  ['methi', 'fenugreek'],
  ['sarson', 'mustard'],
  ['kaddu', 'pumpkin'],
  ['shakarkandi', 'sweet potato'],
  ['arbi', 'colocasia', 'taro'],
  ['chana', 'channa', 'chickpea', 'garbanzo', 'kabuli'],
  ['rajma', 'kidney bean', 'kidney beans'],
  ['moong', 'mung', 'green gram'],
  ['urad', 'black gram'],
  ['toor', 'tur', 'arhar', 'pigeon pea'],
  ['masoor', 'red lentil'],
  ['lobia', 'black eyed pea', 'cowpea'],
  ['besan', 'gram flour', 'chickpea flour'],
  ['atta', 'aata', 'whole wheat', 'wheat flour'],
  ['maida', 'refined flour', 'all purpose flour'],
  ['suji', 'sooji', 'rava', 'semolina'],
  ['daliya', 'dalia', 'broken wheat'],
  ['poha', 'pohe', 'flattened rice', 'chivda'],
  ['murmura', 'muri', 'puffed rice'],
  ['sabudana', 'sago', 'tapioca pearl'],
  ['chawal', 'bhat', 'rice'],
  ['roti', 'chapati', 'chapathi', 'phulka'],
  ['anda', 'andaa', 'egg', 'eggs'],
  ['murgh', 'murga', 'chicken'],
  ['machhli', 'machli', 'fish'],
  ['gosht', 'mutton', 'lamb'],
  ['jheenga', 'prawn', 'shrimp'],
  ['kela', 'banana'],
  ['seb', 'apple'],
  ['aam', 'mango'],
  ['santra', 'narangi', 'orange'],
  ['mosambi', 'sweet lime'],
  ['angoor', 'grapes'],
  ['amrood', 'guava'],
  ['papita', 'papaya'],
  ['tarbooj', 'watermelon'],
  ['kharbooza', 'muskmelon'],
  ['anar', 'pomegranate'],
  ['nashpati', 'pear'],
  ['chikoo', 'chiku', 'sapota'],
  ['sitafal', 'custard apple'],
  ['jamun', 'java plum'],
  ['khajoor', 'dates'],
  ['kishmish', 'raisin', 'raisins'],
  ['anjeer', 'fig', 'figs'],
  ['badam', 'almond', 'almonds'],
  ['kaju', 'cashew', 'cashews'],
  ['akhrot', 'walnut', 'walnuts'],
  ['pista', 'pistachio'],
  ['moongfali', 'mungfali', 'peanut', 'peanuts', 'groundnut'],
  ['til', 'sesame'],
  ['alsi', 'flaxseed', 'flax'],
  ['makhana', 'foxnut', 'fox nut', 'lotus seed'],
  ['nariyal', 'coconut'],
  ['gur', 'gud', 'jaggery'],
  ['cheeni', 'shakkar', 'sugar'],
  ['shahad', 'honey'],
  ['golgappa', 'golgappe', 'pani puri', 'panipuri', 'puchka', 'phuchka'],
  ['bhujia', 'bhujiya', 'namkeen', 'sev', 'farsan'],
  ['mithai', 'sweet', 'dessert'],
  ['chai', 'tea'],
  ['namak', 'salt'],
  ['mirchi', 'chilli', 'chili'],
  ['haldi', 'turmeric'],
  ['jeera', 'cumin'],
  ['mcd', 'mcdonalds', "mcdonald's", 'mcaloo'],
  ['kfc', 'zinger'],
  ['dominos', "domino's", 'domino'],
  ['haldiram', "haldiram's", 'haldirams'],
  ['mb', 'muscleblaze', 'muscle blaze'],
  ['on', 'optimum nutrition'],
  ['itc', 'aashirvaad', 'sunfeast', 'bingo', 'yippee'],
];

const TOKEN_SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    const key = term.toLowerCase();
    const existing = TOKEN_SYNONYMS.get(key) ?? [];
    for (const peer of group) {
      if (peer !== term && !existing.includes(peer)) existing.push(peer);
    }
    TOKEN_SYNONYMS.set(key, existing);
  }
}

function expandToken(token: string): string[] {
  const clean = token.toLowerCase();
  const out = new Set<string>([clean]);
  const direct = TOKEN_SYNONYMS.get(clean);
  if (direct) {
    for (const d of direct) out.add(d);
  }
  return Array.from(out);
}

function buildSearchHaystack(food: FoodItem): string {
  const parts = [
    food.name,
    food.brand ?? '',
    food.barcode ?? '',
    getCategoryLabel(food.category),
    food.aliases ? food.aliases.join(' ') : '',
  ];
  return parts.join(' ').toLowerCase();
}

export function searchFoodsLocal(
  foods: FoodItem[],
  rawQuery: string,
  recentFoodIds: string[] = [],
  limit = 90
): FoodItem[] {
  const q = rawQuery.trim().toLowerCase();
  const recentOrder = new Map<string, number>();
  recentFoodIds.forEach((id, i) => recentOrder.set(id, i));

  if (!q) {
    return [...foods]
      .sort((a, b) => {
        const ra = recentOrder.get(a.id) ?? 9999;
        const rb = recentOrder.get(b.id) ?? 9999;
        return ra - rb;
      })
      .slice(0, limit);
  }

  const numericOnly = /^\d{6,14}$/.test(q);
  const tokens = q.split(/\s+/).filter(Boolean);
  const expandedTokens = tokens.map(expandToken);

  const scored: Array<{ food: FoodItem; score: number }> = [];

  for (const food of foods) {
    if (numericOnly && food.barcode === q) {
      scored.push({ food, score: 1000 });
      continue;
    }

    const haystack = buildSearchHaystack(food);
    const nameLower = food.name.toLowerCase();
    const brandLower = (food.brand ?? '').toLowerCase();

    // Every query token (or one of its Hinglish/English synonyms) must match
    let matchedAll = true;
    let score = 0;

    for (let i = 0; i < expandedTokens.length; i++) {
      const variants = expandedTokens[i];
      const exactToken = tokens[i];
      let tokenMatched = false;

      if (haystack.includes(exactToken)) {
        tokenMatched = true;
        score += 18;
        if (nameLower.startsWith(exactToken)) score += 16;
        else if (nameLower.includes(exactToken)) score += 8;
        else if (brandLower.includes(exactToken)) score += 6;
      } else {
        for (const variant of variants) {
          if (haystack.includes(variant)) {
            tokenMatched = true;
            score += 10;
            if (nameLower.includes(variant)) score += 5;
            break;
          }
        }
      }

      if (!tokenMatched) {
        matchedAll = false;
        break;
      }
    }

    if (!matchedAll) continue;

    if (nameLower === q) score += 120;
    else if (nameLower.startsWith(q)) score += 45;
    else if (nameLower.includes(q)) score += 25;

    if (brandLower && brandLower.startsWith(q)) score += 20;
    if (food.isCustom || food.isOverridden) score += 6;
    const recIdx = recentOrder.get(food.id);
    if (recIdx !== undefined) score += Math.max(0, 12 - recIdx);

    scored.push({ food, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name))
    .slice(0, limit)
    .map((s) => s.food);
}
