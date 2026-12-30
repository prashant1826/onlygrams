import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  getSourcesStatus,
  lookupBarcodeAllSources,
  searchAllSources,
} from './server/foodSources.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB decoded

const VALID_CATEGORIES = new Set([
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

const VALID_DIETS = new Set(['veg', 'egg', 'non-veg']);

interface ScannedNutritionResult {
  name: string;
  brand?: string;
  category: string;
  diet: 'veg' | 'egg' | 'non-veg';
  servingLabel: string;
  servingGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
  notes?: string;
  sourceUnit?: 'per_100g' | 'per_serving_converted';
}

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiApiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (cachedGeminiClient && cachedGeminiApiKey === apiKey) {
    return cachedGeminiClient;
  }
  cachedGeminiApiKey = apiKey;
  cachedGeminiClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return cachedGeminiClient;
}

function clampNum(val: unknown, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(Math.min(n, max) * 10) / 10;
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

interface ParsedApiError {
  status: number;
  message: string;
}

function extractApiError(err: unknown): ParsedApiError {
  if (!err || typeof err !== 'object') {
    return { status: 0, message: String(err ?? 'Unknown error') };
  }
  const e = err as {
    status?: number;
    statusCode?: number;
    message?: string;
    name?: string;
    data$?: { error?: { code?: number; message?: string; status?: string } };
  };
  const status =
    Number(e.statusCode) ||
    Number(e.status) ||
    Number(e.data$?.error?.code) ||
    0;
  const message =
    cleanText(e.data$?.error?.message, 220) ||
    cleanText(e.message, 220) ||
    cleanText(e.name, 80) ||
    'Unknown error';
  return { status, message };
}

function isQuotaError(parsed: ParsedApiError): boolean {
  const m = parsed.message.toUpperCase();
  return parsed.status === 429 || m.includes('429') || m.includes('RESOURCE_EXHAUSTED') || m.includes('QUOTA');
}

function isAuthError(parsed: ParsedApiError): boolean {
  const m = parsed.message.toUpperCase();
  return (
    parsed.status === 401 ||
    parsed.status === 403 ||
    m.includes('403') ||
    m.includes('PERMISSION_DENIED') ||
    m.includes('API_KEY')
  );
}

const app = express();
app.disable('x-powered-by');

const ALLOWED_NATIVE_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'ionic://localhost',
]);

