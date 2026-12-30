import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  GymState,
  ExerciseDefinition,
  ExerciseLogState,
  UserProfile,
  DailyNutritionLog,
  DriveSyncConfig,
  SyncStatus,
  CoachChatMessage,
  HabitCategory,
  HabitState,
  ReminderSettings,
} from './types/gym.ts';
import {
  MASTER_EXERCISES,
  DEFAULT_SCHEDULES,
  getIsoDateKey,
  getDayIdFromDate,
} from './data/masterCatalog.ts';
import {
  DEFAULT_USER_PROFILE,
  createEmptyDailyNutritionLog,
  computeDailyTotals,
  loadDriveConfig,
  saveDriveConfig,
  isDriveConfigured,
  checkServerDriveStatus,
  driveGetState,
  driveLogMeal,
  driveLogNote,
  driveSaveWorkoutFile,
  normalizeProfile,
  normalizeDailyNutritionLog,
  mergeHydratedWorkoutFiles,
} from './services/driveSync.ts';
import { TopNav, BottomNav, MainTab } from './components/TopNav.tsx';
import { CoachView } from './components/CoachView.tsx';
import { ChecklistView, DEFAULT_HABIT_ITEMS, WRITE_HABIT_ID } from './components/ChecklistView.tsx';
import { TodayView } from './components/TodayView.tsx';
import { EquipmentView } from './components/EquipmentView.tsx';
import { MusclesView } from './components/MusclesView.tsx';
import { WeightView } from './components/WeightView.tsx';
import { CalibrationModal } from './components/CalibrationModal.tsx';
import { MenuSheet } from './components/MenuSheet.tsx';
import { processCoachTurnClient } from './services/clientCoach.ts';
import {
  loadReminderSettings,
  syncDailyReminders,
  attachNotificationListeners,
} from './services/reminders.ts';

const STORAGE_KEY = 'gym_tracker_state_v4';
const PROFILE_STORAGE_KEY = 'gym_user_profile_v1';
const NUTRITION_STORAGE_KEY = 'gym_daily_nutrition_v1';
const COACH_MESSAGES_KEY = 'gym_coach_messages_v1';
const HABITS_STORAGE_KEY = 'gym_habits_state_v2';

