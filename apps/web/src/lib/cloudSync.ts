import { DEFAULT_TRACKING_SETTINGS, DEFAULT_WORKOUT_SETTINGS } from './constants';
import { createStaticEmptyWorkspace } from './demoData';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  BodyFatType,
  BodyMetricsRow,
  ExerciseLogRow,
  ExerciseRecord,
  FoodRow,
  HabitLogRow,
  HabitRow,
  HeartRateContext,
  HeartRateLogRow,
  HydrationLogRow,
  LoadMode,
  MealItemRow,
  MealRow,
  PlannedSet,
  ProgramPhaseRow,
  ProgramRow,
  ReminderRow,
  RoutineDayRow,
  RoutineExerciseRow,
  RoutineRow,
  SetType,
  StepLogRow,
  ThemeSettings,
  TrackingSettings,
  TrackingType,
  UserProfile,
  WorkoutSessionRow,
  WorkoutSettings,
  WorkspaceSnapshot,
} from './types';

function asArr<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      return Array.isArray(p) ? (p as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function asObj<T extends object>(v: unknown, fallback: T): T {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v as T;
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      if (p && typeof p === 'object' && !Array.isArray(p)) return p as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export interface CloudWorkspaceResult {
  snapshot: WorkspaceSnapshot;
  hasRemoteSettings: boolean;
}

function assertNoError(label: string, err: { message?: string } | null | undefined): void {
  if (err) {
    throw new Error(`${label}: ${err.message ?? 'Unknown Supabase error'}`);
  }
}

export async function fetchCloudWorkspace(
  sb: SupabaseClient,
  userId: string,
  userMeta?: { name?: string | null; email?: string | null },
): Promise<CloudWorkspaceResult> {
  const [
    settingsRes,
    exRes,
    rRes,
    rdRes,
    reRes,
    pRes,
    ppRes,
    wsRes,
    elRes,
    fRes,
    mRes,
    miRes,
    remRes,
    hydRes,
    bmRes,
    stRes,
    hrRes,
    habRes,
    hlRes,
  ] = await Promise.all([
    sb.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('exercises').select('*').eq('user_id', userId),
    sb.from('routines').select('*').eq('user_id', userId),
    sb.from('routine_days').select('*').eq('user_id', userId),
    sb.from('routine_exercises').select('*').eq('user_id', userId),
    sb.from('programs').select('*').eq('user_id', userId),
    sb.from('program_phases').select('*').eq('user_id', userId),
    sb.from('workout_sessions').select('*').eq('user_id', userId),
    sb.from('exercise_logs').select('*').eq('user_id', userId),
    sb.from('foods').select('*').eq('user_id', userId),
    sb.from('meals').select('*').eq('user_id', userId),
    sb.from('meal_items').select('*').eq('user_id', userId),
    sb.from('reminders').select('*').eq('user_id', userId),
    sb.from('hydration_logs').select('*').eq('user_id', userId),
    sb.from('body_metrics_logs').select('*').eq('user_id', userId),
    sb.from('step_logs').select('*').eq('user_id', userId),
    sb.from('heart_rate_logs').select('*').eq('user_id', userId),
    sb.from('habits').select('*').eq('user_id', userId),
    sb.from('habit_logs').select('*').eq('user_id', userId),
  ]);

  assertNoError('user_settings', settingsRes.error);
  assertNoError('exercises', exRes.error);
  assertNoError('routines', rRes.error);
  assertNoError('routine_days', rdRes.error);
  assertNoError('routine_exercises', reRes.error);
  assertNoError('programs', pRes.error);
  assertNoError('program_phases', ppRes.error);
  assertNoError('workout_sessions', wsRes.error);
  assertNoError('exercise_logs', elRes.error);
  assertNoError('foods', fRes.error);
  assertNoError('meals', mRes.error);
  assertNoError('meal_items', miRes.error);
  assertNoError('reminders', remRes.error);
  assertNoError('hydration_logs', hydRes.error);
  assertNoError('body_metrics_logs', bmRes.error);
  assertNoError('step_logs', stRes.error);
  assertNoError('heart_rate_logs', hrRes.error);
  assertNoError('habits', habRes.error);
  assertNoError('habit_logs', hlRes.error);

  const emptyBase = createStaticEmptyWorkspace();
  const nameParts = (userMeta?.name ?? '').trim().split(/\s+/).filter(Boolean);
  const seededFirst = nameParts[0] || emptyBase.profile.firstName;
  const seededLast = nameParts.slice(1).join(' ');
  const s = settingsRes.data;

  const tables = mapRawTables({
    customExercises: exRes.data ?? [],
    routines: rRes.data ?? [],
    routineDays: rdRes.data ?? [],
    routineExercises: reRes.data ?? [],
    programs: pRes.data ?? [],
    programPhases: ppRes.data ?? [],
    workoutSessions: wsRes.data ?? [],
    exerciseLogs: elRes.data ?? [],
    foods: fRes.data ?? [],
    meals: mRes.data ?? [],
    mealItems: miRes.data ?? [],
    reminders: remRes.data ?? [],
    hydrationLogs: hydRes.data ?? [],
    bodyMetricsLogs: bmRes.data ?? [],
    stepLogs: stRes.data ?? [],
    heartRateLogs: hrRes.data ?? [],
    habits: habRes.data ?? [],
    habitLogs: hlRes.data ?? [],
  });

  return {
    hasRemoteSettings: Boolean(s),
    snapshot: {
      profile: s?.profile_json
        ? (s.profile_json as UserProfile)
        : { ...emptyBase.profile, firstName: seededFirst, lastName: seededLast },
      theme: s?.theme_json
        ? (s.theme_json as ThemeSettings)
        : { accentId: 'volt', appearance: 'dark' },
      trackingSettings: s?.tracking_settings_json
        ? { ...DEFAULT_TRACKING_SETTINGS, ...(s.tracking_settings_json as Partial<TrackingSettings>) }
        : { ...DEFAULT_TRACKING_SETTINGS },
      workoutSettings: s?.workout_settings_json
        ? { ...DEFAULT_WORKOUT_SETTINGS, ...(s.workout_settings_json as Partial<WorkoutSettings>) }
        : { ...DEFAULT_WORKOUT_SETTINGS },
      ...tables,
    },
  };
}

function mapRawTables(data: {
  customExercises?: Record<string, unknown>[];
  routines?: Record<string, unknown>[];
  routineDays?: Record<string, unknown>[];
  routineExercises?: Record<string, unknown>[];
  programs?: Record<string, unknown>[];
  programPhases?: Record<string, unknown>[];
  workoutSessions?: Record<string, unknown>[];
  exerciseLogs?: Record<string, unknown>[];
  foods?: Record<string, unknown>[];
  meals?: Record<string, unknown>[];
  mealItems?: Record<string, unknown>[];
  reminders?: Record<string, unknown>[];
  hydrationLogs?: Record<string, unknown>[];
  bodyMetricsLogs?: Record<string, unknown>[];
  stepLogs?: Record<string, unknown>[];
  heartRateLogs?: Record<string, unknown>[];
  habits?: Record<string, unknown>[];
  habitLogs?: Record<string, unknown>[];
}) {
  const customExercises: ExerciseRecord[] = (data.customExercises ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    muscleGroup: String(r.muscle_group ?? r.muscleGroup ?? 'other'),
    primaryMuscles: asArr<string>(r.primary_muscles_json ?? r.primaryMuscles),
    secondaryMuscles: asArr<string>(r.secondary_muscles_json ?? r.secondaryMuscles),
    equipment: (r.equipment as string | null) ?? null,
    level: (r.level as string | null) ?? null,
    force: (r.force as string | null) ?? null,
    mechanic: (r.mechanic as string | null) ?? null,
    category: (r.category as string | null) ?? null,
    trackingType: ((r.tracking_type ?? r.trackingType) as TrackingType) ?? 'weight_reps',
    isPinLoaded: Number(r.is_pin_loaded ?? r.isPinLoaded ?? 0) === 1 || r.isPinLoaded === true,
    machineBrand: ((r.machine_brand ?? r.machineBrand) as string | null) ?? null,
    defaultLoadMode: (r.default_load_mode ?? r.defaultLoadMode) === 'pin' ? 'pin' : 'weight',
    images: asArr<string>(r.images_json ?? r.images),
    instructions: asArr<string>(r.instructions_json ?? r.instructions),
    formNotes: ((r.form_notes ?? r.formNotes) as string | null) ?? null,
    source: r.source === 'seed' ? 'seed' : 'custom',
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    updatedAt: String(r.updated_at ?? r.updatedAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const routines: RoutineRow[] = (data.routines ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description ?? ''),
    isActive: Number(r.is_active ?? r.isActive ?? 0) === 1 || r.isActive === true,
    restEnabled: Number(r.rest_enabled ?? r.restEnabled ?? 0) === 1 || r.restEnabled === true,
    restBetweenSetsSec: Number(r.rest_between_sets_sec ?? r.restBetweenSetsSec ?? 0),
    restBetweenExercisesSec: Number(r.rest_between_exercises_sec ?? r.restBetweenExercisesSec ?? 0),
    weeklySchedule: asObj<Record<string, string | null>>(r.weekly_schedule_json ?? r.weeklySchedule, {}),
    source: r.source === 'template' ? 'template' : 'custom',
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    updatedAt: String(r.updated_at ?? r.updatedAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const routineDays: RoutineDayRow[] = (data.routineDays ?? []).map((r) => ({
    id: String(r.id),
    routineId: String(r.routine_id ?? r.routineId),
    title: String(r.title),
    focusAreas: String(r.focus_areas ?? r.focusAreas ?? ''),
    sortOrder: Number(r.sort_order ?? r.sortOrder ?? 0),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const routineExercises: RoutineExerciseRow[] = (data.routineExercises ?? []).map((r) => ({
    id: String(r.id),
    routineDayId: String(r.routine_day_id ?? r.routineDayId),
    exerciseId: String(r.exercise_id ?? r.exerciseId),
    sortOrder: Number(r.sort_order ?? r.sortOrder ?? 0),
    sets: asArr<PlannedSet>(r.sets_json ?? r.sets),
    notes: (r.notes as string | null) ?? null,
    customRestSec: (r.custom_rest_sec ?? r.customRestSec ?? null) === null ? null : Number(r.custom_rest_sec ?? r.customRestSec),
    supersetGroup: ((r.superset_group ?? r.supersetGroup) as string | null) ?? null,
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const programs: ProgramRow[] = (data.programs ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description ?? ''),
    isActive: Number(r.is_active ?? r.isActive ?? 0) === 1 || r.isActive === true,
    source: r.source === 'custom' ? 'custom' : 'engine',
    goal: (r.goal as ProgramRow['goal']) ?? 'build_muscle',
    experienceLevel: ((r.experience_level ?? r.experienceLevel) as ProgramRow['experienceLevel']) ?? 'beginner',
    equipmentAccess: ((r.equipment_access ?? r.equipmentAccess) as ProgramRow['equipmentAccess']) ?? 'full_gym',
    daysPerWeek: Number(r.days_per_week ?? r.daysPerWeek ?? 4),
    startLocalDate: String(r.start_local_date ?? r.startLocalDate ?? ''),
    totalWeeks: Number(r.total_weeks ?? r.totalWeeks ?? 8),
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    updatedAt: String(r.updated_at ?? r.updatedAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const programPhases: ProgramPhaseRow[] = (data.programPhases ?? []).map((r) => ({
    id: String(r.id),
    programId: String(r.program_id ?? r.programId),
    routineId: String(r.routine_id ?? r.routineId),
    phaseName: String(r.phase_name ?? r.phaseName),
    phaseOrder: Number(r.phase_order ?? r.phaseOrder ?? 0),
    durationWeeks: Number(r.duration_weeks ?? r.durationWeeks ?? 4),
    targetRir: String(r.target_rir ?? r.targetRir ?? '1–2 RIR'),
    volumeMultiplier: Number(r.volume_multiplier ?? r.volumeMultiplier ?? 1),
    repRangeHint: String(r.rep_range_hint ?? r.repRangeHint ?? '8–12'),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const workoutSessions: WorkoutSessionRow[] = (data.workoutSessions ?? []).map((r) => ({
    id: String(r.id),
    routineId: ((r.routine_id ?? r.routineId) as string | null) ?? null,
    routineDayId: ((r.routine_day_id ?? r.routineDayId) as string | null) ?? null,
    title: String(r.title),
    startedAtUtc: String(r.started_at_utc ?? r.startedAtUtc),
    finishedAtUtc: ((r.finished_at_utc ?? r.finishedAtUtc) as string | null) ?? null,
    durationSeconds: Number(r.duration_seconds ?? r.durationSeconds ?? 0),
    localDate: String(r.local_date ?? r.localDate),
    totalSets: Number(r.total_sets ?? r.totalSets ?? 0),
    completedSets: Number(r.completed_sets ?? r.completedSets ?? 0),
    totalVolumeGrams: Number(r.total_volume_grams ?? r.totalVolumeGrams ?? 0),
    notes: (r.notes as string | null) ?? null,
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    updatedAt: String(r.updated_at ?? r.updatedAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const exerciseLogs: ExerciseLogRow[] = (data.exerciseLogs ?? []).map((r) => ({
    id: String(r.id),
    exerciseId: String(r.exercise_id ?? r.exerciseId),
    sessionId: ((r.session_id ?? r.sessionId) as string | null) ?? null,
    trackingType: ((r.tracking_type ?? r.trackingType) as TrackingType) ?? 'weight_reps',
    loadMode: ((r.load_mode ?? r.loadMode) as LoadMode | null) ?? null,
    weightGrams: (r.weight_grams ?? r.weightGrams ?? null) === null ? null : Number(r.weight_grams ?? r.weightGrams),
    pinNumber: (r.pin_number ?? r.pinNumber ?? null) === null ? null : Number(r.pin_number ?? r.pinNumber),
    displayUnit: ((r.display_unit ?? r.displayUnit) as ExerciseLogRow['displayUnit']) ?? null,
    reps: r.reps === null || r.reps === undefined ? null : Number(r.reps),
    durationSeconds: (r.duration_seconds ?? r.durationSeconds ?? null) === null ? null : Number(r.duration_seconds ?? r.durationSeconds),
    distanceMeters: (r.distance_meters ?? r.distanceMeters ?? null) === null ? null : Number(r.distance_meters ?? r.distanceMeters),
    rpe: r.rpe === null || r.rpe === undefined ? null : Number(r.rpe),
    notes: (r.notes as string | null) ?? null,
    setType: ((r.set_type ?? r.setType) as SetType) ?? 'normal',
    setOrder: Number(r.set_order ?? r.setOrder ?? 1),
    completed: r.completed === undefined ? true : Number(r.completed) === 1 || r.completed === true,
    performedAtUtc: String(r.performed_at_utc ?? r.performedAtUtc),
    localDate: String(r.local_date ?? r.localDate),
    version: Number(r.version ?? 1),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const customFoods: FoodRow[] = (data.foods ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    servingLabel: String(r.serving_label ?? r.servingLabel ?? '1 serving'),
    calories: Number(r.calories ?? 0),
    proteinG: Number(r.protein_g ?? r.proteinG ?? 0),
    carbsG: Number(r.carbs_g ?? r.carbsG ?? 0),
    fatG: Number(r.fat_g ?? r.fatG ?? 0),
    source: r.source === 'seed' ? 'seed' : 'custom',
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    updatedAt: String(r.updated_at ?? r.updatedAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const meals: MealRow[] = (data.meals ?? []).map((r) => ({
    id: String(r.id),
    localDate: String(r.local_date ?? r.localDate),
    name: String(r.name),
    tag: (r.tag as string | null) ?? null,
    mealTimeHhmm: String(r.meal_time_hhmm ?? r.mealTimeHhmm ?? '12:00'),
    notes: (r.notes as string | null) ?? null,
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    updatedAt: String(r.updated_at ?? r.updatedAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const mealItems: MealItemRow[] = (data.mealItems ?? []).map((r) => ({
    id: String(r.id),
    mealId: String(r.meal_id ?? r.mealId),
    foodId: ((r.food_id ?? r.foodId) as string | null) ?? null,
    name: String(r.name),
    servingLabel: String(r.serving_label ?? r.servingLabel ?? '1 serving'),
    servings: Number(r.servings ?? 1),
    calories: Number(r.calories ?? 0),
    proteinG: Number(r.protein_g ?? r.proteinG ?? 0),
    carbsG: Number(r.carbs_g ?? r.carbsG ?? 0),
    fatG: Number(r.fat_g ?? r.fatG ?? 0),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const reminders: ReminderRow[] = (data.reminders ?? []).map((r) => ({
    id: String(r.id),
    templateKey: ((r.template_key ?? r.templateKey) as ReminderRow['templateKey']) ?? 'custom',
    title: String(r.title),
    body: String(r.body ?? ''),
    enabled: Number(r.enabled ?? 0) === 1 || r.enabled === true,
    scheduleType: (r.schedule_type ?? r.scheduleType) === 'interval' ? 'interval' : 'daily_time',
    intervalMinutes: Number(r.interval_minutes ?? r.intervalMinutes ?? 60),
    startHour: Number(r.start_hour ?? r.startHour ?? 8),
    startMinute: Number(r.start_minute ?? r.startMinute ?? 0),
    endHour: Number(r.end_hour ?? r.endHour ?? 22),
    endMinute: Number(r.end_minute ?? r.endMinute ?? 0),
    days: asArr<number>(r.days_json ?? r.days),
    targetValue: (r.target_value ?? r.targetValue ?? null) === null ? null : Number(r.target_value ?? r.targetValue),
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    updatedAt: String(r.updated_at ?? r.updatedAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const hydrationLogs: HydrationLogRow[] = (data.hydrationLogs ?? []).map((r) => ({
    id: String(r.id),
    amountMl: Number(r.amount_ml ?? r.amountMl ?? 0),
    loggedAtUtc: String(r.logged_at_utc ?? r.loggedAtUtc),
    localDate: String(r.local_date ?? r.localDate),
    version: Number(r.version ?? 1),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const bodyMetricsLogs: BodyMetricsRow[] = (data.bodyMetricsLogs ?? []).map((r) => ({
    id: String(r.id),
    localDate: String(r.local_date ?? r.localDate),
    recordedAtUtc: String(r.recorded_at_utc ?? r.recordedAtUtc),
    weightGrams: Number(r.weight_grams ?? r.weightGrams ?? 70000),
    heightCm: Number(r.height_cm ?? r.heightCm ?? 175),
    waistCm: (r.waist_cm ?? r.waistCm ?? null) === null ? null : Number(r.waist_cm ?? r.waistCm),
    bodyFatPct: (r.body_fat_pct ?? r.bodyFatPct ?? null) === null ? null : Number(r.body_fat_pct ?? r.bodyFatPct),
    bodyFatType: ((r.body_fat_type ?? r.bodyFatType) as BodyFatType) ?? 'average',
    muscleRatePct: (r.muscle_rate_pct ?? r.muscleRatePct ?? null) === null ? null : Number(r.muscle_rate_pct ?? r.muscleRatePct),
    bodyWaterPct: (r.body_water_pct ?? r.bodyWaterPct ?? null) === null ? null : Number(r.body_water_pct ?? r.bodyWaterPct),
    boneMassGrams: (r.bone_mass_grams ?? r.boneMassGrams ?? null) === null ? null : Number(r.bone_mass_grams ?? r.boneMassGrams),
    visceralFat: (r.visceral_fat ?? r.visceralFat ?? null) === null ? null : Number(r.visceral_fat ?? r.visceralFat),
    notes: (r.notes as string | null) ?? null,
    version: Number(r.version ?? 1),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const stepLogs: StepLogRow[] = (data.stepLogs ?? []).map((r) => ({
    id: String(r.id),
    localDate: String(r.local_date ?? r.localDate),
    steps: Number(r.steps ?? 0),
    source: String(r.source ?? 'manual'),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const heartRateLogs: HeartRateLogRow[] = (data.heartRateLogs ?? []).map((r) => ({
    id: String(r.id),
    localDate: String(r.local_date ?? r.localDate),
    bpm: Number(r.bpm ?? 0),
    context: (r.context as HeartRateContext) ?? 'resting',
    notes: (r.notes as string | null) ?? null,
    recordedAtUtc: String(r.recorded_at_utc ?? r.recordedAtUtc),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const habits: HabitRow[] = (data.habits ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    kind: r.kind === 'measurable' ? 'measurable' : 'tick',
    direction: r.direction === 'quit' ? 'quit' : 'build',
    repeatGoal:
      (r.repeat_goal ?? r.repeatGoal) === 'multiple' || (r.repeat_goal ?? r.repeatGoal) === 'weekly'
        ? ((r.repeat_goal ?? r.repeatGoal) as HabitRow['repeatGoal'])
        : 'daily',
    targetValue: Number(r.target_value ?? r.targetValue ?? 1),
    unit: (r.unit as string | null) ?? null,
    category: String(r.category ?? 'Discipline'),
    icon: String(r.icon ?? 'check'),
    color: String(r.color ?? '#C8F135'),
    reminderEnabled: Number(r.reminder_enabled ?? r.reminderEnabled ?? 0) === 1 || r.reminderEnabled === true,
    reminderTimes: asArr<HabitRow['reminderTimes'][number]>(r.reminder_times_json ?? r.reminderTimes),
    sortOrder: Number(r.sort_order ?? r.sortOrder ?? 0),
    archived: Number(r.archived ?? 0) === 1 || r.archived === true,
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? r.createdAt ?? ''),
    updatedAt: String(r.updated_at ?? r.updatedAt ?? ''),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  const habitLogs: HabitLogRow[] = (data.habitLogs ?? []).map((r) => ({
    id: String(r.id),
    habitId: String(r.habit_id ?? r.habitId),
    localDate: String(r.local_date ?? r.localDate),
    value: Number(r.value ?? 1),
    notes: (r.notes as string | null) ?? null,
    loggedAtUtc: String(r.logged_at_utc ?? r.loggedAtUtc),
    version: Number(r.version ?? 1),
    deletedAt: ((r.deleted_at ?? r.deletedAt) as string | null) ?? null,
  }));

  return {
    customExercises,
    routines,
    routineDays,
    routineExercises,
    programs,
    programPhases,
    workoutSessions,
    exerciseLogs,
    customFoods,
    meals,
    mealItems,
    reminders,
    hydrationLogs,
    bodyMetricsLogs,
    stepLogs,
    heartRateLogs,
    habits,
    habitLogs,
  };
}

/**
 * Parses either an Android-exported (snake_case) or Web-exported (camelCase)
 * `gritlog-backup` JSON file into a typed WorkspaceSnapshot.
 */
export function parseBackupToWorkspace(
  raw: Record<string, unknown>,
  fallback: WorkspaceSnapshot,
): WorkspaceSnapshot | null {
  if (raw.format !== 'gritlog-backup') return null;
  const rawTheme = (raw.theme ?? null) as { accentId?: string; mode?: string; appearance?: string } | null;
  const d = (raw.data ?? {}) as Record<string, unknown>;
  const arr = (k: string) =>
    Array.isArray(d[k]) ? (d[k] as Record<string, unknown>[]) : undefined;
  const mapped = mapRawTables({
    customExercises: arr('customExercises'),
    routines: arr('routines'),
    routineDays: arr('routineDays'),
    routineExercises: arr('routineExercises'),
    programs: arr('programs'),
    programPhases: arr('programPhases'),
    workoutSessions: arr('workoutSessions'),
    exerciseLogs: arr('exerciseLogs'),
    foods: arr('foods'),
    meals: arr('meals'),
    mealItems: arr('mealItems'),
    reminders: arr('reminders'),
    hydrationLogs: arr('hydrationLogs'),
    bodyMetricsLogs: arr('bodyMetricsLogs'),
    stepLogs: arr('stepLogs'),
    heartRateLogs: arr('heartRateLogs'),
    habits: arr('habits'),
    habitLogs: arr('habitLogs'),
  });
  const appearanceVal = rawTheme?.appearance ?? rawTheme?.mode;
  return {
    profile: (raw.profile as UserProfile | undefined) ?? fallback.profile,
    theme: rawTheme
      ? {
          accentId: rawTheme.accentId ?? fallback.theme.accentId,
          appearance:
            appearanceVal === 'light' || appearanceVal === 'system' || appearanceVal === 'dark'
              ? appearanceVal
              : fallback.theme.appearance,
        }
      : fallback.theme,
    trackingSettings: {
      ...fallback.trackingSettings,
      ...((raw.trackingSettings as Partial<TrackingSettings> | undefined) ?? {}),
    },
    workoutSettings: {
      ...fallback.workoutSettings,
      ...((raw.workoutSettings as Partial<WorkoutSettings> | undefined) ?? {}),
    },
    customExercises: arr('customExercises') ? mapped.customExercises : fallback.customExercises,
    routines: arr('routines') ? mapped.routines : fallback.routines,
    routineDays: arr('routineDays') ? mapped.routineDays : fallback.routineDays,
    routineExercises: arr('routineExercises') ? mapped.routineExercises : fallback.routineExercises,
    programs: arr('programs') ? mapped.programs : fallback.programs,
    programPhases: arr('programPhases') ? mapped.programPhases : fallback.programPhases,
    workoutSessions: arr('workoutSessions') ? mapped.workoutSessions : fallback.workoutSessions,
    exerciseLogs: arr('exerciseLogs') ? mapped.exerciseLogs : fallback.exerciseLogs,
    customFoods: arr('foods') ? mapped.customFoods : fallback.customFoods,
    meals: arr('meals') ? mapped.meals : fallback.meals,
    mealItems: arr('mealItems') ? mapped.mealItems : fallback.mealItems,
    reminders: arr('reminders') ? mapped.reminders : fallback.reminders,
    hydrationLogs: arr('hydrationLogs') ? mapped.hydrationLogs : fallback.hydrationLogs,
    bodyMetricsLogs: arr('bodyMetricsLogs') ? mapped.bodyMetricsLogs : fallback.bodyMetricsLogs,
    stepLogs: arr('stepLogs') ? mapped.stepLogs : fallback.stepLogs,
    heartRateLogs: arr('heartRateLogs') ? mapped.heartRateLogs : fallback.heartRateLogs,
    habits: arr('habits') ? mapped.habits : fallback.habits,
    habitLogs: arr('habitLogs') ? mapped.habitLogs : fallback.habitLogs,
  };
}

export async function pushCloudWorkspaceSettings(
  sb: SupabaseClient,
  userId: string,
  email: string | null,
  snapshot: Pick<WorkspaceSnapshot, 'profile' | 'theme' | 'trackingSettings' | 'workoutSettings'>,
) {
  const { error } = await sb.from('user_settings').upsert(
    {
      user_id: userId,
      email,
      profile_json: snapshot.profile,
      theme_json: snapshot.theme,
      tracking_settings_json: snapshot.trackingSettings,
      workout_settings_json: snapshot.workoutSettings,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  assertNoError('user_settings push', error);
}

export async function upsertCloudRows(
  sb: SupabaseClient,
  table: string,
  rows: Record<string, unknown>[],
) {
  if (rows.length === 0) return;
  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await sb
      .from(table)
      .upsert(rows.slice(i, i + 100), { onConflict: 'user_id,id' });
    assertNoError(`${table} upsert`, error);
  }
}

export async function updateCloudRow(
  sb: SupabaseClient,
  table: string,
  userId: string,
  id: string,
  patch: Record<string, unknown>,
) {
  const { error } = await sb
    .from(table)
    .update(patch)
    .eq('user_id', userId)
    .eq('id', id);
  assertNoError(`${table} update`, error);
}

export async function updateCloudRowsByField(
  sb: SupabaseClient,
  table: string,
  userId: string,
  field: string,
  value: string,
  patch: Record<string, unknown>,
) {
  const { error } = await sb
    .from(table)
    .update(patch)
    .eq('user_id', userId)
    .eq(field, value);
  assertNoError(`${table} update (${field})`, error);
}

export async function pushFullWorkspaceToCloud(
  sb: SupabaseClient,
  userId: string,
  email: string | null,
  w: WorkspaceSnapshot,
) {
  const now = new Date().toISOString();
  await pushCloudWorkspaceSettings(sb, userId, email, w);

  await upsertCloudRows(
    sb,
    'exercises',
    w.customExercises.map((ex) => ({
      user_id: userId, id: ex.id, name: ex.name, muscle_group: ex.muscleGroup || 'other',
      primary_muscles_json: ex.primaryMuscles, secondary_muscles_json: ex.secondaryMuscles,
      equipment: ex.equipment, level: ex.level, force: ex.force, mechanic: ex.mechanic,
      category: ex.category, tracking_type: ex.trackingType, is_pin_loaded: ex.isPinLoaded ? 1 : 0,
      machine_brand: ex.machineBrand, default_load_mode: ex.defaultLoadMode,
      images_json: ex.images, instructions_json: ex.instructions, form_notes: ex.formNotes,
      source: ex.source, version: ex.version, sync_status: 'synced',
      created_at: ex.createdAt || now, updated_at: ex.updatedAt || now, deleted_at: ex.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'routines',
    w.routines.map((r) => ({
      user_id: userId, id: r.id, name: r.name, description: r.description,
      is_active: r.isActive ? 1 : 0, rest_enabled: r.restEnabled ? 1 : 0,
      rest_between_sets_sec: r.restBetweenSetsSec,
      rest_between_exercises_sec: r.restBetweenExercisesSec,
      weekly_schedule_json: r.weeklySchedule, source: r.source,
      version: r.version, sync_status: 'synced',
      created_at: r.createdAt || now, updated_at: r.updatedAt || now, deleted_at: r.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'routine_days',
    w.routineDays.map((d) => ({
      user_id: userId, id: d.id, routine_id: d.routineId, title: d.title,
      focus_areas: d.focusAreas, sort_order: d.sortOrder, deleted_at: d.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'routine_exercises',
    w.routineExercises.map((re) => ({
      user_id: userId, id: re.id, routine_day_id: re.routineDayId, exercise_id: re.exerciseId,
      sort_order: re.sortOrder, sets_json: re.sets, notes: re.notes,
      custom_rest_sec: re.customRestSec, superset_group: re.supersetGroup, deleted_at: re.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'programs',
    w.programs.map((p) => ({
      user_id: userId, id: p.id, name: p.name, description: p.description,
      is_active: p.isActive ? 1 : 0, source: p.source, goal: p.goal,
      experience_level: p.experienceLevel, equipment_access: p.equipmentAccess,
      days_per_week: p.daysPerWeek, start_local_date: p.startLocalDate,
      total_weeks: p.totalWeeks, version: p.version, sync_status: 'synced',
      created_at: p.createdAt || now, updated_at: p.updatedAt || now, deleted_at: p.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'program_phases',
    w.programPhases.map((ph) => ({
      user_id: userId, id: ph.id, program_id: ph.programId, routine_id: ph.routineId,
      phase_name: ph.phaseName, phase_order: ph.phaseOrder, duration_weeks: ph.durationWeeks,
      target_rir: ph.targetRir, volume_multiplier: ph.volumeMultiplier, rep_range_hint: ph.repRangeHint, deleted_at: ph.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'workout_sessions',
    w.workoutSessions.map((s) => ({
      user_id: userId, id: s.id, routine_id: s.routineId, routine_day_id: s.routineDayId,
      title: s.title, started_at_utc: s.startedAtUtc, finished_at_utc: s.finishedAtUtc,
      duration_seconds: s.durationSeconds, local_date: s.localDate,
      total_sets: s.totalSets, completed_sets: s.completedSets,
      total_volume_grams: s.totalVolumeGrams, notes: s.notes,
      version: s.version, sync_status: 'synced',
      created_at: s.createdAt || now, updated_at: s.updatedAt || now, deleted_at: s.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'exercise_logs',
    w.exerciseLogs.map((l) => ({
      user_id: userId, id: l.id, exercise_id: l.exerciseId, session_id: l.sessionId,
      tracking_type: l.trackingType, load_mode: l.loadMode, weight_grams: l.weightGrams,
      pin_number: l.pinNumber, display_unit: l.displayUnit, reps: l.reps,
      duration_seconds: l.durationSeconds, distance_meters: l.distanceMeters,
      rpe: l.rpe, notes: l.notes, set_type: l.setType, set_order: l.setOrder,
      completed: l.completed ? 1 : 0, performed_at_utc: l.performedAtUtc,
      local_date: l.localDate, version: l.version, sync_status: 'synced', deleted_at: l.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'foods',
    w.customFoods.map((f) => ({
      user_id: userId, id: f.id, name: f.name, serving_label: f.servingLabel,
      calories: f.calories, protein_g: f.proteinG, carbs_g: f.carbsG, fat_g: f.fatG,
      source: f.source, version: f.version, sync_status: 'synced',
      created_at: f.createdAt || now, updated_at: f.updatedAt || now, deleted_at: f.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'meals',
    w.meals.map((m) => ({
      user_id: userId, id: m.id, local_date: m.localDate, name: m.name, tag: m.tag,
      meal_time_hhmm: m.mealTimeHhmm, notes: m.notes, version: m.version,
      sync_status: 'synced', created_at: m.createdAt || now, updated_at: m.updatedAt || now, deleted_at: m.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'meal_items',
    w.mealItems.map((mi) => ({
      user_id: userId, id: mi.id, meal_id: mi.mealId, food_id: mi.foodId,
      name: mi.name, serving_label: mi.servingLabel, servings: mi.servings,
      calories: mi.calories, protein_g: mi.proteinG, carbs_g: mi.carbsG, fat_g: mi.fatG,
      created_at: mi.createdAt || now, deleted_at: mi.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'reminders',
    w.reminders.map((r) => ({
      user_id: userId, id: r.id, template_key: r.templateKey, title: r.title,
      body: r.body, enabled: r.enabled ? 1 : 0, schedule_type: r.scheduleType,
      interval_minutes: r.intervalMinutes, start_hour: r.startHour,
      start_minute: r.startMinute, end_hour: r.endHour, end_minute: r.endMinute,
      days_json: r.days, target_value: r.targetValue, version: r.version,
      sync_status: 'synced', created_at: r.createdAt || now, updated_at: r.updatedAt || now, deleted_at: r.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'hydration_logs',
    w.hydrationLogs.map((l) => ({
      user_id: userId, id: l.id, amount_ml: l.amountMl, logged_at_utc: l.loggedAtUtc,
      local_date: l.localDate, version: l.version, sync_status: 'synced', deleted_at: l.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'body_metrics_logs',
    w.bodyMetricsLogs.map((b) => ({
      user_id: userId, id: b.id, local_date: b.localDate, recorded_at_utc: b.recordedAtUtc,
      weight_grams: b.weightGrams, height_cm: b.heightCm, waist_cm: b.waistCm,
      body_fat_pct: b.bodyFatPct, body_fat_type: b.bodyFatType,
      muscle_rate_pct: b.muscleRatePct, body_water_pct: b.bodyWaterPct,
      bone_mass_grams: b.boneMassGrams, visceral_fat: b.visceralFat,
      notes: b.notes, version: b.version, sync_status: 'synced', deleted_at: b.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'step_logs',
    w.stepLogs.map((s) => ({
      user_id: userId, id: s.id, local_date: s.localDate, steps: s.steps,
      source: s.source, created_at: s.createdAt || now, deleted_at: s.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'heart_rate_logs',
    w.heartRateLogs.map((h) => ({
      user_id: userId, id: h.id, local_date: h.localDate, bpm: h.bpm,
      context: h.context, notes: h.notes, recorded_at_utc: h.recordedAtUtc, deleted_at: h.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'habits',
    w.habits.map((h) => ({
      user_id: userId, id: h.id, name: h.name, kind: h.kind, direction: h.direction,
      repeat_goal: h.repeatGoal, target_value: h.targetValue, unit: h.unit,
      category: h.category, icon: h.icon, color: h.color,
      reminder_enabled: h.reminderEnabled ? 1 : 0, reminder_times_json: h.reminderTimes,
      sort_order: h.sortOrder, archived: h.archived ? 1 : 0,
      version: h.version, sync_status: 'synced',
      created_at: h.createdAt || now, updated_at: h.updatedAt || now, deleted_at: h.deletedAt,
    })),
  );
  await upsertCloudRows(
    sb,
    'habit_logs',
    w.habitLogs.map((hl) => ({
      user_id: userId, id: hl.id, habit_id: hl.habitId, local_date: hl.localDate,
      value: hl.value, notes: hl.notes, logged_at_utc: hl.loggedAtUtc,
      version: hl.version, sync_status: 'synced', deleted_at: hl.deletedAt,
    })),
  );
}
