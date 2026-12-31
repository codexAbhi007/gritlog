import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

import { getDatabase } from '../db/database';
import type { UserProfile } from '../domain/profile';
import { listHabits } from '../storage/habitRepository';
import { loadProfile, saveProfile } from '../storage/localProfileStore';
import { listReminders } from '../storage/reminderRepository';
import {
  loadTrackingSettings,
  saveTrackingSettings,
  type TrackingSettings,
} from '../storage/vitalsStore';
import {
  loadWorkoutSettings,
  saveWorkoutSettings,
  type WorkoutSettings,
} from '../storage/workoutSettingsStore';
import {
  syncAllHabitNotifications,
  syncAllReminderNotifications,
} from './notificationService';

WebBrowser.maybeCompleteAuthSession();

const CLOUD_META_KEY = '@gritlog/v0/cloud_sync';
const THEME_STORAGE_KEY = '@gritlog/v0/theme';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export interface CloudSyncMeta {
  lastSyncUtc: string | null;
  lastError: string | null;
  autoSync: boolean;
}

export interface CloudSyncStatus {
  configured: boolean;
  user: {
    id: string;
    email: string | null;
    name: string | null;
    avatarUrl: string | null;
  } | null;
  meta: CloudSyncMeta;
}

export interface SyncResult {
  ok: boolean;
  pushed: number;
  pulled: number;
  lastSyncUtc?: string;
  error?: string;
  updatedProfile?: UserProfile | null;
}

let clientInstance: SupabaseClient | null = null;

export function isCloudConfigured(): boolean {
  return Boolean(SUPABASE_URL.startsWith('http') && SUPABASE_ANON_KEY.length > 10);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isCloudConfigured()) return null;
  if (clientInstance) return clientInstance;
  clientInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return clientInstance;
}

export async function loadCloudMeta(): Promise<CloudSyncMeta> {
  try {
    const raw = await AsyncStorage.getItem(CLOUD_META_KEY);
    if (!raw) return { lastSyncUtc: null, lastError: null, autoSync: true };
    const parsed = JSON.parse(raw) as Partial<CloudSyncMeta>;
    return {
      lastSyncUtc: typeof parsed.lastSyncUtc === 'string' ? parsed.lastSyncUtc : null,
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
      autoSync: parsed.autoSync !== false,
    };
  } catch {
    return { lastSyncUtc: null, lastError: null, autoSync: true };
  }
}

export async function saveCloudMeta(next: CloudSyncMeta): Promise<void> {
  await AsyncStorage.setItem(CLOUD_META_KEY, JSON.stringify(next));
}

function mapUser(u: User | null) {
  if (!u) return null;
  const md = (u.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: u.id,
    email: u.email ?? null,
    name: (md.full_name as string | undefined) ?? (md.name as string | undefined) ?? null,
    avatarUrl: (md.avatar_url as string | undefined) ?? (md.picture as string | undefined) ?? null,
  };
}

export async function getCloudSyncStatus(): Promise<CloudSyncStatus> {
  const meta = await loadCloudMeta();
  const sb = getSupabaseClient();
  if (!sb) return { configured: false, user: null, meta };
  try {
    const { data } = await sb.auth.getUser();
    return { configured: true, user: mapUser(data.user), meta };
  } catch {
    return { configured: true, user: null, meta };
  }
}

function extractAuthParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = url.split(/[?#]/).slice(1);
  for (const part of parts) {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      if (eq < 0) continue;
      const k = decodeURIComponent(pair.slice(0, eq));
      const v = decodeURIComponent(pair.slice(eq + 1));
      out[k] = v;
    }
  }
  return out;
}

/**
 * Links or signs in via Google OAuth using system browser & `gritlog://auth/callback`.
 */
