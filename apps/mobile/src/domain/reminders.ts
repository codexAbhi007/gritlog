export type ReminderTemplateKey = 'water' | 'creatine' | 'protein' | 'stretch' | 'sleep' | 'custom';
export type ReminderScheduleType = 'interval' | 'daily_time';

export interface Reminder {
  id: string;
  templateKey: ReminderTemplateKey;
  title: string;
  body: string;
  enabled: boolean;
  scheduleType: ReminderScheduleType;
  intervalMinutes: number; // used when scheduleType === 'interval'
  startHour: number; // 0..23 (for daily_time, this is the exact trigger time)
  startMinute: number; // 0..59
  endHour: number; // 0..23 (used for interval window)
  endMinute: number; // 0..59
  days: number[]; // 0=Sun..6=Sat
  targetValue: number | null; // for water: custom daily ml override (null = auto from profile)
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface HydrationLog {
  id: string;
  amountMl: number;
  loggedAtUtc: string;
  localDate: string;
}

export const DAY_SHORT_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const REMINDER_INTERVAL_PRESETS = [30, 45, 60, 90, 120, 180];

export const REMINDER_QUICK_TEMPLATES: {
  templateKey: ReminderTemplateKey;
  title: string;
  body: string;
  scheduleType: ReminderScheduleType;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  intervalMinutes: number;
}[] = [
  {
    templateKey: 'creatine',
    title: 'Take Creatine',
    body: '5g daily — stay consistent for strength & recovery.',
    scheduleType: 'daily_time',
    startHour: 9,
    startMinute: 0,
    endHour: 22,
    endMinute: 0,
    intervalMinutes: 60,
  },
  {
    templateKey: 'protein',
    title: 'Hit Protein Goal',
    body: 'Check your daily protein target and grab a shake if needed.',
    scheduleType: 'daily_time',
    startHour: 18,
    startMinute: 0,
    endHour: 22,
    endMinute: 0,
    intervalMinutes: 60,
  },
  {
    templateKey: 'stretch',
    title: 'Evening Mobility',
    body: '5–10 minutes of stretching keeps joints happy.',
    scheduleType: 'daily_time',
    startHour: 20,
    startMinute: 30,
    endHour: 22,
    endMinute: 0,
    intervalMinutes: 60,
  },
  {
    templateKey: 'sleep',
    title: 'Wind Down for Sleep',
    body: 'Recovery drives growth. Screens off soon.',
    scheduleType: 'daily_time',
    startHour: 22,
    startMinute: 30,
    endHour: 22,
    endMinute: 30,
    intervalMinutes: 60,
  },
];

export function formatClockTime(hour: number, minute: number): string {
  const h = Math.max(0, Math.min(23, Math.floor(hour)));
  const m = Math.max(0, Math.min(59, Math.floor(minute)));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatIntervalLabel(minutes: number): string {
  if (minutes < 60) return `Every ${minutes}m`;
  const hrs = minutes / 60;
  return Number.isInteger(hrs) ? `Every ${hrs}h` : `Every ${minutes}m`;
}

/**
 * Generates exact daily (hour, minute) trigger slots inside [start, end] at `intervalMinutes`.
 * Capped safely at 24 slots per reminder so Android AlarmManager stays well under OS limits.
 */
export function computeIntervalSlots(
  startHour: number,
  startMinute: number,
  endHour: number,
  endMinute: number,
  intervalMinutes: number,
): { hour: number; minute: number }[] {
  const step = Math.max(15, Math.floor(intervalMinutes || 60));
  const startTotal = Math.max(0, Math.min(1439, startHour * 60 + startMinute));
  const endTotal = Math.max(startTotal, Math.min(1439, endHour * 60 + endMinute));

  const slots: { hour: number; minute: number }[] = [];
  for (let t = startTotal; t <= endTotal && slots.length < 24; t += step) {
    slots.push({ hour: Math.floor(t / 60), minute: t % 60 });
  }
  return slots;
}
