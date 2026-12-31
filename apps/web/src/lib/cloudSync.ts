import { DEFAULT_TRACKING_SETTINGS, DEFAULT_WORKOUT_SETTINGS } from './constants';
import { createDemoWorkspace } from './demoData';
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

export async function fetchCloudWorkspace(
  sb: SupabaseClient,
  userId: string,
  userMeta?: { name?: string | null; email?: string | null },
): Promise<WorkspaceSnapshot> {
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

  const demoFallback = createDemoWorkspace(userMeta?.name?.split(' ')[0] || 'Athlete');
  const s = settingsRes.data;

  const customExercises: ExerciseRecord[] = (exRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    muscleGroup: String(r.muscle_group ?? 'other'),
    primaryMuscles: asArr<string>(r.primary_muscles_json),
    secondaryMuscles: asArr<string>(r.secondary_muscles_json),
    equipment: (r.equipment as string | null) ?? null,
    level: (r.level as string | null) ?? null,
    force: (r.force as string | null) ?? null,
    mechanic: (r.mechanic as string | null) ?? null,
    category: (r.category as string | null) ?? null,
    trackingType: (r.tracking_type as TrackingType) ?? 'weight_reps',
    isPinLoaded: Number(r.is_pin_loaded ?? 0) === 1,
    machineBrand: (r.machine_brand as string | null) ?? null,
    defaultLoadMode: (r.default_load_mode as LoadMode) === 'pin' ? 'pin' : 'weight',
    images: asArr<string>(r.images_json),
    instructions: asArr<string>(r.instructions_json),
    formNotes: (r.form_notes as string | null) ?? null,
    source: r.source === 'seed' ? 'seed' : 'custom',
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const routines: RoutineRow[] = (rRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description ?? ''),
    isActive: Number(r.is_active ?? 0) === 1,
    restEnabled: Number(r.rest_enabled ?? 0) === 1,
    restBetweenSetsSec: Number(r.rest_between_sets_sec ?? 0),
    restBetweenExercisesSec: Number(r.rest_between_exercises_sec ?? 0),
    weeklySchedule: asObj<Record<string, string | null>>(r.weekly_schedule_json, {}),
    source: r.source === 'template' ? 'template' : 'custom',
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const routineDays: RoutineDayRow[] = (rdRes.data ?? []).map((r) => ({
    id: String(r.id),
    routineId: String(r.routine_id),
    title: String(r.title),
    focusAreas: String(r.focus_areas ?? ''),
    sortOrder: Number(r.sort_order ?? 0),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const routineExercises: RoutineExerciseRow[] = (reRes.data ?? []).map((r) => ({
    id: String(r.id),
    routineDayId: String(r.routine_day_id),
    exerciseId: String(r.exercise_id),
    sortOrder: Number(r.sort_order ?? 0),
    sets: asArr<PlannedSet>(r.sets_json),
    notes: (r.notes as string | null) ?? null,
    customRestSec: r.custom_rest_sec === null ? null : Number(r.custom_rest_sec),
    supersetGroup: (r.superset_group as string | null) ?? null,
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const programs: ProgramRow[] = (pRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description ?? ''),
    isActive: Number(r.is_active ?? 0) === 1,
    source: r.source === 'custom' ? 'custom' : 'engine',
    goal: (r.goal as ProgramRow['goal']) ?? 'build_muscle',
    experienceLevel: (r.experience_level as ProgramRow['experienceLevel']) ?? 'beginner',
    equipmentAccess: (r.equipment_access as ProgramRow['equipmentAccess']) ?? 'full_gym',
    daysPerWeek: Number(r.days_per_week ?? 4),
    startLocalDate: String(r.start_local_date ?? ''),
    totalWeeks: Number(r.total_weeks ?? 8),
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const programPhases: ProgramPhaseRow[] = (ppRes.data ?? []).map((r) => ({
    id: String(r.id),
    programId: String(r.program_id),
    routineId: String(r.routine_id),
    phaseName: String(r.phase_name),
    phaseOrder: Number(r.phase_order ?? 0),
    durationWeeks: Number(r.duration_weeks ?? 4),
    targetRir: String(r.target_rir ?? '1–2 RIR'),
    volumeMultiplier: Number(r.volume_multiplier ?? 1),
    repRangeHint: String(r.rep_range_hint ?? '8–12'),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const workoutSessions: WorkoutSessionRow[] = (wsRes.data ?? []).map((r) => ({
    id: String(r.id),
    routineId: (r.routine_id as string | null) ?? null,
    routineDayId: (r.routine_day_id as string | null) ?? null,
    title: String(r.title),
    startedAtUtc: String(r.started_at_utc),
    finishedAtUtc: (r.finished_at_utc as string | null) ?? null,
    durationSeconds: Number(r.duration_seconds ?? 0),
    localDate: String(r.local_date),
    totalSets: Number(r.total_sets ?? 0),
    completedSets: Number(r.completed_sets ?? 0),
    totalVolumeGrams: Number(r.total_volume_grams ?? 0),
    notes: (r.notes as string | null) ?? null,
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const exerciseLogs: ExerciseLogRow[] = (elRes.data ?? []).map((r) => ({
    id: String(r.id),
    exerciseId: String(r.exercise_id),
    sessionId: (r.session_id as string | null) ?? null,
    trackingType: (r.tracking_type as TrackingType) ?? 'weight_reps',
    loadMode: (r.load_mode as LoadMode | null) ?? null,
    weightGrams: r.weight_grams === null ? null : Number(r.weight_grams),
    pinNumber: r.pin_number === null ? null : Number(r.pin_number),
    displayUnit: (r.display_unit as ExerciseLogRow['displayUnit']) ?? null,
    reps: r.reps === null ? null : Number(r.reps),
    durationSeconds: r.duration_seconds === null ? null : Number(r.duration_seconds),
    distanceMeters: r.distance_meters === null ? null : Number(r.distance_meters),
    rpe: r.rpe === null ? null : Number(r.rpe),
    notes: (r.notes as string | null) ?? null,
    setType: (r.set_type as SetType) ?? 'normal',
    setOrder: Number(r.set_order ?? 1),
    completed: Number(r.completed ?? 1) === 1,
    performedAtUtc: String(r.performed_at_utc),
    localDate: String(r.local_date),
    version: Number(r.version ?? 1),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const customFoods: FoodRow[] = (fRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    servingLabel: String(r.serving_label ?? '1 serving'),
    calories: Number(r.calories ?? 0),
    proteinG: Number(r.protein_g ?? 0),
    carbsG: Number(r.carbs_g ?? 0),
    fatG: Number(r.fat_g ?? 0),
    source: r.source === 'seed' ? 'seed' : 'custom',
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const meals: MealRow[] = (mRes.data ?? []).map((r) => ({
    id: String(r.id),
    localDate: String(r.local_date),
    name: String(r.name),
    tag: (r.tag as string | null) ?? null,
    mealTimeHhmm: String(r.meal_time_hhmm ?? '12:00'),
    notes: (r.notes as string | null) ?? null,
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const mealItems: MealItemRow[] = (miRes.data ?? []).map((r) => ({
    id: String(r.id),
    mealId: String(r.meal_id),
    foodId: (r.food_id as string | null) ?? null,
    name: String(r.name),
    servingLabel: String(r.serving_label ?? '1 serving'),
    servings: Number(r.servings ?? 1),
    calories: Number(r.calories ?? 0),
    proteinG: Number(r.protein_g ?? 0),
    carbsG: Number(r.carbs_g ?? 0),
    fatG: Number(r.fat_g ?? 0),
    createdAt: String(r.created_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const reminders: ReminderRow[] = (remRes.data ?? []).map((r) => ({
    id: String(r.id),
    templateKey: (r.template_key as ReminderRow['templateKey']) ?? 'custom',
    title: String(r.title),
    body: String(r.body ?? ''),
    enabled: Number(r.enabled ?? 0) === 1,
    scheduleType: r.schedule_type === 'interval' ? 'interval' : 'daily_time',
    intervalMinutes: Number(r.interval_minutes ?? 60),
    startHour: Number(r.start_hour ?? 8),
    startMinute: Number(r.start_minute ?? 0),
    endHour: Number(r.end_hour ?? 22),
    endMinute: Number(r.end_minute ?? 0),
    days: asArr<number>(r.days_json),
    targetValue: r.target_value === null ? null : Number(r.target_value),
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const hydrationLogs: HydrationLogRow[] = (hydRes.data ?? []).map((r) => ({
    id: String(r.id),
    amountMl: Number(r.amount_ml ?? 0),
    loggedAtUtc: String(r.logged_at_utc),
    localDate: String(r.local_date),
    version: Number(r.version ?? 1),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const bodyMetricsLogs: BodyMetricsRow[] = (bmRes.data ?? []).map((r) => ({
    id: String(r.id),
    localDate: String(r.local_date),
    recordedAtUtc: String(r.recorded_at_utc),
    weightGrams: Number(r.weight_grams ?? 70000),
    heightCm: Number(r.height_cm ?? 175),
    waistCm: r.waist_cm === null ? null : Number(r.waist_cm),
    bodyFatPct: r.body_fat_pct === null ? null : Number(r.body_fat_pct),
    bodyFatType: (r.body_fat_type as BodyFatType) ?? 'average',
    muscleRatePct: r.muscle_rate_pct === null ? null : Number(r.muscle_rate_pct),
    bodyWaterPct: r.body_water_pct === null ? null : Number(r.body_water_pct),
    boneMassGrams: r.bone_mass_grams === null ? null : Number(r.bone_mass_grams),
    visceralFat: r.visceral_fat === null ? null : Number(r.visceral_fat),
    notes: (r.notes as string | null) ?? null,
    version: Number(r.version ?? 1),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const stepLogs: StepLogRow[] = (stRes.data ?? []).map((r) => ({
    id: String(r.id),
    localDate: String(r.local_date),
    steps: Number(r.steps ?? 0),
    source: String(r.source ?? 'manual'),
    createdAt: String(r.created_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const heartRateLogs: HeartRateLogRow[] = (hrRes.data ?? []).map((r) => ({
    id: String(r.id),
    localDate: String(r.local_date),
    bpm: Number(r.bpm ?? 0),
    context: (r.context as HeartRateContext) ?? 'resting',
    notes: (r.notes as string | null) ?? null,
    recordedAtUtc: String(r.recorded_at_utc),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const habits: HabitRow[] = (habRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    kind: r.kind === 'measurable' ? 'measurable' : 'tick',
    direction: r.direction === 'quit' ? 'quit' : 'build',
    repeatGoal:
      r.repeat_goal === 'multiple' || r.repeat_goal === 'weekly' ? r.repeat_goal : 'daily',
    targetValue: Number(r.target_value ?? 1),
    unit: (r.unit as string | null) ?? null,
    category: String(r.category ?? 'Discipline'),
    icon: String(r.icon ?? 'check'),
    color: String(r.color ?? '#C8F135'),
    reminderEnabled: Number(r.reminder_enabled ?? 0) === 1,
    reminderTimes: asArr<HabitRow['reminderTimes'][number]>(r.reminder_times_json),
    sortOrder: Number(r.sort_order ?? 0),
    archived: Number(r.archived ?? 0) === 1,
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  const habitLogs: HabitLogRow[] = (hlRes.data ?? []).map((r) => ({
    id: String(r.id),
    habitId: String(r.habit_id),
    localDate: String(r.local_date),
    value: Number(r.value ?? 1),
    notes: (r.notes as string | null) ?? null,
    loggedAtUtc: String(r.logged_at_utc),
    version: Number(r.version ?? 1),
    deletedAt: (r.deleted_at as string | null) ?? null,
  }));

  return {
    profile: s?.profile_json ? (s.profile_json as UserProfile) : demoFallback.profile,
    theme: s?.theme_json
      ? (s.theme_json as ThemeSettings)
      : { accentId: 'volt', appearance: 'dark' },
    trackingSettings: s?.tracking_settings_json
      ? { ...DEFAULT_TRACKING_SETTINGS, ...(s.tracking_settings_json as Partial<TrackingSettings>) }
      : { ...DEFAULT_TRACKING_SETTINGS },
    workoutSettings: s?.workout_settings_json
      ? { ...DEFAULT_WORKOUT_SETTINGS, ...(s.workout_settings_json as Partial<WorkoutSettings>) }
      : { ...DEFAULT_WORKOUT_SETTINGS },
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

export async function pushCloudWorkspaceSettings(
  sb: SupabaseClient,
  userId: string,
  email: string | null,
  snapshot: Pick<WorkspaceSnapshot, 'profile' | 'theme' | 'trackingSettings' | 'workoutSettings'>,
) {
  await sb.from('user_settings').upsert(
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
}

export async function upsertCloudRows(
  sb: SupabaseClient,
  table: string,
  rows: Record<string, unknown>[],
) {
  if (rows.length === 0) return;
  for (let i = 0; i < rows.length; i += 100) {
    await sb.from(table).upsert(rows.slice(i, i + 100), { onConflict: 'user_id,id' });
  }
}