export async function signInWithGoogle(): Promise<{
  ok: boolean;
  error?: string;
  user?: CloudSyncStatus['user'];
}> {
  const sb = getSupabaseClient();
  if (!sb) {
    return {
      ok: false,
      error:
        'Cloud sync is not configured yet. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to apps/mobile/.env (see supabase/README.md).',
    };
  }

  try {
    const redirectTo = AuthSession.makeRedirectUri({
      scheme: 'gritlog',
      path: 'auth/callback',
    });

    const { data, error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error || !data?.url) {
      return { ok: false, error: error?.message ?? 'Could not start Google sign-in.' };
    }

    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type !== 'success' || !res.url) {
      return { ok: false, error: 'Google sign-in was cancelled.' };
    }

    const params = extractAuthParams(res.url);
    if (params.error_description || params.error) {
      return { ok: false, error: params.error_description ?? params.error };
    }

    if (params.code) {
      const { data: sess, error: exErr } = await sb.auth.exchangeCodeForSession(params.code);
      if (exErr) return { ok: false, error: exErr.message };
      return { ok: true, user: mapUser(sess.user) };
    }

    if (params.access_token && params.refresh_token) {
      const { data: sess, error: setErr } = await sb.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      if (setErr) return { ok: false, error: setErr.message };
      return { ok: true, user: mapUser(sess.user) };
    }

    return { ok: false, error: 'No OAuth token returned by Google.' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function signOutCloud(): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    await sb.auth.signOut().catch(() => {});
  }
  await saveCloudMeta({ lastSyncUtc: null, lastError: null, autoSync: true });
}

interface TableSyncSpec {
  table: string;
  localSelect: string;
  jsonCols?: string[];
  hasUpdatedAt?: boolean;
  hasVersion?: boolean;
  hasSyncStatus?: boolean;
  columns: string[];
}

