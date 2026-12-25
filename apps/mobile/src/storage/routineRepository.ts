import { getDatabase } from '../db/database';
import {
  createClientId,
  displayWeightToGrams,
  getLocalDateString,
  TRACKING_META_MAP,
  type Exercise,
  type ExerciseMuscleGroup,
  type LoadMode,
  type SyncStatus,
  type TrackingType,
} from '../domain/exercise';
import type { WeekStart } from '../domain/profile';
import {
  type ActiveWorkoutExerciseDraft,
  type PlannedSet,
  type Routine,
  type RoutineDay,
  type RoutineExerciseItem,
  type SetType,
  type WeekdayKey,
  type WeeklySchedule,
  type WorkoutSessionDetail,
  type WorkoutSessionLogItem,
  type WorkoutSessionSummary,
  getTodayWeekdayKey,
} from '../domain/routine';

interface RoutineRow {
  id: string;
  name: string;
  description: string | null;
  is_active: number;
  weekly_schedule_json: string;
  source: string;
  version: number;
  created_at: string;
  updated_at: string;
}

interface RoutineDayRow {
  id: string;
  routine_id: string;
  title: string;
  focus_areas: string | null;
  sort_order: number;
}

interface RoutineExerciseRow {
  id: string;
  routine_day_id: string;
  exercise_id: string;
  sort_order: number;
  sets_json: string;
  notes: string | null;
  ex_name: string;
  ex_muscle_group: string;
  ex_primary_muscles_json: string;
  ex_secondary_muscles_json: string;
  ex_equipment: string | null;
  ex_level: string | null;
  ex_force: string | null;
  ex_mechanic: string | null;
  ex_category: string | null;
  ex_tracking_type: string;
  ex_is_pin_loaded: number;
  ex_machine_brand: string | null;
  ex_default_load_mode: string;
  ex_images_json: string;
  ex_instructions_json: string;
  ex_form_notes: string | null;
  ex_source: string;
  ex_version: number;
  ex_sync_status: string;
  ex_created_at: string;
  ex_updated_at: string;
  ex_deleted_at: string | null;
}

interface SessionRow {
  id: string;
  routine_id: string | null;
  routine_day_id: string | null;
  title: string;
  started_at_utc: string;
  finished_at_utc: string | null;
  duration_seconds: number;
  local_date: string;
  total_sets: number;
  completed_sets: number;
  total_volume_grams: number;
  notes: string | null;
}