app.use('/api', (req: Request, res: Response, next) => {
  const origin = req.headers.origin;
  if (typeof origin === 'string' && ALLOWED_NATIVE_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post(
  '/api/scan-label',
  express.json({ limit: '10mb' }),
  async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Label scanning is unavailable because GEMINI_API_KEY is not configured. You can still enter macros manually.',
      });
      return;
    }

    const body = req.body as {
      imageBase64?: unknown;
      mimeType?: unknown;
      productHint?: unknown;
    };

    const mimeType = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error: 'Please upload a JPEG, PNG, or WebP photo of the nutrition label.',
      });
      return;
    }

    const rawBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    if (!rawBase64) {
      res.status(400).json({ error: 'No image data received. Please select a photo and try again.' });
      return;
    }

    // Strip optional data URL prefix if sent
    const base64Clean = rawBase64.includes(',') ? rawBase64.split(',').pop()?.trim() ?? '' : rawBase64;
    if (!/^[A-Za-z0-9+/=\s]+$/.test(base64Clean)) {
      res.status(400).json({ error: 'Invalid image encoding.' });
      return;
    }

    const decodedSize = Buffer.byteLength(base64Clean, 'base64');
    if (decodedSize === 0 || decodedSize > MAX_IMAGE_BYTES) {
      res.status(413).json({
        error: 'Image is too large. Please upload a photo smaller than 6 MB.',
      });
      return;
    }

    const productHint = cleanText(body?.productHint, 120);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are an accurate nutrition label OCR assistant specializing in Indian and global packaged food labels (FSSAI format). ' +
          'Read the nutrition facts table carefully. Always return ALL macro and micronutrient values NORMALIZED PER 100g (or 100ml for liquids). ' +
          'If the label only lists values per serving, divide by serving grams and multiply by 100, and set sourceUnit to "per_serving_converted". ' +
          'If a nutrient is not listed on the label, return 0 for it and note what was missing in "notes". ' +
          'Convert salt (g) to sodium (mg) if only salt is shown (sodium_mg ≈ salt_g * 400). ' +
          'If the image does not show readable nutrition facts, set name to "" and explain why in "notes". ' +
          'Keep values realistic and double-check that calories roughly match 4*protein + 4*carbs + 9*fat.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Clean,
          },
          {
            type: 'text',
            text: productHint
              ? `Extract nutrition facts per 100g from this label photo. Product hint from user: "${productHint}".`
              : 'Extract nutrition facts per 100g from this label photo.',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Product name if visible, or empty string if unreadable.' },
              brand: { type: 'string', description: 'Brand name if visible, else empty string.' },
              category: {
                type: 'string',
                description:
                  'One of: dal, bread, rice, tiffin, dairy, protein, sabzi, vegetable, fruit, snack, nut, sweet, oil, drink, packaged',
              },
              diet: {
                type: 'string',
                description: 'veg, egg, or non-veg based on label dot/ingredients.',
              },
              servingLabel: {
                type: 'string',
                description: 'Short label like "1 serve (30g)" or "1 pack (50g)".',
              },
              servingGrams: {
                type: 'number',
                description: 'Serving weight in grams or ml. Use 100 if unknown.',
              },
              calories: { type: 'number', description: 'Energy in kcal per 100g.' },
              protein: { type: 'number', description: 'Protein in g per 100g.' },
              carbs: { type: 'number', description: 'Total carbohydrates in g per 100g.' },
              fat: { type: 'number', description: 'Total fat in g per 100g.' },
              fiber: { type: 'number', description: 'Dietary fiber in g per 100g.' },
              sugar: { type: 'number', description: 'Total sugars in g per 100g.' },
              sodiumMg: { type: 'number', description: 'Sodium in mg per 100g.' },
              sourceUnit: {
                type: 'string',
                description: 'per_100g or per_serving_converted',
              },
              notes: {
                type: 'string',
                description: 'Short note about conversion, missing fields, or readability issues.',
              },
            },
            required: [
              'name',
              'calories',
              'protein',
              'carbs',
              'fat',
              'fiber',
              'sugar',
              'sodiumMg',
              'servingGrams',
              'servingLabel',
              'category',
              'diet',
              'sourceUnit',
              'notes',
            ],
          },
        },
        generation_config: {
          thinking_level: 'low',
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Could not extract text from the uploaded photo. Please try a clearer image or enter values manually.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const calories = clampNum(parsed.calories, 950);
      const protein = clampNum(parsed.protein, 100);
      const carbs = clampNum(parsed.carbs, 100);
      const fat = clampNum(parsed.fat, 100);

      if (calories === 0 && protein === 0 && carbs === 0 && fat === 0) {
        res.status(422).json({
          error:
            cleanText(parsed.notes, 220) ||
            'No readable nutrition table was detected. Try cropping closer to the Nutrition Facts panel.',
        });
        return;
      }

      const categoryRaw = cleanText(parsed.category, 32).toLowerCase();
      const dietRaw = cleanText(parsed.diet, 16).toLowerCase();
      const servingGramsRaw = clampNum(parsed.servingGrams, 2000);

      const result: ScannedNutritionResult = {
        name: cleanText(parsed.name, 90) || productHint || 'Scanned Product',
        brand: cleanText(parsed.brand, 60) || undefined,
        category: VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'packaged',
        diet: VALID_DIETS.has(dietRaw) ? (dietRaw as 'veg' | 'egg' | 'non-veg') : 'veg',
        servingLabel: cleanText(parsed.servingLabel, 40) || '1 serving',
        servingGrams: servingGramsRaw >= 1 ? Math.round(servingGramsRaw) : 100,
        calories,
        protein,
        carbs,
        fat,
        fiber: clampNum(parsed.fiber, 100),
        sugar: clampNum(parsed.sugar, 100),
        sodiumMg: Math.round(clampNum(parsed.sodiumMg, 20000)),
        sourceUnit:
          parsed.sourceUnit === 'per_serving_converted' ? 'per_serving_converted' : 'per_100g',
        notes: cleanText(parsed.notes, 240) || undefined,
      };

      res.json({ nutrition: result });
    } catch (err: unknown) {
      const parsed = extractApiError(err);
      if (isQuotaError(parsed)) {
        console.warn(`Label scan rate-limited (${parsed.status || 429}): ${parsed.message}`);
        res.status(429).json({
          error: 'Scanning quota reached temporarily. Please try again shortly or enter macros manually.',
        });
        return;
      }
      if (isAuthError(parsed)) {
        console.warn(`Label scan auth error (${parsed.status || 403}): ${parsed.message}`);
        res.status(403).json({
          error: 'Label scanning API key is invalid or unauthorized. Please check Settings > Secrets.',
        });
        return;
      }
      console.warn(`Label scan failed (${parsed.status || 502}): ${parsed.message}`);
      res.status(502).json({
        error: 'Unable to scan the nutrition label right now. Please try again or enter values manually.',
      });
    }
  }
);

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

