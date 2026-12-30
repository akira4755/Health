import { GoogleGenAI, Type } from '@google/genai';
import {
  CoachIntent,
  CoachProcessResponse,
  DailyNutritionLog,
  LoggedMeal,
  MacroTotals,
  MicroTotals,
  UserProfile,
} from '../types/gym.ts';

const GEMINI_KEY_STORAGE = 'gym_gemini_api_key_v1';
const COACH_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'];

export interface ClientCoachRequest {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  date: string;
  profile?: UserProfile;
  todayLog?: DailyNutritionLog;
  todayWorkoutSummary?: string;
  recentMessages?: { role: 'user' | 'assistant'; text: string }[];
}

export function loadGeminiApiKey(): string {
  try {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}

function round1(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 10) / 10;
}

function roundInt(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

function sanitizeMacros(raw: Record<string, unknown> | undefined): MacroTotals {
  return {
    calories_kcal: roundInt(raw?.calories_kcal),
    protein_g: round1(raw?.protein_g),
    carbs_g: round1(raw?.carbs_g),
    fat_g: round1(raw?.fat_g),
    saturated_fat_g: round1(raw?.saturated_fat_g),
    fiber_g: round1(raw?.fiber_g),
    sugar_g: round1(raw?.sugar_g),
  };
}

function sanitizeMicros(raw: Record<string, unknown> | undefined): MicroTotals {
  return {
    sodium_mg: roundInt(raw?.sodium_mg),
    potassium_mg: roundInt(raw?.potassium_mg),
    calcium_mg: roundInt(raw?.calcium_mg),
    iron_mg: round1(raw?.iron_mg),
    magnesium_mg: roundInt(raw?.magnesium_mg),
    zinc_mg: round1(raw?.zinc_mg),
    vitamin_d_iu: roundInt(raw?.vitamin_d_iu),
    vitamin_b12_mcg: round1(raw?.vitamin_b12_mcg),
    vitamin_c_mg: roundInt(raw?.vitamin_c_mg),
    folate_mcg: roundInt(raw?.folate_mcg),
    omega3_g: round1(raw?.omega3_g),
  };
}

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Request failed');
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini free-tier rate limit hit. Wait 30–60 seconds and try again.';
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return 'Gemini is temporarily busy. Please tap send again in a few seconds.';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('401') || raw.includes('403')) {
    return 'Invalid Gemini API key. Check your key in Menu (⋮) → AI & Alerts.';
  }
  return raw.length > 220 ? `${raw.slice(0, 220)}...` : raw;
}

/**
 * Single-call structured Gemini processor (Free-Tier friendly: 1 API call per turn, no paid Search Grounding).
 */
export async function processCoachTurnClient(
  payload: ClientCoachRequest
): Promise<CoachProcessResponse> {
  const apiKey = loadGeminiApiKey();

  if (!apiKey) {
    try {
      const res = await fetch('/api/coach/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as CoachProcessResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Server error (${res.status})`);
      }
      return data;
    } catch {
      throw new Error('Add your Gemini API key in Menu (⋮) → AI & Alerts to log meals.');
    }
  }

  const text = (payload.text || '').trim();
  if (!text && !payload.imageBase64) {
    throw new Error('Enter a meal or message.');
  }

  const ai = new GoogleGenAI({ apiKey });

  const profileJson = JSON.stringify(payload.profile || {}, null, 0);
  const todaySummary = payload.todayLog
    ? JSON.stringify({
        date: payload.todayLog.date,
        totals: payload.todayLog.totals.macros,
        meals: payload.todayLog.meals.map((m) => ({
          name: m.name,
          kcal: m.macros.calories_kcal,
          p: m.macros.protein_g,
        })),
      })
    : '{}';

  const recentContext = (payload.recentMessages || [])
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'User' : 'Coach'}: ${m.text}`)
    .join('\n');

  const systemInstruction = `You are a supportive, sharp, motivating health, nutrition, and fitness coach using IFCT (Indian Food Composition Tables) and USDA nutrition knowledge.
