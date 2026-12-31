import { getLocalDateString } from './exercise';

// Internal storage values stay 'tick' | 'measurable' for DB v11 compatibility;
// UI labels present them as gritlog's original 'Check-in' and 'Quota'.
export type HabitKind = 'tick' | 'measurable';
export type HabitDirection = 'build' | 'quit';
export type HabitRepeatGoal = 'daily' | 'multiple' | 'weekly';

export interface HabitReminderTime {
  id: string;
  hour: number; // 0..23
  minute: number; // 0..59
  days: number[]; // 0=Sun..6=Sat
  alarm: boolean; // uses high-priority alarm notification channel
}

export interface Habit {
  id: string;
  name: string;
  kind: HabitKind;
  direction: HabitDirection;
  repeatGoal: HabitRepeatGoal;
  targetValue: number;
  unit: string | null;
  category: string;
  icon: HabitIconKey;
  color: string;
  reminderEnabled: boolean;
  reminderTimes: HabitReminderTime[];
  sortOrder: number;
  archived: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  localDate: string;
  value: number;
  notes: string | null;
  loggedAtUtc: string;
}

// Curated icons intentionally excluding water, steps, workouts, and nutrition
// (those already have dedicated trackers inside gritlog).
export type HabitIconKey =
  | 'check'
  | 'shield'
  | 'ban'
  | 'moon'
  | 'sun'
  | 'book'
  | 'brain'
  | 'flame'
  | 'clock'
  | 'target'
  | 'zap'
  | 'music'
  | 'coffee'
  | 'heart'
  | 'leaf'
  | 'award';

export const HABIT_ICON_KEYS: HabitIconKey[] = [
  'check',
  'shield',
  'ban',
  'moon',
  'sun',
  'book',
  'brain',
  'flame',
  'clock',
  'target',
  'zap',
  'music',
  'coffee',
  'heart',
  'leaf',
  'award',
];

export const HABIT_COLORS = [
  { id: 'coral', hex: '#FF6B6B', label: 'Coral' },
  { id: 'orange', hex: '#FF9F43', label: 'Sunset' },
  { id: 'blue', hex: '#54A0FF', label: 'Sky' },
  { id: 'indigo', hex: '#7C7CFF', label: 'Indigo' },
  { id: 'purple', hex: '#B983FF', label: 'Violet' },
  { id: 'mint', hex: '#5FD68D', label: 'Mint' },
  { id: 'cyan', hex: '#48DBFB', label: 'Cyan' },
  { id: 'peach', hex: '#FF8C69', label: 'Peach' },
] as const;

// Focused categories that complement (not duplicate) Workouts, Fuel, Water, or Steps.
export const HABIT_CATEGORIES = [
  'Discipline',
  'Recovery',
  'Sleep',
  'Mobility',
  'Mindset',
  'Study',
  'Work',
  'Morning',
  'Evening',
  'Social',
  'Other',
] as const;

// Non-redundant quota units (no ml/oz, steps, km, or reps).
export const HABIT_UNIT_PRESETS = ['min', 'hrs', 'pages', 'sessions', 'times'];

export function formatHabitTime12h(hour: number, minute: number): string {
  const h24 = Math.max(0, Math.min(23, Math.floor(hour)));
  const m = Math.max(0, Math.min(59, Math.floor(minute)));
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function formatReminderDaysLabel(days: number[]): string {
  if (!days || days.length === 0 || days.length === 7) return 'Daily';
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 5 && sorted.join(',') === '1,2,3,4,5') return 'Weekdays';
  if (sorted.length === 2 && sorted.join(',') === '0,6') return 'Weekends';
  return sorted.map((d) => labels[d % 7]).join(', ');
}

export function formatHabitValue(value: number, unit?: string | null): string {
  const rounded = Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
  return unit ? `${rounded} ${unit}` : rounded;
}

export function isHabitDoneForDay(habit: Habit, dayTotal: number): boolean {
  if (dayTotal <= 0) return false;
  if (habit.kind === 'tick' && habit.repeatGoal === 'daily') {
    return dayTotal >= 1;
  }
  if (habit.kind === 'tick' && habit.repeatGoal === 'weekly') {
    return dayTotal >= 1;
  }
  return dayTotal >= Math.max(1, habit.targetValue);
}