interface SessionLogRow {
  id: string;
  exercise_id: string;
  exercise_name: string | null;
  tracking_type: string;
  load_mode: string | null;
  weight_grams: number | null;
  pin_number: number | null;
  display_unit: string | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  set_type: string | null;
  set_order: number | null;
  completed: number | null;
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapJoinedExercise(r: RoutineExerciseRow): Exercise {
  return {
    id: r.exercise_id,
    name: r.ex_name,
    muscleGroup: r.ex_muscle_group as ExerciseMuscleGroup,
    primaryMuscles: safeJson<string[]>(r.ex_primary_muscles_json, []),
    secondaryMuscles: safeJson<string[]>(r.ex_secondary_muscles_json, []),
    equipment: r.ex_equipment,
    level: r.ex_level,
    force: r.ex_force,
    mechanic: r.ex_mechanic,
    category: r.ex_category,
    trackingType: r.ex_tracking_type as TrackingType,
    isPinLoaded: r.ex_is_pin_loaded === 1,
    machineBrand: r.ex_machine_brand,
    defaultLoadMode: (r.ex_default_load_mode === 'pin' ? 'pin' : 'weight') as LoadMode,
    images: safeJson<string[]>(r.ex_images_json, []),
    instructions: safeJson<string[]>(r.ex_instructions_json, []),
    formNotes: r.ex_form_notes,
    source: r.ex_source === 'seed' ? 'seed' : 'custom',
    version: r.ex_version,
    syncStatus: r.ex_sync_status as SyncStatus,
    createdAt: r.ex_created_at,
    updatedAt: r.ex_updated_at,
    deletedAt: r.ex_deleted_at,
  };
}

export async function listRoutines(): Promise<Routine[]> {
  const db = await getDatabase();
  const routineRows = await db.getAllAsync<RoutineRow>(
    `SELECT * FROM routines WHERE deleted_at IS NULL ORDER BY is_active DESC, updated_at DESC`,
  );
  if (routineRows.length === 0) return [];

  const dayRows = await db.getAllAsync<RoutineDayRow>(
    `SELECT * FROM routine_days WHERE deleted_at IS NULL ORDER BY sort_order ASC`,
  );

  const exRows = await db.getAllAsync<RoutineExerciseRow>(`
    SELECT
      re.id, re.routine_day_id, re.exercise_id, re.sort_order, re.sets_json, re.notes,
      e.name AS ex_name, e.muscle_group AS ex_muscle_group,
      e.primary_muscles_json AS ex_primary_muscles_json,
      e.secondary_muscles_json AS ex_secondary_muscles_json,
      e.equipment AS ex_equipment, e.level AS ex_level, e.force AS ex_force,
      e.mechanic AS ex_mechanic, e.category AS ex_category,
      e.tracking_type AS ex_tracking_type, e.is_pin_loaded AS ex_is_pin_loaded,
      e.machine_brand AS ex_machine_brand, e.default_load_mode AS ex_default_load_mode,
      e.images_json AS ex_images_json, e.instructions_json AS ex_instructions_json,
      e.form_notes AS ex_form_notes, e.source AS ex_source,
      e.version AS ex_version, e.sync_status AS ex_sync_status,
      e.created_at AS ex_created_at, e.updated_at AS ex_updated_at,
      e.deleted_at AS ex_deleted_at
    FROM routine_exercises re
    INNER JOIN exercises e ON e.id = re.exercise_id
    WHERE re.deleted_at IS NULL
    ORDER BY re.sort_order ASC
  `);

  const exByDay = new Map<string, RoutineExerciseItem[]>();
  for (const r of exRows) {
    const item: RoutineExerciseItem = {
      id: r.id,
      routineDayId: r.routine_day_id,
      exerciseId: r.exercise_id,
      sortOrder: r.sort_order,
      sets: safeJson<PlannedSet[]>(r.sets_json, []),
      notes: r.notes,
      exercise: mapJoinedExercise(r),
    };
    const arr = exByDay.get(r.routine_day_id) ?? [];
    arr.push(item);
    exByDay.set(r.routine_day_id, arr);
  }

  const daysByRoutine = new Map<string, RoutineDay[]>();
  for (const d of dayRows) {
    const day: RoutineDay = {
      id: d.id,
      routineId: d.routine_id,
      title: d.title,
      focusAreas: d.focus_areas ?? '',
      sortOrder: d.sort_order,
      exercises: exByDay.get(d.id) ?? [],
    };
    const arr = daysByRoutine.get(d.routine_id) ?? [];
    arr.push(day);
    daysByRoutine.set(d.routine_id, arr);
  }

  return routineRows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description ?? '',
    isActive: r.is_active === 1,
    weeklySchedule: safeJson<WeeklySchedule>(r.weekly_schedule_json, {}),
    source: r.source === 'template' ? 'template' : 'custom',
    days: daysByRoutine.get(r.id) ?? [],
    version: r.version,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export interface SaveRoutineInput {
  id?: string;
  name: string;
  description?: string;
  isActive: boolean;
  weeklySchedule: WeeklySchedule;
  days: {
    id: string;
    title: string;
    focusAreas: string;
    exercises: {
      id: string;
      exerciseId: string;
      sets: PlannedSet[];
      notes?: string | null;
    }[];
  }[];
  source?: 'template' | 'custom';
}

export async function saveRoutine(input: SaveRoutineInput): Promise<string> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const routineId = input.id ?? createClientId('rt');

  // Remap temporary day IDs cleanly to final IDs so weeklySchedule stays consistent
  const dayIdMap = new Map<string, string>();
  const finalDays = input.days.map((d, idx) => {
    const finalId = d.id.startsWith('tmp_') ? createClientId('rday') : d.id;
    dayIdMap.set(d.id, finalId);
    return { ...d, id: finalId, sortOrder: idx };
  });

  const finalSchedule: WeeklySchedule = {};
  for (const [wk, dayId] of Object.entries(input.weeklySchedule) as [WeekdayKey, string | null][]) {
    if (!dayId) {
      finalSchedule[wk] = null;
    } else {
      const mapped = dayIdMap.get(dayId) ?? dayId;
      finalSchedule[wk] = finalDays.some((d) => d.id === mapped) ? mapped : null;
    }
  }

  await db.withTransactionAsync(async () => {
    if (input.isActive) {
      await db.runAsync('UPDATE routines SET is_active = 0 WHERE is_active = 1 AND id != ?', [
        routineId,
      ]);
    }

    const existing = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM routines WHERE id = ?',
      [routineId],
    );

    if (existing) {
      await db.runAsync(
        `UPDATE routines SET
          name = ?, description = ?, is_active = ?, weekly_schedule_json = ?,
          version = version + 1, sync_status = 'pending', updated_at = ?
         WHERE id = ?`,
        [
          input.name.trim(),
          input.description?.trim() || null,
          input.isActive ? 1 : 0,
          JSON.stringify(finalSchedule),
          now,
          routineId,
        ],
      );
      // Soft-delete previous children cleanly before re-inserting updated structure
      const oldDays = await db.getAllAsync<{ id: string }>(
        'SELECT id FROM routine_days WHERE routine_id = ? AND deleted_at IS NULL',
        [routineId],
      );
      for (const od of oldDays) {
        await db.runAsync('UPDATE routine_exercises SET deleted_at = ? WHERE routine_day_id = ?', [
          now,
          od.id,
        ]);
      }
      await db.runAsync('UPDATE routine_days SET deleted_at = ? WHERE routine_id = ?', [
        now,
        routineId,
      ]);
    } else {
      await db.runAsync(
        `INSERT INTO routines (
          id, name, description, is_active, weekly_schedule_json,
          source, version, sync_status, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, 'local_only', ?, ?, NULL)`,
        [
          routineId,
          input.name.trim(),
          input.description?.trim() || null,
          input.isActive ? 1 : 0,
          JSON.stringify(finalSchedule),
          input.source ?? 'custom',
          now,
          now,
        ],
      );
    }

    for (const day of finalDays) {
      await db.runAsync(
        `INSERT INTO routine_days (id, routine_id, title, focus_areas, sort_order, deleted_at)
         VALUES (?, ?, ?, ?, ?, NULL)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           focus_areas = excluded.focus_areas,
           sort_order = excluded.sort_order,
           deleted_at = NULL`,
        [day.id, routineId, day.title.trim() || 'Workout Day', day.focusAreas.trim() || null, day.sortOrder],
      );

      for (let i = 0; i < day.exercises.length; i++) {
        const ex = day.exercises[i];
        const rexId = ex.id.startsWith('tmp_') ? createClientId('rex') : ex.id;
        await db.runAsync(
          `INSERT INTO routine_exercises (id, routine_day_id, exercise_id, sort_order, sets_json, notes, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, NULL)
           ON CONFLICT(id) DO UPDATE SET
             exercise_id = excluded.exercise_id,
             sort_order = excluded.sort_order,
             sets_json = excluded.sets_json,
             notes = excluded.notes,
             deleted_at = NULL`,
          [rexId, day.id, ex.exerciseId, i, JSON.stringify(ex.sets), ex.notes ?? null],
        );
      }
    }
  });