Classify the user's input into one of three intents:
1. "meal_log": User described food/drink they ate (including any supplements like Vit C/D3) or shared a meal photo. You MUST calculate realistic, non-zero calories, protein, carbs, fat, saturated_fat, fiber, sugar, AND all 11 micronutrients (vitamins & minerals) for EVERY item (respecting any explicit labels like "50% protein soya puffs" = 25g protein per 50g, or "vitC tablet" = ~500mg vitamin_c_mg). Populate:
   - meal_name (short 2-5 word title)
   - items (every food/supplement item with portion and its own calories_kcal, protein_g, carbs_g, fat_g)
   - macros (the EXACT total sum across all items — NEVER leave calories_kcal/protein_g/carbs_g/fat_g as 0 for real food or milk!)
   - micros (realistic rough totals for ALL 11 fields: sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, vitamin_d_iu, vitamin_b12_mcg, vitamin_c_mg, folate_mcg, omega3_g)
   - micro_highlights (2-3 short practical callouts under 10 words each, prioritizing the user's lab flags: LDL 184, ApoB 137, TG 257, saturated fat, fiber, omega-3, Vit D)
   - coach_comment (1-2 warm, genuinely encouraging & motivating sentences right away — celebrate protein/fiber/omega-3/consistency wins, or give a friendly zero-guilt tip for indulgences like ice cream/sweets).
   Do not ask clarifying questions.
2. "note_or_symptom": User is logging sleep, mood, soreness, cravings, meds, or daily reflection. Populate note_summary (1 sentence), optional profile_observation, and a warm, practical 2-3 sentence reply.
3. "coach_question": User is asking a question or requesting advice. Populate reply (2-5 direct, encouraging sentences or crisp bullets). Treat calorie numbers as loose directional guides; the user's true goal is lean strength, flexibility, and long-term health.

User Profile: ${profileJson}
Today's Nutrition: ${todaySummary}
${payload.todayWorkoutSummary ? `Today's Workout: ${payload.todayWorkoutSummary}` : ''}`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (payload.imageBase64 && payload.imageMimeType) {
    parts.push({
      inlineData: {
        mimeType: payload.imageMimeType,
        data: payload.imageBase64,
      },
    });
  }
  parts.push({
    text: `${recentContext ? `Recent context:\n${recentContext}\n\n` : ''}User input: ${
      text || 'Identify every food item in this meal photo and calculate macros and micros.'
    }`,
  });

  const config = {
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        intent: {
          type: Type.STRING,
          enum: ['meal_log', 'note_or_symptom', 'coach_question'],
        },
        meal_name: { type: Type.STRING },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              portion: { type: Type.STRING },
              macros: {
                type: Type.OBJECT,
                properties: {
                  calories_kcal: { type: Type.NUMBER },
                  protein_g: { type: Type.NUMBER },
                  carbs_g: { type: Type.NUMBER },
                  fat_g: { type: Type.NUMBER },
                },
                required: ['calories_kcal', 'protein_g', 'carbs_g', 'fat_g'],
              },
            },
            required: ['name', 'portion', 'macros'],
          },
        },
        macros: {
          type: Type.OBJECT,
          properties: {
            calories_kcal: { type: Type.NUMBER },
            protein_g: { type: Type.NUMBER },
            carbs_g: { type: Type.NUMBER },
            fat_g: { type: Type.NUMBER },
            saturated_fat_g: { type: Type.NUMBER },
            fiber_g: { type: Type.NUMBER },
            sugar_g: { type: Type.NUMBER },
          },
          required: ['calories_kcal', 'protein_g', 'carbs_g', 'fat_g', 'saturated_fat_g', 'fiber_g', 'sugar_g'],
        },
        micros: {
          type: Type.OBJECT,
          properties: {
            sodium_mg: { type: Type.NUMBER },
            potassium_mg: { type: Type.NUMBER },
            calcium_mg: { type: Type.NUMBER },
            iron_mg: { type: Type.NUMBER },
            magnesium_mg: { type: Type.NUMBER },
            zinc_mg: { type: Type.NUMBER },
            vitamin_d_iu: { type: Type.NUMBER },
            vitamin_b12_mcg: { type: Type.NUMBER },
            vitamin_c_mg: { type: Type.NUMBER },
            folate_mcg: { type: Type.NUMBER },
            omega3_g: { type: Type.NUMBER },
          },
          required: [
            'sodium_mg',
            'potassium_mg',
            'calcium_mg',
            'iron_mg',
            'magnesium_mg',
            'zinc_mg',
            'vitamin_d_iu',
            'vitamin_b12_mcg',
            'vitamin_c_mg',
            'folate_mcg',
            'omega3_g',
          ],
        },
        micro_highlights: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        coach_comment: { type: Type.STRING },
        note_summary: { type: Type.STRING },
        profile_observation: { type: Type.STRING },
        reply: { type: Type.STRING },
      },
      required: ['intent'],
    },
  };

  let rawText = '';
  let lastErr: unknown;

  for (const model of COACH_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config,
      });
      rawText = (response.text || '').trim();
      if (rawText) break;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Try next fallback model on 404, 429, 500, or 503 UNAVAILABLE
      if (
        msg.includes('404') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('500')
      ) {
        continue;
      }
      throw new Error(formatFriendlyError(err));
    }
  }

  if (!rawText) {
    throw new Error(formatFriendlyError(lastErr || new Error('Empty response from Gemini.')));
  }

  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  const intent = (parsed.intent as CoachIntent) || 'coach_question';

  if (intent === 'meal_log') {
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const normalizedItems = rawItems.map((it: Record<string, unknown>) => {
      const im = it.macros as Record<string, unknown> | undefined;
      return {
        name: String(it.name || ''),
        portion: String(it.portion || ''),
        macros: im
          ? {
              calories_kcal: roundInt(im.calories_kcal),
              protein_g: round1(im.protein_g),
              carbs_g: round1(im.carbs_g),
              fat_g: round1(im.fat_g),
            }
          : undefined,
      };
    });

    const macros = sanitizeMacros(parsed.macros as Record<string, unknown> | undefined);

    // Defensive fallback: if top-level macros came back 0, sum from items
    if (macros.calories_kcal === 0 && normalizedItems.length > 0) {
      let kcal = 0;
      let p = 0;
      let c = 0;
      let f = 0;
      for (const item of normalizedItems) {
        kcal += item.macros?.calories_kcal || 0;
        p += item.macros?.protein_g || 0;
        c += item.macros?.carbs_g || 0;
        f += item.macros?.fat_g || 0;
      }
      if (kcal > 0 || p > 0 || c > 0 || f > 0) {
        macros.calories_kcal = roundInt(kcal);
        macros.protein_g = round1(p);
        macros.carbs_g = round1(c);
        macros.fat_g = round1(f);
      }
    }

    const meal: LoggedMeal = {
      id: `meal_${Date.now()}`,
      timestamp: new Date().toISOString(),
      name: String(parsed.meal_name || 'Logged Meal'),
      items: normalizedItems,
      macros,
      micros: sanitizeMicros(parsed.micros as Record<string, unknown> | undefined),
      micro_highlights: Array.isArray(parsed.micro_highlights)
        ? parsed.micro_highlights.map(String).slice(0, 3)
        : [],
    };

    const comment = String(parsed.coach_comment || parsed.reply || '').trim();
    return { intent: 'meal_log', meal, reply: comment || undefined };
  }

  return {
    intent,
    reply: String(parsed.reply || 'Logged.'),
    note: intent === 'note_or_symptom' ? String(parsed.note_summary || text) : undefined,
    profileObservation: parsed.profile_observation ? String(parsed.profile_observation) : undefined,
  };
}
