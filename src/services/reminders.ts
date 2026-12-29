import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ReminderSettings } from '../types/gym.ts';

const REMINDERS_STORAGE_KEY = 'gym_reminders_settings_v1';

const CHANNEL_ID = 'health_daily_reminders';
const NIGHT_ACTION_TYPE_ID = 'NIGHT_CLOSING_ACTIONS';

const ID_BREAKFAST = 101;
const ID_LUNCH = 102;
const ID_NIGHT = 103;
const ID_SNOOZE = 104;
const ID_TEST = 109;

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  breakfastTime: '09:30',
  lunchTime: '15:00',
  nightTime: '22:00',
  snoozeMinutes: 30,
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
      name: 'Daily Meals & Checklist',
      description: 'Meal logging prompts and 10 PM closing checklist',
      importance: 4,
      visibility: 1,
      vibration: true,
    });

    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: NIGHT_ACTION_TYPE_ID,
          actions: [
            { id: 'snooze_30', title: 'Snooze 30m' },
            { id: 'open_checklist', title: 'Open Checklist' },
          ],
        },
      ],
    });

    return true;
  } catch (err) {
    console.error('Notification setup error:', err);
    return false;
  }
}

export async function syncDailyReminders(settings: ReminderSettings): Promise<boolean> {
  saveReminderSettings(settings);
  if (!isNativeAndroid()) return false;

  const ready = await ensureNotificationSetup();
  if (!ready) return false;

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: ID_BREAKFAST }, { id: ID_LUNCH }, { id: ID_NIGHT }],
    });

    if (!settings.enabled) return true;

    const bTime = parseHHMM(settings.breakfastTime, 9, 30);
    const lTime = parseHHMM(settings.lunchTime, 15, 0);
    const nTime = parseHHMM(settings.nightTime, 22, 0);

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
        {
          id: ID_NIGHT,
          title: 'Night Closing Checklist',
          body: 'Log dinner, check off daily habits, brush teeth & take night meds.',
          channelId: CHANNEL_ID,
          actionTypeId: NIGHT_ACTION_TYPE_ID,
          schedule: {
            on: { hour: nTime.hour, minute: nTime.minute },
            repeats: true,
            allowWhileIdle: true,
          },
          extra: { route: 'habits' },
        },
      ],
    });

    return true;
  } catch (err) {
    console.error('Failed to schedule reminders:', err);
    return false;
  }
}

export async function snoozeNightChecklist(minutes = 30): Promise<string> {
  const triggerAt = new Date(Date.now() + minutes * 60 * 1000);
  const iso = triggerAt.toISOString();

  const current = loadReminderSettings();
  saveReminderSettings({ ...current, snoozedUntil: iso });

  if (isNativeAndroid()) {
    const ready = await ensureNotificationSetup();
    if (ready) {
      await LocalNotifications.cancel({ notifications: [{ id: ID_SNOOZE }] });
      await LocalNotifications.schedule({
        notifications: [
          {
            id: ID_SNOOZE,
            title: 'Night Closing Checklist (Snoozed)',
            body: 'Finish your night checklist: dinner log, brushing, and night meds.',
            channelId: CHANNEL_ID,
            actionTypeId: NIGHT_ACTION_TYPE_ID,
            schedule: {
              at: triggerAt,
              allowWhileIdle: true,
            },
            extra: { route: 'habits' },
          },
        ],
      });
    }
  }

  return iso;
}

export async function sendTestReminder(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  const ready = await ensureNotificationSetup();
  if (!ready) return false;

  await LocalNotifications.schedule({
    notifications: [
      {
        id: ID_TEST,
        title: 'Night Closing Checklist (Test)',
        body: 'Tap Snooze 30m or Open Checklist to test notification actions.',
        channelId: CHANNEL_ID,
        actionTypeId: NIGHT_ACTION_TYPE_ID,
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

export function attachNotificationListeners(onNavigate: (tab: 'coach' | 'habits') => void, onSnoozed: (iso: string) => void): () => void {
  if (!isNativeAndroid()) return () => {};

  const handlePromise = LocalNotifications.addListener('localNotificationActionPerformed', async (event) => {
    const actionId = event.actionId;
    const route = event.notification?.extra?.route as string | undefined;

    if (actionId === 'snooze_30') {
      const settings = loadReminderSettings();
      const iso = await snoozeNightChecklist(settings.snoozeMinutes || 30);
      onSnoozed(iso);
      return;
    }

    if (actionId === 'open_checklist' || route === 'habits') {
      onNavigate('habits');
    } else if (route === 'coach') {
      onNavigate('coach');
    }
  });

  return () => {
    void handlePromise.then((handle) => handle.remove());
  };
}