app.post(
  '/api/search-product',
  express.json({ limit: '64kb' }),
  async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Online product search is unavailable because GEMINI_API_KEY is not configured. You can add products manually or scan a label photo.',
      });
      return;
    }

    const body = req.body as { query?: unknown };
    const query = cleanText(body?.query, 120);
    if (query.length < 2) {
      res.status(400).json({ error: 'Enter at least 2 characters to search online.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        tools: [{ type: 'google_search' }],
        system_instruction:
          'You are an accurate nutrition researcher specializing in Indian packaged products, grocery catalogs, and restaurant menus. ' +
          'Use Google Search to prioritize official brand FSSAI labels, GS1 India listings, BigBasket, Blinkit, Zepto, Amazon Fresh India, Swiggy, and Zomato menu nutrition pages. ' +
          'Return up to 4 matching product variants, ALWAYS normalized PER 100g (or 100ml for liquids). ' +
          'If a source only gives per-serving values, convert mathematically to per 100g (value / serving_g * 100). ' +
          'Verify that calories roughly match 4*protein + 4*carbs + 9*fat. ' +
          'Never invent products or numbers if none are found—return an empty items array instead.',
        input: `Find exact nutrition facts per 100g (or 100ml) for: "${query}". Check Indian grocery/delivery catalogs (BigBasket, Blinkit, Zepto, Amazon Fresh, Swiggy, Zomato) and official brand labels.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    brand: { type: 'string' },
                    category: {
                      type: 'string',
                      description:
                        'One of: dal, bread, rice, tiffin, dairy, protein, sabzi, vegetable, fruit, snack, nut, sweet, oil, drink, packaged',
                    },
                    diet: { type: 'string', description: 'veg, egg, or non-veg' },
                    state: { type: 'string', description: 'packaged, cooked, raw, or ready' },
                    servingLabel: { type: 'string', description: 'e.g. 1 pack, 1 scoop, 1 glass' },
                    servingGrams: { type: 'number' },
                    calories: { type: 'number' },
                    protein: { type: 'number' },
                    carbs: { type: 'number' },
                    fat: { type: 'number' },
                    fiber: { type: 'number' },
                    sugar: { type: 'number' },
                    sodiumMg: { type: 'number' },
                  },
                  required: [
                    'name',
                    'calories',
                    'protein',
                    'carbs',
                    'fat',
                    'fiber',
                    'sugar',
                    'sodiumMg',
                    'servingLabel',
                    'servingGrams',
                    'category',
                    'diet',
                    'state',
                  ],
                },
              },
              note: { type: 'string' },
            },
            required: ['items'],
          },
        },
        generation_config: { thinking_level: 'low' },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'No search results returned. Try a more specific product name.' });
        return;
      }

      const parsed = JSON.parse(rawText) as { items?: Array<Record<string, unknown>>; note?: unknown };
      const rawItems = Array.isArray(parsed.items) ? parsed.items.slice(0, 5) : [];

      const items = rawItems
        .map((it) => {
          const name = cleanText(it.name, 100);
          const calories = clampNum(it.calories, 950);
          if (!name || calories === 0) return null;
          const catRaw = cleanText(it.category, 32).toLowerCase();
          const dietRaw = cleanText(it.diet, 16).toLowerCase();
          const stateRaw = cleanText(it.state, 16).toLowerCase();
          const validStates = new Set(['raw', 'cooked', 'packaged', 'ready']);
          const servingGramsRaw = clampNum(it.servingGrams, 2000);

          return {
            name,
            brand: cleanText(it.brand, 60) || undefined,
            category: VALID_CATEGORIES.has(catRaw) ? catRaw : 'packaged',
            diet: VALID_DIETS.has(dietRaw) ? (dietRaw as 'veg' | 'egg' | 'non-veg') : 'veg',
            state: validStates.has(stateRaw) ? stateRaw : 'packaged',
            servingLabel: cleanText(it.servingLabel, 40) || '1 serving',
            servingGrams: servingGramsRaw >= 1 ? Math.round(servingGramsRaw) : 100,
            calories,
            protein: clampNum(it.protein, 100),
            carbs: clampNum(it.carbs, 100),
            fat: clampNum(it.fat, 100),
            fiber: clampNum(it.fiber, 100),
            sugar: clampNum(it.sugar, 100),
            sodiumMg: Math.round(clampNum(it.sodiumMg, 20000)),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      // Extract grounded web citations safely
      const sourceMap = new Map<string, { url: string; title: string }>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && isSafeHttpUrl(ann.url)) {
                  if (!sourceMap.has(ann.url)) {
                    sourceMap.set(ann.url, {
                      url: ann.url,
                      title: cleanText(ann.title, 80) || new URL(ann.url).hostname,
                    });
                  }
                }
              }
            }
          }
        }
      }

      res.json({
        items,
        note: cleanText(parsed.note, 220) || undefined,
        sources: Array.from(sourceMap.values()).slice(0, 5),
      });
    } catch (err: unknown) {
      const parsed = extractApiError(err);
      if (isQuotaError(parsed)) {
        console.warn(`Product web search rate-limited (${parsed.status || 429}): ${parsed.message}`);
        res.status(429).json({
          error: 'Online search quota reached temporarily. Please try again shortly.',
        });
        return;
      }
      if (isAuthError(parsed)) {
        console.warn(`Product web search auth error (${parsed.status || 403}): ${parsed.message}`);
        res.status(403).json({
          error: 'API key is invalid or unauthorized. Please check Settings > Secrets.',
        });
        return;
      }
      console.warn(`Product web search failed (${parsed.status || 502}): ${parsed.message}`);
      res.status(502).json({
        error: 'Unable to search online right now. Try again or add the product manually.',
      });
    }
  }
);

const PARSE_MEAL_CACHE_TTL_MS = 30 * 60 * 1000;
const parseMealCache = new Map<
  string,
  { expiresAt: number; payload: { mealType?: string; items: Array<Record<string, unknown>> } }
>();

function getParseMealCache(key: string) {
  const hit = parseMealCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    parseMealCache.delete(key);
    return null;
  }
  return hit.payload;
}

function setParseMealCache(
  key: string,
  payload: { mealType?: string; items: Array<Record<string, unknown>> }
): void {
  if (parseMealCache.size >= 200) {
    const oldestKey = parseMealCache.keys().next().value;
    if (oldestKey) parseMealCache.delete(oldestKey);
  }
  parseMealCache.set(key, { expiresAt: Date.now() + PARSE_MEAL_CACHE_TTL_MS, payload });
}

app.post(
  '/api/parse-meal',
  express.json({ limit: '32kb' }),
  async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Meal parsing is unavailable because GEMINI_API_KEY is not configured. You can search and log foods manually.',
      });
      return;
    }

    const body = req.body as { text?: unknown };
    const text = cleanText(body?.text, 500);
    if (text.length < 3) {
      res.status(400).json({ error: 'Describe at least one food item to parse.' });
      return;
    }

    const cacheKey = text.toLowerCase().replace(/\s+/g, ' ');
    const cached = getParseMealCache(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction:
          'Parse Indian/global meals into items with served grams (1 roti=35g, 1 bowl dal=200g, 1 katori sabzi=150g, 1 idli=45g, 1 egg=50g, 1 cup chai=150g) and macros per 100g/100ml. Infer mealType (breakfast|lunch|dinner|snacks) only if mentioned.',
        input: text,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              mealType: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    grams: { type: 'number' },
                    diet: { type: 'string' },
                    calories: { type: 'number' },
                    protein: { type: 'number' },
                    carbs: { type: 'number' },
                    fat: { type: 'number' },
                    fiber: { type: 'number' },
                    sugar: { type: 'number' },
                    sodiumMg: { type: 'number' },
                  },
                  required: [
                    'name',
                    'grams',
                    'diet',
                    'calories',
                    'protein',
                    'carbs',
                    'fat',
                    'fiber',
                    'sugar',
                    'sodiumMg',
                  ],
                },
              },
            },
            required: ['items'],
          },
        },
        generation_config: { thinking_level: 'minimal' },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Could not parse that meal. Try listing items separated by commas.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        mealType?: unknown;
        items?: Array<Record<string, unknown>>;
      };
      const mealTypeRaw = cleanText(parsed.mealType, 16).toLowerCase();
      const validMeals = new Set(['breakfast', 'lunch', 'dinner', 'snacks']);
      const rawItems = Array.isArray(parsed.items) ? parsed.items.slice(0, 12) : [];

      const items = rawItems
        .map((it) => {
          const name = cleanText(it.name, 90);
          if (!name) return null;
          const dietRaw = cleanText(it.diet, 16).toLowerCase();
          return {
            name,
            grams: Math.max(5, Math.min(3000, Math.round(clampNum(it.grams, 3000) || 100))),
            diet: VALID_DIETS.has(dietRaw) ? (dietRaw as 'veg' | 'egg' | 'non-veg') : 'veg',
            calories: clampNum(it.calories, 950),
            protein: clampNum(it.protein, 100),
            carbs: clampNum(it.carbs, 100),
            fat: clampNum(it.fat, 100),
            fiber: clampNum(it.fiber, 100),
            sugar: clampNum(it.sugar, 100),
            sodiumMg: Math.round(clampNum(it.sodiumMg, 20000)),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const payload = {
        mealType: validMeals.has(mealTypeRaw) ? mealTypeRaw : undefined,
        items,
      };
      if (items.length > 0) {
        setParseMealCache(cacheKey, payload);
      }
      res.json(payload);
    } catch (err: unknown) {
      const parsed = extractApiError(err);
      if (isQuotaError(parsed)) {
        res.status(429).json({
          error: 'Quick-log quota reached temporarily. Please try again shortly.',
        });
        return;
      }
      if (isAuthError(parsed)) {
        res.status(403).json({
          error: 'API key is invalid or unauthorized. Please check Settings > Secrets.',
        });
        return;
      }
      console.warn(`Meal parse failed (${parsed.status || 502}): ${parsed.message}`);
      res.status(502).json({
        error: 'Unable to parse your meal right now. Try searching foods manually.',
      });
    }
  }
);

const OFF_USER_AGENT = 'OnlyGramsNutritionTracker - Web - Version 1.0 - https://openfoodfacts.org';
const OFF_TIMEOUT_MS = 8500;
const OFF_CACHE_TTL_MS = 10 * 60 * 1000;
const offCache = new Map<string, { expiresAt: number; payload: unknown }>();

function getOffCache<T>(key: string): T | null {
  const hit = offCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    offCache.delete(key);
    return null;
  }
  return hit.payload as T;
}

function setOffCache(key: string, payload: unknown): void {
  if (offCache.size > 250) {
    const oldestKey = offCache.keys().next().value;
    if (oldestKey) offCache.delete(oldestKey);
  }
  offCache.set(key, { expiresAt: Date.now() + OFF_CACHE_TTL_MS, payload });
}

interface OffNormalizedProduct {
  barcode: string;
  name: string;
  brand?: string;
  category: string;
  diet: 'veg' | 'egg' | 'non-veg';
  state: 'packaged';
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
  sourceUrl: string;
}

function inferOffCategory(tags: unknown): string {
  const joined = Array.isArray(tags) ? tags.join(' ').toLowerCase() : '';
  if (/(milk|yogurt|curd|cheese|butter|paneer|dairy|ghee|lassi)/.test(joined)) return 'dairy';
  if (/(beverage|drink|juice|soda|tea|coffee|water)/.test(joined)) return 'drink';
  if (/(sweet|chocolate|candy|dessert|mithai|cake|ice-cream|cookie|biscuit)/.test(joined)) return 'sweet';
  if (/(nut|seed|almond|cashew|peanut|walnut)/.test(joined)) return 'nut';
  if (/(oil|fat|dressing|mayo)/.test(joined)) return 'oil';
  if (/(chip|crisp|namkeen|bhujia|snack|cracker|popcorn|puff)/.test(joined)) return 'snack';
  if (/(oat|cereal|muesli|breakfast|granola|pasta|noodle)/.test(joined)) return 'tiffin';
  if (/(bread|roti|bun|bakery|tortilla)/.test(joined)) return 'bread';
  if (/(rice|grain|flour|atta)/.test(joined)) return 'rice';
  if (/(lentil|dal|bean|legume|pulses|chickpea)/.test(joined)) return 'dal';
  if (/(protein|whey|supplement)/.test(joined)) return 'protein';
  return 'packaged';
}

function inferOffDiet(analysisTags: unknown, name: string): 'veg' | 'egg' | 'non-veg' {
  const joined = Array.isArray(analysisTags) ? analysisTags.join(' ').toLowerCase() : '';
  const n = name.toLowerCase();
  if (joined.includes('en:non-vegetarian') || /(chicken|mutton|fish|prawn|beef|pork|meat|tuna|salmon)/.test(n)) {
    return 'non-veg';
  }
  if (/(^|\s)(egg|eggs|omelette|mayo)(\s|$)/.test(n)) {
    return 'egg';
  }
  return 'veg';
}

function numOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseServingGrams(servingSizeRaw: unknown, servingQtyRaw: unknown): { label: string; grams: number } {
  const qty = numOrNull(servingQtyRaw);
  const labelRaw = cleanText(servingSizeRaw, 40);
  if (qty && qty >= 1 && qty <= 2000) {
    return { label: labelRaw || `1 serve (${Math.round(qty)}g)`, grams: Math.round(qty) };
  }
  if (labelRaw) {
    const match = labelRaw.match(/(\d+(?:\.\d+)?)\s*(g|ml)\b/i);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 2000) {
        return { label: labelRaw, grams: Math.round(parsed) };
      }
    }
    return { label: labelRaw, grams: 100 };
  }
  return { label: '1 serving', grams: 100 };
}

function normalizeOffProduct(raw: Record<string, unknown>): OffNormalizedProduct | null {
  const barcode = cleanText(raw.code, 20).replace(/\D/g, '');
  const name =
    cleanText(raw.product_name_en, 100) ||
    cleanText(raw.product_name, 100) ||
    cleanText(raw.generic_name_en, 100);
  if (!barcode || !name) return null;

  const nut = (raw.nutriments && typeof raw.nutriments === 'object'
    ? (raw.nutriments as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const serving = parseServingGrams(raw.serving_size, raw.serving_quantity);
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
  const sod100g = readPer100('sodium', 25);
  if (sod100g !== null) {
    sodiumMg = Math.round(clampNum(sod100g * 1000, 20000));
  } else {
    const salt100g = readPer100('salt', 60);
    if (salt100g !== null) {
      sodiumMg = Math.round(clampNum(salt100g * 400, 20000));
    }
  }

  if (kcal === null && (protein > 0 || carbs > 0 || fat > 0)) {
    kcal = clampNum(protein * 4 + carbs * 4 + fat * 9, 950);
  }
  if (kcal === null || (kcal === 0 && protein === 0 && carbs === 0 && fat === 0)) {
    return null;
  }

  const imgCandidate = cleanText(raw.image_front_small_url, 300) || cleanText(raw.image_small_url, 300);
  const imageUrl = imgCandidate && isSafeHttpUrl(imgCandidate) ? imgCandidate : undefined;

  return {
    barcode,
    name,
    brand: cleanText(raw.brands, 60).split(',')[0]?.trim() || undefined,
    category: inferOffCategory(raw.categories_tags),
    diet: inferOffDiet(raw.ingredients_analysis_tags, name),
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
    imageUrl,
    sourceUrl: `https://in.openfoodfacts.org/product/${encodeURIComponent(barcode)}`,
  };
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs = OFF_TIMEOUT_MS
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: {
        'User-Agent': OFF_USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/off/barcode/:code', async (req: Request, res: Response) => {
  const rawCode = typeof req.params.code === 'string' ? req.params.code.trim() : '';
  if (!/^\d{8,14}$/.test(rawCode)) {
    res.status(400).json({ error: 'Barcode must be 8 to 14 digits.' });
    return;
  }

  const cacheKey = `barcode:${rawCode}`;
  const cached = getOffCache<{ product: OffNormalizedProduct | null; found: boolean; rawName?: string }>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  const fields = [
    'code',
    'product_name',
    'product_name_en',
    'generic_name_en',
    'brands',
    'serving_size',
    'serving_quantity',
    'categories_tags',
    'ingredients_analysis_tags',
    'image_front_small_url',
    'image_small_url',
    'nutriments',
  ].join(',');

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(rawCode)}.json?fields=${fields}`;
    const response = await fetchJsonWithTimeout(url);
    if (response.status === 404) {
      const miss = { found: false, product: null };
      setOffCache(cacheKey, miss);
      res.status(404).json({ error: 'Product not found in Open Food Facts. You can add it with label photo OCR.', barcode: rawCode });
      return;
    }
    if (!response.ok) {
      res.status(502).json({ error: 'Open Food Facts is temporarily unavailable. Try again or add the label manually.' });
      return;
    }

    const data = (await response.json()) as { status?: number; product?: Record<string, unknown> };
    if (data.status !== 1 || !data.product) {
      const miss = { found: false, product: null };
      setOffCache(cacheKey, miss);
      res.status(404).json({ error: 'Barcode not found in Open Food Facts India. Add it manually with label photo OCR.', barcode: rawCode });
      return;
    }

    const normalized = normalizeOffProduct({ ...data.product, code: rawCode });
    if (!normalized) {
      const partialName = cleanText(data.product.product_name, 100) || undefined;
      res.status(422).json({
        error: partialName
          ? `Found "${partialName}", but its nutrition facts are missing on Open Food Facts. Snap its label to add it.`
          : 'This barcode is listed without nutrition facts. Snap its label to add it.',
        barcode: rawCode,
        partialName,
      });
      return;
    }

    const payload = { found: true, product: normalized };
    setOffCache(cacheKey, payload);
    res.json(payload);
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    console.warn(`OFF barcode lookup failed: ${isAbort ? 'timeout' : extractApiError(err).message}`);
    res.status(isAbort ? 504 : 502).json({
      error: isAbort
        ? 'Open Food Facts lookup timed out. Check your connection or scan the label photo instead.'
        : 'Unable to reach Open Food Facts right now. Try manual entry or label photo OCR.',
    });
  }
});

app.get('/api/off/search', async (req: Request, res: Response) => {
  const q = cleanText(req.query.q, 80);
  if (q.length < 2) {
    res.status(400).json({ error: 'Enter at least 2 characters to search Open Food Facts.' });
    return;
  }
  const pageRaw = Number(req.query.page ?? 1);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 && pageRaw <= 5 ? pageRaw : 1;

  const cacheKey = `search:${q.toLowerCase()}:${page}`;
  const cached = getOffCache<{ items: OffNormalizedProduct[]; page: number; hasMore: boolean }>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  const fields = [
    'code',
    'product_name',
    'product_name_en',
    'brands',
    'serving_size',
    'serving_quantity',
    'categories_tags',
    'ingredients_analysis_tags',
    'image_front_small_url',
    'image_small_url',
    'nutriments',
  ].join(',');

  try {
    const searchUrl =
      `https://in.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}` +
      `&search_simple=1&action=process&json=1&page=${page}&page_size=18&fields=${fields}`;
    const response = await fetchJsonWithTimeout(searchUrl);

    if (!response.ok) {
      res.status(502).json({ error: 'Open Food Facts India search is temporarily unavailable.' });
      return;
    }

    const data = (await response.json()) as { products?: Array<Record<string, unknown>>; count?: number };
    const rawList = Array.isArray(data.products) ? data.products : [];
    const seen = new Set<string>();
    const items: OffNormalizedProduct[] = [];
    for (const rawItem of rawList) {
      const normalized = normalizeOffProduct(rawItem);
      if (!normalized || seen.has(normalized.barcode)) continue;
      seen.add(normalized.barcode);
      items.push(normalized);
      if (items.length >= 12) break;
    }

    const totalCount = typeof data.count === 'number' ? data.count : rawList.length;
    const payload = {
      items,
      page,
      hasMore: page < 5 && page * 18 < totalCount && rawList.length >= 12,
    };
    setOffCache(cacheKey, payload);
    res.json(payload);
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    console.warn(`OFF search failed: ${isAbort ? 'timeout' : extractApiError(err).message}`);
    res.status(isAbort ? 504 : 502).json({
      error: isAbort
        ? 'Open Food Facts search timed out. Try a shorter brand/product name or use Web Search.'
        : 'Unable to reach Open Food Facts India right now.',
    });
  }
});

