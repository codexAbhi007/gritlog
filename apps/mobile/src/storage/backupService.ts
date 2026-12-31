import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { getDatabase } from '../db/database';
import type { UserProfile } from '../domain/profile';
import {
  cancelAllAppNotifications,
  syncAllHabitNotifications,
  syncAllReminderNotifications,
} from '../services/notificationService';
import { listHabits } from './habitRepository';
import { clearAllLocalData, loadProfile, saveProfile } from './localProfileStore';
import { listReminders } from './reminderRepository';
import {
  loadTrackingSettings,
  saveTrackingSettings,
  type TrackingSettings,
} from './vitalsStore';
import {
  loadWorkoutSettings,
  saveWorkoutSettings,
  type WorkoutSettings,
} from './workoutSettingsStore';

const THEME_STORAGE_KEY = '@gritlog/v0/theme';

export interface BackupSummaryCounts {
  totalExercises: number;
  customExercises: number;
  routines: number;
  workouts: number;
}

export interface BackupPayload {
  format: 'gritlog-backup';
  schemaVersion: 1;
  dbVersion: 8 | 9 | 10 | 11;
  exportedAtUtc: string;
  counts: BackupSummaryCounts & { logs: number };
  profile: UserProfile | null;
  theme?: { accentId: string; mode: string } | null;
  trackingSettings?: TrackingSettings | null;
  workoutSettings?: WorkoutSettings | null;
  data: {
    customExercises: Record<string, unknown>[];
    routines: Record<string, unknown>[];
    routineDays: Record<string, unknown>[];
    routineExercises: Record<string, unknown>[];
    programs?: Record<string, unknown>[];
    programPhases?: Record<string, unknown>[];
    foods?: Record<string, unknown>[];
    meals?: Record<string, unknown>[];
    mealItems?: Record<string, unknown>[];
    workoutSessions: Record<string, unknown>[];
    exerciseLogs: Record<string, unknown>[];
    reminders?: Record<string, unknown>[];
    hydrationLogs?: Record<string, unknown>[];
    bodyMetricsLogs?: Record<string, unknown>[];
    stepLogs?: Record<string, unknown>[];
    heartRateLogs?: Record<string, unknown>[];
    habits?: Record<string, unknown>[];
    habitLogs?: Record<string, unknown>[];
  };
}

export async function getBackupSummaryCounts(): Promise<BackupSummaryCounts> {
  const db = await getDatabase();
  const [totalEx, customEx, routines, workouts] = await Promise.all([
    db.getFirstAsync<{ cnt: number }>('SELECT COUNT(*) as cnt FROM exercises WHERE deleted_at IS NULL'),
    db.getFirstAsync<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM exercises WHERE source = 'custom' AND deleted_at IS NULL",
    ),
    db.getFirstAsync<{ cnt: number }>('SELECT COUNT(*) as cnt FROM routines WHERE deleted_at IS NULL'),
    db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM workout_sessions WHERE deleted_at IS NULL',
    ),
  ]);
  return {
    totalExercises: totalEx?.cnt ?? 0,
    customExercises: customEx?.cnt ?? 0,
    routines: routines?.cnt ?? 0,
    workouts: workouts?.cnt ?? 0,
  };
}

