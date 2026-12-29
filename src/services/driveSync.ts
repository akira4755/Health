import {
  DriveSyncConfig,
  UserProfile,
  DailyNutritionLog,
  LoggedMeal,
  MacroTotals,
  MicroTotals,
  GymState,
} from '../types/gym.ts';

const DRIVE_URL_KEY = 'gym_drive_apps_script_url';
const DRIVE_TOKEN_KEY = 'gym_drive_secret_token';

export const EMPTY_MACROS: MacroTotals = {
  calories_kcal: 0,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
  saturated_fat_g: 0,
  fiber_g: 0,
  sugar_g: 0,
};

export const EMPTY_MICROS: MicroTotals = {
  sodium_mg: 0,
  potassium_mg: 0,
  calcium_mg: 0,
  iron_mg: 0,
  magnesium_mg: 0,
  zinc_mg: 0,
  vitamin_d_iu: 0,
  vitamin_b12_mcg: 0,
  vitamin_c_mg: 0,
  folate_mcg: 0,
  omega3_g: 0,
};

export const DEFAULT_MICRO_TARGETS: MicroTotals = {
  iron_mg: 17,
  calcium_mg: 1000,
  potassium_mg: 3400,
  magnesium_mg: 400,
  zinc_mg: 11,
  vitamin_d_iu: 600,
  vitamin_b12_mcg: 2.4,
  vitamin_c_mg: 90,
  folate_mcg: 400,
  omega3_g: 1.6,
  sodium_mg: 2300,
};

export const DEFAULT_USER_PROFILE: UserProfile = {
  age: 30,
  sex: 'male',
  height_cm: 174,
  weight_kg: 95,
  goal_weight_kg: 75,
  primary_goal:
    'Lean, fit physique with high strength, flexibility, and long-term health (flexible guidelines, not a rigid calorie target).',
  dietary_preferences:
    'Strict veg at home (grandma serves fried/carb dinners); eggs occasionally outside; soya puffs & curd available.',
  daily_targets: {
    calories_kcal: 2000,
    protein_g: 125,
    carbs_g: 200,
    fat_g: 55,
    fiber_g: 32,
    micros: { ...DEFAULT_MICRO_TARGETS },
  },
  baseline_labs: {
    date: '2026-11-29',
    flagged_markers: ['LDL 184', 'ApoB 137', 'Saturated Fat', 'Omega-3', 'Fiber'],
    notes: 'LDL 184 mg/dL, ApoB 137 mg/dL; prioritize high fiber, omega-3, lean protein, and low saturated fat.',
  },
};

export function createEmptyDailyNutritionLog(date: string): DailyNutritionLog {
  return {
    date,
    meals: [],
    notes: [],
    totals: {
      macros: { ...EMPTY_MACROS },
      micros: { ...EMPTY_MICROS },
    },
  };
}

export function round1(n: number): number {
  return Math.round((Number(n) || 0) * 10) / 10;
}

