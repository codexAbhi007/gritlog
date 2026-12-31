import { getDatabase } from '../db/database';
import { createClientId, getLocalDateString } from '../domain/exercise';
import type {
  Habit,
  HabitDirection,
  HabitIconKey,
  HabitKind,
  HabitReminderTime,
  HabitRepeatGoal,
} from '../domain/habits';

interface HabitRow {
  id: string;
  name: string;
  kind: string;
  direction: string;
  repeat_goal: string;
  target_value: number;
  unit: string | null;
  category: string;
  icon: string;
  color: string;
  reminder_enabled: number;
  reminder_times_json: string;
  sort_order: number;
  archived: number;
  version: number;
  created_at: string;
  updated_at: string;
}

function mapHabit(r: HabitRow): Habit {
  let reminderTimes: HabitReminderTime[] = [];
  try {
    const parsed = JSON.parse(r.reminder_times_json) as HabitReminderTime[];
    if (Array.isArray(parsed)) {
      reminderTimes = parsed.filter(
        (t) =>
          t &&
          typeof t.hour === 'number' &&
          typeof t.minute === 'number',
      ).map((t) => ({
        id: String(t.id || createClientId('ht')),
        hour: Math.max(0, Math.min(23, Math.floor(t.hour))),
        minute: Math.max(0, Math.min(59, Math.floor(t.minute))),
        days:
          Array.isArray(t.days) && t.days.length > 0
            ? t.days.map((d) => Number(d)).filter((d) => d >= 0 && d <= 6)
            : [0, 1, 2, 3, 4, 5, 6],
        alarm: Boolean(t.alarm),
      }));
    }
  } catch {
    reminderTimes = [];
  }

  return {
    id: r.id,
    name: r.name,
    kind: (r.kind === 'measurable' ? 'measurable' : 'tick') as HabitKind,
    direction: (r.direction === 'quit' ? 'quit' : 'build') as HabitDirection,
    repeatGoal:
      r.repeat_goal === 'multiple' || r.repeat_goal === 'weekly'
        ? (r.repeat_goal as HabitRepeatGoal)
        : 'daily',
    targetValue: Number(r.target_value ?? 1) > 0 ? Number(r.target_value) : 1,
    unit: r.unit ?? null,
    category: r.category || 'Health',
    icon: (r.icon || 'check') as HabitIconKey,
    color: r.color || '#5FD68D',
    reminderEnabled: r.reminder_enabled === 1,
    reminderTimes,
    sortOrder: Number(r.sort_order ?? 0),
    archived: r.archived === 1,
    version: Number(r.version ?? 1),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function listHabits(includeArchived = false): Promise<Habit[]> {
  const db = await getDatabase();
  const sql = includeArchived
    ? 'SELECT * FROM habits WHERE deleted_at IS NULL ORDER BY sort_order ASC, created_at ASC'
    : 'SELECT * FROM habits WHERE deleted_at IS NULL AND archived = 0 ORDER BY sort_order ASC, created_at ASC';
  const rows = await db.getAllAsync<HabitRow>(sql);
  return rows.map(mapHabit);
}

export interface SaveHabitInput {
  id?: string;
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
}

export async function saveHabit(input: SaveHabitInput): Promise<string> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = input.id ?? createClientId('hab');
  const timesJson = JSON.stringify(input.reminderTimes ?? []);
  const targetVal = Math.max(0.1, Number(input.targetValue || 1));
  const cleanUnit = input.unit?.trim() || null;

  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM habits WHERE id = ?',
    [id],
  );

  if (existing) {
    await db.runAsync(
      `UPDATE habits SET
        name = ?, kind = ?, direction = ?, repeat_goal = ?, target_value = ?,
        unit = ?, category = ?, icon = ?, color = ?,
        reminder_enabled = ?, reminder_times_json = ?,
        version = version + 1, sync_status = 'pending', updated_at = ?, deleted_at = NULL
       WHERE id = ?`,
      [
        input.name.trim(),
        input.kind,
        input.direction,
        input.repeatGoal,
        targetVal,
        cleanUnit,
        input.category.trim() || 'Health',
        input.icon,
        input.color,
        input.reminderEnabled ? 1 : 0,
        timesJson,
        now,
        id,
      ],
    );
  } else {
    const countRow = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM habits WHERE deleted_at IS NULL',
    );
    await db.runAsync(
      `INSERT INTO habits (
        id, name, kind, direction, repeat_goal, target_value, unit,
        category, icon, color, reminder_enabled, reminder_times_json,
        sort_order, archived, version, sync_status, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 'local_only', ?, ?, NULL)`,
      [
        id,
        input.name.trim(),
        input.kind,
        input.direction,
        input.repeatGoal,
        targetVal,
        cleanUnit,
        input.category.trim() || 'Health',
        input.icon,
        input.color,
        input.reminderEnabled ? 1 : 0,
        timesJson,
        countRow?.cnt ?? 0,
        now,
        now,
      ],
    );
  }

  return id;
}