export async function exportFullBackup(): Promise<{
  fileName: string;
  counts: BackupSummaryCounts & { logs: number };
}> {
  const db = await getDatabase();
  const [profile, themeRaw, trackingSettings, workoutSettings, customExercises, routines, routineDays, routineExercises, programs, programPhases, foods, meals, mealItems, workoutSessions, exerciseLogs, reminders, hydrationLogs, bodyMetricsLogs, stepLogs, heartRateLogs, habits, habitLogs, totalExRow] =
    await Promise.all([
      loadProfile(),
      AsyncStorage.getItem(THEME_STORAGE_KEY),
      loadTrackingSettings(),
      loadWorkoutSettings(),
      db.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM exercises WHERE source = 'custom' OR version > 1",
      ),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM routines'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM routine_days'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM routine_exercises'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM programs'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM program_phases'),
      db.getAllAsync<Record<string, unknown>>("SELECT * FROM foods WHERE source = 'custom'"),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM meals'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM meal_items'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM workout_sessions'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM exercise_logs'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM reminders'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM hydration_logs'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM body_metrics_logs'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM step_logs'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM heart_rate_logs'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM habits'),
      db.getAllAsync<Record<string, unknown>>('SELECT * FROM habit_logs'),
      db.getFirstAsync<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM exercises WHERE deleted_at IS NULL',
      ),
    ]);

  let parsedTheme: { accentId: string; mode: string } | null = null;
  if (themeRaw) {
    try {
      parsedTheme = JSON.parse(themeRaw) as { accentId: string; mode: string };
    } catch {
      parsedTheme = null;
    }
  }

  const activeRoutines = routines.filter((r) => !r.deleted_at).length;
  const activeWorkouts = workoutSessions.filter((w) => !w.deleted_at).length;
  const activeCustom = customExercises.filter((e) => e.source === 'custom' && !e.deleted_at).length;

  const counts = {
    totalExercises: totalExRow?.cnt ?? 0,
    customExercises: activeCustom,
    routines: activeRoutines,
    workouts: activeWorkouts,
    logs: exerciseLogs.length,
  };

  const payload: BackupPayload = {
    format: 'gritlog-backup',
    schemaVersion: 1,
    dbVersion: 11,
    exportedAtUtc: new Date().toISOString(),
    counts,
    profile,
    theme: parsedTheme,
    trackingSettings,
    workoutSettings,
    data: {
      customExercises,
      routines,
      routineDays,
      routineExercises,
      programs,
      programPhases,
      foods,
      meals,
      mealItems,
      workoutSessions,
      exerciseLogs,
      reminders,
      hydrationLogs,
      bodyMetricsLogs,
      stepLogs,
      heartRateLogs,
      habits,
      habitLogs,
    },
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `gritlog-backup-${dateStamp}.json`;
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(JSON.stringify(payload, null, 2));

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Gritlog Backup',
      UTI: 'public.json',
    });
  }

  return { fileName, counts };
}

export async function pickAndParseBackupFile(): Promise<{
  payload: BackupPayload;
  fileName: string;
} | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const file = new File(asset.uri);
  const raw = await file.text();

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as BackupPayload).format !== 'gritlog-backup' ||
    !(parsed as BackupPayload).data
  ) {
    throw new Error('This file is not a valid Gritlog backup (.json).');
  }

  const p = parsed as BackupPayload;
  return {
    payload: p,
    fileName: asset.name ?? 'backup.json',
  };
}

