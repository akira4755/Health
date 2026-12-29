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
const COACH_MODEL = 'gemini-3.5-flash-lite';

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

interface IdentifyResult {
  intent: CoachIntent;
  meal_name?: string;
  items?: { name: string; portion: string }[];
  note_summary?: string;
  profile_observation?: string;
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

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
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

async function identifyInput(
  ai: GoogleGenAI,
  text: string,
  imageBase64?: string,
  imageMimeType?: string
): Promise<IdentifyResult> {
  const systemInstruction = `Classify the user's message into one of three intents:
1. "meal_log": User described food/drink they ate or shared a meal photo.
2. "note_or_symptom": User is logging sleep, mood, soreness, cravings, meds, digestion, or daily reflection.
3. "coach_question": User is asking a question, requesting advice, meal ideas, workout adjustments, or checking progress.

Rules for "meal_log":
- Identify every distinct food item mentioned or visible.
- Estimate realistic Indian / home-cooked portion sizes with approximate weight or volume.
- Do not ask clarifying questions; commit to the most reasonable estimate.
- Provide a short, clean meal_name (2-5 words).

Rules for "note_or_symptom":
- Provide a concise 1-sentence note_summary and an optional profile_observation if it reflects a recurring preference or constraint.`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (imageBase64 && imageMimeType) {
    parts.push({
      inlineData: {
        mimeType: imageMimeType,
        data: imageBase64,
      },
    });
  }

  parts.push({
    text: text
      ? `User input: ${text}`
      : 'Identify every distinct food item in this meal photo and estimate realistic portions.',
  });

  const response = await ai.models.generateContent({
    model: COACH_MODEL,
    contents: { parts },
    config: {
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
              },
              required: ['name', 'portion'],
            },
          },
          note_summary: { type: Type.STRING },
          profile_observation: { type: Type.STRING },
        },
        required: ['intent'],
      },
    },
  });

  const raw = response.text?.trim();
  if (!raw) throw new Error('Empty response from Gemini.');
  return JSON.parse(raw) as IdentifyResult;
}

