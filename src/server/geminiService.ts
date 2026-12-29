import { GoogleGenAI, Type } from '@google/genai';

export interface ExercisePayload {
  id: string;
  name: string;
  equipment: string;
  category: string;
  weights: [number, number, number];
  completed: boolean;
  difficulty?: string;
  unit: string;
  step: number;
}

export interface AnalyzePayload {
  dayName: string;
  focus: string;
  exercises: ExercisePayload[];
  weightKg: number;
  goalKg: number;
}

export interface AIProgressionResult {
  exerciseId: string;
  exerciseName: string;
  currentWeights: [number, number, number];
  suggestedWeights: [number, number, number];
  incrementKg: number;
  reason: string;
}

export interface AnalyzeResponse {
  weightProgression: AIProgressionResult[];
}

export async function analyzeWorkoutSession(
  payload: AnalyzePayload,
  apiKey?: string
): Promise<AnalyzeResponse> {
  const resolvedKey = apiKey || process.env.GEMINI_API_KEY;
  if (!resolvedKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const ai = new GoogleGenAI({
    apiKey: resolvedKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction = `
You are a utilitarian fitness algorithm. Your sole output is a JSON diff array for exercise weight progression.
ZERO conversational text. ZERO commentary. ZERO fluff.

Hardware Rules:
- Machine stacks: strict 5.0 kg increments.
- Dumbbells and barbells: strict 2.5 kg increments.
- Bodyweight or timed sets: +1 rep or +5s steps if marked Easy.
- If marked 'Easy': Bump weights by exactly 1 step (5kg for machines, 2.5kg for dumbbells).
- If marked 'Hard': Keep current weights or reduce final set by 1 step.
- If marked 'Good' or unrated: Keep current weights.
`;

  const prompt = `
Session Data:
Day: ${payload.dayName} (${payload.focus})
Current Bodyweight: ${payload.weightKg} kg (Goal: ${payload.goalKg} kg)

Exercises:
${payload.exercises
  .map(
    (e) =>
      `- id: ${e.id} | name: ${e.name} | equipment: ${e.equipment} | weights: [${e.weights.join(', ')}] ${e.unit} | step: ${e.step} | completed: ${e.completed} | rating: ${e.difficulty || 'None'}`
  )
  .join('\n')}

Output strict JSON containing weightProgression array.
`;

  const modelsToTry = ['gemini-2.5-flash'];
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weightProgression: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    exerciseId: { type: Type.STRING },
                    exerciseName: { type: Type.STRING },
                    currentWeights: {
                      type: Type.ARRAY,
                      items: { type: Type.NUMBER },
                    },
                    suggestedWeights: {
                      type: Type.ARRAY,
                      items: { type: Type.NUMBER },
                    },
                    incrementKg: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                  },
                  required: ['exerciseId', 'exerciseName', 'currentWeights', 'suggestedWeights', 'incrementKg', 'reason'],
                },
              },
            },
            required: ['weightProgression'],
          },
        },
      });

      const text = response.text;
      if (!text) throw new Error('Empty response from model');
      return JSON.parse(text) as AnalyzeResponse;
    } catch (err) {
      lastError = err;
      console.warn(`Attempt with ${model} failed:`, err);
    }
  }

  throw lastError || new Error('Failed to run AI analysis.');
}