  return routineId;
}

export async function setActiveRoutine(routineId: string, active: boolean): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    if (active) {
      await db.runAsync(
        "UPDATE routines SET is_active = 0, updated_at = ?, sync_status = 'pending' WHERE deleted_at IS NULL",
        [now],
      );
      await db.runAsync(
        "UPDATE routines SET is_active = 1, updated_at = ?, version = version + 1, sync_status = 'pending' WHERE id = ?",
        [now, routineId],
      );
    } else {
      await db.runAsync(
        "UPDATE routines SET is_active = 0, updated_at = ?, version = version + 1, sync_status = 'pending' WHERE id = ?",
        [now, routineId],
      );
    }
  });
}

export async function softDeleteRoutine(routineId: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    "UPDATE routines SET deleted_at = ?, is_active = 0, updated_at = ?, version = version + 1, sync_status = 'pending' WHERE id = ?",
    [now, now, routineId],
  );
}

async function resolveSeedExerciseIds(preferredNames: string[]): Promise<string[]> {
  const db = await getDatabase();
  const found: string[] = [];
  for (const name of preferredNames) {
    const row = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM exercises WHERE deleted_at IS NULL AND name LIKE ? COLLATE NOCASE LIMIT 1',
      [`%${name}%`],
    );
    if (row && !found.includes(row.id)) {
      found.push(row.id);
    }
  }
  return found;
}

