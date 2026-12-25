import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { computeIntervalSlots, type Reminder } from '../domain/reminders';

export const REMINDER_CHANNEL_ID = 'gritlog-reminders';

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Gritlog Reminders',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: '#C8F135',
    sound: 'default',
  });
}

export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    configureNotificationHandler();
    await ensureNotificationChannel();
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

export async function syncAllReminderNotifications(reminders: Reminder[]): Promise<number> {
  try {
    configureNotificationHandler();
    await ensureNotificationChannel();

    const perms = await Notifications.getPermissionsAsync();
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!perms.granted) return 0;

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
  } catch {
    return 0;
  }
}

export async function sendTestNotification(title: string, body: string): Promise<boolean> {
  const granted = await requestNotificationPermissions();
  if (!granted) return false;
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
  return true;
}