const SYNC_TABLES: TableSyncSpec[] = [
  {
    table: 'exercises',
    localSelect: "SELECT * FROM exercises WHERE source = 'custom' OR version > 1",
    jsonCols: ['primary_muscles_json', 'secondary_muscles_json', 'images_json', 'instructions_json'],
    hasUpdatedAt: true,
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'name', 'muscle_group', 'primary_muscles_json', 'secondary_muscles_json',
      'equipment', 'level', 'force', 'mechanic', 'category', 'tracking_type',
      'is_pin_loaded', 'machine_brand', 'default_load_mode', 'images_json',
      'instructions_json', 'form_notes', 'source', 'version', 'sync_status',
      'created_at', 'updated_at', 'deleted_at',
    ],
  },
  {
    table: 'routines',
    localSelect: 'SELECT * FROM routines',
    jsonCols: ['weekly_schedule_json'],
    hasUpdatedAt: true,
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'name', 'description', 'is_active', 'rest_enabled',
      'rest_between_sets_sec', 'rest_between_exercises_sec',
      'weekly_schedule_json', 'source', 'version', 'sync_status',
      'created_at', 'updated_at', 'deleted_at',
    ],
  },
  {
    table: 'routine_days',
    localSelect: 'SELECT * FROM routine_days',
    columns: ['id', 'routine_id', 'title', 'focus_areas', 'sort_order', 'deleted_at'],
  },
  {
    table: 'routine_exercises',
    localSelect: 'SELECT * FROM routine_exercises',
    jsonCols: ['sets_json'],
    columns: [
      'id', 'routine_day_id', 'exercise_id', 'sort_order', 'sets_json',
      'notes', 'custom_rest_sec', 'superset_group', 'deleted_at',
    ],
  },
  {
    table: 'programs',
    localSelect: 'SELECT * FROM programs',
    hasUpdatedAt: true,
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'name', 'description', 'is_active', 'source', 'goal',
      'experience_level', 'equipment_access', 'days_per_week', 'start_local_date',
      'total_weeks', 'version', 'sync_status', 'created_at', 'updated_at', 'deleted_at',
    ],
  },
  {
    table: 'program_phases',
    localSelect: 'SELECT * FROM program_phases',
    columns: [
      'id', 'program_id', 'routine_id', 'phase_name', 'phase_order',
      'duration_weeks', 'target_rir', 'volume_multiplier', 'rep_range_hint', 'deleted_at',
    ],
  },
  {
    table: 'workout_sessions',
    localSelect: 'SELECT * FROM workout_sessions',
    hasUpdatedAt: true,
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'routine_id', 'routine_day_id', 'title', 'started_at_utc',
      'finished_at_utc', 'duration_seconds', 'local_date', 'total_sets',
      'completed_sets', 'total_volume_grams', 'notes', 'version', 'sync_status',
      'created_at', 'updated_at', 'deleted_at',
    ],
  },
  {
    table: 'exercise_logs',
    localSelect: 'SELECT * FROM exercise_logs',
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'exercise_id', 'session_id', 'tracking_type', 'load_mode',
      'weight_grams', 'pin_number', 'display_unit', 'reps', 'duration_seconds',
      'distance_meters', 'rpe', 'notes', 'set_type', 'set_order', 'completed',
      'performed_at_utc', 'local_date', 'version', 'sync_status', 'deleted_at',
    ],
  },
  {
    table: 'foods',
    localSelect: "SELECT * FROM foods WHERE source = 'custom'",
    hasUpdatedAt: true,
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'name', 'serving_label', 'calories', 'protein_g', 'carbs_g', 'fat_g',
      'source', 'version', 'sync_status', 'created_at', 'updated_at', 'deleted_at',
    ],
  },
  {
    table: 'meals',
    localSelect: 'SELECT * FROM meals',
    hasUpdatedAt: true,
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'local_date', 'name', 'tag', 'meal_time_hhmm', 'notes',
      'version', 'sync_status', 'created_at', 'updated_at', 'deleted_at',
    ],
  },
  {
    table: 'meal_items',
    localSelect: 'SELECT * FROM meal_items',
    columns: [
      'id', 'meal_id', 'food_id', 'name', 'serving_label', 'servings',
      'calories', 'protein_g', 'carbs_g', 'fat_g', 'created_at', 'deleted_at',
    ],
  },
  {
    table: 'reminders',
    localSelect: 'SELECT * FROM reminders',
    jsonCols: ['days_json'],
    hasUpdatedAt: true,
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'template_key', 'title', 'body', 'enabled', 'schedule_type',
      'interval_minutes', 'start_hour', 'start_minute', 'end_hour', 'end_minute',
      'days_json', 'target_value', 'version', 'sync_status',
      'created_at', 'updated_at', 'deleted_at',
    ],
  },
  {
    table: 'hydration_logs',
    localSelect: 'SELECT * FROM hydration_logs',
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'amount_ml', 'logged_at_utc', 'local_date',
      'version', 'sync_status', 'deleted_at',
    ],
  },
  {
    table: 'body_metrics_logs',
    localSelect: 'SELECT * FROM body_metrics_logs',
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'local_date', 'recorded_at_utc', 'weight_grams', 'height_cm',
      'waist_cm', 'body_fat_pct', 'body_fat_type', 'muscle_rate_pct',
      'body_water_pct', 'bone_mass_grams', 'visceral_fat', 'steps', 'notes',
      'version', 'sync_status', 'deleted_at',
    ],
  },
  {
    table: 'step_logs',
    localSelect: 'SELECT * FROM step_logs',
    columns: ['id', 'local_date', 'steps', 'source', 'created_at', 'deleted_at'],
  },
  {
    table: 'heart_rate_logs',
    localSelect: 'SELECT * FROM heart_rate_logs',
    columns: [
      'id', 'local_date', 'bpm', 'context', 'notes', 'recorded_at_utc', 'deleted_at',
    ],
  },
  {
    table: 'habits',
    localSelect: 'SELECT * FROM habits',
    jsonCols: ['reminder_times_json'],
    hasUpdatedAt: true,
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'name', 'kind', 'direction', 'repeat_goal', 'target_value', 'unit',
      'category', 'icon', 'color', 'reminder_enabled', 'reminder_times_json',
      'sort_order', 'archived', 'version', 'sync_status',
      'created_at', 'updated_at', 'deleted_at',
    ],
  },
  {
    table: 'habit_logs',
    localSelect: 'SELECT * FROM habit_logs',
    hasVersion: true,
    hasSyncStatus: true,
    columns: [
      'id', 'habit_id', 'local_date', 'value', 'notes', 'logged_at_utc',
      'version', 'sync_status', 'deleted_at',
    ],
  },
];