export function computeDailyTotals(meals: LoggedMeal[]): {
  macros: MacroTotals;
  micros: MicroTotals;
} {
  const macros: MacroTotals = { ...EMPTY_MACROS };
  const micros: MicroTotals = { ...EMPTY_MICROS };

  for (const meal of meals) {
    const m = meal.macros || EMPTY_MACROS;
    macros.calories_kcal += Number(m.calories_kcal) || 0;
    macros.protein_g += Number(m.protein_g) || 0;
    macros.carbs_g += Number(m.carbs_g) || 0;
    macros.fat_g += Number(m.fat_g) || 0;
    macros.saturated_fat_g += Number(m.saturated_fat_g) || 0;
    macros.fiber_g += Number(m.fiber_g) || 0;
    macros.sugar_g += Number(m.sugar_g) || 0;

    const u = meal.micros || EMPTY_MICROS;
    micros.sodium_mg += Number(u.sodium_mg) || 0;
    micros.potassium_mg += Number(u.potassium_mg) || 0;
    micros.calcium_mg += Number(u.calcium_mg) || 0;
    micros.iron_mg += Number(u.iron_mg) || 0;
    micros.magnesium_mg += Number(u.magnesium_mg) || 0;
    micros.zinc_mg += Number(u.zinc_mg) || 0;
    micros.vitamin_d_iu += Number(u.vitamin_d_iu) || 0;
    micros.vitamin_b12_mcg += Number(u.vitamin_b12_mcg) || 0;
    micros.vitamin_c_mg += Number(u.vitamin_c_mg) || 0;
    micros.folate_mcg += Number(u.folate_mcg) || 0;
    micros.omega3_g += Number(u.omega3_g) || 0;
  }

  return {
    macros: {
      calories_kcal: Math.round(macros.calories_kcal),
      protein_g: round1(macros.protein_g),
      carbs_g: round1(macros.carbs_g),
      fat_g: round1(macros.fat_g),
      saturated_fat_g: round1(macros.saturated_fat_g),
      fiber_g: round1(macros.fiber_g),
      sugar_g: round1(macros.sugar_g),
    },
    micros: {
      sodium_mg: Math.round(micros.sodium_mg),
      potassium_mg: Math.round(micros.potassium_mg),
      calcium_mg: Math.round(micros.calcium_mg),
      iron_mg: round1(micros.iron_mg),
      magnesium_mg: Math.round(micros.magnesium_mg),
      zinc_mg: round1(micros.zinc_mg),
      vitamin_d_iu: Math.round(micros.vitamin_d_iu),
      vitamin_b12_mcg: round1(micros.vitamin_b12_mcg),
      vitamin_c_mg: round1(micros.vitamin_c_mg),
      folate_mcg: Math.round(micros.folate_mcg),
      omega3_g: round1(micros.omega3_g),
    },
  };
}

export function loadDriveConfig(): DriveSyncConfig {
  try {
    return {
      webAppUrl: localStorage.getItem(DRIVE_URL_KEY) || '',
      secretToken: localStorage.getItem(DRIVE_TOKEN_KEY) || '',
    };
  } catch {
    return { webAppUrl: '', secretToken: '' };
  }
}

export function saveDriveConfig(config: DriveSyncConfig): void {
  try {
    localStorage.setItem(DRIVE_URL_KEY, config.webAppUrl.trim());
    localStorage.setItem(DRIVE_TOKEN_KEY, config.secretToken.trim());
  } catch (e) {
    console.error('Failed to save Drive Sync config:', e);
  }
}

export function isDriveConfigured(
  config: DriveSyncConfig,
  serverConfigured = false
): boolean {
  if (serverConfigured) return true;
  const url = config.webAppUrl.trim();
  const token = config.secretToken.trim();
  if (!url || !token) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function checkServerDriveStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/drive/status');
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.serverConfigured);
  } catch {
    return false;
  }
}