export async function restoreFullBackup(payload: BackupPayload): Promise<UserProfile | null> {
  const db = await getDatabase();
  const data = payload.data;

  await db.withTransactionAsync(async () => {
    // Delete children before parents to satisfy foreign key constraints
    await db.execAsync(`
      DELETE FROM meal_items;
      DELETE FROM meals;
      DELETE FROM foods WHERE source = 'custom';
      DELETE FROM exercise_logs;
      DELETE FROM workout_sessions;
      DELETE FROM program_phases;
      DELETE FROM programs;
      DELETE FROM routine_exercises;
      DELETE FROM routine_days;
      DELETE FROM routines;
      DELETE FROM reminders;
      DELETE FROM hydration_logs;
      DELETE FROM body_metrics_logs;
      DELETE FROM step_logs;
      DELETE FROM heart_rate_logs;
      DELETE FROM habit_logs;
      DELETE FROM habits;
      DELETE FROM exercises WHERE source = 'custom';
    `);

    // 1. Custom / modified exercises
    for (const ex of data.customExercises ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO exercises (
          id, name, muscle_group, primary_muscles_json, secondary_muscles_json,
          equipment, level, force, mechanic, category,
          tracking_type, is_pin_loaded, machine_brand, default_load_mode,
          images_json, instructions_json, form_notes, source, version, sync_status,
          created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(ex.id),
          String(ex.name),
          String(ex.muscle_group ?? 'other'),
          String(ex.primary_muscles_json ?? '[]'),
          String(ex.secondary_muscles_json ?? '[]'),
          (ex.equipment as string | null) ?? null,
          (ex.level as string | null) ?? null,
          (ex.force as string | null) ?? null,
          (ex.mechanic as string | null) ?? null,
          (ex.category as string | null) ?? null,
          String(ex.tracking_type ?? 'weight_reps'),
          Number(ex.is_pin_loaded ?? 0),
          (ex.machine_brand as string | null) ?? null,
          String(ex.default_load_mode ?? 'weight'),
          String(ex.images_json ?? '[]'),
          String(ex.instructions_json ?? '[]'),
          (ex.form_notes as string | null) ?? null,
          String(ex.source ?? 'custom'),
          Number(ex.version ?? 1),
          String(ex.sync_status ?? 'local_only'),
          String(ex.created_at ?? new Date().toISOString()),
          String(ex.updated_at ?? new Date().toISOString()),
          (ex.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 2. Routines
    for (const r of data.routines ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO routines (
          id, name, description, is_active,
          rest_enabled, rest_between_sets_sec, rest_between_exercises_sec,
          weekly_schedule_json, source, version, sync_status,
          created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(r.id),
          String(r.name),
          (r.description as string | null) ?? null,
          Number(r.is_active ?? 0),
          Number(r.rest_enabled ?? 0),
          Number(r.rest_between_sets_sec ?? 0),
          Number(r.rest_between_exercises_sec ?? 0),
          String(r.weekly_schedule_json ?? '{}'),
          String(r.source ?? 'custom'),
          Number(r.version ?? 1),
          String(r.sync_status ?? 'local_only'),
          String(r.created_at ?? new Date().toISOString()),
          String(r.updated_at ?? new Date().toISOString()),
          (r.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 3. Routine Days
    for (const d of data.routineDays ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO routine_days (id, routine_id, title, focus_areas, sort_order, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          String(d.id),
          String(d.routine_id),
          String(d.title ?? 'Workout Day'),
          (d.focus_areas as string | null) ?? null,
          Number(d.sort_order ?? 0),
          (d.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 4. Routine Exercises
    for (const re of data.routineExercises ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO routine_exercises (
          id, routine_day_id, exercise_id, sort_order, sets_json, notes,
          custom_rest_sec, superset_group, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(re.id),
          String(re.routine_day_id),
          String(re.exercise_id),
          Number(re.sort_order ?? 0),
          String(re.sets_json ?? '[]'),
          (re.notes as string | null) ?? null,
          re.custom_rest_sec === null || re.custom_rest_sec === undefined
            ? null
            : Number(re.custom_rest_sec),
          (re.superset_group as string | null) ?? null,
          (re.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 5. Workout Sessions
    for (const ws of data.workoutSessions ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO workout_sessions (
          id, routine_id, routine_day_id, title,
          started_at_utc, finished_at_utc, duration_seconds, local_date,
          total_sets, completed_sets, total_volume_grams, notes,
          version, sync_status, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(ws.id),
          (ws.routine_id as string | null) ?? null,
          (ws.routine_day_id as string | null) ?? null,
          String(ws.title ?? 'Workout'),
          String(ws.started_at_utc ?? new Date().toISOString()),
          (ws.finished_at_utc as string | null) ?? null,
          Number(ws.duration_seconds ?? 0),
          String(ws.local_date ?? new Date().toISOString().slice(0, 10)),
          Number(ws.total_sets ?? 0),
          Number(ws.completed_sets ?? 0),
          Number(ws.total_volume_grams ?? 0),
          (ws.notes as string | null) ?? null,
          Number(ws.version ?? 1),
          String(ws.sync_status ?? 'local_only'),
          String(ws.created_at ?? new Date().toISOString()),
          String(ws.updated_at ?? new Date().toISOString()),
          (ws.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 6. Exercise Logs
    for (const el of data.exerciseLogs ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO exercise_logs (
          id, exercise_id, session_id, tracking_type, load_mode,
          weight_grams, pin_number, display_unit, reps,
          duration_seconds, distance_meters, rpe, notes,
          set_type, set_order, completed,
          performed_at_utc, local_date, version, sync_status, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(el.id),
          String(el.exercise_id),
          (el.session_id as string | null) ?? null,
          String(el.tracking_type ?? 'weight_reps'),
          (el.load_mode as string | null) ?? null,
          el.weight_grams === null || el.weight_grams === undefined
            ? null
            : Number(el.weight_grams),
          el.pin_number === null || el.pin_number === undefined
            ? null
            : Number(el.pin_number),
          (el.display_unit as string | null) ?? null,
          el.reps === null || el.reps === undefined ? null : Number(el.reps),
          el.duration_seconds === null || el.duration_seconds === undefined
            ? null
            : Number(el.duration_seconds),
          el.distance_meters === null || el.distance_meters === undefined
            ? null
            : Number(el.distance_meters),
          el.rpe === null || el.rpe === undefined ? null : Number(el.rpe),
          (el.notes as string | null) ?? null,
          String(el.set_type ?? 'normal'),
          Number(el.set_order ?? 1),
          Number(el.completed ?? 1),
          String(el.performed_at_utc ?? new Date().toISOString()),
          String(el.local_date ?? new Date().toISOString().slice(0, 10)),
          Number(el.version ?? 1),
          String(el.sync_status ?? 'local_only'),
          (el.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 7. Reminders (optional in older v4 backups)
    for (const rm of data.reminders ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO reminders (
          id, template_key, title, body, enabled, schedule_type,
          interval_minutes, start_hour, start_minute, end_hour, end_minute,
          days_json, target_value, version, sync_status,
          created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(rm.id),
          String(rm.template_key ?? 'custom'),
          String(rm.title ?? 'Reminder'),
          (rm.body as string | null) ?? null,
          Number(rm.enabled ?? 0),
          String(rm.schedule_type ?? 'daily_time'),
          rm.interval_minutes === null || rm.interval_minutes === undefined
            ? null
            : Number(rm.interval_minutes),
          Number(rm.start_hour ?? 8),
          Number(rm.start_minute ?? 0),
          Number(rm.end_hour ?? 22),
          Number(rm.end_minute ?? 0),
          String(rm.days_json ?? '[0,1,2,3,4,5,6]'),
          rm.target_value === null || rm.target_value === undefined
            ? null
            : Number(rm.target_value),
          Number(rm.version ?? 1),
          String(rm.sync_status ?? 'local_only'),
          String(rm.created_at ?? new Date().toISOString()),
          String(rm.updated_at ?? new Date().toISOString()),
          (rm.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 8. Hydration Logs (optional in older v4 backups)
    for (const hl of data.hydrationLogs ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO hydration_logs (
          id, amount_ml, logged_at_utc, local_date, version, sync_status, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          String(hl.id),
          Number(hl.amount_ml ?? 250),
          String(hl.logged_at_utc ?? new Date().toISOString()),
          String(hl.local_date ?? new Date().toISOString().slice(0, 10)),
          Number(hl.version ?? 1),
          String(hl.sync_status ?? 'local_only'),
          (hl.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 9. Body Metrics Logs (optional in older v4/v5 backups)
    for (const bm of data.bodyMetricsLogs ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO body_metrics_logs (
          id, local_date, recorded_at_utc, weight_grams, height_cm, waist_cm,
          body_fat_pct, body_fat_type, muscle_rate_pct, body_water_pct, bone_mass_grams,
          visceral_fat, steps, notes, version, sync_status, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(bm.id),
          String(bm.local_date ?? new Date().toISOString().slice(0, 10)),
          String(bm.recorded_at_utc ?? new Date().toISOString()),
          Number(bm.weight_grams ?? 70000),
          Number(bm.height_cm ?? 175),
          bm.waist_cm === null || bm.waist_cm === undefined ? null : Number(bm.waist_cm),
          bm.body_fat_pct === null || bm.body_fat_pct === undefined ? null : Number(bm.body_fat_pct),
          bm.body_fat_type === 'subcutaneous' || bm.body_fat_type === 'visceral'
            ? String(bm.body_fat_type)
            : 'average',
          bm.muscle_rate_pct === null || bm.muscle_rate_pct === undefined ? null : Number(bm.muscle_rate_pct),
          bm.body_water_pct === null || bm.body_water_pct === undefined ? null : Number(bm.body_water_pct),
          bm.bone_mass_grams === null || bm.bone_mass_grams === undefined ? null : Number(bm.bone_mass_grams),
          bm.visceral_fat === null || bm.visceral_fat === undefined ? null : Number(bm.visceral_fat),
          bm.steps === null || bm.steps === undefined ? null : Number(bm.steps),
          (bm.notes as string | null) ?? null,
          Number(bm.version ?? 1),
          String(bm.sync_status ?? 'local_only'),
          (bm.deleted_at as string | null) ?? null,
        ],
      );
    }
    // 10. Programs & Program Phases (optional in older v4–v6 backups)
    for (const p of data.programs ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO programs (
          id, name, description, is_active, source, goal, experience_level,
          equipment_access, days_per_week, start_local_date, total_weeks,
          version, sync_status, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(p.id),
          String(p.name ?? 'Program'),
          (p.description as string | null) ?? null,
          Number(p.is_active ?? 0),
          String(p.source ?? 'engine'),
          String(p.goal ?? 'build_muscle'),
          String(p.experience_level ?? 'beginner'),
          String(p.equipment_access ?? 'full_gym'),
          Number(p.days_per_week ?? 4),
          String(p.start_local_date ?? new Date().toISOString().slice(0, 10)),
          Number(p.total_weeks ?? 8),
          Number(p.version ?? 1),
          String(p.sync_status ?? 'local_only'),
          String(p.created_at ?? new Date().toISOString()),
          String(p.updated_at ?? new Date().toISOString()),
          (p.deleted_at as string | null) ?? null,
        ],
      );
    }

    for (const ph of data.programPhases ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO program_phases (
          id, program_id, routine_id, phase_name, phase_order, duration_weeks,
          target_rir, volume_multiplier, rep_range_hint, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(ph.id),
          String(ph.program_id),
          String(ph.routine_id),
          String(ph.phase_name ?? 'Phase'),
          Number(ph.phase_order ?? 0),
          Number(ph.duration_weeks ?? 4),
          (ph.target_rir as string | null) ?? '1–2 RIR',
          Number(ph.volume_multiplier ?? 1),
          (ph.rep_range_hint as string | null) ?? '8–12',
          (ph.deleted_at as string | null) ?? null,
        ],
      );
    }
    // 11. Nutrition (optional in older v4–v7 backups)
    for (const f of data.foods ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO foods (
          id, name, serving_label, calories, protein_g, carbs_g, fat_g,
          source, version, sync_status, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(f.id),
          String(f.name ?? 'Food'),
          String(f.serving_label ?? '1 serving'),
          Number(f.calories ?? 0),
          Number(f.protein_g ?? 0),
          Number(f.carbs_g ?? 0),
          Number(f.fat_g ?? 0),
          String(f.source ?? 'custom'),
          Number(f.version ?? 1),
          String(f.sync_status ?? 'local_only'),
          String(f.created_at ?? new Date().toISOString()),
          String(f.updated_at ?? new Date().toISOString()),
          (f.deleted_at as string | null) ?? null,
        ],
      );
    }

    for (const m of data.meals ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO meals (
          id, local_date, name, tag, meal_time_hhmm, notes,
          version, sync_status, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(m.id),
          String(m.local_date ?? new Date().toISOString().slice(0, 10)),
          String(m.name ?? 'Meal'),
          (m.tag as string | null) ?? null,
          String(m.meal_time_hhmm ?? '12:00'),
          (m.notes as string | null) ?? null,
          Number(m.version ?? 1),
          String(m.sync_status ?? 'local_only'),
          String(m.created_at ?? new Date().toISOString()),
          String(m.updated_at ?? new Date().toISOString()),
          (m.deleted_at as string | null) ?? null,
        ],
      );
    }

    for (const mi of data.mealItems ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO meal_items (
          id, meal_id, food_id, name, serving_label, servings,
          calories, protein_g, carbs_g, fat_g, created_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(mi.id),
          String(mi.meal_id),
          (mi.food_id as string | null) ?? null,
          String(mi.name ?? 'Item'),
          String(mi.serving_label ?? '1 serving'),
          Number(mi.servings ?? 1),
          Number(mi.calories ?? 0),
          Number(mi.protein_g ?? 0),
          Number(mi.carbs_g ?? 0),
          Number(mi.fat_g ?? 0),
          String(mi.created_at ?? new Date().toISOString()),
          (mi.deleted_at as string | null) ?? null,
        ],
      );
    }

    for (const st of data.stepLogs ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO step_logs (id, local_date, steps, source, created_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          String(st.id),
          String(st.local_date ?? ''),
          Number(st.steps ?? 0),
          String(st.source ?? 'manual'),
          String(st.created_at ?? new Date().toISOString()),
          (st.deleted_at as string | null) ?? null,
        ],
      );
    }

    for (const hr of data.heartRateLogs ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO heart_rate_logs (id, local_date, bpm, context, notes, recorded_at_utc, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          String(hr.id),
          String(hr.local_date ?? ''),
          Number(hr.bpm ?? 0),
          String(hr.context ?? 'resting'),
          (hr.notes as string | null) ?? null,
          String(hr.recorded_at_utc ?? new Date().toISOString()),
          (hr.deleted_at as string | null) ?? null,
        ],
      );
    }

    // 12. Habits & Habit Logs (optional in older v4–v10 backups)
    for (const h of data.habits ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO habits (
          id, name, kind, direction, repeat_goal, target_value, unit,
          category, icon, color, reminder_enabled, reminder_times_json,
          sort_order, archived, version, sync_status, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(h.id),
          String(h.name ?? 'Habit'),
          h.kind === 'measurable' ? 'measurable' : 'tick',
          h.direction === 'quit' ? 'quit' : 'build',
          h.repeat_goal === 'multiple' || h.repeat_goal === 'weekly'
            ? String(h.repeat_goal)
            : 'daily',
          Number(h.target_value ?? 1),
          (h.unit as string | null) ?? null,
          String(h.category ?? 'Health'),
          String(h.icon ?? 'check'),
          String(h.color ?? '#5FD68D'),
          Number(h.reminder_enabled ?? 0),
          String(h.reminder_times_json ?? '[]'),
          Number(h.sort_order ?? 0),
          Number(h.archived ?? 0),
          Number(h.version ?? 1),
          String(h.sync_status ?? 'local_only'),
          String(h.created_at ?? new Date().toISOString()),
          String(h.updated_at ?? new Date().toISOString()),
          (h.deleted_at as string | null) ?? null,
        ],
      );
    }

    for (const hl of data.habitLogs ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO habit_logs (
          id, habit_id, local_date, value, notes, logged_at_utc, version, sync_status, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(hl.id),
          String(hl.habit_id),
          String(hl.local_date ?? new Date().toISOString().slice(0, 10)),
          Number(hl.value ?? 1),
          (hl.notes as string | null) ?? null,
          String(hl.logged_at_utc ?? new Date().toISOString()),
          Number(hl.version ?? 1),
          String(hl.sync_status ?? 'local_only'),
          (hl.deleted_at as string | null) ?? null,
        ],
      );
    }
  });

  if (payload.profile) {
    await saveProfile(payload.profile);
  }
  if (payload.theme?.accentId && payload.theme?.mode) {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(payload.theme));
  }
  if (payload.trackingSettings) {
    await saveTrackingSettings(payload.trackingSettings);
  }
  if (payload.workoutSettings) {
    await saveWorkoutSettings(payload.workoutSettings);
  }

  // Re-schedule any enabled reminders & habits restored from backup
  try {
    const [restoredReminders, restoredHabits] = await Promise.all([
      listReminders(),
      listHabits(),
    ]);
    await syncAllReminderNotifications(restoredReminders);
    await syncAllHabitNotifications(restoredHabits);
  } catch {
    // Non-fatal if notifications are unavailable
  }

  return payload.profile ?? null;
}

export async function resetAllUserData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM meal_items;
      DELETE FROM meals;
      DELETE FROM foods WHERE source = 'custom';
      DELETE FROM exercise_logs;
      DELETE FROM workout_sessions;
      DELETE FROM program_phases;
      DELETE FROM programs;
      DELETE FROM routine_exercises;
      DELETE FROM routine_days;
      DELETE FROM routines;
      DELETE FROM reminders;
      DELETE FROM hydration_logs;
      DELETE FROM body_metrics_logs;
      DELETE FROM step_logs;
      DELETE FROM heart_rate_logs;
      DELETE FROM habit_logs;
      DELETE FROM habits;
      DELETE FROM exercises WHERE source = 'custom';
    `);
  });
  await cancelAllAppNotifications();
  await clearAllLocalData();
}

export function persistAvatarFromUri(sourceUri: string, previousUri?: string | null): string {
  const avatarDir = new Directory(Paths.document, 'avatars');
  if (!avatarDir.exists) {
    avatarDir.create({ intermediates: true, idempotent: true });
  }

  if (previousUri) {
    try {
      const oldFile = new File(previousUri);
      if (oldFile.exists) oldFile.delete();
    } catch {
      // Ignore cleanup failures
    }
  }

  const extMatch = sourceUri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
  const dest = new File(avatarDir, `avatar_${Date.now()}.${ext}`);
  new File(sourceUri).copy(dest);
  return dest.uri;
}

export function removeAvatarFile(uri?: string | null): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Non-fatal
  }
}