/**
 * Returns total logged value across the Sunday..Saturday week containing `refDate`.
 */
export function getWeekTotalForHabit(
  logsByDate: Record<string, number>,
  refDate = new Date(),
): number {
  const start = new Date(refDate);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    sum += logsByDate[getLocalDateString(d)] ?? 0;
  }
  return sum;
}

/**
 * Computes current streak:
 * - For `weekly` goal habits: consecutive weeks meeting `targetValue`.
 * - For daily / multiple / quota: consecutive local days meeting goal
 *   ending today (or yesterday if today isn't completed yet).
 */
export function computeHabitStreak(
  habit: Habit,
  logsByDate: Record<string, number>,
  today = new Date(),
): number {
  if (habit.repeatGoal === 'weekly') {
    const target = Math.max(1, habit.targetValue);
    let streak = 0;
    const cursor = new Date(today);
    if (getWeekTotalForHabit(logsByDate, cursor) >= target) {
      streak = 1;
    }
    for (let w = 1; w <= 104; w++) {
      const prev = new Date(today);
      prev.setDate(today.getDate() - w * 7);
      if (getWeekTotalForHabit(logsByDate, prev) >= target) {
        streak += 1;
      } else {
        break;
      }
    }
    return streak;
  }

  const target =
    habit.kind === 'tick' && habit.repeatGoal === 'daily'
      ? 1
      : Math.max(1, habit.targetValue);

  const todayKey = getLocalDateString(today);
  const cursor = new Date(today);
  cursor.setHours(0, 0, 0, 0);

  if ((logsByDate[todayKey] ?? 0) < target) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  for (let i = 0; i < 366; i++) {
    const key = getLocalDateString(cursor);
    if ((logsByDate[key] ?? 0) >= target) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Computes longest recorded streak within the loaded log history.
 */
export function computeHabitBestStreak(
  habit: Habit,
  logsByDate: Record<string, number>,
  today = new Date(),
): number {
  if (habit.repeatGoal === 'weekly') {
    const target = Math.max(1, habit.targetValue);
    let best = 0;
    let cur = 0;
    for (let w = 52; w >= 0; w--) {
      const ref = new Date(today);
      ref.setDate(today.getDate() - w * 7);
      if (getWeekTotalForHabit(logsByDate, ref) >= target) {
        cur += 1;
        if (cur > best) best = cur;
      } else {
        cur = 0;
      }
    }
    return best;
  }

  const target =
    habit.kind === 'tick' && habit.repeatGoal === 'daily'
      ? 1
      : Math.max(1, habit.targetValue);

  const keys = Object.keys(logsByDate).sort();
  if (keys.length === 0) return 0;

  let best = 0;
  let cur = 0;
  let prevTime: number | null = null;

  for (const k of keys) {
    if ((logsByDate[k] ?? 0) < target) continue;
    const [y, m, d] = k.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      cur += 1;
    } else {
      cur = 1;
    }
    if (cur > best) best = cur;
    prevTime = t;
  }

  return best;
}

/**
 * Computes completion rate (%) over the last 30 days (or 4 weeks for weekly habits).
 */
export function computeHabitRecentRate(
  habit: Habit,
  logsByDate: Record<string, number>,
  today = new Date(),
): number {
  if (habit.repeatGoal === 'weekly') {
    const target = Math.max(1, habit.targetValue);
    let hit = 0;
    for (let w = 0; w < 4; w++) {
      const ref = new Date(today);
      ref.setDate(today.getDate() - w * 7);
      if (getWeekTotalForHabit(logsByDate, ref) >= target) hit += 1;
    }
    return Math.round((hit / 4) * 100);
  }

  const target =
    habit.kind === 'tick' && habit.repeatGoal === 'daily'
      ? 1
      : Math.max(1, habit.targetValue);

  let hit = 0;
  for (let i = 0; i < 30; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    if ((logsByDate[getLocalDateString(d)] ?? 0) >= target) hit += 1;
  }
  return Math.round((hit / 30) * 100);
}
