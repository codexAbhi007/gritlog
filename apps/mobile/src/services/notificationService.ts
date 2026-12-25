import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { computeIntervalSlots, type Reminder } from '../domain/reminders';

export const REMINDER_CHANNEL_ID = 'gritlog-reminders';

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

export async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Gritlog Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#C8F135',
    });
  } catch (err) {
    // Non-fatal in Expo Go or older Android builds
    console.warn('[gritlog/notifications] setNotificationChannelAsync failed:', err);
  }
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

export async function syncAllReminderNotifications(reminders: Reminder[]): Promise<number> {
  try {
    configureNotificationHandler();
    await ensureNotificationChannel();

    const perms = await Notifications.getPermissionsAsync();
    const isGranted = Boolean(perms.granted) || perms.status === 'granted';
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!isGranted) return 0;

    let scheduledCount = 0;

    for (const rem of reminders) {
      if (!rem.enabled) continue;

      const content: Notifications.NotificationContentInput = {
        title: rem.title,
        body: rem.body || 'Reminder from gritlog',
        sound: true,
        data: { reminderId: rem.id, templateKey: rem.templateKey },
      };

      if (rem.scheduleType === 'interval') {
        const slots = computeIntervalSlots(
          rem.startHour,
          rem.startMinute,
          rem.endHour,
          rem.endMinute,
          rem.intervalMinutes,
        );
        for (const slot of slots) {
          await Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: slot.hour,
              minute: slot.minute,
              channelId: REMINDER_CHANNEL_ID,
            },
          });
          scheduledCount += 1;
        }
      } else {
        const allDays = rem.days.length === 0 || rem.days.length === 7;
        if (allDays) {
          await Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: rem.startHour,
              minute: rem.startMinute,
              channelId: REMINDER_CHANNEL_ID,
            },
          });
          scheduledCount += 1;
        } else {
          // Expo WEEKLY weekday uses 1 = Sunday .. 7 = Saturday
          for (const d of rem.days) {
            await Notifications.scheduleNotificationAsync({
              content,
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday: (d % 7) + 1,
                hour: rem.startHour,
                minute: rem.startMinute,
                channelId: REMINDER_CHANNEL_ID,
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
