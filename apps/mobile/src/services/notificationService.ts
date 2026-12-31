import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import type { Habit } from '../domain/habits';
import { computeIntervalSlots, type Reminder } from '../domain/reminders';

export const REMINDER_CHANNEL_ID = 'gritlog-reminders';
export const REMINDER_ID_PREFIX = 'gritlog-rem:';
export const HABIT_ALARM_CHANNEL_ID = 'gritlog-habit-alarms';
export const HABIT_ID_PREFIX = 'gritlog-hab:';
export const LIVE_WORKOUT_CHANNEL_ID = 'gritlog-live-workout';
export const LIVE_WORKOUT_NOTIFICATION_ID = 'gritlog-live-workout-ongoing';
export const REST_DONE_NOTIFICATION_ID = 'gritlog-rest-complete';
const MAX_SCHEDULED_REMINDER_SLOTS = 320;
const MAX_SCHEDULED_HABIT_SLOTS = 120;

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch (err) {
    console.warn('[gritlog/notifications] setNotificationHandler failed:', err);
  }
}

let liveChannelReady = false;
let reminderChannelReady = false;
let habitAlarmChannelReady = false;
let channelApiUnavailable = false;
let liveNotifActionInFlight = false;

export async function ensureNotificationChannel(): Promise<{
  reminderReady: boolean;
  habitAlarmReady: boolean;
  liveReady: boolean;
}> {
  if (Platform.OS !== 'android') {
    reminderChannelReady = true;
    habitAlarmChannelReady = true;
    liveChannelReady = true;
    return { reminderReady: true, habitAlarmReady: true, liveReady: true };
  }
  if (channelApiUnavailable) {
    return {
      reminderReady: reminderChannelReady,
      habitAlarmReady: habitAlarmChannelReady,
      liveReady: liveChannelReady,
    };
  }

  try {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Gritlog Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#F3F1EA',
    });
    reminderChannelReady = true;
  } catch (err) {
    reminderChannelReady = false;
    channelApiUnavailable = true;
    console.warn(
      '[gritlog/notifications] Notification channels unavailable in this runtime (Expo Go SDK 58 limitation; works in standalone APK):',
      err,
    );
    return { reminderReady: false, habitAlarmReady: false, liveReady: false };
  }

  try {
    await Notifications.setNotificationChannelAsync(HABIT_ALARM_CHANNEL_ID, {
      name: 'Habit Alarms',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 350, 180, 350, 180, 350],
      sound: 'default',
      bypassDnd: false,
      lightColor: '#F3F1EA',
    });
    habitAlarmChannelReady = true;
  } catch {
    habitAlarmChannelReady = false;
  }

  try {
    // Do NOT pass `sound: null` explicitly — Android SDK 58 Kotlin bridge can NPE on explicit null.
    // AndroidImportance.LOW is silent by OS design with zero buzz or chime.
    await Notifications.setNotificationChannelAsync(LIVE_WORKOUT_CHANNEL_ID, {
      name: 'Live Workout',
      importance: Notifications.AndroidImportance.LOW,
      enableVibrate: false,
      enableLights: false,
      showBadge: false,
    });
    liveChannelReady = true;
  } catch {
    liveChannelReady = false;
  }

  return {
    reminderReady: reminderChannelReady,
    habitAlarmReady: habitAlarmChannelReady,
    liveReady: liveChannelReady,
  };
}

export interface PermissionCheckResult {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
  error?: string;
}

