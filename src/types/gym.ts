export type MuscleGroup =
  | 'chest'
  | 'front_delts'
  | 'rear_delts'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'abs_obliques'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'lats'
  | 'upper_back_traps'
  | 'lower_back';

export type EquipmentCategoryId = string;

export type PrimaryMuscle =
  | 'Chest'
  | 'Shoulders'
  | 'Triceps'
  | 'Lats'
  | 'Upper Back'
  | 'Rear Delts'
  | 'Traps'
  | 'Biceps'
  | 'Forearms'
  | 'Abs'
  | 'Abs/Obliques'
  | 'Glutes'
  | 'Hamstrings'
  | 'Quads'
  | 'Calves'
  | 'Lower Back'
  | 'Cardio'
  | 'Hip Flexors'
  | 'Hips'
  | 'Other';

export interface ExerciseDefinition {
  id: string;
  name: string;
  equipmentName: string;
  equipmentCategoryId: string;
  primaryMuscle: PrimaryMuscle;
  unit: 'kg' | 'reps' | 'sec' | 'min';
  stepIncrement: number;
  defaultWeights: number[];
  defaultRepScheme: string;
  defaultDay?: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'WFH' | '-';
  settings?: {
    speed?: string;
    incline?: string;
    resistance?: string;
    notes?: string;
  };
}

export interface ExerciseLogState {
  completed: boolean;
  difficulty?: 'Easy' | 'Good' | 'Hard';
  weights: number[];
  settings?: {
    speed?: string;
    incline?: string;
    resistance?: string;
  };
}

export interface DaySchedule {
  id: string; // 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'wfh'
  name: string;
  focus: string;
  exerciseIds: string[];
}

export interface WeightLog {
  date: string; // YYYY-MM-DD
  weightKg: number;
}

export interface AIProgressionItem {
  exerciseId: string;
  exerciseName: string;
  current: number[];
  suggested: number[];
  unit: string;
  reason: string;
}

export interface AIRoutineRefresherItem {
  muscle: string;
  currentExercise: string;
  suggestedExercise: string;
  equipment: string;
  reason: string;
}

export interface GymState {
  version: number;
  lastDateKey: string; // YYYY-MM-DD
  currentDayId: string; // 'mon'...'fri', 'wfh'
  isHomeMode: boolean;
  masterExercises: Record<string, ExerciseDefinition>;
  schedules: Record<string, DaySchedule>;
  dailyLogs: Record<string, Record<string, ExerciseLogState>>;
  bodyWeight: {
    currentKg: number;
    goalKg: number;
    history: WeightLog[];
  };
  lastAIProgressions: AIProgressionItem[];
  lastAIRefreshers: AIRoutineRefresherItem[];
}

// --- Coach, Nutrition & Drive Sync Types ---

export interface MacroTotals {
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  saturated_fat_g: number;
  fiber_g: number;
  sugar_g: number;
}

export interface MicroTotals {
  sodium_mg: number;
  potassium_mg: number;
  calcium_mg: number;
  iron_mg: number;
  magnesium_mg: number;
  zinc_mg: number;
  vitamin_d_iu: number;
  vitamin_b12_mcg: number;
  vitamin_c_mg: number;
  folate_mcg: number;
  omega3_g: number;
}

export interface MealItem {
  name: string;
  portion: string;
  macros?: Partial<MacroTotals>;
}

export interface LoggedMeal {
  id: string;
  timestamp: string; // ISO or HH:mm
  name: string;
  items: MealItem[];
  macros: MacroTotals;
  micros: MicroTotals;
  micro_highlights: string[];
  sources?: { title: string; uri: string }[];
}

export interface CoachNote {
  id: string;
  timestamp: string;
  note: string;
  profileObservation?: string;
}

export interface DailyNutritionLog {
  date: string; // YYYY-MM-DD
  meals: LoggedMeal[];
  notes: CoachNote[];
  totals: {
    macros: MacroTotals;
    micros: MicroTotals;
  };
}

export interface UserProfile {
  name?: string;
  age?: number;
  sex?: string;
  height_cm?: number;
  weight_kg?: number;
  goal_weight_kg?: number;
  dietary_preferences?: string;
  daily_targets: {
    calories_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g?: number;
    micros?: Partial<MicroTotals>;
  };
  baseline_labs?: {
    date?: string;
    flagged_markers: string[]; // e.g., ["vitamin_d", "vitamin_b12", "iron"] or human names
    notes?: string;
  };
  observations?: string[];
  [key: string]: unknown;
}

export interface DriveSyncConfig {
  webAppUrl: string;
  secretToken: string;
}

export type SyncStateKind = 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'error';

export interface SyncStatus {
  state: SyncStateKind;
  lastSyncedAt?: string;
  message?: string;
}

export type CoachIntent = 'meal_log' | 'note_or_symptom' | 'coach_question';

export interface CoachProcessResponse {
  intent: CoachIntent;
  meal?: LoggedMeal;
  reply?: string;
  note?: string;
  profileObservation?: string;
}

export interface CoachChatMessage {
  id: string;
  role: 'user' | 'assistant';
  timestamp: string;
  text?: string;
  hadPhoto?: boolean;
  intent?: CoachIntent;
  meal?: LoggedMeal;
  noteLogged?: boolean;
  driveSynced?: 'synced' | 'local' | 'error';
  error?: boolean;
}

// --- Daily Habits & Night Closing Checklist Types ---

export type HabitCategory = 'daily' | 'night';

export interface HabitItem {
  id: string;
  text: string;
  category: HabitCategory;
}

export interface HabitState {
  items: HabitItem[];
  completions: Record<string, Record<string, boolean>>; // keyed by logical YYYY-MM-DD (resets at 2 AM)
  submittedDates?: Record<string, string>; // logical YYYY-MM-DD -> ISO timestamp when Submit Day was pressed
  journalEntries?: Record<string, string>; // logical YYYY-MM-DD -> 50+ word daily journal text
}

export interface ReminderSettings {
  enabled: boolean;
  breakfastTime: string; // HH:mm (default 09:30)
  lunchTime: string; // HH:mm (default 15:00)
  nightTime: string; // HH:mm (default 22:00)
}
