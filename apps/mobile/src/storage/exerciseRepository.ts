import { getDatabase } from '../db/database';
import {
  createClientId,
  getLocalDateString,
  type Exercise,
  type ExerciseInput,
  type ExerciseLog,
  type ExerciseMuscleGroup,
  type LoadMode,
  type SyncStatus,
  type TrackingType,
} from '../domain/exercise';

interface ExerciseRow {
  id: string;
  name: string;
  muscle_group: string;
  primary_muscles_json: string;
  secondary_muscles_json: string;
  equipment: string | null;
  level: string | null;
  force: string | null;
  mechanic: string | null;
  category: string | null;
  tracking_type: string;
  is_pin_loaded: number;
  machine_brand: string | null;
  default_load_mode: string;
  images_json: string;
  instructions_json: string;
  form_notes: string | null;
  source: string;
  version: number;
  sync_status: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface ExerciseLogRow {
  id: string;
  exercise_id: string;
  tracking_type: string;
  load_mode: string | null;
  weight_grams: number | null;
  pin_number: number | null;
  display_unit: string | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  rpe: number | null;
  notes: string | null;
  performed_at_utc: string;
  local_date: string;
  version: number;
  sync_status: string;
  deleted_at: string | null;
}

function safeJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapExerciseRow(r: ExerciseRow): Exercise {
  return {
    id: r.id,
    name: r.name,
    muscleGroup: r.muscle_group as ExerciseMuscleGroup,
    primaryMuscles: safeJsonArray(r.primary_muscles_json),
    secondaryMuscles: safeJsonArray(r.secondary_muscles_json),
    equipment: r.equipment,
    level: r.level,
    force: r.force,
    mechanic: r.mechanic,
    category: r.category,
    trackingType: r.tracking_type as TrackingType,
    isPinLoaded: r.is_pin_loaded === 1,
    machineBrand: r.machine_brand,
    defaultLoadMode: (r.default_load_mode === 'pin' ? 'pin' : 'weight') as LoadMode,
    images: safeJsonArray(r.images_json ?? '[]'),
    instructions: safeJsonArray(r.instructions_json),
    formNotes: r.form_notes,
    source: r.source === 'seed' ? 'seed' : 'custom',
    version: r.version,
    syncStatus: r.sync_status as SyncStatus,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

function mapLogRow(r: ExerciseLogRow): ExerciseLog {
  return {
    id: r.id,
    exerciseId: r.exercise_id,
    trackingType: r.tracking_type as TrackingType,
    loadMode: (r.load_mode as LoadMode) ?? null,
    weightGrams: r.weight_grams,
    pinNumber: r.pin_number,
    displayUnit: (r.display_unit as 'kg' | 'lb' | 'pin') ?? null,
    reps: r.reps,
    durationSeconds: r.duration_seconds,
    distanceMeters: r.distance_meters,
    rpe: r.rpe,
    notes: r.notes,
    performedAtUtc: r.performed_at_utc,
    localDate: r.local_date,
    version: r.version,
    syncStatus: r.sync_status as SyncStatus,
    deletedAt: r.deleted_at,
  };
}

export interface ExerciseQuery {
  search?: string;
  muscleGroup?: ExerciseMuscleGroup | 'all';
  equipment?: string | 'all';
  pinLoadedOnly?: boolean;
  customOnly?: boolean;
  limit?: number;
}

export async function queryExercises(filters: ExerciseQuery = {}): Promise<Exercise[]> {
  const db = await getDatabase();
  const clauses = ['deleted_at IS NULL'];
  const params: (string | number)[] = [];

  if (filters.search && filters.search.trim()) {
    clauses.push('name LIKE ? COLLATE NOCASE');
    params.push(`%${filters.search.trim()}%`);
  }
  if (filters.muscleGroup && filters.muscleGroup !== 'all') {
    clauses.push('muscle_group = ?');
    params.push(filters.muscleGroup);
  }
  if (filters.equipment && filters.equipment !== 'all') {
    clauses.push('equipment = ?');
    params.push(filters.equipment);
  }
  if (filters.pinLoadedOnly) {
    clauses.push('is_pin_loaded = 1');
  }
  if (filters.customOnly) {
    clauses.push("source = 'custom'");
  }

  const limit = filters.limit ?? 150;
  params.push(limit);

  const rows = await db.getAllAsync<ExerciseRow>(
    `SELECT * FROM exercises WHERE ${clauses.join(' AND ')} ORDER BY (source = 'custom') DESC, name COLLATE NOCASE ASC LIMIT ?`,
    params,
  );
  return rows.map(mapExerciseRow);
}

export async function countExercises(filters: Omit<ExerciseQuery, 'limit'> = {}): Promise<number> {
  const db = await getDatabase();
  const clauses = ['deleted_at IS NULL'];
  const params: (string | number)[] = [];

  if (filters.search && filters.search.trim()) {
    clauses.push('name LIKE ? COLLATE NOCASE');
    params.push(`%${filters.search.trim()}%`);
  }
  if (filters.muscleGroup && filters.muscleGroup !== 'all') {
    clauses.push('muscle_group = ?');
    params.push(filters.muscleGroup);
  }
  if (filters.equipment && filters.equipment !== 'all') {
    clauses.push('equipment = ?');
    params.push(filters.equipment);
  }
  if (filters.pinLoadedOnly) {
    clauses.push('is_pin_loaded = 1');
  }
  if (filters.customOnly) {
    clauses.push("source = 'custom'");
  }

  const row = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM exercises WHERE ${clauses.join(' AND ')}`,
    params,
  );
  return row?.cnt ?? 0;
}

export async function getAvailableEquipment(): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ equipment: string }>(
    `SELECT DISTINCT equipment FROM exercises WHERE deleted_at IS NULL AND equipment IS NOT NULL AND equipment != '' ORDER BY equipment ASC`,
  );
  return rows.map((r) => r.equipment);
}

export async function createExercise(input: ExerciseInput): Promise<Exercise> {
  const db = await getDatabase();
  const id = createClientId('ex');
  const now = new Date().toISOString();
  const equip = input.equipment?.trim() || null;
  const brand = input.machineBrand?.trim() || null;
  const notes = input.formNotes?.trim() || null;
  const isPin = input.isPinLoaded ? 1 : 0;
  const loadMode: LoadMode = input.isPinLoaded && input.defaultLoadMode === 'pin' ? 'pin' : 'weight';

  await db.runAsync(
    `INSERT INTO exercises (
      id, name, muscle_group, primary_muscles_json, secondary_muscles_json,
      equipment, level, force, mechanic, category,
      tracking_type, is_pin_loaded, machine_brand, default_load_mode,
      images_json, instructions_json, form_notes, source, version, sync_status,
      created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      id,
      input.name.trim(),
      input.muscleGroup,
      JSON.stringify([input.muscleGroup]),
      JSON.stringify([]),
      equip,
      null,
      null,
      null,
      'strength',
      input.trackingType,
      isPin,
      brand,
      loadMode,
      JSON.stringify([]),
      JSON.stringify([]),
      notes,
      'custom',
      1,
      'local_only',
      now,
      now,
    ],
  );

  const row = await db.getFirstAsync<ExerciseRow>('SELECT * FROM exercises WHERE id = ?', [id]);
  if (!row) throw new Error('Failed to read created exercise');
  return mapExerciseRow(row);
}

export async function updateExercise(id: string, input: ExerciseInput): Promise<Exercise> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const equip = input.equipment?.trim() || null;
  const brand = input.machineBrand?.trim() || null;
  const notes = input.formNotes?.trim() || null;
  const isPin = input.isPinLoaded ? 1 : 0;
  const loadMode: LoadMode = input.isPinLoaded && input.defaultLoadMode === 'pin' ? 'pin' : 'weight';

  await db.runAsync(
    `UPDATE exercises SET
      name = ?,
      muscle_group = ?,
      tracking_type = ?,
      equipment = ?,
      is_pin_loaded = ?,
      machine_brand = ?,
      default_load_mode = ?,
      form_notes = ?,
      version = version + 1,
      sync_status = 'pending',
      updated_at = ?
     WHERE id = ?`,
    [
      input.name.trim(),
      input.muscleGroup,
      input.trackingType,
      equip,
      isPin,
      brand,
      loadMode,
      notes,
      now,
      id,
    ],
  );

  const row = await db.getFirstAsync<ExerciseRow>('SELECT * FROM exercises WHERE id = ?', [id]);
  if (!row) throw new Error('Exercise not found');
  return mapExerciseRow(row);
}

export async function softDeleteExercise(id: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE exercises SET deleted_at = ?, updated_at = ?, version = version + 1, sync_status = 'pending' WHERE id = ?`,
    [now, now, id],
  );
}

export interface LogSetInput {
  exerciseId: string;
  trackingType: TrackingType;
  loadMode: LoadMode | null;
  weightGrams: number | null;
  pinNumber: number | null;
  displayUnit: 'kg' | 'lb' | 'pin' | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  rpe?: number | null;
  notes?: string | null;
}

export async function logExerciseSet(input: LogSetInput): Promise<ExerciseLog> {
  const db = await getDatabase();
  const id = createClientId('log');
  const nowDate = new Date();
  const performedAtUtc = nowDate.toISOString();
  const localDate = getLocalDateString(nowDate);

  await db.runAsync(
    `INSERT INTO exercise_logs (
      id, exercise_id, tracking_type, load_mode, weight_grams, pin_number,
      display_unit, reps, duration_seconds, distance_meters, rpe, notes,
      performed_at_utc, local_date, version, sync_status, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'local_only', NULL)`,
    [
      id,
      input.exerciseId,
      input.trackingType,
      input.loadMode,
      input.weightGrams,
      input.pinNumber,
      input.displayUnit,
      input.reps,
      input.durationSeconds,
      input.distanceMeters,
      input.rpe ?? null,
      input.notes?.trim() || null,
      performedAtUtc,
      localDate,
    ],
  );

  const row = await db.getFirstAsync<ExerciseLogRow>(
    'SELECT * FROM exercise_logs WHERE id = ?',
    [id],
  );
  if (!row) throw new Error('Failed to read logged set');
  return mapLogRow(row);
}

export async function getRecentLogsForExercise(
  exerciseId: string,
  limit = 15,
): Promise<ExerciseLog[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ExerciseLogRow>(
    `SELECT * FROM exercise_logs WHERE exercise_id = ? AND deleted_at IS NULL ORDER BY performed_at_utc DESC LIMIT ?`,
    [exerciseId, limit],
  );
  return rows.map(mapLogRow);
}

export async function deleteExerciseLog(logId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE exercise_logs SET deleted_at = ?, version = version + 1, sync_status = 'pending' WHERE id = ?`,
    [new Date().toISOString(), logId],
  );
}

export async function getExercisesByIds(ids: string[]): Promise<Record<string, Exercise>> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return {};
  const db = await getDatabase();
  const placeholders = uniqueIds.map(() => '?').join(',');
  const rows = await db.getAllAsync<ExerciseRow>(
    `SELECT * FROM exercises WHERE id IN (${placeholders})`,
    uniqueIds,
  );
  const map: Record<string, Exercise> = {};
  for (const r of rows) {
    map[r.id] = mapExerciseRow(r);
  }
  return map;
}

export async function getTodayLogCount(): Promise<number> {
  const db = await getDatabase();
  const today = getLocalDateString();
  const row = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM exercise_logs WHERE local_date = ? AND deleted_at IS NULL`,
    [today],
  );
  return row?.cnt ?? 0;
}