function parseJsonSafe(raw: unknown, fallback: unknown) {
  if (typeof raw !== 'string') return raw ?? fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function toTimestamp(v: unknown): number {
  if (typeof v !== 'string' || !v) return 0;
  const ms = new Date(v).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Performs a full bidirectional delta-aware sync between local SQLite v11 and
 * Supabase PostgreSQL, then re-syncs Android OS notification schedules so
 * reminder & habit alert toggles changed on the web take effect on the phone.
 */
export async function syncAllWithCloud(): Promise<SyncResult> {
  const sb = getSupabaseClient();
  const meta = await loadCloudMeta();
  if (!sb) {
    return {
      ok: false,
      pushed: 0,
      pulled: 0,
      error: 'Cloud sync is not configured (missing Supabase env keys).',
    };
  }

  const { data: userData } = await sb.auth.getUser();
  const user = userData?.user;
  if (!user) {
    return { ok: false, pushed: 0, pulled: 0, error: 'Not signed in.' };
  }

  let pushed = 0;
  let pulled = 0;
  let updatedProfile: UserProfile | null = null;

  try {
    const db = await getDatabase();
    const nowIso = new Date().toISOString();

    // 1. Sync user_settings (profile, theme, trackingSettings, workoutSettings)
    const [localProfile, themeRaw, localTracking, localWorkout] = await Promise.all([
      loadProfile(),
      AsyncStorage.getItem(THEME_STORAGE_KEY),
      loadTrackingSettings(),
      loadWorkoutSettings(),
    ]);
    let localTheme: Record<string, unknown> | null = null;
    if (themeRaw) {
      try {
        localTheme = JSON.parse(themeRaw) as Record<string, unknown>;
      } catch {
        localTheme = null;
      }
    }

    const { data: remoteSettings } = await sb
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    const localMetaMs = toTimestamp(meta.lastSyncUtc);
    const remoteSettingsMs = remoteSettings ? toTimestamp(remoteSettings.updated_at) : 0;

    if (remoteSettings && remoteSettingsMs > localMetaMs && localMetaMs > 0) {
      if (remoteSettings.profile_json) {
        updatedProfile = remoteSettings.profile_json as UserProfile;
        await saveProfile(updatedProfile);
      }
      if (remoteSettings.theme_json) {
        await AsyncStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(remoteSettings.theme_json));
      }
      if (remoteSettings.tracking_settings_json) {
        await saveTrackingSettings(remoteSettings.tracking_settings_json as TrackingSettings);
      }
      if (remoteSettings.workout_settings_json) {
        await saveWorkoutSettings(remoteSettings.workout_settings_json as WorkoutSettings);
      }
      pulled += 1;
    } else {
      await sb.from('user_settings').upsert(
        {
          user_id: user.id,
          email: user.email ?? null,
          profile_json: localProfile,
          theme_json: localTheme,
          tracking_settings_json: localTracking,
          workout_settings_json: localWorkout,
          version: (remoteSettings?.version ?? 0) + 1,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' },
      );
      pushed += 1;
    }

    // 2. Push & pull all 18 SQLite v11 tables with last-write-wins merge
    for (const spec of SYNC_TABLES) {
      const localRows = await db.getAllAsync<Record<string, unknown>>(spec.localSelect);
      const { data: remoteRowsRaw, error: fetchErr } = await sb
        .from(spec.table)
        .select('*')
        .eq('user_id', user.id);

      if (fetchErr) {
        throw new Error(`${spec.table}: ${fetchErr.message}`);
      }

      const remoteRows = (remoteRowsRaw ?? []) as Record<string, unknown>[];
      const remoteById = new Map<string, Record<string, unknown>>();
      for (const r of remoteRows) {
        remoteById.set(String(r.id), r);
      }

      const localById = new Map<string, Record<string, unknown>>();
      const toPush: Record<string, unknown>[] = [];

      for (const lr of localRows) {
        const id = String(lr.id);
        localById.set(id, lr);
        const rr = remoteById.get(id);

        let shouldPush = !rr;
        if (rr) {
          if (spec.hasUpdatedAt) {
            const lm = toTimestamp(lr.updated_at);
            const rm = toTimestamp(rr.updated_at);
            const lv = Number(lr.version ?? 1);
            const rv = Number(rr.version ?? 1);
            shouldPush = lm > rm || (lm === rm && lv > rv);
          } else if (spec.hasVersion) {
            shouldPush = Number(lr.version ?? 1) > Number(rr.version ?? 1) || (Boolean(lr.deleted_at) && !rr.deleted_at);
          } else {
            shouldPush = Boolean(lr.deleted_at) && !rr.deleted_at;
          }
        }

        if (shouldPush) {
          const payload: Record<string, unknown> = { user_id: user.id };
          for (const col of spec.columns) {
            if (col === 'sync_status') {
              payload[col] = 'synced';
            } else if (spec.jsonCols?.includes(col)) {
              const fb = col.includes('schedule') ? {} : [];
              payload[col] = parseJsonSafe(lr[col], fb);
            } else {
              payload[col] = lr[col] ?? null;
            }
          }
          toPush.push(payload);
        }
      }

      // Chunk upserts safely at 100 rows
      for (let i = 0; i < toPush.length; i += 100) {
        const chunk = toPush.slice(i, i + 100);
        const { error: upErr } = await sb
          .from(spec.table)
          .upsert(chunk, { onConflict: 'user_id,id' });
        if (upErr) throw new Error(`${spec.table} push: ${upErr.message}`);
        pushed += chunk.length;
      }

      // Pull rows that are missing locally or newer remotely (including web edits & tombstones)
      const toPull: Record<string, unknown>[] = [];
      for (const rr of remoteRows) {
        const id = String(rr.id);
        const lr = localById.get(id);
        let shouldPull = !lr;
        if (lr) {
          if (spec.hasUpdatedAt) {
            const rm = toTimestamp(rr.updated_at);
            const lm = toTimestamp(lr.updated_at);
            const rv = Number(rr.version ?? 1);
            const lv = Number(lr.version ?? 1);
            shouldPull = rm > lm || (rm === lm && rv > lv);
          } else if (spec.hasVersion) {
            shouldPull = Number(rr.version ?? 1) > Number(lr.version ?? 1) || (Boolean(rr.deleted_at) && !lr.deleted_at);
          } else {
            shouldPull = Boolean(rr.deleted_at) && !lr.deleted_at;
          }
        }
        if (shouldPull) toPull.push(rr);
      }

      if (toPull.length > 0) {
        const placeholders = spec.columns.map(() => '?').join(', ');
        const sql = `INSERT OR REPLACE INTO ${spec.table} (${spec.columns.join(', ')}) VALUES (${placeholders})`;
        await db.withTransactionAsync(async () => {
          for (const rr of toPull) {
            const vals = spec.columns.map((col) => {
              if (col === 'sync_status') return 'synced';
              if (spec.jsonCols?.includes(col)) {
                const v = rr[col];
                return typeof v === 'string' ? v : JSON.stringify(v ?? (col.includes('schedule') ? {} : []));
              }
              return (rr[col] as string | number | null) ?? null;
            });
            await db.runAsync(sql, vals);
          }
        });
        pulled += toPull.length;
      }
    }

    // 3. Apply any web-updated reminder & habit alert schedules to Android OS!
    try {
      const [reminders, habits] = await Promise.all([listReminders(), listHabits()]);
      await syncAllReminderNotifications(reminders);
      await syncAllHabitNotifications(habits);
    } catch {
      // Non-fatal in Expo Go
    }

    const doneIso = new Date().toISOString();
    await saveCloudMeta({ lastSyncUtc: doneIso, lastError: null, autoSync: meta.autoSync });
    return { ok: true, pushed, pulled, lastSyncUtc: doneIso, updatedProfile };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await saveCloudMeta({ lastSyncUtc: meta.lastSyncUtc, lastError: msg, autoSync: meta.autoSync });
    return { ok: false, pushed, pulled, error: msg };
  }
}
