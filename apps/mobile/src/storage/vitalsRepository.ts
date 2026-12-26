import { getDatabase } from '../db/database';
import { createClientId, getLocalDateString } from '../domain/exercise';

export type HeartRateContext = 'resting' | 'general' | 'post_workout';

export const HR_CONTEXT_LABELS: Record<HeartRateContext, string> = {
  resting: 'Resting',
  general: 'General',
  post_workout: 'Post-Workout',
};

export interface StepLogEntry {
  id: string;
  localDate: string;
  steps: number;
  createdAt: string;
}

export interface HeartRateLogEntry {
  id: string;
  localDate: string;
  bpm: number;
  context: HeartRateContext;
  notes: string | null;
  recordedAtUtc: string;
}

export async function addStepLog(steps: number, localDate?: string): Promise<string> {
  const cleanSteps = Math.max(1, Math.round(steps));
  const db = await getDatabase();
  const id = createClientId('step');
  const now = new Date().toISOString();
  const dateKey = localDate ?? getLocalDateString();
  await db.runAsync(
    `INSERT INTO step_logs (id, local_date, steps, source, created_at, deleted_at)
     VALUES (?, ?, ?, 'manual', ?, NULL)`,
    [id, dateKey, cleanSteps, now],
  );
  return id;
}

export async function adjustStepAmount(
  deltaSteps: number,
  localDate?: string,
): Promise<number> {
  const dateKey = localDate ?? getLocalDateString();
  const current = await getStepsForDate(dateKey);
  const rounded = Math.round(deltaSteps);
  if (rounded === 0) return current.totalSteps;
  const clampedDelta =
    rounded < 0 ? -Math.min(current.totalSteps, Math.abs(rounded)) : Math.min(50000, rounded);
  if (clampedDelta === 0) return current.totalSteps;
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO step_logs (id, local_date, steps, source, created_at, deleted_at)
     VALUES (?, ?, ?, 'manual', ?, NULL)`,
    [createClientId('step'), dateKey, clampedDelta, new Date().toISOString()],
  );
  return Math.max(0, current.totalSteps + clampedDelta);
}

export async function upsertHealthConnectSteps(
  steps: number,
  localDate?: string,
): Promise<void> {
  const cleanSteps = Math.max(0, Math.round(steps));
  const db = await getDatabase();
  const now = new Date().toISOString();
  const dateKey = localDate ?? getLocalDateString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "DELETE FROM step_logs WHERE local_date = ? AND source = 'health_connect'",
      [dateKey],
    );
    if (cleanSteps > 0) {
      await db.runAsync(
        `INSERT INTO step_logs (id, local_date, steps, source, created_at, deleted_at)
         VALUES (?, ?, ?, 'health_connect', ?, NULL)`,
        [createClientId('step_hc'), dateKey, cleanSteps, now],
      );
    }
  });
}

export async function getStepsForDate(localDate?: string): Promise<{
  totalSteps: number;
  logs: StepLogEntry[];
}> {
  const dateKey = localDate ?? getLocalDateString();
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    local_date: string;
    steps: number;
    created_at: string;
  }>(
    `SELECT id, local_date, steps, created_at
     FROM step_logs
     WHERE deleted_at IS NULL AND local_date = ?
     ORDER BY created_at DESC`,
    [dateKey],
  );
  let totalSteps = 0;
  const logs: StepLogEntry[] = rows.map((r) => {
    totalSteps += r.steps;
    return {
      id: r.id,
      localDate: r.local_date,
      steps: r.steps,
      createdAt: r.created_at,
    };
  });
  return { totalSteps: Math.max(0, totalSteps), logs };
}

export async function undoLastStepLog(localDate?: string): Promise<boolean> {
  const dateKey = localDate ?? getLocalDateString();
  const db = await getDatabase();
  const last = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM step_logs
     WHERE deleted_at IS NULL AND local_date = ?
     ORDER BY created_at DESC LIMIT 1`,
    [dateKey],
  );
  if (!last) return false;
  await db.runAsync('UPDATE step_logs SET deleted_at = ? WHERE id = ?', [
    new Date().toISOString(),
    last.id,
  ]);
  return true;
}

export async function addHeartRateLog(input: {
  bpm: number;
  context: HeartRateContext;
  notes?: string | null;
  localDate?: string;
}): Promise<string> {
  const cleanBpm = Math.max(30, Math.min(250, Math.round(input.bpm)));
  const db = await getDatabase();
  const id = createClientId('hr');
  const now = new Date().toISOString();
  const dateKey = input.localDate ?? getLocalDateString();
  await db.runAsync(
    `INSERT INTO heart_rate_logs (id, local_date, bpm, context, notes, recorded_at_utc, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`,
    [id, dateKey, cleanBpm, input.context, input.notes?.trim() || null, now],
  );
  return id;
}

export async function getLatestHeartRateLog(): Promise<HeartRateLogEntry | null> {
  const db = await getDatabase();
  const r = await db.getFirstAsync<{
    id: string;
    local_date: string;
    bpm: number;
    context: string;
    notes: string | null;
    recorded_at_utc: string;
  }>(
    `SELECT id, local_date, bpm, context, notes, recorded_at_utc
     FROM heart_rate_logs
     WHERE deleted_at IS NULL
     ORDER BY recorded_at_utc DESC LIMIT 1`,
  );
  if (!r) return null;
  return {
    id: r.id,
    localDate: r.local_date,
    bpm: r.bpm,
    context: (r.context as HeartRateContext) || 'resting',
    notes: r.notes,
    recordedAtUtc: r.recorded_at_utc,
  };
}

export async function listHeartRateLogs(limit = 15): Promise<HeartRateLogEntry[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    local_date: string;
    bpm: number;
    context: string;
    notes: string | null;
    recorded_at_utc: string;
  }>(
    `SELECT id, local_date, bpm, context, notes, recorded_at_utc
     FROM heart_rate_logs
     WHERE deleted_at IS NULL
     ORDER BY recorded_at_utc DESC
     LIMIT ?`,
    [limit],
  );
  return rows.map((r) => ({
    id: r.id,
    localDate: r.local_date,
    bpm: r.bpm,
    context: (r.context as HeartRateContext) || 'resting',
    notes: r.notes,
    recordedAtUtc: r.recorded_at_utc,
  }));
}

export async function deleteHeartRateLog(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE heart_rate_logs SET deleted_at = ? WHERE id = ?', [
    new Date().toISOString(),
    id,
  ]);
}