export async function requestNotificationPermissions(): Promise<PermissionCheckResult> {
  configureNotificationHandler();
  // Create channel best-effort BEFORE checking permissions so Android 13+ sees an active channel
  await ensureNotificationChannel();

  try {
    const existing = await Notifications.getPermissionsAsync();
    const isGranted =
      Boolean(existing.granted) || existing.status === 'granted';
    if (isGranted) {
      return {
        granted: true,
        status: existing.status,
        canAskAgain: Boolean(existing.canAskAgain),
      };
    }

    const asked = await Notifications.requestPermissionsAsync();
    const askedGranted =
      Boolean(asked.granted) || asked.status === 'granted';
    return {
      granted: askedGranted,
      status: asked.status,
      canAskAgain: Boolean(asked.canAskAgain),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[gritlog/notifications] permission error:', msg);
    return {
      granted: false,
      status: 'error',
      canAskAgain: false,
      error: msg,
    };
  }
}

export async function checkNotificationPermissionStatus(): Promise<PermissionCheckResult> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    const isGranted = Boolean(existing.granted) || existing.status === 'granted';
    return {
      granted: isGranted,
      status: existing.status,
      canAskAgain: Boolean(existing.canAskAgain),
    };
  } catch (err) {
    return {
      granted: false,
      status: 'error',
      canAskAgain: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function syncAllReminderNotifications(reminders: Reminder[]): Promise<number> {
  try {
    configureNotificationHandler();
    const { reminderReady } = await ensureNotificationChannel();

    const perms = await Notifications.getPermissionsAsync();
    const isGranted = Boolean(perms.granted) || perms.status === 'granted';

    // Only cancel gritlog reminder notifications — NEVER cancel live workout or rest-complete alerts!
    try {
      const existing = await Notifications.getAllScheduledNotificationsAsync();
      for (const item of existing) {
        if (item.identifier?.startsWith(REMINDER_ID_PREFIX)) {
          await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
        }
      }
    } catch {
      // Non-fatal in Expo Go
    }

    if (!isGranted) return 0;

    let scheduledCount = 0;

    for (const rem of reminders) {
      if (!rem.enabled) continue;
      if (scheduledCount >= MAX_SCHEDULED_REMINDER_SLOTS) break;

      const content: Notifications.NotificationContentInput = {
        title: rem.title,
        body: rem.body || 'Reminder from gritlog',
        sound: true,
        data: { type: 'reminder', reminderId: rem.id, templateKey: rem.templateKey },
      };

      const channelProp =
        Platform.OS === 'android' && reminderReady ? { channelId: REMINDER_CHANNEL_ID } : {};

      if (rem.scheduleType === 'interval') {
        const slots = computeIntervalSlots(
          rem.startHour,
          rem.startMinute,
          rem.endHour,
          rem.endMinute,
          rem.intervalMinutes,
        );
        for (const slot of slots) {
          if (scheduledCount >= MAX_SCHEDULED_REMINDER_SLOTS) break;
          await Notifications.scheduleNotificationAsync({
            identifier: `${REMINDER_ID_PREFIX}${rem.id}:${slot.hour}-${slot.minute}`,
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: slot.hour,
              minute: slot.minute,
              ...channelProp,
            },
          });
          scheduledCount += 1;
        }
      } else {
        const allDays = rem.days.length === 0 || rem.days.length === 7;
        if (allDays) {
          await Notifications.scheduleNotificationAsync({
            identifier: `${REMINDER_ID_PREFIX}${rem.id}:daily:${rem.startHour}-${rem.startMinute}`,
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: rem.startHour,
              minute: rem.startMinute,
              ...channelProp,
            },
          });
          scheduledCount += 1;
        } else {
          // Expo WEEKLY weekday uses 1 = Sunday .. 7 = Saturday
          for (const d of rem.days) {
            if (scheduledCount >= MAX_SCHEDULED_REMINDER_SLOTS) break;
            const weekday = (d % 7) + 1;
            await Notifications.scheduleNotificationAsync({
              identifier: `${REMINDER_ID_PREFIX}${rem.id}:w${weekday}:${rem.startHour}-${rem.startMinute}`,
              content,
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday,
                hour: rem.startHour,
                minute: rem.startMinute,
                ...channelProp,
              },
            });
            scheduledCount += 1;
          }
        }
      }
    }

    return scheduledCount;
  } catch (err) {
    console.warn('[gritlog/notifications] syncAllReminderNotifications failed:', err);
    return 0;
  }
}