async function postAppsScript<T = Record<string, unknown>>(
  config: DriveSyncConfig,
  payload: Record<string, unknown>,
  serverConfigured = false
): Promise<T> {
  const hasLocalConfig = isDriveConfigured(config, false);

  // Prefer server-side secrets proxy when configured (unless user entered a custom local override)
  if (serverConfigured && !hasLocalConfig) {
    const res = await fetch('/api/drive/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const parsed = await res.json();
    if (!res.ok || parsed?.error) {
      throw new Error(parsed?.error || `Drive Sync HTTP ${res.status}`);
    }
    return parsed as T;
  }

  if (!hasLocalConfig) {
    throw new Error('Drive Sync is not configured.');
  }

  const res = await fetch(config.webAppUrl.trim(), {
    method: 'POST',
    // text/plain avoids CORS preflight against Google Apps Script Web Apps
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      token: config.secretToken.trim(),
      ...payload,
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Apps Script HTTP ${res.status}`);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON response from Apps Script.');
  }

  if (parsed && (parsed.error || parsed.ok === false)) {
    throw new Error(parsed.error || parsed.message || 'Apps Script returned an error.');
  }

  return parsed as T;
}

export interface DriveHydratedState {
  profile?: Partial<UserProfile>;
  todayLog?: Partial<DailyNutritionLog>;
  workoutFiles?: Record<string, unknown>;
  workouts?: unknown;
  weight?: unknown;
  [key: string]: unknown;
}

export async function driveGetState(
  config: DriveSyncConfig,
  date: string,
  serverConfigured = false
): Promise<DriveHydratedState> {
  return postAppsScript<DriveHydratedState>(
    config,
    {
      action: 'getState',
      date,
    },
    serverConfigured
  );
}

export async function driveLogMeal(
  config: DriveSyncConfig,
  date: string,
  meal: LoggedMeal,
  serverConfigured = false
): Promise<Record<string, unknown>> {
  return postAppsScript(
    config,
    {
      action: 'logMeal',
      date,
      meal,
    },
    serverConfigured
  );
}

export async function driveLogNote(
  config: DriveSyncConfig,
  date: string,
  note: string,
  profileObservation?: string,
  serverConfigured = false
): Promise<Record<string, unknown>> {
  return postAppsScript(
    config,
    {
      action: 'logNote',
      date,
      note,
      profileObservation: profileObservation || undefined,
    },
    serverConfigured
  );
}

export async function driveSaveWorkoutFile(
  config: DriveSyncConfig,
  filename: string,
  data: unknown,
  serverConfigured = false
): Promise<Record<string, unknown>> {
  return postAppsScript(
    config,
    {
      action: 'saveWorkoutFile',
      filename,
      data,
    },
    serverConfigured
  );
}

/**
 * Safely merge a Drive-hydrated profile onto DEFAULT_USER_PROFILE so missing keys never crash UI.
 */
export function normalizeProfile(raw: any): UserProfile {
  if (!raw || typeof raw !== 'object') return DEFAULT_USER_PROFILE;
  const targets = raw.daily_targets || raw.dailyTargets || {};
  const labs = raw.baseline_labs || raw.baselineLabs || {};

  return {
    ...DEFAULT_USER_PROFILE,
    ...raw,
    daily_targets: {
      calories_kcal:
        Number(targets.calories_kcal ?? targets.calories ?? DEFAULT_USER_PROFILE.daily_targets.calories_kcal) ||
        1900,
      protein_g:
        Number(targets.protein_g ?? targets.protein ?? DEFAULT_USER_PROFILE.daily_targets.protein_g) ||
        130,
      carbs_g:
        Number(targets.carbs_g ?? targets.carbs ?? DEFAULT_USER_PROFILE.daily_targets.carbs_g) ||
        190,
      fat_g:
        Number(targets.fat_g ?? targets.fat ?? DEFAULT_USER_PROFILE.daily_targets.fat_g) || 55,
      fiber_g: Number(targets.fiber_g ?? targets.fiber ?? 30) || 30,
      micros: {
        ...DEFAULT_MICRO_TARGETS,
        ...(targets.micros || {}),
      },
    },
    baseline_labs: {
      ...labs,
      flagged_markers: Array.isArray(labs.flagged_markers)
        ? labs.flagged_markers.map(String)
        : Array.isArray(labs.flaggedMarkers)
        ? labs.flaggedMarkers.map(String)
        : [],
    },
  };
}

/**
 * Safely normalize a Drive-hydrated todayLog into DailyNutritionLog with recomputed totals.
 */
export function normalizeDailyNutritionLog(raw: any, date: string): DailyNutritionLog {
  if (!raw || typeof raw !== 'object') {
    return createEmptyDailyNutritionLog(date);
  }

  const rawMeals: any[] = Array.isArray(raw.meals) ? raw.meals : [];
  const meals: LoggedMeal[] = rawMeals.map((m, idx) => ({
    id: String(m.id || `meal_${date}_${idx}`),
    timestamp: String(m.timestamp || m.time || ''),
    name: String(m.name || m.meal_name || 'Logged Meal'),
    items: Array.isArray(m.items)
      ? m.items.map((it: any) => ({
          name: String(it.name || ''),
          portion: String(it.portion || ''),
          macros: it.macros,
        }))
      : [],
    macros: {
      calories_kcal: Number(m.macros?.calories_kcal ?? m.calories_kcal ?? 0) || 0,
      protein_g: Number(m.macros?.protein_g ?? m.protein_g ?? 0) || 0,
      carbs_g: Number(m.macros?.carbs_g ?? m.carbs_g ?? 0) || 0,
      fat_g: Number(m.macros?.fat_g ?? m.fat_g ?? 0) || 0,
      saturated_fat_g: Number(m.macros?.saturated_fat_g ?? m.saturated_fat_g ?? 0) || 0,
      fiber_g: Number(m.macros?.fiber_g ?? m.fiber_g ?? 0) || 0,
      sugar_g: Number(m.macros?.sugar_g ?? m.sugar_g ?? 0) || 0,
    },
    micros: {
      sodium_mg: Number(m.micros?.sodium_mg ?? m.sodium_mg ?? 0) || 0,
      potassium_mg: Number(m.micros?.potassium_mg ?? m.potassium_mg ?? 0) || 0,
      calcium_mg: Number(m.micros?.calcium_mg ?? m.calcium_mg ?? 0) || 0,
      iron_mg: Number(m.micros?.iron_mg ?? m.iron_mg ?? 0) || 0,
      magnesium_mg: Number(m.micros?.magnesium_mg ?? m.magnesium_mg ?? 0) || 0,
      zinc_mg: Number(m.micros?.zinc_mg ?? m.zinc_mg ?? 0) || 0,
      vitamin_d_iu: Number(m.micros?.vitamin_d_iu ?? m.vitamin_d_iu ?? 0) || 0,
      vitamin_b12_mcg: Number(m.micros?.vitamin_b12_mcg ?? m.vitamin_b12_mcg ?? 0) || 0,
      vitamin_c_mg: Number(m.micros?.vitamin_c_mg ?? m.vitamin_c_mg ?? 0) || 0,
      folate_mcg: Number(m.micros?.folate_mcg ?? m.folate_mcg ?? 0) || 0,
      omega3_g: Number(m.micros?.omega3_g ?? m.omega3_g ?? 0) || 0,
    },
    micro_highlights: Array.isArray(m.micro_highlights) ? m.micro_highlights.map(String) : [],
    sources: Array.isArray(m.sources) ? m.sources : undefined,
  }));

  const rawNotes: any[] = Array.isArray(raw.notes) ? raw.notes : [];
  const notes = rawNotes.map((n, idx) =>
    typeof n === 'string'
      ? { id: `note_${date}_${idx}`, timestamp: '', note: n }
      : {
          id: String(n.id || `note_${date}_${idx}`),
          timestamp: String(n.timestamp || ''),
          note: String(n.note || n.text || ''),
          profileObservation: n.profileObservation ? String(n.profileObservation) : undefined,
        }
  );

  return {
    date: String(raw.date || date),
    meals,
    notes,
    totals: computeDailyTotals(meals),
  };
}

/**
 * Extract workout/weight files hydrated from Drive getState response if present.
 */
export function mergeHydratedWorkoutFiles(
  prev: GymState,
  hydrated: DriveHydratedState
): GymState {
  const files: Record<string, any> =
    (hydrated.workoutFiles && typeof hydrated.workoutFiles === 'object'
      ? hydrated.workoutFiles
      : (hydrated.files as Record<string, any>)) || {};

  const next: GymState = { ...prev };

  const catalogFile = files['workouts_catalog.json'] || hydrated.workoutCatalog;
  if (catalogFile && typeof catalogFile === 'object') {
    if (catalogFile.masterExercises && Object.keys(catalogFile.masterExercises).length > 0) {
      next.masterExercises = { ...prev.masterExercises, ...catalogFile.masterExercises };
    }
    if (catalogFile.schedules && Object.keys(catalogFile.schedules).length > 0) {
      next.schedules = { ...prev.schedules, ...catalogFile.schedules };
    }
  }

  const logsFile = files['workouts_log.json'] || hydrated.workoutLogs;
  if (logsFile && typeof logsFile === 'object') {
    const incomingLogs = logsFile.dailyLogs || logsFile;
    if (incomingLogs && typeof incomingLogs === 'object') {
      next.dailyLogs = { ...prev.dailyLogs, ...incomingLogs };
    }
  }

  const weightFile = files['weight_log.json'] || hydrated.weightLog || hydrated.weight;
  if (weightFile && typeof weightFile === 'object') {
    const bw = weightFile.bodyWeight || weightFile;
    if (bw && Array.isArray(bw.history) && bw.history.length > 0) {
      next.bodyWeight = {
        currentKg: Number(bw.currentKg) || prev.bodyWeight.currentKg,
        goalKg: Number(bw.goalKg) || prev.bodyWeight.goalKg,
        history: bw.history,
      };
    }
  }

  return next;
}