export async function loadBaseRoutines(): Promise<number> {
  const existing = await listRoutines();
  const names = new Set(existing.map((r) => r.name.toLowerCase()));
  let created = 0;

  const mkSets = (reps = '10', count = 3): PlannedSet[] =>
    Array.from({ length: count }).map((_, idx) => ({
      id: createClientId('ps'),
      targetLoad: '',
      targetLoadMode: 'weight',
      targetReps: idx === 0 && count >= 4 ? '12' : reps,
      targetTimeSec: '60',
      targetDistanceM: '500',
      setType: idx === 0 && count >= 4 ? 'warmup' : 'normal',
    }));

  if (!names.has('6 day ppl')) {
    const pushIds = await resolveSeedExerciseIds([
      'Barbell Bench Press - Medium Grip',
      'Incline Dumbbell Press',
      'Standing Military Press',
      'Side Lateral Raise',
      'Triceps Pushdown',
    ]);
    const pullIds = await resolveSeedExerciseIds([
      'Wide-Grip Lat Pulldown',
      'Bent Over Barbell Row',
      'Seated Cable Rows',
      'Face Pull',
      'Barbell Curl',
    ]);
    const legIds = await resolveSeedExerciseIds([
      'Barbell Squat',
      'Romanian Deadlift',
      'Leg Press',
      'Leg Extensions',
      'Standing Calf Raises',
    ]);

    const dPushA = 'tmp_ppl_pa';
    const dPullA = 'tmp_ppl_pla';
    const dLegsA = 'tmp_ppl_la';
    const dPushB = 'tmp_ppl_pb';
    const dPullB = 'tmp_ppl_plb';
    const dLegsB = 'tmp_ppl_lb';

    await saveRoutine({
      name: '6 Day PPL',
      description: 'Push · Pull · Legs split built for strength & hypertrophy.',
      isActive: existing.length === 0,
      source: 'template',
      weeklySchedule: {
        mon: dPushA,
        tue: dPullA,
        wed: dLegsA,
        thu: dPushB,
        fri: dPullB,
        sat: dLegsB,
        sun: null,
      },
      days: [
        {
          id: dPushA,
          title: 'Push A',
          focusAreas: 'Chest, Shoulders, Triceps',
          exercises: pushIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('8', 4) })),
        },
        {
          id: dPullA,
          title: 'Pull A',
          focusAreas: 'Back, Rear Delts, Biceps',
          exercises: pullIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })),
        },
        {
          id: dLegsA,
          title: 'Legs A',
          focusAreas: 'Quads, Hamstrings, Calves',
          exercises: legIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })),
        },
        {
          id: dPushB,
          title: 'Push B',
          focusAreas: 'Incline Chest, Delts, Triceps',
          exercises: pushIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })),
        },
        {
          id: dPullB,
          title: 'Pull B',
          focusAreas: 'Lats, Thickness, Arms',
          exercises: pullIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })),
        },
        {
          id: dLegsB,
          title: 'Legs B',
          focusAreas: 'Posterior Chain & Calves',
          exercises: legIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('12', 3) })),
        },
      ],
    });
    created++;
  }

  if (!names.has('upper lower split')) {
    const upperIds = await resolveSeedExerciseIds([
      'Barbell Bench Press - Medium Grip',
      'Bent Over Barbell Row',
      'Dumbbell Shoulder Press',
      'Wide-Grip Lat Pulldown',
      'Barbell Curl',
    ]);
    const lowerIds = await resolveSeedExerciseIds([
      'Barbell Squat',
      'Romanian Deadlift',
      'Leg Press',
      'Seated Leg Curl',
      'Standing Calf Raises',
    ]);

    const dUA = 'tmp_ul_ua';
    const dLA = 'tmp_ul_la';
    const dUB = 'tmp_ul_ub';
    const dLB = 'tmp_ul_lb';

    await saveRoutine({
      name: 'Upper Lower Split',
      description: 'Classic 4-day athletic upper/lower progression split.',
      isActive: false,
      source: 'template',
      weeklySchedule: {
        mon: dUA,
        tue: dLA,
        wed: null,
        thu: dUB,
        fri: dLB,
        sat: null,
        sun: null,
      },
      days: [
        {
          id: dUA,
          title: 'Upper A',
          focusAreas: 'Chest, Back, Arms',
          exercises: upperIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('8', 4) })),
        },
        {
          id: dLA,
          title: 'Lower A',
          focusAreas: 'Quads, Hamstrings, Calves',
          exercises: lowerIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('8', 4) })),
        },
        {
          id: dUB,
          title: 'Upper B',
          focusAreas: 'Shoulders, Lats, Arms',
          exercises: upperIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })),
        },
        {
          id: dLB,
          title: 'Lower B',
          focusAreas: 'Hinge, Hypertrophy, Calves',
          exercises: lowerIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('12', 3) })),
        },
      ],
    });
    created++;
  }

  return created;
}

