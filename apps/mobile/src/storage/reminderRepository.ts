import { getDatabase } from '../db/database';
import { createClientId, getLocalDateString } from '../domain/exercise';
import type {
  HydrationLog,
  Reminder,
  ReminderScheduleType,
  ReminderTemplateKey,
} from '../domain/reminders';

interface ReminderRow {
  id: string;
  template_key: string;
  title: string;
  body: string | null;
  enabled: number;
  schedule_type: string;
  interval_minutes: number | null;
  start_hour: number;
  start_minute: number;
  end_hour: number;
  end_minute: number;
  days_json: string;
  target_value: number | null;
  version: number;
  created_at: string;
  updated_at: string;
}

interface HydrationRow {
  id: string;
  amount_ml: number;
  logged_at_utc: string;
  local_date: string;
}

function mapReminder(r: ReminderRow): Reminder {
  let days = [0, 1, 2, 3, 4, 5, 6];
  try {
    const parsed = JSON.parse(r.days_json) as number[];
    if (Array.isArray(parsed) && parsed.length > 0) days = parsed;
  } catch {
    // Keep default everyday
  }
  return {
    id: r.id,
    templateKey: (r.template_key || 'custom') as ReminderTemplateKey,
    title: r.title,
    body: r.body ?? '',
    enabled: r.enabled === 1,
    scheduleType: (r.schedule_type === 'interval' ? 'interval' : 'daily_time') as ReminderScheduleType,
    intervalMinutes: r.interval_minutes ?? 60,
    startHour: r.start_hour,
    startMinute: r.start_minute,
    endHour: r.end_hour,
    endMinute: r.end_minute,
    days,
    targetValue: r.target_value ?? null,
    version: r.version,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const WATER_REMINDER_ID = 'tpl_drink_water';

export async function ensureDefaultWaterReminder(): Promise<void> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM reminders WHERE id = ? OR template_key = 'water' LIMIT 1",
    [WATER_REMINDER_ID],
  );
  if (existing) return;

  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT OR IGNORE INTO reminders (
      id, template_key, title, body, enabled, schedule_type,
      interval_minutes, start_hour, start_minute, end_hour, end_minute,
      days_json, target_value, version, sync_status, created_at, updated_at, deleted_at
    ) VALUES (?, 'water', ?, ?, 0, 'interval', 60, 8, 0, 22, 0, '[0,1,2,3,4,5,6]', NULL, 1, 'local_only', ?, ?, NULL)`,
    [
      WATER_REMINDER_ID,
      'Drink Water',
      'Time to hydrate — grab a glass (~250 ml).',
      now,
      now,
    ],
  );
}

export async function listReminders(): Promise<Reminder[]> {
  await ensureDefaultWaterReminder();
  const db = await getDatabase();
  const rows = await db.getAllAsync<ReminderRow>(
    `SELECT * FROM reminders WHERE deleted_at IS NULL
     ORDER BY CASE WHEN template_key = 'water' THEN 0 ELSE 1 END, created_at ASC`,
  );
  return rows.map(mapReminder);
}

export interface SaveReminderInput {
  id?: string;
  templateKey?: ReminderTemplateKey;
  title: string;
  body: string;
  enabled: boolean;
  scheduleType: ReminderScheduleType;
  intervalMinutes: number;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  days: number[];
  targetValue?: number | null;
}

export async function saveReminder(input: SaveReminderInput): Promise<string> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = input.id ?? createClientId('rem');
  const daysJson = JSON.stringify(input.days.length > 0 ? input.days : [0, 1, 2, 3, 4, 5, 6]);

  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM reminders WHERE id = ?',
    [id],
  );

  if (existing) {
    await db.runAsync(
      `UPDATE reminders SET
        title = ?, body = ?, enabled = ?, schedule_type = ?,
        interval_minutes = ?, start_hour = ?, start_minute = ?,
        end_hour = ?, end_minute = ?, days_json = ?, target_value = ?,
        version = version + 1, sync_status = 'pending', updated_at = ?, deleted_at = NULL
       WHERE id = ?`,
      [
        input.title.trim(),
        input.body.trim(),
        input.enabled ? 1 : 0,
        input.scheduleType,
        Math.max(15, Math.floor(input.intervalMinutes || 60)),
        input.startHour,
        input.startMinute,
        input.endHour,
        input.endMinute,
        daysJson,
        input.targetValue ?? null,
        now,
        id,
      ],
    );
  } else {
    await db.runAsync(
      `INSERT INTO reminders (
        id, template_key, title, body, enabled, schedule_type,
        interval_minutes, start_hour, start_minute, end_hour, end_minute,
        days_json, target_value, version, sync_status, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'local_only', ?, ?, NULL)`,
      [
        id,
        input.templateKey ?? 'custom',
        input.title.trim(),
        input.body.trim(),
        input.enabled ? 1 : 0,
        input.scheduleType,
        Math.max(15, Math.floor(input.intervalMinutes || 60)),
        input.startHour,
        input.startMinute,
        input.endHour,
        input.endMinute,
        daysJson,
        input.targetValue ?? null,
        now,
        now,
      ],
    );
  }

  return id;
}

export async function toggleReminderEnabled(id: string, enabled: boolean): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    "UPDATE reminders SET enabled = ?, version = version + 1, sync_status = 'pending', updated_at = ? WHERE id = ?",
    [enabled ? 1 : 0, now, id],
  );
}

export async function softDeleteReminder(id: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    "UPDATE reminders SET enabled = 0, deleted_at = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
    [now, now, id],
  );
}

/* ----------------------------- Hydration Logs ----------------------------- */

export async function getHydrationForDate(localDate = getLocalDateString()): Promise<{
  totalMl: number;
  logs: HydrationLog[];
}> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<HydrationRow>(
    `SELECT id, amount_ml, logged_at_utc, local_date
     FROM hydration_logs
     WHERE local_date = ? AND deleted_at IS NULL
     ORDER BY logged_at_utc DESC`,
    [localDate],
  );
  const logs: HydrationLog[] = rows.map((r) => ({
    id: r.id,
    amountMl: r.amount_ml,
    loggedAtUtc: r.logged_at_utc,
    localDate: r.local_date,
  }));
  const totalMl = Math.max(0, logs.reduce((acc, l) => acc + l.amountMl, 0));
  return { totalMl, logs };
}

export async function addHydrationLog(
  amountMl: number,
  localDate = getLocalDateString(),
): Promise<HydrationLog> {
  const db = await getDatabase();
  const id = createClientId('hyd');
  const now = new Date().toISOString();
  const safeAmount = Math.max(10, Math.min(5000, Math.round(amountMl)));
  await db.runAsync(
    `INSERT INTO hydration_logs (id, amount_ml, logged_at_utc, local_date, version, sync_status, deleted_at)
     VALUES (?, ?, ?, ?, 1, 'local_only', NULL)`,
    [id, safeAmount, now, localDate],
  );
  return { id, amountMl: safeAmount, loggedAtUtc: now, localDate };
}

export async function adjustHydrationAmount(
  deltaMl: number,
  localDate = getLocalDateString(),
): Promise<number> {
  const current = await getHydrationForDate(localDate);
  const rounded = Math.round(deltaMl);
  if (rounded === 0) return current.totalMl;
  const clampedDelta =
    rounded < 0 ? -Math.min(current.totalMl, Math.abs(rounded)) : Math.min(5000, rounded);
  if (clampedDelta === 0) return current.totalMl;
  const db = await getDatabase();
  const id = createClientId('hyd');
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO hydration_logs (id, amount_ml, logged_at_utc, local_date, version, sync_status, deleted_at)
     VALUES (?, ?, ?, ?, 1, 'local_only', NULL)`,
    [id, clampedDelta, now, localDate],
  );
  return Math.max(0, current.totalMl + clampedDelta);
}

export async function undoLastHydrationLog(localDate = getLocalDateString()): Promise<boolean> {
  const db = await getDatabase();
  const latest = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM hydration_logs
     WHERE local_date = ? AND deleted_at IS NULL
     ORDER BY logged_at_utc DESC LIMIT 1`,
    [localDate],
  );
  if (!latest) return false;
  await db.runAsync(
    "UPDATE hydration_logs SET deleted_at = ?, sync_status = 'pending' WHERE id = ?",
    [new Date().toISOString(), latest.id],
  );
  return true;
}
