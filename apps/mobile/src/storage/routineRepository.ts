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
  rest_enabled: number;
  rest_between_sets_sec: number;
  rest_between_exercises_sec: number;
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
  custom_rest_sec: number | null;
  superset_group: string | null;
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
      re.custom_rest_sec, re.superset_group,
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
      customRestSec: r.custom_rest_sec ?? null,
      supersetGroup: r.superset_group ?? null,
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
    restEnabled: r.rest_enabled === 1,
    restBetweenSetsSec: r.rest_between_sets_sec ?? 0,
    restBetweenExercisesSec: r.rest_between_exercises_sec ?? 0,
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
  restEnabled?: boolean;
  restBetweenSetsSec?: number;
  restBetweenExercisesSec?: number;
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
      customRestSec?: number | null;
      supersetGroup?: string | null;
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
          name = ?, description = ?, is_active = ?,
          rest_enabled = ?, rest_between_sets_sec = ?, rest_between_exercises_sec = ?,
          weekly_schedule_json = ?,
          version = version + 1, sync_status = 'pending', updated_at = ?
         WHERE id = ?`,
        [
          input.name.trim(),
          input.description?.trim() || null,
          input.isActive ? 1 : 0,
          input.restEnabled ? 1 : 0,
          input.restBetweenSetsSec ?? 0,
          input.restBetweenExercisesSec ?? 0,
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
          id, name, description, is_active,
          rest_enabled, rest_between_sets_sec, rest_between_exercises_sec,
          weekly_schedule_json,
          source, version, sync_status, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'local_only', ?, ?, NULL)`,
        [
          routineId,
          input.name.trim(),
          input.description?.trim() || null,
          input.isActive ? 1 : 0,
          input.restEnabled ? 1 : 0,
          input.restBetweenSetsSec ?? 0,
          input.restBetweenExercisesSec ?? 0,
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
          `INSERT INTO routine_exercises (
            id, routine_day_id, exercise_id, sort_order, sets_json, notes,
            custom_rest_sec, superset_group, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
           ON CONFLICT(id) DO UPDATE SET
             exercise_id = excluded.exercise_id,
             sort_order = excluded.sort_order,
             sets_json = excluded.sets_json,
             notes = excluded.notes,
             custom_rest_sec = excluded.custom_rest_sec,
             superset_group = excluded.superset_group,
             deleted_at = NULL`,
          [
            rexId,
            day.id,
            ex.exerciseId,
            i,
            JSON.stringify(ex.sets),
            ex.notes ?? null,
            ex.customRestSec ?? null,
            ex.supersetGroup ?? null,
          ],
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

export interface BaseRoutineTemplateMeta {
  id: string;
  name: string;
  daysPerWeek: number;
  description: string;
  tag: string;
}

export const BASE_ROUTINE_TEMPLATES: BaseRoutineTemplateMeta[] = [
  {
    id: 'ppl_6',
    name: '6 Day PPL',
    daysPerWeek: 6,
    description: 'High-frequency Push · Pull · Legs split with Sunday rest.',
    tag: 'HYPERTROPHY',
  },
  {
    id: 'ppl_3',
    name: '3 Day PPL',
    daysPerWeek: 3,
    description: 'Minimalist Push · Pull · Legs on Mon, Wed, Fri.',
    tag: 'BEGINNER',
  },
  {
    id: 'upper_lower',
    name: 'Upper Lower Split',
    daysPerWeek: 4,
    description: 'Classic 4-day athletic upper/lower progression split.',
    tag: 'BALANCED',
  },
  {
    id: 'full_body_3',
    name: 'Full Body 3x',
    daysPerWeek: 3,
    description: 'Compound-first full-body sessions with full recovery days.',
    tag: 'STRENGTH',
  },
  {
    id: 'bro_split_5',
    name: 'Bro Split (5 Day)',
    daysPerWeek: 5,
    description: 'Dedicated day for Chest, Back, Shoulders, Arms, and Legs.',
    tag: 'CLASSIC',
  },
  {
    id: 'arnold_6',
    name: 'Arnold Split',
    daysPerWeek: 6,
    description: 'Chest & Back · Shoulders & Arms · Legs, twice per week.',
    tag: 'ADVANCED',
  },
];

export async function loadSelectedBaseRoutines(templateIds: string[]): Promise<number> {
  if (templateIds.length === 0) return 0;
  const selectedSet = new Set(templateIds);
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

  // All newly loaded routines start OFF by default; user explicitly chooses what to activate
  const maybeActivate = () => false;

  const pushNames = [
    'Barbell Bench Press - Medium Grip',
    'Incline Dumbbell Press',
    'Standing Military Press',
    'Side Lateral Raise',
    'Triceps Pushdown',
  ];
  const pullNames = [
    'Wide-Grip Lat Pulldown',
    'Bent Over Barbell Row',
    'Seated Cable Rows',
    'Face Pull',
    'Barbell Curl',
  ];
  const legNames = [
    'Barbell Squat',
    'Romanian Deadlift',
    'Leg Press',
    'Leg Extensions',
    'Standing Calf Raises',
  ];

  if (selectedSet.has('ppl_6') && !names.has('6 day ppl')) {
    const [pushIds, pullIds, legIds] = await Promise.all([
      resolveSeedExerciseIds(pushNames),
      resolveSeedExerciseIds(pullNames),
      resolveSeedExerciseIds(legNames),
    ]);
    const [dPA, dPlA, dLA, dPB, dPlB, dLB] = [
      'tmp_ppl6_pa',
      'tmp_ppl6_pla',
      'tmp_ppl6_la',
      'tmp_ppl6_pb',
      'tmp_ppl6_plb',
      'tmp_ppl6_lb',
    ];
    await saveRoutine({
      name: '6 Day PPL',
      description: 'High-frequency Push · Pull · Legs split with Sunday rest.',
      isActive: maybeActivate(),
      source: 'template',
      weeklySchedule: { mon: dPA, tue: dPlA, wed: dLA, thu: dPB, fri: dPlB, sat: dLB, sun: null },
      days: [
        { id: dPA, title: 'Push A', focusAreas: 'Chest, Shoulders, Triceps', exercises: pushIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('8', 4) })) },
        { id: dPlA, title: 'Pull A', focusAreas: 'Back, Rear Delts, Biceps', exercises: pullIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: dLA, title: 'Legs A', focusAreas: 'Quads, Hamstrings, Calves', exercises: legIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: dPB, title: 'Push B', focusAreas: 'Incline Chest, Delts, Triceps', exercises: pushIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: dPlB, title: 'Pull B', focusAreas: 'Lats, Thickness, Arms', exercises: pullIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: dLB, title: 'Legs B', focusAreas: 'Posterior Chain & Calves', exercises: legIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('12', 3) })) },
      ],
    });
    created++;
  }

  if (selectedSet.has('ppl_3') && !names.has('3 day ppl')) {
    const [pushIds, pullIds, legIds] = await Promise.all([
      resolveSeedExerciseIds(pushNames),
      resolveSeedExerciseIds(pullNames),
      resolveSeedExerciseIds(legNames),
    ]);
    const [dPush, dPull, dLegs] = ['tmp_ppl3_p', 'tmp_ppl3_pl', 'tmp_ppl3_l'];
    await saveRoutine({
      name: '3 Day PPL',
      description: 'Minimalist Push · Pull · Legs on Mon, Wed, Fri.',
      isActive: maybeActivate(),
      source: 'template',
      weeklySchedule: { mon: dPush, tue: null, wed: dPull, thu: null, fri: dLegs, sat: null, sun: null },
      days: [
        { id: dPush, title: 'Push', focusAreas: 'Chest, Shoulders, Triceps', exercises: pushIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: dPull, title: 'Pull', focusAreas: 'Back, Rear Delts, Biceps', exercises: pullIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: dLegs, title: 'Legs', focusAreas: 'Quads, Hamstrings, Calves', exercises: legIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
      ],
    });
    created++;
  }

  if (selectedSet.has('upper_lower') && !names.has('upper lower split')) {
    const [upperIds, lowerIds] = await Promise.all([
      resolveSeedExerciseIds(['Barbell Bench Press - Medium Grip', 'Bent Over Barbell Row', 'Dumbbell Shoulder Press', 'Wide-Grip Lat Pulldown', 'Barbell Curl']),
      resolveSeedExerciseIds(['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Seated Leg Curl', 'Standing Calf Raises']),
    ]);
    const [dUA, dLA, dUB, dLB] = ['tmp_ul_ua', 'tmp_ul_la', 'tmp_ul_ub', 'tmp_ul_lb'];
    await saveRoutine({
      name: 'Upper Lower Split',
      description: 'Classic 4-day athletic upper/lower progression split.',
      isActive: maybeActivate(),
      source: 'template',
      weeklySchedule: { mon: dUA, tue: dLA, wed: null, thu: dUB, fri: dLB, sat: null, sun: null },
      days: [
        { id: dUA, title: 'Upper A', focusAreas: 'Chest, Back, Arms', exercises: upperIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('8', 4) })) },
        { id: dLA, title: 'Lower A', focusAreas: 'Quads, Hamstrings, Calves', exercises: lowerIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('8', 4) })) },
        { id: dUB, title: 'Upper B', focusAreas: 'Shoulders, Lats, Arms', exercises: upperIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: dLB, title: 'Lower B', focusAreas: 'Hinge, Hypertrophy, Calves', exercises: lowerIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('12', 3) })) },
      ],
    });
    created++;
  }

  if (selectedSet.has('full_body_3') && !names.has('full body 3x')) {
    const [fbAIds, fbBIds] = await Promise.all([
      resolveSeedExerciseIds(['Barbell Squat', 'Barbell Bench Press - Medium Grip', 'Bent Over Barbell Row', 'Side Lateral Raise', 'Plank']),
      resolveSeedExerciseIds(['Romanian Deadlift', 'Incline Dumbbell Press', 'Wide-Grip Lat Pulldown', 'Barbell Curl', 'Standing Calf Raises']),
    ]);
    const [dA, dB, dC] = ['tmp_fb_a', 'tmp_fb_b', 'tmp_fb_c'];
    await saveRoutine({
      name: 'Full Body 3x',
      description: 'Compound-first full-body sessions with full recovery days.',
      isActive: maybeActivate(),
      source: 'template',
      weeklySchedule: { mon: dA, tue: null, wed: dB, thu: null, fri: dC, sat: null, sun: null },
      days: [
        { id: dA, title: 'Full Body A', focusAreas: 'Squat, Press, Row', exercises: fbAIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('8', 3) })) },
        { id: dB, title: 'Full Body B', focusAreas: 'Hinge, Incline, Pull', exercises: fbBIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: dC, title: 'Full Body C', focusAreas: 'Volume & Core', exercises: fbAIds.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
      ],
    });
    created++;
  }

  if (selectedSet.has('bro_split_5') && !names.has('bro split (5 day)')) {
    const [chest, back, shoulders, arms, legs] = await Promise.all([
      resolveSeedExerciseIds(['Barbell Bench Press - Medium Grip', 'Incline Dumbbell Press', 'Cable Crossover', 'Dumbbell Flyes']),
      resolveSeedExerciseIds(['Wide-Grip Lat Pulldown', 'Bent Over Barbell Row', 'Seated Cable Rows', 'One-Arm Dumbbell Row']),
      resolveSeedExerciseIds(['Standing Military Press', 'Side Lateral Raise', 'Face Pull', 'Front Dumbbell Raise']),
      resolveSeedExerciseIds(['Barbell Curl', 'Triceps Pushdown', 'Hammer Curls', 'Overhead Triceps']),
      resolveSeedExerciseIds(legNames),
    ]);
    const [d1, d2, d3, d4, d5] = ['tmp_bro_1', 'tmp_bro_2', 'tmp_bro_3', 'tmp_bro_4', 'tmp_bro_5'];
    await saveRoutine({
      name: 'Bro Split (5 Day)',
      description: 'Dedicated day for Chest, Back, Shoulders, Arms, and Legs.',
      isActive: maybeActivate(),
      source: 'template',
      weeklySchedule: { mon: d1, tue: d2, wed: d3, thu: d4, fri: d5, sat: null, sun: null },
      days: [
        { id: d1, title: 'Chest', focusAreas: 'Pecs & Front Delts', exercises: chest.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 4) })) },
        { id: d2, title: 'Back', focusAreas: 'Lats, Traps, Rhomboids', exercises: back.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 4) })) },
        { id: d3, title: 'Shoulders', focusAreas: 'All 3 Delt Heads', exercises: shoulders.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('12', 3) })) },
        { id: d4, title: 'Arms', focusAreas: 'Biceps & Triceps', exercises: arms.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('12', 3) })) },
        { id: d5, title: 'Legs', focusAreas: 'Quads, Hamstrings, Calves', exercises: legs.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
      ],
    });
    created++;
  }

  if (selectedSet.has('arnold_6') && !names.has('arnold split')) {
    const [cb, sa, lg] = await Promise.all([
      resolveSeedExerciseIds(['Barbell Bench Press - Medium Grip', 'Wide-Grip Lat Pulldown', 'Incline Dumbbell Press', 'Bent Over Barbell Row']),
      resolveSeedExerciseIds(['Standing Military Press', 'Side Lateral Raise', 'Barbell Curl', 'Triceps Pushdown']),
      resolveSeedExerciseIds(legNames),
    ]);
    const [d1, d2, d3, d4, d5, d6] = ['tmp_arn_1', 'tmp_arn_2', 'tmp_arn_3', 'tmp_arn_4', 'tmp_arn_5', 'tmp_arn_6'];
    await saveRoutine({
      name: 'Arnold Split',
      description: 'Chest & Back · Shoulders & Arms · Legs, twice per week.',
      isActive: maybeActivate(),
      source: 'template',
      weeklySchedule: { mon: d1, tue: d2, wed: d3, thu: d4, fri: d5, sat: d6, sun: null },
      days: [
        { id: d1, title: 'Chest & Back A', focusAreas: 'Antagonist Upper Volume', exercises: cb.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('8', 4) })) },
        { id: d2, title: 'Shoulders & Arms A', focusAreas: 'Delts, Biceps, Triceps', exercises: sa.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 4) })) },
        { id: d3, title: 'Legs A', focusAreas: 'Quads & Posterior', exercises: lg.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: d4, title: 'Chest & Back B', focusAreas: 'Hypertrophy & Stretch', exercises: cb.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('10', 3) })) },
        { id: d5, title: 'Shoulders & Arms B', focusAreas: 'Pump & Isolation', exercises: sa.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('12', 3) })) },
        { id: d6, title: 'Legs B', focusAreas: 'Calves & Volume', exercises: lg.map((exerciseId) => ({ id: createClientId('tmp'), exerciseId, sets: mkSets('12', 3) })) },
      ],
    });
    created++;
  }

  return created;
}