app.get('/api/sources', (_req: Request, res: Response) => {
  res.json({ sources: getSourcesStatus() });
});

app.get('/api/foods/search', async (req: Request, res: Response) => {
  const q = cleanText(req.query.q, 80);
  if (q.length < 2) {
    res.status(400).json({ error: 'Enter at least 2 characters to search databases.' });
    return;
  }
  const pageRaw = Number(req.query.page ?? 1);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 && pageRaw <= 5 ? pageRaw : 1;

  try {
    const result = await searchAllSources(q, page);
    res.json(result);
  } catch (err: unknown) {
    console.warn(`Unified search failed: ${extractApiError(err).message}`);
    res.status(502).json({
      error: 'Unable to query external nutrition databases right now.',
    });
  }
});

app.get('/api/foods/barcode/:code', async (req: Request, res: Response) => {
  const rawCode = typeof req.params.code === 'string' ? req.params.code.trim() : '';
  if (!/^\d{8,14}$/.test(rawCode)) {
    res.status(400).json({ error: 'Barcode must be 8 to 14 digits.' });
    return;
  }

  try {
    const result = await lookupBarcodeAllSources(rawCode);
    if (!result.product) {
      res.status(404).json({
        error: 'Barcode not found across connected databases. Add it manually with label photo OCR.',
        barcode: rawCode,
        queriedSources: result.queriedSources,
      });
      return;
    }
    res.json({
      found: true,
      product: result.product,
      queriedSources: result.queriedSources,
      failedSources: result.failedSources,
    });
  } catch (err: unknown) {
    console.warn(`Unified barcode lookup failed: ${extractApiError(err).message}`);
    res.status(502).json({
      error: 'Unable to look up barcode right now. Try manual entry or label photo OCR.',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Replace /@vite/client transport with a no-op when HMR is disabled so no WebSocket or SendBeforeConnectError fires
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed) return next();
        const patched = transformed.code.replace(
          /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
          'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
        );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OnlyGrams server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
