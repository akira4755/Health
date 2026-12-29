import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ReminderSettings } from '../types/gym.ts';

const REMINDERS_STORAGE_KEY = 'gym_reminders_settings_v2';

const CHANNEL_ID = 'health_daily_reminders';

const ID_BREAKFAST = 101;
const ID_LUNCH = 102;
const ID_TEST = 109;

// 24 persistent 10-minute slots from 10:00 PM to 01:50 AM (stops at 2:00 AM reset)
const NIGHT_NAG_START_ID = 200;
const NIGHT_NAG_COUNT = 24;

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  breakfastTime: '09:30',
  lunchTime: '15:00',
  nightTime: '22:00',
};

export function loadReminderSettings(): ReminderSettings {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
      return {
        ...DEFAULT_REMINDER_SETTINGS,
        ...parsed,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_REMINDER_SETTINGS };
}

export function saveReminderSettings(settings: ReminderSettings): void {
  try {
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function parseHHMM(hhmm: string, fallbackHour: number, fallbackMinute: number): { hour: number; minute: number } {
  const parts = (hhmm || '').split(':');
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isInteger(h) && h >= 0 && h <= 23 && Number.isInteger(m) && m >= 0 && m <= 59) {
    return { hour: h, minute: m };
  }
  return { hour: fallbackHour, minute: fallbackMinute };
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform();
}

export async function ensureNotificationSetup(): Promise<boolean> {
  if (!isNativeAndroid()) return false;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return false;
    }

    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Daily Meals & Habit Tracker',
      description: 'Meal logging prompts and persistent night habit checklist reminders',
      importance: 4,
      visibility: 1,
      vibration: true,
    });

    return true;
  } catch (err) {
    console.error('Notification setup error:', err);
    return false;
  }
}

function getAllNightNagIds(): { id: number }[] {
  return Array.from({ length: NIGHT_NAG_COUNT }, (_, i) => ({ id: NIGHT_NAG_START_ID + i }));
}

/**
 * Schedules:
 * - Breakfast & Lunch daily repeating meal reminders.
 * - Night habit checklist repeating every 10 minutes from nightTime (default 22:00) until 01:50 AM,
 *   unless today is already submitted (in which case it schedules starting tomorrow at nightTime).
 */
export async function syncDailyReminders(
  settings: ReminderSettings,
  isTodaySubmitted = false
): Promise<boolean> {
  saveReminderSettings(settings);
  if (!isNativeAndroid()) return false;

  const ready = await ensureNotificationSetup();
  if (!ready) return false;

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: ID_BREAKFAST }, { id: ID_LUNCH }, ...getAllNightNagIds()],
    });

    if (!settings.enabled) return true;

    const bTime = parseHHMM(settings.breakfastTime, 9, 30);
    const lTime = parseHHMM(settings.lunchTime, 15, 0);
    const nTime = parseHHMM(settings.nightTime, 22, 0);

    const now = new Date();
    // Anchor base start time for the night 10-min nag window
    const startNight = new Date(now);
    // If currently between 00:00 and 01:59, tonight's window started yesterday at nTime
    if (now.getHours() < 2) {
      startNight.setDate(startNight.getDate() - 1);
    }
    startNight.setHours(nTime.hour, nTime.minute, 0, 0);

    // If today is already submitted, shift the entire night nag series to tomorrow
    if (isTodaySubmitted) {
      startNight.setDate(startNight.getDate() + 1);
    }

    // Cutoff is 02:00 AM after startNight
    const cutoff = new Date(startNight);
    cutoff.setDate(cutoff.getDate() + 1);
    cutoff.setHours(2, 0, 0, 0);

    const nightNotifications = [];
    for (let i = 0; i < NIGHT_NAG_COUNT; i++) {
      const fireAt = new Date(startNight.getTime() + i * 10 * 60 * 1000);
      if (fireAt >= cutoff) break;
      if (fireAt.getTime() <= now.getTime() + 5000) continue;

      nightNotifications.push({
        id: NIGHT_NAG_START_ID + i,
        title: i === 0 ? 'Night Closing Checklist' : 'Habit Tracker Still Open',
        body:
          i === 0
            ? 'Finish your daily habits, write 50 words, and tap Submit Day.'
            : 'Complete your night checklist and tap Submit Day to stop reminders.',
        channelId: CHANNEL_ID,
        schedule: {
          at: fireAt,
          allowWhileIdle: true,
        },
        extra: { route: 'habits' },
      });
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: ID_BREAKFAST,
          title: 'Breakfast Log',
          body: 'Type what you ate for breakfast to log macros & micros.',
          channelId: CHANNEL_ID,
          schedule: {
            on: { hour: bTime.hour, minute: bTime.minute },
            repeats: true,
            allowWhileIdle: true,
          },
          extra: { route: 'coach' },
        },
        {
          id: ID_LUNCH,
          title: 'Lunch Log',
          body: 'Type what you ate for lunch to log macros & micros.',
          channelId: CHANNEL_ID,
          schedule: {
            on: { hour: lTime.hour, minute: lTime.minute },
            repeats: true,
            allowWhileIdle: true,
          },
          extra: { route: 'coach' },
        },
        ...nightNotifications,
      ],
    });

    return true;
  } catch (err) {
    console.error('Failed to schedule reminders:', err);
    return false;
  }
}

export async function sendTestReminder(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  const ready = await ensureNotificationSetup();
  if (!ready) return false;

  await LocalNotifications.schedule({
    notifications: [
      {
        id: ID_TEST,
        title: 'Habit Tracker Reminder (Test)',
        body: 'Tap to open Habits and test Submit Day.',
        channelId: CHANNEL_ID,
        schedule: {
          at: new Date(Date.now() + 5000),
          allowWhileIdle: true,
        },
        extra: { route: 'habits' },
      },
    ],
  });
  return true;
}

export function attachNotificationListeners(onNavigate: (tab: 'coach' | 'habits') => void): () => void {
  if (!isNativeAndroid()) return () => {};

  const handlePromise = LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const route = event.notification?.extra?.route as string | undefined;
    if (route === 'habits') {
      onNavigate('habits');
    } else if (route === 'coach') {
      onNavigate('coach');
    }
  });

  return () => {
    void handlePromise.then((handle) => handle.remove());
  };
}