export async function syncAllHabitNotifications(habits: Habit[]): Promise<number> {
  try {
    configureNotificationHandler();
    const { reminderReady, habitAlarmReady } = await ensureNotificationChannel();

    const perms = await Notifications.getPermissionsAsync();
    const isGranted = Boolean(perms.granted) || perms.status === 'granted';

    // Only cancel gritlog habit notifications — never touch reminders or live workout alerts
    try {
      const existing = await Notifications.getAllScheduledNotificationsAsync();
      for (const item of existing) {
        if (item.identifier?.startsWith(HABIT_ID_PREFIX)) {
          await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
        }
      }
    } catch {
      // Non-fatal in Expo Go
    }

    if (!isGranted) return 0;

    let scheduledCount = 0;

    for (const habit of habits) {
      if (habit.archived || !habit.reminderEnabled || habit.reminderTimes.length === 0) {
        continue;
      }
      if (scheduledCount >= MAX_SCHEDULED_HABIT_SLOTS) break;

      const body =
        habit.direction === 'quit'
          ? 'Stay strong — keep your streak alive today.'
          : habit.kind === 'measurable'
            ? `Target: ${habit.targetValue}${habit.unit ? ` ${habit.unit}` : ''}`
            : habit.repeatGoal === 'weekly'
              ? `Weekly goal: ${habit.targetValue}× this week`
              : 'Time to check in on your habit.';

      const content: Notifications.NotificationContentInput = {
        title: habit.name,
        body,
        sound: true,
        data: { type: 'habit', habitId: habit.id },
      };

      for (const slot of habit.reminderTimes) {
        if (scheduledCount >= MAX_SCHEDULED_HABIT_SLOTS) break;

        const targetChannel = slot.alarm
          ? habitAlarmReady
            ? HABIT_ALARM_CHANNEL_ID
            : reminderReady
              ? REMINDER_CHANNEL_ID
              : undefined
          : reminderReady
            ? REMINDER_CHANNEL_ID
            : undefined;
        const channelProp =
          Platform.OS === 'android' && targetChannel ? { channelId: targetChannel } : {};

        const allDays = !slot.days || slot.days.length === 0 || slot.days.length === 7;
        if (allDays) {
          await Notifications.scheduleNotificationAsync({
            identifier: `${HABIT_ID_PREFIX}${habit.id}:${slot.id}:daily`,
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: slot.hour,
              minute: slot.minute,
              ...channelProp,
            },
          });
          scheduledCount += 1;
        } else {
          for (const d of slot.days) {
            if (scheduledCount >= MAX_SCHEDULED_HABIT_SLOTS) break;
            const weekday = (d % 7) + 1;
            await Notifications.scheduleNotificationAsync({
              identifier: `${HABIT_ID_PREFIX}${habit.id}:${slot.id}:w${weekday}`,
              content,
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday,
                hour: slot.hour,
                minute: slot.minute,
                ...channelProp,
              },
            });
            scheduledCount += 1;
          }
        }
      }
    }

    return scheduledCount;
  } catch (err) {
    console.warn('[gritlog/notifications] syncAllHabitNotifications failed:', err);
    return 0;
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await Linking.sendIntent('android.settings.REQUEST_SCHEDULE_EXACT_ALARM');
      return;
    } catch {
      // Fallback for older Android versions or restricted ROMs
    }
  }
  await Linking.openSettings();
}

export async function sendTestNotification(
  title: string,
  body: string,
): Promise<{ ok: boolean; error?: string; status?: string }> {
  const perm = await requestNotificationPermissions();
  if (!perm.granted) {
    return { ok: false, error: perm.error, status: perm.status };
  }
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: body || 'Notifications are working on your device.',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        repeats: false,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[gritlog/notifications] test notification failed:', msg);
    return { ok: false, error: msg };
  }
}

export interface OngoingWorkoutNotifInfo {
  exerciseName: string;
  workoutTitle: string;
  startedAtLabel: string;
  completedSets: number;
  totalSets: number;
  paused: boolean;
}

/**
 * Posts a silent ongoing workout notification when the app is minimized so the
 * user knows the session timer is still running and can tap straight back into
 * the Live Workout screen.
 */