async function lookupNutrition(
  ai: GoogleGenAI,
  identified: IdentifyResult,
  profile?: UserProfile
): Promise<LoggedMeal> {
  const items =
    identified.items && identified.items.length > 0
      ? identified.items
      : [{ name: identified.meal_name || 'Logged Meal', portion: '1 serving' }];

  const flaggedMarkers = profile?.baseline_labs?.flagged_markers || [];
  const flaggedText =
    flaggedMarkers.length > 0
      ? `User's health flags: ${flaggedMarkers.join(', ')}. Prioritize mentioning saturated fat, fiber, or flagged nutrients in micro_highlights when relevant.`
      : 'Highlight the 2-3 most notable micronutrients provided or notably high/low.';

  const itemsListStr = items.map((it, i) => `${i + 1}. ${it.name} — ${it.portion}`).join('\n');

  const prompt = `Use Google Search (prioritizing IFCT Indian Food Composition Tables 2017 and USDA FoodData Central) to calculate accurate total macros and micronutrients for this meal:

Meal Name: ${identified.meal_name || 'Logged Meal'}
Items & Portions:
${itemsListStr}

${flaggedText}

Return ONLY a single valid JSON object matching this exact structure:
{
  "meal_name": "string",
  "items": [
    {
      "name": "string",
      "portion": "string",
      "macros": { "calories_kcal": number, "protein_g": number, "carbs_g": number, "fat_g": number }
    }
  ],
  "macros": {
    "calories_kcal": number,
    "protein_g": number,
    "carbs_g": number,
    "fat_g": number,
    "saturated_fat_g": number,
    "fiber_g": number,
    "sugar_g": number
  },
  "micros": {
    "sodium_mg": number,
    "potassium_mg": number,
    "calcium_mg": number,
    "iron_mg": number,
    "magnesium_mg": number,
    "zinc_mg": number,
    "vitamin_d_iu": number,
    "vitamin_b12_mcg": number,
    "vitamin_c_mg": number,
    "folate_mcg": number,
    "omega3_g": number
  },
  "micro_highlights": ["short highlight 1", "short highlight 2", "short highlight 3"]
}

Every numeric field must be a plain number (0 if negligible). Keep each micro_highlight under 10 words.`;

  const groundedResponse = await ai.models.generateContent({
    model: COACH_MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a clinical nutritionist using IFCT and USDA FoodData Central via Google Search. Output strictly valid JSON with realistic macro and micronutrient totals.',
      tools: [{ googleSearch: {} }],
    },
  });

  const groundedText = groundedResponse.text || '';
  const chunks = groundedResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources: { title: string; uri: string }[] = [];
  const seenUris = new Set<string>();

  for (const ch of chunks as Array<{ web?: { uri?: string; title?: string } }>) {
    const uri = ch?.web?.uri;
    const title = ch?.web?.title;
    if (uri && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({ title: String(title || 'Reference'), uri });
      if (sources.length >= 3) break;
    }
  }

  let parsed = extractJsonObject(groundedText);

  if (!parsed) {
    const formatResponse = await ai.models.generateContent({
      model: COACH_MODEL,
      contents: `Convert this nutrition analysis into strict JSON matching the schema. Preserve all numbers.\n\n${groundedText}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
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
                  },
                },
                required: ['name', 'portion'],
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
              required: ['calories_kcal', 'protein_g', 'carbs_g', 'fat_g'],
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
            },
            micro_highlights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['macros', 'micros'],
        },
      },
    });
    parsed = extractJsonObject(formatResponse.text || '');
  }

  if (!parsed) {
    throw new Error('Could not parse nutrition data.');
  }

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const normalizedItems =
    rawItems.length > 0
      ? rawItems.map((it: Record<string, unknown>) => {
          const itemMacros = it.macros as Record<string, unknown> | undefined;
          return {
            name: String(it.name || ''),
            portion: String(it.portion || ''),
            macros: itemMacros
              ? {
                  calories_kcal: roundInt(itemMacros.calories_kcal),
                  protein_g: round1(itemMacros.protein_g),
                  carbs_g: round1(itemMacros.carbs_g),
                  fat_g: round1(itemMacros.fat_g),
                }
              : undefined,
          };
        })
      : items;

  return {
    id: `meal_${Date.now()}`,
    timestamp: new Date().toISOString(),
    name: String(parsed.meal_name || identified.meal_name || 'Logged Meal'),
    items: normalizedItems,
    macros: sanitizeMacros(parsed.macros as Record<string, unknown> | undefined),
    micros: sanitizeMicros(parsed.micros as Record<string, unknown> | undefined),
    micro_highlights: Array.isArray(parsed.micro_highlights)
      ? parsed.micro_highlights.map(String).slice(0, 3)
      : [],
    sources: sources.length > 0 ? sources : undefined,
  };
}

async function generateCoachReply(
  ai: GoogleGenAI,
  intent: 'note_or_symptom' | 'coach_question',
  userText: string,
  identified: IdentifyResult,
  payload: ClientCoachRequest
): Promise<{ reply: string; note?: string; profileObservation?: string }> {
  const profileJson = JSON.stringify(payload.profile || {}, null, 0);
  const todaySummary = payload.todayLog
    ? JSON.stringify({
        date: payload.todayLog.date,
        totals: payload.todayLog.totals,
        meals: payload.todayLog.meals.map((m) => ({
          name: m.name,
          kcal: m.macros.calories_kcal,
          p: m.macros.protein_g,
          c: m.macros.carbs_g,
          f: m.macros.fat_g,
        })),
        notes: payload.todayLog.notes.map((n) => n.note),
      })
    : '{}';

  const recentContext = (payload.recentMessages || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Coach'}: ${m.text}`)
    .join('\n');

  const systemInstruction = `You are a concise, utilitarian health, nutrition, and fitness coach.
No fluff, no cheerleading, no emojis, no filler greetings. Give direct, practical answers in 2-5 short sentences or crisp bullets.
The user's true goal is a lean, strong, flexible physique and long-term health—treat calorie numbers as loose directional guides, never rigid rules.
Ground every answer in the user's profile (including primary_goal, baseline_labs, conditions, medications_and_supplements, and coach_notes), today's logged macros/micros, and workout.

User Profile: ${profileJson}
Today's Nutrition Log: ${todaySummary}
${payload.todayWorkoutSummary ? `Today's Workout: ${payload.todayWorkoutSummary}` : ''}`;

  const prompt = `${recentContext ? `Recent context:\n${recentContext}\n\n` : ''}User (${intent}): ${userText}`;

  const response = await ai.models.generateContent({
    model: COACH_MODEL,
    contents: prompt,
    config: { systemInstruction },
  });

  const reply = (response.text || '').trim();
  if (!reply) throw new Error('Coach returned an empty response.');

  return {
    reply,
    note: intent === 'note_or_symptom' ? identified.note_summary || userText.trim() : undefined,
    profileObservation:
      intent === 'note_or_symptom' && identified.profile_observation
        ? identified.profile_observation
        : undefined,
  };
}

/**
 * Processes a Coach turn directly using the stored Gemini API key (works offline-first in Android APK),
 * falling back to /api/coach/process if no client API key is configured.
 */
export async function processCoachTurnClient(
  payload: ClientCoachRequest
): Promise<CoachProcessResponse> {
  const apiKey = loadGeminiApiKey();

  if (!apiKey) {
    // Fallback to backend server when running in web dev mode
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
  const identified = await identifyInput(ai, text, payload.imageBase64, payload.imageMimeType);

  if (identified.intent === 'meal_log') {
    const meal = await lookupNutrition(ai, identified, payload.profile);
    return { intent: 'meal_log', meal };
  }

  const result = await generateCoachReply(
    ai,
    identified.intent,
    text || 'Photo shared.',
    identified,
    payload
  );

  return {
    intent: identified.intent,
    reply: result.reply,
    note: result.note,
    profileObservation: result.profileObservation,
  };
}