export async function loadBaseRoutines(): Promise<number> {
  return loadSelectedBaseRoutines(['ppl_6', 'upper_lower']);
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
  finishedAtUtc?: string;
  localDate?: string;
  durationSeconds: number;
  unitSystem: 'metric' | 'imperial';
  exercises: ActiveWorkoutExerciseDraft[];
  notes?: string;
}

export async function saveCompletedWorkout(input: SaveCompletedWorkoutInput): Promise<string> {
  const db = await getDatabase();
  const sessionId = createClientId('ws');
  const finishedAtUtc = input.finishedAtUtc ?? new Date().toISOString();
  const localDate = input.localDate ?? getLocalDateString();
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

  if (completedSets < MIN_COMPLETED_SETS) {
    throw new Error('Complete at least 1 exercise set before finishing.');
  }
  if (input.durationSeconds < MIN_WORKOUT_DURATION_SECONDS) {
    throw new Error('A valid workout requires at least 1 minute of training time.');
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
        const rpeParsed = s.rpe && s.rpe.trim() ? parseFloat(s.rpe) : NaN;
        const rpeVal = !Number.isNaN(rpeParsed) && rpeParsed >= 1 && rpeParsed <= 10 ? rpeParsed : null;

        await db.runAsync(
          `INSERT INTO exercise_logs (
            id, exercise_id, session_id, tracking_type, load_mode,
            weight_grams, pin_number, display_unit, reps, duration_seconds, distance_meters,
            rpe, notes, set_type, set_order, completed,
            performed_at_utc, local_date, version, sync_status, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 1, ?, ?, 1, 'local_only', NULL)`,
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
            rpeVal,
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

  const logRows = await db.getAllAsync<SessionLogRow & { rpe: number | null }>(
    `SELECT l.id, l.exercise_id, e.name AS exercise_name, l.tracking_type, l.load_mode,
            l.weight_grams, l.pin_number, l.display_unit, l.reps, l.duration_seconds,
            l.distance_meters, l.rpe, l.set_type, l.set_order, l.completed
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
    rpe: l.rpe ?? null,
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

export async function updateWorkoutSession(
  sessionId: string,
  input: SaveCompletedWorkoutInput,
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const finishedAtUtc = input.finishedAtUtc ?? now;
  const localDate = input.localDate ?? getLocalDateString();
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

  if (completedSets < MIN_COMPLETED_SETS) {
    throw new Error('Keep at least 1 completed set.');
  }
  if (input.durationSeconds < MIN_WORKOUT_DURATION_SECONDS) {
    throw new Error('A valid workout requires at least 1 minute of training time.');
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE workout_sessions
       SET title = ?, started_at_utc = ?, finished_at_utc = ?,
           duration_seconds = ?, local_date = ?, total_sets = ?,
           completed_sets = ?, total_volume_grams = ?, notes = ?,
           version = version + 1, sync_status = 'pending', updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [
        input.title.trim() || 'Workout Session',
        input.startedAtUtc,
        finishedAtUtc,
        input.durationSeconds,
        localDate,
        totalSets,
        completedSets,
        totalVolumeGrams,
        input.notes?.trim() || null,
        now,
        sessionId,
      ],
    );

    await db.runAsync('DELETE FROM exercise_logs WHERE session_id = ?', [sessionId]);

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
        const rpeParsed = s.rpe && s.rpe.trim() ? parseFloat(s.rpe) : NaN;
        const rpeVal = !Number.isNaN(rpeParsed) && rpeParsed >= 1 && rpeParsed <= 10 ? rpeParsed : null;

        await db.runAsync(
          `INSERT INTO exercise_logs (
            id, exercise_id, session_id, tracking_type, load_mode,
            weight_grams, pin_number, display_unit, reps, duration_seconds, distance_meters,
            rpe, notes, set_type, set_order, completed,
            performed_at_utc, local_date, version, sync_status, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 1, ?, ?, 1, 'pending', NULL)`,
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
            rpeVal,
            s.setType,
            i + 1,
            finishedAtUtc,
            localDate,
          ],
        );
      }
    }
  });
}

export interface PreviousSetHint {
  loadMode: LoadMode | null;
  weightGrams: number | null;
  pinNumber: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
}

export interface PreviousExerciseStats {
  lastSets: PreviousSetHint[];
  bestWeightGrams: number;
  bestE1rmGrams: number;
  bestPinNumber: number;
}

/** Epley e1RM formula in grams for PR comparison (capped cleanly at 1 rep = raw weight). */
export function computeE1rmGrams(weightGrams: number, reps: number): number {
  if (weightGrams <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightGrams;
  return Math.round(weightGrams * (1 + reps / 30));
}

export async function getPreviousExerciseStats(
  exerciseIds: string[],
): Promise<Record<string, PreviousExerciseStats>> {
  const uniqueIds = Array.from(new Set(exerciseIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const db = await getDatabase();
  const placeholders = uniqueIds.map(() => '?').join(',');
  const rows = await db.getAllAsync<{
    exercise_id: string;
    session_id: string | null;
    load_mode: string | null;
    weight_grams: number | null;
    pin_number: number | null;
    reps: number | null;
    duration_seconds: number | null;
    distance_meters: number | null;
    set_order: number | null;
    performed_at_utc: string;
  }>(
    `SELECT exercise_id, session_id, load_mode, weight_grams, pin_number,
            reps, duration_seconds, distance_meters, set_order, performed_at_utc
     FROM exercise_logs
     WHERE deleted_at IS NULL
       AND completed = 1
       AND exercise_id IN (${placeholders})
     ORDER BY performed_at_utc DESC, COALESCE(set_order, 1) ASC`,
    uniqueIds,
  );

  const result: Record<string, PreviousExerciseStats> = {};
  const latestSessionByEx = new Map<string, string>();

  for (const r of rows) {
    let entry = result[r.exercise_id];
    if (!entry) {
      entry = {
        lastSets: [],
        bestWeightGrams: 0,
        bestE1rmGrams: 0,
        bestPinNumber: 0,
      };
      result[r.exercise_id] = entry;
    }

    const sessionKey = r.session_id ?? r.performed_at_utc.slice(0, 10);
    if (!latestSessionByEx.has(r.exercise_id)) {
      latestSessionByEx.set(r.exercise_id, sessionKey);
    }
    if (latestSessionByEx.get(r.exercise_id) === sessionKey) {
      entry.lastSets.push({
        loadMode: (r.load_mode as LoadMode) ?? null,
        weightGrams: r.weight_grams,
        pinNumber: r.pin_number,
        reps: r.reps,
        durationSeconds: r.duration_seconds,
        distanceMeters: r.distance_meters,
      });
    }

    if (r.weight_grams && r.weight_grams > 0) {
      if (r.weight_grams > entry.bestWeightGrams) {
        entry.bestWeightGrams = r.weight_grams;
      }
      const e1rm = computeE1rmGrams(r.weight_grams, r.reps ?? 1);
      if (e1rm > entry.bestE1rmGrams) {
        entry.bestE1rmGrams = e1rm;
      }
    }
    if (r.pin_number && r.pin_number > entry.bestPinNumber) {
      entry.bestPinNumber = r.pin_number;
    }
  }

  return result;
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

export const MIN_WORKOUT_DURATION_SECONDS = 60;
export const MIN_COMPLETED_SETS = 1;

export interface DailyHeatmapSessionItem {
  id: string;
  title: string;
  durationSeconds: number;
  completedSets: number;
  startedAtUtc: string;
}

export interface DailyHeatmapStats {
  durationSeconds: number;
  completedSets: number;
  sessions: number;
  sessionItems: DailyHeatmapSessionItem[];
}

export async function getDailyWorkoutHeatmap(
  daysBack = 98,
): Promise<Record<string, DailyHeatmapStats>> {
  const db = await getDatabase();
  const start = new Date();
  start.setDate(start.getDate() - daysBack);
  const cutoff = getLocalDateString(start);

  const rows = await db.getAllAsync<{
    id: string;
    local_date: string;
    title: string;
    duration_seconds: number;
    completed_sets: number;
    started_at_utc: string;
  }>(
    `SELECT
       id,
       local_date,
       title,
       duration_seconds,
       completed_sets,
       started_at_utc
     FROM workout_sessions
     WHERE deleted_at IS NULL
       AND completed_sets >= ?
       AND duration_seconds >= ?
       AND local_date >= ?
     ORDER BY started_at_utc ASC`,
    [MIN_COMPLETED_SETS, MIN_WORKOUT_DURATION_SECONDS, cutoff],
  );

  const map: Record<string, DailyHeatmapStats> = {};
  for (const r of rows) {
    const existing = map[r.local_date] ?? {
      durationSeconds: 0,
      completedSets: 0,
      sessions: 0,
      sessionItems: [],
    };
    existing.durationSeconds += r.duration_seconds ?? 0;
    existing.completedSets += r.completed_sets ?? 0;
    existing.sessions += 1;
    existing.sessionItems.push({
      id: r.id,
      title: r.title || 'Workout Session',
      durationSeconds: r.duration_seconds ?? 0,
      completedSets: r.completed_sets ?? 0,
      startedAtUtc: r.started_at_utc,
    });
    map[r.local_date] = existing;
  }
  return map;
}

export async function getWeeklyWorkoutStats(weekStartsOn: WeekStart): Promise<{
  thisWeek: number;
  allTime: number;
  streakDays: number;
}> {
  const db = await getDatabase();
  const now = new Date();
  const jsDay = now.getDay();
  const diff = weekStartsOn === 'monday' ? (jsDay + 6) % 7 : jsDay;
  const start = new Date(now);
  start.setDate(now.getDate() - diff);
  const startLocal = getLocalDateString(start);

  const validWhere = `deleted_at IS NULL AND completed_sets >= ${MIN_COMPLETED_SETS} AND duration_seconds >= ${MIN_WORKOUT_DURATION_SECONDS}`;

  const [wk, all, dayRows] = await Promise.all([
    db.getFirstAsync<{ cnt: number }>(
      `SELECT COUNT(*) as cnt FROM workout_sessions WHERE ${validWhere} AND local_date >= ?`,
      [startLocal],
    ),
    db.getFirstAsync<{ cnt: number }>(
      `SELECT COUNT(*) as cnt FROM workout_sessions WHERE ${validWhere}`,
    ),
    db.getAllAsync<{ local_date: string }>(
      `SELECT DISTINCT local_date FROM workout_sessions WHERE ${validWhere} ORDER BY local_date DESC LIMIT 365`,
    ),
  ]);

  // Compute consecutive-day streak ending today (or yesterday if user hasn't trained yet today)
  const loggedDates = new Set(dayRows.map((r) => r.local_date));
  const todayStr = getLocalDateString(now);
  const cursor = new Date(now);
  if (!loggedDates.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streakDays = 0;
  while (loggedDates.has(getLocalDateString(cursor))) {
    streakDays++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { thisWeek: wk?.cnt ?? 0, allTime: all?.cnt ?? 0, streakDays };
}
