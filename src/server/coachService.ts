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

const COACH_MODEL = 'gemini-2.5-flash';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export interface CoachRequestPayload {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  date: string;
  profile?: UserProfile;
  todayLog?: DailyNutritionLog;
  todayWorkoutSummary?: string;
  recentMessages?: { role: 'user' | 'assistant'; text: string }[];
}

interface Stage1Result {
  intent: CoachIntent;
  meal_name?: string;
  items?: { name: string; portion: string }[];
  note_summary?: string;
  profile_observation?: string;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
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

function extractJsonObject(rawText: string): Record<string, any> | null {
  const trimmed = rawText.trim();
  // Strip ```json ... ``` fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    // Fallback: locate first '{' and last '}'
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function sanitizeMacros(raw: any): MacroTotals {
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

function sanitizeMicros(raw: any): MicroTotals {
  return {
    sodium_mg: roundInt(raw?.sodium_mg),
    potassium_mg: roundInt(raw?.potassium_mg),
    calcium_mg: roundInt(raw?.calcium_mg),
    iron_mg: round1(raw?.iron_mg),
    magnesium_mg: roundInt(raw?.magnesium_mg),
    zinc_mg: round1(raw?.zinc_mg),
    vitamin_d_iu: roundInt(raw?.vitamin_d_iu),
    vitamin_b12_mcg: round1(raw?.vitamin_b12_mcg),
    vitamin_c_mg: round1(raw?.vitamin_c_mg),
    folate_mcg: roundInt(raw?.folate_mcg),
    omega3_g: round1(raw?.omega3_g),
  };
}

/**
 * Stage 1: Vision/Text Food & Portion Identification + Intent Classification
 */
async function runStage1Identify(
  ai: GoogleGenAI,
  text: string,
  imageBase64?: string,
  imageMimeType?: string
): Promise<Stage1Result> {
  const systemInstruction = `You are Stage 1 of a precision nutrition and fitness logger.
Classify the user's message into one of three intents:
1. "meal_log": User shared a meal photo OR described food/drink they ate or are eating (e.g., "3 idlis and sambar", "50g soya puffs", "2 boiled eggs and black coffee", or any food image).
2. "note_or_symptom": User is logging a physical/mental state, mood, soreness, sleep quality, cravings, digestion, injury, fatigue, or daily reflection (e.g., "slept 5 hours", "left shoulder feels tight", "craving sweets tonight").
3. "coach_question": User is asking a question, requesting advice, meal ideas, workout adjustments, or checking progress.

Rules for "meal_log":
- Identify EVERY distinct food item visible in the photo or mentioned in text.
- Estimate realistic Indian / home-cooked portion sizes with approximate weight or volume (e.g., "3 medium (~180g)", "1 katori (~150 ml)", "90 ml", "60 ml", "1 tbsp (~15g)", "2 large (~100g)").
- Do NOT ask clarifying questions; commit to the most reasonable estimate.
- Provide a short, clean meal_name (2-5 words, e.g., "Idli Sambar & Chutney").

Rules for "note_or_symptom":
- Provide a concise note_summary (1 sentence) and an optional profile_observation if it reflects a recurring preference, constraint, or pattern worth remembering.`;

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
      : 'User uploaded a meal photo without caption. Identify every distinct food item and estimate realistic portions.',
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
  if (!raw) throw new Error('Stage 1 returned empty response.');
  return JSON.parse(raw) as Stage1Result;
}

/**
 * Stage 2: Grounded Macro & Micronutrient Lookup using Google Search (IFCT & USDA priority)
 */
async function runStage2NutritionLookup(
  ai: GoogleGenAI,
  stage1: Stage1Result,
  profile?: UserProfile
): Promise<LoggedMeal> {
  const items = stage1.items && stage1.items.length > 0
    ? stage1.items
    : [{ name: stage1.meal_name || 'Logged Meal', portion: '1 serving' }];

  const flaggedMarkers = profile?.baseline_labs?.flagged_markers || [];
  const flaggedText =
    flaggedMarkers.length > 0
      ? `User's flagged lab markers: ${flaggedMarkers.join(', ')}. Prioritize mentioning relevant nutrients in micro_highlights.`
      : 'Highlight the 2-3 most notable micronutrients provided (or notably low/high, e.g., sodium, potassium, iron, calcium, B12, Vit D, fiber).';

  const itemsListStr = items.map((it, i) => `${i + 1}. ${it.name} — ${it.portion}`).join('\n');

  const prompt = `Use Google Search (prioritizing IFCT Indian Food Composition Tables 2017 and USDA FoodData Central) to calculate accurate total macros and micronutrients for this meal:

Meal Name: ${stage1.meal_name || 'Logged Meal'}
Items & Portions:
${itemsListStr}

${flaggedText}

Return ONLY a single valid JSON object (no commentary before or after) matching this exact structure:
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

Ensure every numeric field is a plain number (0 if negligible, never strings or units). Keep each micro_highlight under 10 words, practical and utilitarian.`;

  const groundedResponse = await ai.models.generateContent({
    model: COACH_MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a clinical nutritionist using IFCT (Indian Food Composition Tables) and USDA FoodData Central via Google Search. Always output strictly valid JSON with realistic, grounded macro and micronutrient totals.',
      tools: [{ googleSearch: {} }],
    },
  });

  const groundedText = groundedResponse.text || '';
  const chunks = groundedResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources: { title: string; uri: string }[] = [];
  const seenUris = new Set<string>();

  for (const ch of chunks as any[]) {
    const uri = ch?.web?.uri;
    const title = ch?.web?.title;
    if (uri && typeof uri === 'string' && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({ title: String(title || 'Reference'), uri });
      if (sources.length >= 3) break;
    }
  }

  let parsed = extractJsonObject(groundedText);

  // If grounded output included prose or couldn't parse directly, run a strict JSON extraction pass over the grounded text
  if (!parsed) {
    const formatResponse = await ai.models.generateContent({
      model: COACH_MODEL,
      contents: `Convert the following grounded nutrition analysis into strict JSON matching the schema. Preserve all numeric estimates accurately.\n\n${groundedText}`,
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
    throw new Error('Could not parse nutrition data from model response.');
  }

  const normalizedItems =
    Array.isArray(parsed.items) && parsed.items.length > 0
      ? parsed.items.map((it: any) => ({
          name: String(it.name || ''),
          portion: String(it.portion || ''),
          macros: it.macros
            ? {
                calories_kcal: roundInt(it.macros.calories_kcal),
                protein_g: round1(it.macros.protein_g),
                carbs_g: round1(it.macros.carbs_g),
                fat_g: round1(it.macros.fat_g),
              }
            : undefined,
        }))
      : items;

  return {
    id: `meal_${Date.now()}`,
    timestamp: new Date().toISOString(),
    name: String(parsed.meal_name || stage1.meal_name || 'Logged Meal'),
    items: normalizedItems,
    macros: sanitizeMacros(parsed.macros),
    micros: sanitizeMicros(parsed.micros),
    micro_highlights: Array.isArray(parsed.micro_highlights)
      ? parsed.micro_highlights.map(String).slice(0, 3)
      : [],
    sources: sources.length > 0 ? sources : undefined,
  };
}

/**
 * Concise Coach Reply for note_or_symptom or coach_question
 */
async function runCoachReply(
  ai: GoogleGenAI,
  intent: 'note_or_symptom' | 'coach_question',
  userText: string,
  stage1: Stage1Result,
  payload: CoachRequestPayload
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

  const systemInstruction = `You are a concise, utilitarian nutrition and fitness coach.
No fluff, no cheerleading, no emojis, no filler greetings. Give direct, actionable, practical answers in 2-5 short sentences or crisp bullets.
Always ground advice in the user's profile, lab flags, and today's logged macros/micros.

User Profile: ${profileJson}
Today's Nutrition Log: ${todaySummary}
${payload.todayWorkoutSummary ? `Today's Workout: ${payload.todayWorkoutSummary}` : ''}`;

  const prompt = `${recentContext ? `Recent context:\n${recentContext}\n\n` : ''}User (${intent}): ${userText}`;

  const response = await ai.models.generateContent({
    model: COACH_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
    },
  });

  const reply = (response.text || '').trim();
  if (!reply) throw new Error('Coach returned an empty response.');

  return {
    reply,
    note: intent === 'note_or_symptom' ? stage1.note_summary || userText.trim() : undefined,
    profileObservation:
      intent === 'note_or_symptom' && stage1.profile_observation
        ? stage1.profile_observation
        : undefined,
  };
}

export async function processCoachTurn(
  payload: CoachRequestPayload
): Promise<CoachProcessResponse> {
  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  const hasImage = Boolean(payload.imageBase64);

  if (!text && !hasImage) {
    throw new Error('Provide a message or meal photo.');
  }

  if (text.length > 4000) {
    throw new Error('Message exceeds maximum length.');
  }

  let cleanBase64: string | undefined;
  let cleanMime: string | undefined;

  if (hasImage && payload.imageBase64) {
    const mime = (payload.imageMimeType || 'image/jpeg').toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
      throw new Error('Unsupported image format. Use JPEG, PNG, or WebP.');
    }
    // Strip data URL prefix if accidentally sent
    const stripped = payload.imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    // ~7.5MB base64 limit
    if (stripped.length > 10_000_000) {
      throw new Error('Image is too large. Please upload a smaller photo.');
    }
    cleanBase64 = stripped;
    cleanMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
  }

  const ai = getGenAIClient();

  // Stage 1: Vision/Text food identification & intent classification
  const stage1 = await runStage1Identify(ai, text, cleanBase64, cleanMime);

  // Immediately drop references to image bytes after Stage 1
  cleanBase64 = undefined;

  if (stage1.intent === 'meal_log') {
    // Stage 2: Grounded macro & micronutrient lookup via Google Search (IFCT / USDA)
    const meal = await runStage2NutritionLookup(ai, stage1, payload.profile);
    return {
      intent: 'meal_log',
      meal,
    };
  }

  // Note/symptom or Coach question
  const result = await runCoachReply(
    ai,
    stage1.intent,
    text || 'Image shared.',
    stage1,
    payload
  );

  return {
    intent: stage1.intent,
    reply: result.reply,
    note: result.note,
    profileObservation: result.profileObservation,
  };
}