export async function getTodayScheduledSession(): Promise<{
  routine: Routine | null;
  day: RoutineDay | null;
  weekday: WeekdayKey;
}> {
  const routines = await listRoutines();
  const active = routines.find((r) => r.isActive) ?? null;
  const weekday = getTodayWeekdayKey();
  if (!active) return { routine: null, day: null, weekday };
  const scheduledDayId = active.weeklySchedule[weekday] ?? null;
  const day = scheduledDayId ? active.days.find((d) => d.id === scheduledDayId) ?? null : null;
  return { routine: active, day, weekday };
}

export interface SaveCompletedWorkoutInput {
  routineId: string | null;
  routineDayId: string | null;
  title: string;
  startedAtUtc: string;
  durationSeconds: number;
  unitSystem: 'metric' | 'imperial';
  exercises: ActiveWorkoutExerciseDraft[];
  notes?: string;
}

export async function saveCompletedWorkout(input: SaveCompletedWorkoutInput): Promise<string> {
  const db = await getDatabase();
  const sessionId = createClientId('ws');
  const finishedAtUtc = new Date().toISOString();
  const localDate = getLocalDateString();
  const weightUnit = input.unitSystem === 'imperial' ? 'lb' : 'kg';

  let totalSets = 0;
  let completedSets = 0;
  let totalVolumeGrams = 0;

  for (const block of input.exercises) {
    const meta = TRACKING_META_MAP[block.exercise.trackingType];
    for (const s of block.sets) {
      totalSets++;
      if (!s.completed) continue;
      completedSets++;
      if (meta.needsLoad && s.loadMode === 'weight' && s.loadValue.trim()) {
        const w = parseFloat(s.loadValue);
        const r = meta.needsReps ? parseInt(s.reps || '0', 10) : 1;
        if (!Number.isNaN(w) && w > 0 && !Number.isNaN(r) && r > 0) {
          totalVolumeGrams += displayWeightToGrams(w, weightUnit) * r;
        }
      }
    }
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO workout_sessions (
        id, routine_id, routine_day_id, title, started_at_utc, finished_at_utc,
        duration_seconds, local_date, total_sets, completed_sets, total_volume_grams,
        notes, version, sync_status, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'local_only', ?, ?, NULL)`,
      [
        sessionId,
        input.routineId,
        input.routineDayId,
        input.title.trim() || 'Workout Session',
        input.startedAtUtc,
        finishedAtUtc,
        input.durationSeconds,
        localDate,
        totalSets,
        completedSets,
        totalVolumeGrams,
        input.notes?.trim() || null,
        finishedAtUtc,
        finishedAtUtc,
      ],
    );

    for (const block of input.exercises) {
      const meta = TRACKING_META_MAP[block.exercise.trackingType];
      for (let i = 0; i < block.sets.length; i++) {
        const s = block.sets[i];
        if (!s.completed) continue;

        const wNum = parseFloat(s.loadValue);
        const isWeight = meta.needsLoad && s.loadMode === 'weight' && !Number.isNaN(wNum);
        const isPin = meta.needsLoad && s.loadMode === 'pin' && !Number.isNaN(wNum);
        const repsNum = meta.needsReps ? parseInt(s.reps || '0', 10) : null;
        const durNum = meta.needsTime ? parseInt(s.durationSec || '0', 10) : null;
        const distNum = meta.needsDistance ? Math.round(parseFloat(s.distanceM || '0')) : null;

        await db.runAsync(
          `INSERT INTO exercise_logs (
            id, exercise_id, session_id, tracking_type, load_mode,
            weight_grams, pin_number, display_unit, reps, duration_seconds, distance_meters,
            rpe, notes, set_type, set_order, completed,
            performed_at_utc, local_date, version, sync_status, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, 1, ?, ?, 1, 'local_only', NULL)`,
          [
            createClientId('log'),
            block.exercise.id,
            sessionId,
            block.exercise.trackingType,
            meta.needsLoad ? s.loadMode : null,
            isWeight ? displayWeightToGrams(wNum, weightUnit) : null,
            isPin ? wNum : null,
            meta.needsLoad ? (s.loadMode === 'pin' ? 'pin' : weightUnit) : null,
            repsNum && !Number.isNaN(repsNum) ? repsNum : null,
            durNum && !Number.isNaN(durNum) ? durNum : null,
            distNum && !Number.isNaN(distNum) ? distNum : null,
            s.setType,
            i + 1,
            finishedAtUtc,
            localDate,
          ],
        );
      }
    }
  });

  return sessionId;
}

export async function listWorkoutSessions(search = ''): Promise<WorkoutSessionSummary[]> {
  const db = await getDatabase();
  const hasSearch = search.trim().length > 0;
  const rows = await db.getAllAsync<SessionRow>(
    hasSearch
      ? `SELECT * FROM workout_sessions WHERE deleted_at IS NULL AND title LIKE ? COLLATE NOCASE ORDER BY started_at_utc DESC LIMIT 100`
      : `SELECT * FROM workout_sessions WHERE deleted_at IS NULL ORDER BY started_at_utc DESC LIMIT 100`,
    hasSearch ? [`%${search.trim()}%`] : [],
  );

  return rows.map((r) => ({
    id: r.id,
    routineId: r.routine_id,
    routineDayId: r.routine_day_id,
    title: r.title,
    startedAtUtc: r.started_at_utc,
    finishedAtUtc: r.finished_at_utc,
    durationSeconds: r.duration_seconds,
    localDate: r.local_date,
    totalSets: r.total_sets,
    completedSets: r.completed_sets,
    totalVolumeGrams: r.total_volume_grams,
    notes: r.notes,
  }));
}

export async function getWorkoutSessionDetail(sessionId: string): Promise<WorkoutSessionDetail | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<SessionRow>(
    'SELECT * FROM workout_sessions WHERE id = ? AND deleted_at IS NULL',
    [sessionId],
  );
  if (!row) return null;

  const logRows = await db.getAllAsync<SessionLogRow>(
    `SELECT l.id, l.exercise_id, e.name AS exercise_name, l.tracking_type, l.load_mode,
            l.weight_grams, l.pin_number, l.display_unit, l.reps, l.duration_seconds,
            l.distance_meters, l.set_type, l.set_order, l.completed
     FROM exercise_logs l
     LEFT JOIN exercises e ON e.id = l.exercise_id
     WHERE l.session_id = ? AND l.deleted_at IS NULL
     ORDER BY l.rowid ASC`,
    [sessionId],
  );

  const logs: WorkoutSessionLogItem[] = logRows.map((l) => ({
    id: l.id,
    exerciseId: l.exercise_id,
    exerciseName: l.exercise_name ?? 'Exercise',
    trackingType: l.tracking_type as TrackingType,
    loadMode: (l.load_mode as LoadMode) ?? null,
    weightGrams: l.weight_grams,
    pinNumber: l.pin_number,
    displayUnit: (l.display_unit as 'kg' | 'lb' | 'pin') ?? null,
    reps: l.reps,
    durationSeconds: l.duration_seconds,
    distanceMeters: l.distance_meters,
    setType: ((l.set_type as SetType) ?? 'normal'),
    setOrder: l.set_order ?? 1,
    completed: l.completed !== 0,
  }));

  return {
    id: row.id,
    routineId: row.routine_id,
    routineDayId: row.routine_day_id,
    title: row.title,
    startedAtUtc: row.started_at_utc,
    finishedAtUtc: row.finished_at_utc,
    durationSeconds: row.duration_seconds,
    localDate: row.local_date,
    totalSets: row.total_sets,
    completedSets: row.completed_sets,
    totalVolumeGrams: row.total_volume_grams,
    notes: row.notes,
    logs,
  };
}

export async function softDeleteWorkoutSession(sessionId: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE exercise_logs SET deleted_at = ?, sync_status = 'pending' WHERE session_id = ?",
      [now, sessionId],
    );
    await db.runAsync(
      "UPDATE workout_sessions SET deleted_at = ?, updated_at = ?, version = version + 1, sync_status = 'pending' WHERE id = ?",
      [now, now, sessionId],
    );
  });
}

export async function getWeeklyWorkoutStats(weekStartsOn: WeekStart): Promise<{
  thisWeek: number;
  allTime: number;
}> {
  const db = await getDatabase();
  const now = new Date();
  const jsDay = now.getDay();
  const diff = weekStartsOn === 'monday' ? (jsDay + 6) % 7 : jsDay;
  const start = new Date(now);
  start.setDate(now.getDate() - diff);
  const startLocal = getLocalDateString(start);

  const [wk, all] = await Promise.all([
    db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM workout_sessions WHERE deleted_at IS NULL AND local_date >= ?',
      [startLocal],
    ),
    db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM workout_sessions WHERE deleted_at IS NULL',
    ),
  ]);

  return { thisWeek: wk?.cnt ?? 0, allTime: all?.cnt ?? 0 };
}