const getInitialGymState = (): GymState => {
  const todayKey = getIsoDateKey();
  const autoDayId = getDayIdFromDate();

  return {
    version: 4,
    lastDateKey: todayKey,
    currentDayId: autoDayId,
    isHomeMode: autoDayId === 'wfh',
    masterExercises: MASTER_EXERCISES,
    schedules: DEFAULT_SCHEDULES,
    dailyLogs: {
      [todayKey]: {},
    },
    bodyWeight: {
      currentKg: 95.0,
      goalKg: 75.0,
      history: [],
    },
    lastAIProgressions: [],
    lastAIRefreshers: [],
  };
};

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export default function App() {
  const [gymState, setGymState] = useState<GymState>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as GymState;
        const todayKey = getIsoDateKey();

        if (
          !parsed.version ||
          parsed.version < 5 ||
          !parsed.masterExercises ||
          Object.keys(parsed.masterExercises).length < 140
        ) {
          parsed.version = 5;
          parsed.masterExercises = MASTER_EXERCISES;
          parsed.schedules = DEFAULT_SCHEDULES;
        }

        if (parsed.lastDateKey !== todayKey) {
          parsed.lastDateKey = todayKey;
          const newDayId = getDayIdFromDate();
          parsed.currentDayId = newDayId;
          parsed.isHomeMode = newDayId === 'wfh';
          if (!parsed.dailyLogs[todayKey]) {
            parsed.dailyLogs[todayKey] = {};
          }
        }
        return parsed;
      }
    } catch (e) {
      console.error('Failed to load state from localStorage:', e);
    }
    return getInitialGymState();
  });

  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (stored) return normalizeProfile(JSON.parse(stored));
    } catch {
      // ignore
    }
    return DEFAULT_USER_PROFILE;
  });

  const [todayNutrition, setTodayNutrition] = useState<DailyNutritionLog>(() => {
    const todayKey = getIsoDateKey();
    try {
      const stored = localStorage.getItem(NUTRITION_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.date === todayKey) {
          return normalizeDailyNutritionLog(parsed, todayKey);
        }
      }
    } catch {
      // ignore
    }
    return createEmptyDailyNutritionLog(todayKey);
  });

  const [driveConfig, setDriveConfig] = useState<DriveSyncConfig>(() => loadDriveConfig());
  const [serverDriveConfigured, setServerDriveConfigured] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => ({
    state: isDriveConfigured(loadDriveConfig()) ? 'idle' : 'unconfigured',
  }));

  // Persisted text-only chat thread (never stores images)
  const [coachMessages, setCoachMessages] = useState<CoachChatMessage[]>(() => {
    try {
      const stored = localStorage.getItem(COACH_MESSAGES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed.slice(-40);
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [isCoachProcessing, setIsCoachProcessing] = useState(false);
  const [coachProcessingLabel, setCoachProcessingLabel] = useState('');

  // Editable Daily Habits & Night Closing Checklist (resets at 2:00 AM)
  const [habitState, setHabitState] = useState<HabitState>(() => {
    try {
      const stored = localStorage.getItem(HABITS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as HabitState;
        if (parsed && Array.isArray(parsed.items)) {
          return {
            items: parsed.items,
            completions: parsed.completions || {},
            submittedDates: parsed.submittedDates || {},
            journalEntries: parsed.journalEntries || {},
          };
        }
      }
    } catch {
      // ignore
    }
    return {
      items: DEFAULT_HABIT_ITEMS,
      completions: {},
      submittedDates: {},
      journalEntries: {},
    };
  });

  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(() =>
    loadReminderSettings()
  );

  // Default landing page is Coach
  const [activeTab, setActiveTab] = useState<MainTab>('coach');
  const [calibratingExercise, setCalibratingExercise] = useState<ExerciseDefinition | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Sync workout state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gymState));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  }, [gymState]);

  // Sync profile to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  // Sync daily nutrition (text/numbers only — zero images) to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(NUTRITION_STORAGE_KEY, JSON.stringify(todayNutrition));
    } catch {
      // ignore
    }
  }, [todayNutrition]);

  // Sync text-only coach messages to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(COACH_MESSAGES_KEY, JSON.stringify(coachMessages.slice(-40)));
    } catch {
      // ignore
    }
  }, [coachMessages]);

  // Sync habits state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(habitState));
    } catch {
      // ignore
    }
  }, [habitState]);

  const todayKey = gymState.lastDateKey;
  const todayLogs = gymState.dailyLogs[todayKey] || {};
  const currentSchedule = gymState.isHomeMode
    ? gymState.schedules['wfh'] || gymState.schedules[gymState.currentDayId]
    : gymState.schedules[gymState.currentDayId] || gymState.schedules['mon'];

  // Initialize native Android daily reminders & notification tap listeners
  useEffect(() => {
    const isSubmittedToday = Boolean(habitState.submittedDates?.[todayKey]);
    void syncDailyReminders(reminderSettings, isSubmittedToday);
    const detach = attachNotificationListeners((targetTab) => setActiveTab(targetTab));
    return detach;
  }, [todayKey]);

  // Background Drive file saver (falls back cleanly to localStorage if offline or unconfigured)
  const syncTimersRef = useRef<Record<string, number>>({});
  const driveConfigRef = useRef(driveConfig);
  driveConfigRef.current = driveConfig;
  const serverDriveConfiguredRef = useRef(serverDriveConfigured);
  serverDriveConfiguredRef.current = serverDriveConfigured;

  const scheduleDriveWorkoutSave = useCallback((filename: string, data: unknown) => {
    const cfg = driveConfigRef.current;
    const srv = serverDriveConfiguredRef.current;
    if (!isDriveConfigured(cfg, srv)) return;

    if (syncTimersRef.current[filename]) {
      window.clearTimeout(syncTimersRef.current[filename]);
    }

    syncTimersRef.current[filename] = window.setTimeout(async () => {
      try {
        setSyncStatus((prev) => ({ ...prev, state: 'syncing' }));
        await driveSaveWorkoutFile(
          driveConfigRef.current,
          filename,
          data,
          serverDriveConfiguredRef.current
        );
        setSyncStatus({
          state: 'synced',
          lastSyncedAt: formatNowTime(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Offline';
        setSyncStatus({
          state: 'error',
          message: msg,
        });
      }
    }, 600);
  }, []);

  // Hydrate state from Apps Script getState on load or manual Sync Now
  const handleSyncFromDrive = useCallback(
    async (overrideConfig?: DriveSyncConfig, overrideServerConfigured?: boolean) => {
      const cfg = overrideConfig || driveConfigRef.current;
      const srv =
        overrideServerConfigured !== undefined
          ? overrideServerConfigured
          : serverDriveConfiguredRef.current;

      if (!isDriveConfigured(cfg, srv)) {
        setSyncStatus({ state: 'unconfigured' });
        return;
      }

      setSyncStatus((prev) => ({ ...prev, state: 'syncing', message: undefined }));
      try {
        const dateKey = getIsoDateKey();
        const hydrated = await driveGetState(cfg, dateKey, srv);

        if (hydrated.profile) {
          setProfile(normalizeProfile(hydrated.profile));
        }
        if (hydrated.todayLog) {
          setTodayNutrition(normalizeDailyNutritionLog(hydrated.todayLog, dateKey));
        }

        setGymState((prev) => mergeHydratedWorkoutFiles(prev, hydrated));

        setSyncStatus({
          state: 'synced',
          lastSyncedAt: formatNowTime(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Sync failed';
        setSyncStatus({
          state: 'error',
          message: msg,
        });
      }
    },
    []
  );

  // Check server secrets status and hydrate on initial app load
  const didInitialHydrateRef = useRef(false);
  useEffect(() => {
    if (didInitialHydrateRef.current) return;
    didInitialHydrateRef.current = true;
    void (async () => {
      const srvConfigured = await checkServerDriveStatus();
      setServerDriveConfigured(srvConfigured);
      serverDriveConfiguredRef.current = srvConfigured;
      if (isDriveConfigured(driveConfigRef.current, srvConfigured)) {
        await handleSyncFromDrive(driveConfigRef.current, srvConfigured);
      }
    })();
  }, [handleSyncFromDrive]);

  const handleSaveDriveConfig = (nextConfig: DriveSyncConfig) => {
    saveDriveConfig(nextConfig);
    setDriveConfig(nextConfig);
    setSyncStatus({
      state: isDriveConfigured(nextConfig, serverDriveConfiguredRef.current)
        ? 'idle'
        : 'unconfigured',
    });
  };

  // --- Coach 3-Stage Processing Turn ---
  const handleCoachSubmitTurn = async (input: {
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) => {
    const hadPhoto = Boolean(input.imageBase64);
    const userMsg: CoachChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      timestamp: new Date().toISOString(),
      text: input.text || undefined,
      hadPhoto,
    };

    setCoachMessages((prev) => [...prev.slice(-39), userMsg]);
    setIsCoachProcessing(true);
    setCoachProcessingLabel(hadPhoto ? 'Analyzing photo...' : 'Calculating nutrition...');

    const stageTimer = window.setTimeout(() => {
      setCoachProcessingLabel('Computing macros & micros...');
    }, 2400);

    // Build compact today workout summary for Coach Q&A context
    const completedNames = currentSchedule.exerciseIds
      .filter((id) => todayLogs[id]?.completed)
      .map((id) => gymState.masterExercises[id]?.name)
      .filter(Boolean);
    const todayWorkoutSummary = `${currentSchedule.name} (${currentSchedule.focus}) — ${completedNames.length}/${currentSchedule.exerciseIds.length} completed`;

    const recentMessages = coachMessages
      .slice(-6)
      .map((m) => ({
        role: m.role,
        text:
          m.text ||
          (m.meal
            ? `Logged ${m.meal.name} (${m.meal.macros.calories_kcal} kcal, P ${m.meal.macros.protein_g}g)`
            : ''),
      }))
      .filter((m) => m.text);

    const imagePayload = input.imageBase64;
    input.imageBase64 = undefined;

    try {
      const data = await processCoachTurnClient({
        text: input.text,
        imageBase64: imagePayload,
        imageMimeType: input.imageMimeType,
        date: todayKey,
        profile,
        todayLog: todayNutrition,
        todayWorkoutSummary,
        recentMessages,
      });

      // Stage 3: Auto-log meal / note & sync to Drive (zero confirmation popup, zero image storage)
      if (data.intent === 'meal_log' && data.meal) {
        const loggedMeal = data.meal;

        // 1. Update local todayLog & pinned macro strip immediately
        setTodayNutrition((prev) => {
          const base = prev.date === todayKey ? prev : createEmptyDailyNutritionLog(todayKey);
          const nextMeals = [...base.meals, loggedMeal];
          return {
            ...base,
            meals: nextMeals,
            totals: computeDailyTotals(nextMeals),
          };
        });

        const msgId = `a_${Date.now()}`;
        const srv = serverDriveConfiguredRef.current;
        const driveEnabled = isDriveConfigured(driveConfigRef.current, srv);

        setCoachMessages((prev) => [
          ...prev.slice(-39),
          {
            id: msgId,
            role: 'assistant',
            timestamp: new Date().toISOString(),
            intent: 'meal_log',
            text: data.reply,
            meal: loggedMeal,
            driveSynced: driveEnabled ? undefined : 'local',
          },
        ]);

        // 2. POST compact meal JSON to Apps Script (never includes image)
        if (driveEnabled) {
          setSyncStatus((prev) => ({ ...prev, state: 'syncing' }));
          try {
            await driveLogMeal(driveConfigRef.current, todayKey, loggedMeal, srv);
            setSyncStatus({ state: 'synced', lastSyncedAt: formatNowTime() });
            setCoachMessages((prev) =>
              prev.map((m) => (m.id === msgId ? { ...m, driveSynced: 'synced' } : m))
            );
          } catch (syncErr) {
            const errMsg = syncErr instanceof Error ? syncErr.message : 'Offline';
            setSyncStatus({ state: 'error', message: errMsg });
            setCoachMessages((prev) =>
              prev.map((m) => (m.id === msgId ? { ...m, driveSynced: 'error' } : m))
            );
          }
        }
      } else if (data.intent === 'note_or_symptom') {
        const noteText = data.note || input.text;
        const noteItem = {
          id: `note_${Date.now()}`,
          timestamp: new Date().toISOString(),
          note: noteText,
          profileObservation: data.profileObservation,
        };

        setTodayNutrition((prev) => {
          const base = prev.date === todayKey ? prev : createEmptyDailyNutritionLog(todayKey);
          return {
            ...base,
            notes: [...base.notes, noteItem],
          };
        });

        const msgId = `a_${Date.now()}`;
        const srv = serverDriveConfiguredRef.current;
        const driveEnabled = isDriveConfigured(driveConfigRef.current, srv);

        setCoachMessages((prev) => [
          ...prev.slice(-24),
          {
            id: msgId,
            role: 'assistant',
            timestamp: new Date().toISOString(),
            intent: 'note_or_symptom',
            text: data.reply || 'Logged.',
            noteLogged: true,
            driveSynced: driveEnabled ? undefined : 'local',
          },
        ]);

        if (driveEnabled) {
          setSyncStatus((prev) => ({ ...prev, state: 'syncing' }));
          try {
            await driveLogNote(
              driveConfigRef.current,
              todayKey,
              noteText,
              data.profileObservation,
              srv
            );
            setSyncStatus({ state: 'synced', lastSyncedAt: formatNowTime() });
            setCoachMessages((prev) =>
              prev.map((m) => (m.id === msgId ? { ...m, driveSynced: 'synced' } : m))
            );
          } catch (syncErr) {
            const errMsg = syncErr instanceof Error ? syncErr.message : 'Offline';
            setSyncStatus({ state: 'error', message: errMsg });
            setCoachMessages((prev) =>
              prev.map((m) => (m.id === msgId ? { ...m, driveSynced: 'error' } : m))
            );
          }
        }
      } else {
        setCoachMessages((prev) => [
          ...prev.slice(-24),
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            timestamp: new Date().toISOString(),
            intent: 'coach_question',
            text: data.reply || 'No response.',
          },
        ]);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Coach request failed.';
      setCoachMessages((prev) => [
        ...prev.slice(-24),
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          text: errMsg,
          error: true,
        },
      ]);
    } finally {
      window.clearTimeout(stageTimer);
      setIsCoachProcessing(false);
      setCoachProcessingLabel('');
    }
  };

  // --- Meal Delete, Habits & Reminder Handlers ---

  const handleDeleteMeal = (mealId: string) => {
    setTodayNutrition((prev) => {
      const nextMeals = prev.meals.filter((m) => m.id !== mealId);
      return {
        ...prev,
        meals: nextMeals,
        totals: computeDailyTotals(nextMeals),
      };
    });
    showToast('Meal removed.');
  };

  const handleUndoCoachTurn = (userMessageId: string): string | undefined => {
    const idx = coachMessages.findIndex((m) => m.id === userMessageId);
    if (idx === -1) return undefined;

    const userMsg = coachMessages[idx];
    const nextMsg = coachMessages[idx + 1];
    const removeAssistant = Boolean(nextMsg && nextMsg.role === 'assistant');

    // If the assistant reply logged a meal, remove it from today's totals too
    if (removeAssistant && nextMsg.meal?.id) {
      const mealIdToRemove = nextMsg.meal.id;
      setTodayNutrition((prev) => {
        const nextMeals = prev.meals.filter((m) => m.id !== mealIdToRemove);
        return {
          ...prev,
          meals: nextMeals,
          totals: computeDailyTotals(nextMeals),
        };
      });
    }

    setCoachMessages((prev) =>
      prev.filter((m, i) => i !== idx && !(removeAssistant && i === idx + 1))
    );
    showToast('Chat undone.');
    return userMsg.text || '';
  };

  const handleToggleHabit = (id: string) => {
    setHabitState((prev) => {
      const todayMap = prev.completions[todayKey] || {};
      const nextState: HabitState = {
        ...prev,
        completions: {
          ...prev.completions,
          [todayKey]: {
            ...todayMap,
            [id]: !todayMap[id],
          },
        },
      };
      scheduleDriveWorkoutSave('habits_log.json', nextState);
      return nextState;
    });
  };

  const handleAddHabit = (text: string, category: HabitCategory) => {
    setHabitState((prev) => {
      const nextState: HabitState = {
        ...prev,
        items: [...prev.items, { id: `h_${Date.now()}`, text, category }],
      };
      scheduleDriveWorkoutSave('habits_log.json', nextState);
      return nextState;
    });
  };

  const handleUpdateHabit = (id: string, text: string, category: HabitCategory) => {
    setHabitState((prev) => {
      const nextState: HabitState = {
        ...prev,
        items: prev.items.map((item) => (item.id === id ? { ...item, text, category } : item)),
      };
      scheduleDriveWorkoutSave('habits_log.json', nextState);
      return nextState;
    });
  };

  const handleDeleteHabit = (id: string) => {
    setHabitState((prev) => {
      const nextState: HabitState = {
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
      };
      scheduleDriveWorkoutSave('habits_log.json', nextState);
      return nextState;
    });
  };

  const handleMoveHabit = (id: string, direction: 'up' | 'down') => {
    setHabitState((prev) => {
      const target = prev.items.find((i) => i.id === id);
      if (!target) return prev;
      const sameCategoryIndices = prev.items
        .map((item, idx) => (item.category === target.category ? idx : -1))
        .filter((idx) => idx !== -1);
      const pos = sameCategoryIndices.indexOf(prev.items.findIndex((i) => i.id === id));
      const swapPos = direction === 'up' ? pos - 1 : pos + 1;
      if (swapPos < 0 || swapPos >= sameCategoryIndices.length) return prev;

      const idxA = sameCategoryIndices[pos];
      const idxB = sameCategoryIndices[swapPos];
      const nextItems = [...prev.items];
      [nextItems[idxA], nextItems[idxB]] = [nextItems[idxB], nextItems[idxA]];

      const nextState: HabitState = { ...prev, items: nextItems };
      scheduleDriveWorkoutSave('habits_log.json', nextState);
      return nextState;
    });
  };

  const handleSaveReminderSettings = async (next: ReminderSettings) => {
    setReminderSettings(next);
    const isSubmittedToday = Boolean(habitState.submittedDates?.[todayKey]);
    await syncDailyReminders(next, isSubmittedToday);
  };

  const handleSaveJournal = (text: string) => {
    setHabitState((prev) => {
      const todayMap = prev.completions[todayKey] || {};
      const writeItem = prev.items.find(
        (i) => i.id === WRITE_HABIT_ID || i.text.toLowerCase().includes('50 words')
      );
      const nextState: HabitState = {
        ...prev,
        journalEntries: {
          ...(prev.journalEntries || {}),
          [todayKey]: text,
        },
        completions: {
          ...prev.completions,
          [todayKey]: {
            ...todayMap,
            ...(writeItem ? { [writeItem.id]: true } : {}),
          },
        },
      };
      scheduleDriveWorkoutSave('habits_log.json', nextState);
      return nextState;
    });
    showToast('Journal saved & checked off.');
  };

  const handleSubmitDay = async () => {
    const nowIso = new Date().toISOString();
    setHabitState((prev) => {
      const nextState: HabitState = {
        ...prev,
        submittedDates: {
          ...(prev.submittedDates || {}),
          [todayKey]: nowIso,
        },
      };
      scheduleDriveWorkoutSave('habits_log.json', nextState);
      return nextState;
    });
    await syncDailyReminders(reminderSettings, true);
    showToast('Day submitted! Night reminders stopped until tomorrow.');
  };

  const handleResetFullBodyStarter = () => {
    setGymState((prev) => {
      const nextSchedules = DEFAULT_SCHEDULES;
      scheduleDriveWorkoutSave('workouts_catalog.json', {
        masterExercises: prev.masterExercises,
        schedules: nextSchedules,
      });
      return {
        ...prev,
        schedules: nextSchedules,
      };
    });
  };

  // --- Existing Workout & Weight Handlers (with Drive Sync hooks) ---

  const handleToggleComplete = (exerciseId: string) => {
    setGymState((prev) => {
      const logs = prev.dailyLogs[todayKey] || {};
      const currentLog = logs[exerciseId];
      const masterEx = prev.masterExercises[exerciseId];
      const currentWeights = currentLog?.weights || masterEx?.defaultWeights || [0, 0, 0];

      const updatedLog: ExerciseLogState = {
        completed: currentLog ? !currentLog.completed : true,
        weights: currentWeights,
        difficulty: currentLog?.difficulty,
        settings: currentLog?.settings || masterEx?.settings,
      };

      const nextDailyLogs = {
        ...prev.dailyLogs,
        [todayKey]: {
          ...logs,
          [exerciseId]: updatedLog,
        },
      };

      scheduleDriveWorkoutSave('workouts_log.json', { dailyLogs: nextDailyLogs });

      return {
        ...prev,
        dailyLogs: nextDailyLogs,
      };
    });
  };

  const handleOpenCalibration = (exercise: ExerciseDefinition) => {
    setCalibratingExercise(exercise);
  };

  const handleSaveWeights = (
    newWeights: number[],
    difficulty?: 'Easy' | 'Good' | 'Hard',
    settings?: { speed?: string; incline?: string; resistance?: string },
    newUnit?: 'kg' | 'reps' | 'sec' | 'min'
  ) => {
    if (!calibratingExercise) return;
    const exId = calibratingExercise.id;

    setGymState((prev) => {
      const master = { ...prev.masterExercises };
      if (master[exId]) {
        master[exId] = {
          ...master[exId],
          defaultWeights: newWeights,
          unit: newUnit || master[exId].unit,
          settings: settings ? { ...master[exId].settings, ...settings } : master[exId].settings,
        };
      }

      const logs = prev.dailyLogs[todayKey] || {};
      const existing = logs[exId];

      const updatedLogs = {
        ...logs,
        [exId]: {
          completed: existing?.completed || false,
          weights: newWeights,
          difficulty: difficulty ?? existing?.difficulty,
          settings: settings ? { ...existing?.settings, ...settings } : existing?.settings,
        },
      };

      const nextDailyLogs = {
        ...prev.dailyLogs,
        [todayKey]: updatedLogs,
      };

      scheduleDriveWorkoutSave('workouts_catalog.json', {
        masterExercises: master,
        schedules: prev.schedules,
      });
      scheduleDriveWorkoutSave('workouts_log.json', { dailyLogs: nextDailyLogs });

      return {
        ...prev,
        masterExercises: master,
        dailyLogs: nextDailyLogs,
      };
    });
  };

  const handleSwapExercise = (newExerciseId: string) => {
    if (!calibratingExercise) return;
    const oldExId = calibratingExercise.id;
    const activeScheduleId = gymState.isHomeMode ? 'wfh' : gymState.currentDayId;
    const activeSchedule = gymState.schedules[activeScheduleId];
    if (!activeSchedule) return;

    const newExerciseIds = activeSchedule.exerciseIds.map((id) =>
      id === oldExId ? newExerciseId : id
    );

    setGymState((prev) => {
      const nextSchedules = {
        ...prev.schedules,
        [activeScheduleId]: {
          ...activeSchedule,
          exerciseIds: newExerciseIds,
        },
      };
      scheduleDriveWorkoutSave('workouts_catalog.json', {
        masterExercises: prev.masterExercises,
        schedules: nextSchedules,
      });
      return {
        ...prev,
        schedules: nextSchedules,
      };
    });
  };

  const handleAddToToday = (exerciseId: string) => {
    const activeScheduleId = gymState.isHomeMode ? 'wfh' : gymState.currentDayId;
    const activeSchedule = gymState.schedules[activeScheduleId];
    if (!activeSchedule) return;

    if (activeSchedule.exerciseIds.includes(exerciseId)) {
      showToast('Already in today’s routine.');
      return;
    }

    setGymState((prev) => {
      const nextSchedules = {
        ...prev.schedules,
        [activeScheduleId]: {
          ...activeSchedule,
          exerciseIds: [...activeSchedule.exerciseIds, exerciseId],
        },
      };
      scheduleDriveWorkoutSave('workouts_catalog.json', {
        masterExercises: prev.masterExercises,
        schedules: nextSchedules,
      });
      return {
        ...prev,
        schedules: nextSchedules,
      };
    });
    showToast('Added to today’s routine.');
  };

  const handleUpdateSchedule = (scheduleId: string, exerciseIds: string[]) => {
    setGymState((prev) => {
      const nextSchedules = {
        ...prev.schedules,
        [scheduleId]: {
          ...prev.schedules[scheduleId],
          exerciseIds,
        },
      };
      scheduleDriveWorkoutSave('workouts_catalog.json', {
        masterExercises: prev.masterExercises,
        schedules: nextSchedules,
      });
      return {
        ...prev,
        schedules: nextSchedules,
      };
    });
  };

  const handleAddCustomExercise = (newEx: ExerciseDefinition) => {
    setGymState((prev) => {
      const nextMaster = {
        ...prev.masterExercises,
        [newEx.id]: newEx,
      };
      scheduleDriveWorkoutSave('workouts_catalog.json', {
        masterExercises: nextMaster,
        schedules: prev.schedules,
      });
      return {
        ...prev,
        masterExercises: nextMaster,
      };
    });
  };

  const handleUpdateWeight = (newWeight: number, date?: string) => {
    const targetDate = date || todayKey;
    setGymState((prev) => {
      const historyWithoutTarget = prev.bodyWeight.history.filter((h) => h.date !== targetDate);
      const nextBodyWeight = {
        ...prev.bodyWeight,
        currentKg: targetDate === todayKey ? newWeight : prev.bodyWeight.currentKg,
        history: [...historyWithoutTarget, { date: targetDate, weightKg: newWeight }],
      };
      scheduleDriveWorkoutSave('weight_log.json', { bodyWeight: nextBodyWeight });
      return {
        ...prev,
        bodyWeight: nextBodyWeight,
      };
    });
  };

  const handleDeleteWeight = (dateToDelete: string) => {
    setGymState((prev) => {
      const nextBodyWeight = {
        ...prev.bodyWeight,
        history: prev.bodyWeight.history.filter((h) => h.date !== dateToDelete),
      };
      scheduleDriveWorkoutSave('weight_log.json', { bodyWeight: nextBodyWeight });
      return {
        ...prev,
        bodyWeight: nextBodyWeight,
      };
    });
  };

  const handleRestoreState = (restored: GymState) => {
    setGymState(restored);
    scheduleDriveWorkoutSave('workouts_catalog.json', {
      masterExercises: restored.masterExercises,
      schedules: restored.schedules,
    });
    scheduleDriveWorkoutSave('workouts_log.json', { dailyLogs: restored.dailyLogs });
    scheduleDriveWorkoutSave('weight_log.json', { bodyWeight: restored.bodyWeight });
  };

  const currentCalibratingWeights: number[] = calibratingExercise
    ? todayLogs[calibratingExercise.id]?.weights || calibratingExercise.defaultWeights
    : [0, 0, 0];

  const currentCalibratingDifficulty = calibratingExercise
    ? todayLogs[calibratingExercise.id]?.difficulty
    : undefined;

  const currentCalibratingSettings = calibratingExercise
    ? todayLogs[calibratingExercise.id]?.settings || calibratingExercise.settings
    : undefined;

  return (
    <div className="h-[100dvh] w-full bg-[#14171f] text-[#e2e8f0] flex flex-col overflow-hidden font-sans select-none antialiased">
      {/* Top Header Bar */}
      <TopNav
        activeTab={activeTab}
        onSelectTab={(t) => setActiveTab(t)}
        onOpenMenu={() => setIsMenuOpen(true)}
      />

      {/* Main View Display */}
      <main
        className={
          activeTab === 'coach'
            ? 'flex-1 min-h-0 flex flex-col overflow-hidden'
            : 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden'
        }
      >
        {activeTab === 'coach' && (
          <CoachView
            profile={profile}
            todayLog={todayNutrition}
            messages={coachMessages}
            isProcessing={isCoachProcessing}
            processingLabel={coachProcessingLabel}
            onSubmitTurn={handleCoachSubmitTurn}
            onDeleteMeal={handleDeleteMeal}
            onUndoTurn={handleUndoCoachTurn}
          />
        )}

        {activeTab === 'habits' && (
          <ChecklistView
            items={habitState.items}
            todayCompletions={habitState.completions[todayKey] || {}}
            todaySubmittedAt={habitState.submittedDates?.[todayKey]}
            todayJournalText={habitState.journalEntries?.[todayKey] || ''}
            reminderSettings={reminderSettings}
            onToggleItem={handleToggleHabit}
            onSaveJournal={handleSaveJournal}
            onAddItem={handleAddHabit}
            onUpdateItem={handleUpdateHabit}
            onDeleteItem={handleDeleteHabit}
            onMoveItem={handleMoveHabit}
            onSubmitDay={handleSubmitDay}
            onJumpToMeals={() => setActiveTab('coach')}
          />
        )}

        {activeTab === 'today' && (
          <TodayView
            currentDaySchedule={currentSchedule}
            allSchedules={gymState.schedules}
            masterExercises={gymState.masterExercises}
            todayLogs={todayLogs}
            isHomeMode={gymState.isHomeMode}
            onToggleHomeMode={() =>
              setGymState((prev) => ({ ...prev, isHomeMode: !prev.isHomeMode }))
            }
            onSelectSchedule={(schId) =>
              setGymState((prev) => ({
                ...prev,
                currentDayId: schId === 'wfh' ? prev.currentDayId : schId,
                isHomeMode: schId === 'wfh',
              }))
            }
            onToggleComplete={handleToggleComplete}
            onOpenCalibration={handleOpenCalibration}
          />
        )}

        {activeTab === 'equipment' && (
          <EquipmentView
            masterExercises={gymState.masterExercises}
            onOpenCalibration={handleOpenCalibration}
          />
        )}

        {activeTab === 'muscles' && (
          <MusclesView
            masterExercises={gymState.masterExercises}
            onOpenCalibration={handleOpenCalibration}
            onAddToToday={handleAddToToday}
          />
        )}

        {activeTab === 'weight' && (
          <WeightView
            currentWeightKg={gymState.bodyWeight.currentKg}
            goalWeightKg={gymState.bodyWeight.goalKg}
            history={gymState.bodyWeight.history}
            onUpdateWeight={handleUpdateWeight}
            onDeleteWeight={handleDeleteWeight}
          />
        )}
      </main>

      {/* Bottom Navigation Bar */}
      <BottomNav activeTab={activeTab} onSelectTab={(t) => setActiveTab(t)} />

      {/* Subtle Toast Banner */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-[#1c202a] border border-[#10b981]/50 text-xs font-medium text-[#e2e8f0] shadow-xl">
          {toast}
        </div>
      )}

      {/* Long-Press Weight & Limit Modal */}
      {calibratingExercise && (
        <CalibrationModal
          exercise={calibratingExercise}
          currentWeights={currentCalibratingWeights}
          currentDifficulty={currentCalibratingDifficulty}
          currentSettings={currentCalibratingSettings}
          allExercises={gymState.masterExercises}
          onSaveWeights={handleSaveWeights}
          onSwapExercise={handleSwapExercise}
          onClose={() => setCalibratingExercise(null)}
        />
      )}

      {/* Top-Right ⋮ Overflow Menu Sheet */}
      {isMenuOpen && (
        <MenuSheet
          gymState={gymState}
          driveConfig={driveConfig}
          serverDriveConfigured={serverDriveConfigured}
          syncStatus={syncStatus}
          reminderSettings={reminderSettings}
          onSaveReminderSettings={handleSaveReminderSettings}
          onSaveDriveConfig={handleSaveDriveConfig}
          onSyncNow={handleSyncFromDrive}
          onUpdateSchedule={handleUpdateSchedule}
          onResetFullBodyStarter={handleResetFullBodyStarter}
          onAddCustomExercise={handleAddCustomExercise}
          onRestoreState={handleRestoreState}
          onClose={() => setIsMenuOpen(false)}
        />
      )}
    </div>
  );
}