export async function showOngoingWorkoutNotification(
  info: OngoingWorkoutNotifInfo,
): Promise<void> {
  if (liveNotifActionInFlight) return;
  liveNotifActionInFlight = true;
  try {
    configureNotificationHandler();
    const { liveReady } = await ensureNotificationChannel();
    const perms = await Notifications.getPermissionsAsync();
    const isGranted = Boolean(perms.granted) || perms.status === 'granted';
    if (!isGranted) return;

    // Never show a frozen ticking snapshot that looks like the timer stopped —
    // show the start time and explicitly state that the timer is still running.
    const title = info.paused
      ? `Paused · ${info.exerciseName}`
      : `Live Workout · ${info.exerciseName}`;
    const body = info.paused
      ? `${info.workoutTitle} · ${info.completedSets}/${info.totalSets} sets · Tap to resume`
      : `Started ${info.startedAtLabel} · ${info.completedSets}/${info.totalSets} sets · Timer running`;

    await Notifications.scheduleNotificationAsync({
      identifier: LIVE_WORKOUT_NOTIFICATION_ID,
      content: {
        title,
        body,
        sound: false,
        // Only enable sticky/autoDismiss:false when the silent channel exists (native APK / dev build).
        // In Expo Go when channel creation fails, keep standard dismissible notification to avoid tap crashes.
        ...(Platform.OS === 'android' && liveReady
          ? { sticky: true, autoDismiss: false }
          : {}),
        data: { type: 'live_workout' },
      },
      trigger:
        Platform.OS === 'android' && liveReady
          ? { channelId: LIVE_WORKOUT_CHANNEL_ID }
          : null,
    });
  } catch (err) {
    console.warn('[gritlog/notifications] showOngoingWorkoutNotification failed:', err);
  } finally {
    liveNotifActionInFlight = false;
  }
}

export async function clearLiveWorkoutNotifications(): Promise<void> {
  if (liveNotifActionInFlight) return;
  liveNotifActionInFlight = true;
  try {
    await Notifications.dismissNotificationAsync(LIVE_WORKOUT_NOTIFICATION_ID).catch(() => {});
    await Notifications.cancelScheduledNotificationAsync(LIVE_WORKOUT_NOTIFICATION_ID).catch(() => {});
    await Notifications.cancelScheduledNotificationAsync(REST_DONE_NOTIFICATION_ID).catch(() => {});
    await Notifications.dismissNotificationAsync(REST_DONE_NOTIFICATION_ID).catch(() => {});
  } finally {
    liveNotifActionInFlight = false;
  }
}

export async function cancelAllAppNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Non-fatal
  }
  await clearLiveWorkoutNotifications();
}

export async function dismissOngoingWorkoutNotification(): Promise<void> {
  await clearLiveWorkoutNotifications();
}

/**
 * Schedules a real OS rest-complete alert so the user gets buzzed right when
 * rest ends even while the phone is locked or another app is open.
 */
export async function scheduleRestCompleteNotification(
  secondsRemaining: number,
  exerciseName?: string,
): Promise<void> {
  const secs = Math.round(secondsRemaining);
  if (secs <= 1) return;
  try {
    configureNotificationHandler();
    await ensureNotificationChannel();
    const perms = await Notifications.getPermissionsAsync();
    const isGranted = Boolean(perms.granted) || perms.status === 'granted';
    if (!isGranted) return;

    await Notifications.cancelScheduledNotificationAsync(REST_DONE_NOTIFICATION_ID).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: REST_DONE_NOTIFICATION_ID,
      content: {
        title: 'Rest complete',
        body: exerciseName
          ? `Time for your next set of ${exerciseName}.`
          : 'Time for your next set.',
        sound: true,
        data: { type: 'rest_complete' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secs,
        repeats: false,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  } catch (err) {
    console.warn('[gritlog/notifications] scheduleRestCompleteNotification failed:', err);
  }
}

export async function cancelRestCompleteNotification(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(REST_DONE_NOTIFICATION_ID);
    await Notifications.dismissNotificationAsync(REST_DONE_NOTIFICATION_ID);
  } catch {
    // Non-fatal
  }
}