export async function softDeleteHabit(id: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    "UPDATE habits SET reminder_enabled = 0, deleted_at = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
    [now, now, id],
  );
}

/**
 * Returns aggregated habit log totals keyed as: { [habitId]: { [localDate]: totalValue } }
 */
export async function getHabitLogsMap(
  sinceLocalDate?: string,
): Promise<Record<string, Record<string, number>>> {
  const db = await getDatabase();
  const rows = sinceLocalDate
    ? await db.getAllAsync<{ habit_id: string; local_date: string; total: number }>(
        `SELECT habit_id, local_date, SUM(value) as total
         FROM habit_logs
         WHERE deleted_at IS NULL AND local_date >= ?
         GROUP BY habit_id, local_date`,
        [sinceLocalDate],
      )
    : await db.getAllAsync<{ habit_id: string; local_date: string; total: number }>(
        `SELECT habit_id, local_date, SUM(value) as total
         FROM habit_logs
         WHERE deleted_at IS NULL
         GROUP BY habit_id, local_date`,
      );

  const map: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    if (!map[r.habit_id]) map[r.habit_id] = {};
    const val = Math.max(0, Number(r.total ?? 0));
    if (val > 0) map[r.habit_id][r.local_date] = val;
  }
  return map;
}

export async function toggleTickHabitForDate(
  habitId: string,
  localDate = getLocalDateString(),
): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(value), 0) as total
     FROM habit_logs
     WHERE habit_id = ? AND local_date = ? AND deleted_at IS NULL`,
    [habitId, localDate],
  );
  const now = new Date().toISOString();

  if ((row?.total ?? 0) > 0) {
    await db.runAsync(
      "UPDATE habit_logs SET deleted_at = ?, sync_status = 'pending' WHERE habit_id = ? AND local_date = ? AND deleted_at IS NULL",
      [now, habitId, localDate],
    );
    return false;
  }

  await db.runAsync(
    `INSERT INTO habit_logs (id, habit_id, local_date, value, notes, logged_at_utc, version, sync_status, deleted_at)
     VALUES (?, ?, ?, 1, NULL, ?, 1, 'local_only', NULL)`,
    [createClientId('hlog'), habitId, localDate, now],
  );
  return true;
}

export async function adjustHabitLogValue(
  habitId: string,
  delta: number,
  localDate = getLocalDateString(),
): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(value), 0) as total
     FROM habit_logs
     WHERE habit_id = ? AND local_date = ? AND deleted_at IS NULL`,
    [habitId, localDate],
  );
  const current = Math.max(0, Number(row?.total ?? 0));
  const next = Math.max(0, Number((current + delta).toFixed(2)));
  await setHabitLogValue(habitId, next, localDate);
  return next;
}

export async function setHabitLogValue(
  habitId: string,
  value: number,
  localDate = getLocalDateString(),
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const safeVal = Math.max(0, Number(value.toFixed(2)));

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE habit_logs SET deleted_at = ?, sync_status = 'pending' WHERE habit_id = ? AND local_date = ? AND deleted_at IS NULL",
      [now, habitId, localDate],
    );
    if (safeVal > 0) {
      await db.runAsync(
        `INSERT INTO habit_logs (id, habit_id, local_date, value, notes, logged_at_utc, version, sync_status, deleted_at)
         VALUES (?, ?, ?, ?, NULL, ?, 1, 'local_only', NULL)`,
        [createClientId('hlog'), habitId, localDate, safeVal, now],
      );
    }
  });
}
