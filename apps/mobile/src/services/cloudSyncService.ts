import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Linking, NativeModules } from 'react-native';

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
import { loadCloudMeta, saveCloudMeta, type CloudSyncMeta } from './cloudSyncMeta';
import {
  syncAllHabitNotifications,
  syncAllReminderNotifications,
} from './notificationService';

export { loadCloudMeta, saveCloudMeta, type CloudSyncMeta } from './cloudSyncMeta';

WebBrowser.maybeCompleteAuthSession();

const THEME_STORAGE_KEY = '@gritlog/v0/theme';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export interface CloudUserInfo {
  id: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
}

export interface CloudSyncStatus {
  configured: boolean;
  user: CloudUserInfo | null;
  meta: CloudSyncMeta;
}

export interface SyncResult {
  ok: boolean;
  pushed: number;
  pulled: number;
  lastSyncUtc?: string;
  error?: string;
  updatedProfile?: UserProfile | null;
  updatedTheme?: boolean;
}

let clientInstance: SupabaseClient | null = null;
const processedAuthUrls = new Set<string>();
let activeAuthExchange: Promise<{ ok: boolean; error?: string; user?: CloudUserInfo }> | null = null;
let activeSyncPromise: Promise<SyncResult> | null = null;
let syncQueued = false;
let scheduledTimer: ReturnType<typeof setTimeout> | null = null;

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
      flowType: 'pkce',
    },
  });
  return clientInstance;
}

function mapUser(u: User | null): CloudUserInfo | null {
  if (!u) return null;
  const md = (u.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: u.id,
    email: u.email ?? null,
    name: (md.full_name as string | undefined) ?? (md.name as string | undefined) ?? null,
    avatarUrl: (md.avatar_url as string | undefined) ?? (md.picture as string | undefined) ?? null,
  };
}

export function subscribeToCloudAuth(cb: (user: CloudUserInfo | null) => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_event, session) => {
    cb(mapUser(session?.user ?? null));
  });
  return () => data.subscription.unsubscribe();
}

export async function getCloudSyncStatus(): Promise<CloudSyncStatus> {
  const meta = await loadCloudMeta();
  const sb = getSupabaseClient();
  if (!sb) return { configured: false, user: null, meta };
  try {
    const { data, error } = await sb.auth.getUser();
    if (error) {
      // Fall back to local session if offline
      const { data: sess } = await sb.auth.getSession();
      return { configured: true, user: mapUser(sess.session?.user ?? null), meta };
    }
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
      const k = decodeURIComponent(pair.slice(0, eq).replace(/\+/g, ' '));
      const v = decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '));
      out[k] = v;
    }
  }
  return out;
}

export function isOAuthCallbackUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  if (!url.includes('auth/callback')) return false;
  return (
    url.includes('code=') ||
    url.includes('access_token=') ||
    url.includes('error=') ||
    url.includes('error_description=')
  );
}

function isPrivateOrRawIpHost(hostWithPort: string): boolean {
  const host = hostWithPort.split(':')[0] ?? '';
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1') return false;
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

/**
 * Resolves the active OAuth callback URI:
 * - Expo Go (dev): uses `exp://127.0.0.1:<port>/--/auth/callback` when Metro is on a raw LAN IP
 *   (like `192.168.x.x`), because Supabase GoTrue's `IsRedirectURLValid()` rejects ALL non-loopback
 *   IP addresses BEFORE checking `exp://**` and silently falls back to Site URL (`gritlog.vercel.app`).
 * - Standalone APK / EAS preview / production: `gritlog://auth/callback`.
 */
export async function resolveOAuthRedirectUri(): Promise<string> {
  const initialUrl = await Linking.getInitialURL().catch(() => null);
  const scriptUrl =
    (NativeModules.SourceCode as { scriptURL?: string } | undefined)?.scriptURL ?? '';

  const expHost = initialUrl?.startsWith('exp://')
    ? initialUrl.match(/^exp:\/\/([^/?#]+)/)?.[1]
    : null;
  const metroHost = scriptUrl.startsWith('http')
    ? scriptUrl.match(/^https?:\/\/([^/?#]+)/)?.[1]
    : null;

  const devHost = expHost ?? (__DEV__ ? metroHost : null);
  if (devHost) {
    if (isPrivateOrRawIpHost(devHost)) {
      const port = devHost.includes(':') ? devHost.split(':')[1] : '8081';
      return `exp://127.0.0.1:${port}/--/auth/callback`;
    }
    return `exp://${devHost}/--/auth/callback`;
  }

  return AuthSession.makeRedirectUri({
    scheme: 'gritlog',
    path: 'auth/callback',
  });
}

/**
 * Exchanges an incoming OAuth callback URL (`exp://.../--/auth/callback` or `gritlog://auth/callback`)
 * for a Supabase session. Deduplicates URLs so warm-resume + openAuthSessionAsync never double-exchange.
 */
export async function completeOAuthFromUrl(
  url: string,
): Promise<{ ok: boolean; error?: string; user?: CloudUserInfo; skipped?: boolean }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: 'Cloud sync is not configured.' };
  if (!isOAuthCallbackUrl(url)) return { ok: false, skipped: true };
  if (processedAuthUrls.has(url)) return { ok: false, skipped: true };
  if (activeAuthExchange) return activeAuthExchange;

  processedAuthUrls.add(url);
  if (processedAuthUrls.size > 20) {
    const first = processedAuthUrls.values().next().value;
    if (first) processedAuthUrls.delete(first);
  }

  activeAuthExchange = (async () => {
    try {
      const params = extractAuthParams(url);
      if (params.error_description || params.error) {
        return { ok: false, error: params.error_description ?? params.error };
      }

      if (params.code) {
        const { data: sess, error: exErr } = await sb.auth.exchangeCodeForSession(params.code);
        if (exErr) {
          // If the code was already consumed by a parallel handler and session exists, treat as success
          const { data: cur } = await sb.auth.getUser();
          if (cur.user) return { ok: true, user: mapUser(cur.user) ?? undefined };
          return { ok: false, error: exErr.message };
        }
        return { ok: true, user: mapUser(sess.user) ?? undefined };
      }

      if (params.access_token && params.refresh_token) {
        const { data: sess, error: setErr } = await sb.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });
        if (setErr) return { ok: false, error: setErr.message };
        return { ok: true, user: mapUser(sess.user) ?? undefined };
      }

      return { ok: false, error: 'No OAuth token returned by Google.' };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      activeAuthExchange = null;
    }
  })();

  return activeAuthExchange;
}

/**
 * Links or signs in via Google OAuth using system browser.
 * Races `WebBrowser.openAuthSessionAsync` against `Linking.addEventListener('url', ...)` so
 * Android Chrome Custom Tabs external intents into Expo Go or APK never get lost as `'dismiss'`.
 */
export async function signInWithGoogle(): Promise<{
  ok: boolean;
  error?: string;
  user?: CloudUserInfo;
}> {
  const sb = getSupabaseClient();
  if (!sb) {
    return {
      ok: false,
      error:
        'Cloud sync is not configured yet. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to apps/mobile/.env.',
    };
  }

  let redirectTo = '';
  let linkSub: { remove: () => void } | null = null;
  let capturedLinkUrl: string | null = null;
  let resolveCaptured: ((u: string) => void) | null = null;

  try {
    redirectTo = await resolveOAuthRedirectUri();
    console.log('[gritlog/cloudSync] OAuth redirectTo =', redirectTo);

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

    const linkPromise = new Promise<string>((resolve) => {
      resolveCaptured = resolve;
    });

    linkSub = Linking.addEventListener('url', (event) => {
      if (isOAuthCallbackUrl(event.url)) {
        capturedLinkUrl = event.url;
        resolveCaptured?.(event.url);
        try {
          WebBrowser.dismissBrowser();
        } catch {
          // Non-fatal
        }
      }
    });

    const browserRes = await Promise.race([
      WebBrowser.openAuthSessionAsync(data.url, redirectTo).then((r) => ({ kind: 'browser' as const, r })),
      linkPromise.then((u) => ({ kind: 'link' as const, url: u })),
    ]);

    let callbackUrl: string | null = null;
    if (browserRes.kind === 'link') {
      callbackUrl = browserRes.url;
    } else if (browserRes.r.type === 'success' && browserRes.r.url) {
      callbackUrl = browserRes.r.url;
    } else if (capturedLinkUrl) {
      callbackUrl = capturedLinkUrl;
    } else {
      // Tiny grace window in case Android delivers the Linking intent right after Custom Tab closes
      await new Promise((r) => setTimeout(r, 350));
      callbackUrl = capturedLinkUrl;
    }

    if (!callbackUrl) {
      // Check if global Linking listener in MainShell already finished the exchange
      const { data: postCheck } = await sb.auth.getUser();
      if (postCheck.user) {
        return { ok: true, user: mapUser(postCheck.user) ?? undefined };
      }
      return {
        ok: false,
        error: `Google sign-in did not return to the app (${redirectTo}). Make sure exp://** and gritlog://auth/callback are saved in Supabase → Authentication → URL Configuration.`,
      };
    }

    const exchanged = await completeOAuthFromUrl(callbackUrl);
    if (exchanged.ok) return { ok: true, user: exchanged.user };
    if (exchanged.skipped) {
      const { data: postCheck } = await sb.auth.getUser();
      if (postCheck.user) return { ok: true, user: mapUser(postCheck.user) ?? undefined };
    }
    return { ok: false, error: exchanged.error ?? 'Could not complete Google sign-in.' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    linkSub?.remove();
  }
}

export async function signOutCloud(): Promise<void> {
  if (scheduledTimer) {
    clearTimeout(scheduledTimer);
    scheduledTimer = null;
  }
  const sb = getSupabaseClient();
  if (sb) {
    await sb.auth.signOut().catch(() => {});
  }
  await saveCloudMeta({
    lastSyncUtc: null,
    lastError: null,
    autoSync: true,
    lastUserId: null,
    settingsUpdatedAt: null,
  });
}

interface TableSyncSpec {
  table: string;
  localSelect: string;
  jsonCols?: string[];
  hasUpdatedAt?: boolean;
  hasVersion?: boolean;
  hasSyncStatus?: boolean;
  columns: string[];
  defaults?: Record<string, string | number | null>;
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
    defaults: {
      muscle_group: 'other',
      tracking_type: 'weight_reps',
      is_pin_loaded: 0,
      default_load_mode: 'weight',
      source: 'custom',
      version: 1,
    },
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
    defaults: {
      is_active: 0,
      rest_enabled: 0,
      rest_between_sets_sec: 0,
      rest_between_exercises_sec: 0,
      source: 'custom',
      version: 1,
    },
  },
  {
    table: 'routine_days',
    localSelect: 'SELECT * FROM routine_days',
    columns: ['id', 'routine_id', 'title', 'focus_areas', 'sort_order', 'deleted_at'],
    defaults: { sort_order: 0 },
  },
  {
    table: 'routine_exercises',
    localSelect: 'SELECT * FROM routine_exercises',
    jsonCols: ['sets_json'],
    columns: [
      'id', 'routine_day_id', 'exercise_id', 'sort_order', 'sets_json',
      'notes', 'custom_rest_sec', 'superset_group', 'deleted_at',
    ],
    defaults: { sort_order: 0 },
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
    defaults: {
      is_active: 0,
      source: 'engine',
      goal: 'build_muscle',
      experience_level: 'beginner',
      equipment_access: 'full_gym',
      days_per_week: 4,
      total_weeks: 8,
      version: 1,
    },
  },
  {
    table: 'program_phases',
    localSelect: 'SELECT * FROM program_phases',
    columns: [
      'id', 'program_id', 'routine_id', 'phase_name', 'phase_order',
      'duration_weeks', 'target_rir', 'volume_multiplier', 'rep_range_hint', 'deleted_at',
    ],
    defaults: { phase_order: 0, duration_weeks: 4, volume_multiplier: 1 },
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
    defaults: {
      duration_seconds: 0,
      total_sets: 0,
      completed_sets: 0,
      total_volume_grams: 0,
      version: 1,
    },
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
    defaults: {
      tracking_type: 'weight_reps',
      set_type: 'normal',
      set_order: 1,
      completed: 1,
      version: 1,
    },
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
    defaults: {
      serving_label: '100g',
      calories: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      source: 'custom',
      version: 1,
    },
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
    defaults: { meal_time_hhmm: '12:00', version: 1 },
  },
  {
    table: 'meal_items',
    localSelect: 'SELECT * FROM meal_items',
    columns: [
      'id', 'meal_id', 'food_id', 'name', 'serving_label', 'servings',
      'calories', 'protein_g', 'carbs_g', 'fat_g', 'created_at', 'deleted_at',
    ],
    defaults: { serving_label: '1 serving', servings: 1, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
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
    defaults: {
      template_key: 'custom',
      enabled: 0,
      schedule_type: 'daily_time',
      start_hour: 8,
      start_minute: 0,
      end_hour: 22,
      end_minute: 0,
      version: 1,
    },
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
    defaults: { amount_ml: 0, version: 1 },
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
    defaults: { weight_grams: 70000, height_cm: 175, body_fat_type: 'average', version: 1 },
  },
  {
    table: 'step_logs',
    localSelect: 'SELECT * FROM step_logs',
    columns: ['id', 'local_date', 'steps', 'source', 'created_at', 'deleted_at'],
    defaults: { steps: 0, source: 'manual' },
  },
  {
    table: 'heart_rate_logs',
    localSelect: 'SELECT * FROM heart_rate_logs',
    columns: [
      'id', 'local_date', 'bpm', 'context', 'notes', 'recorded_at_utc', 'deleted_at',
    ],
    defaults: { bpm: 70, context: 'resting' },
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
    defaults: {
      kind: 'tick',
      direction: 'build',
      repeat_goal: 'daily',
      target_value: 1,
      category: 'Discipline',
      icon: 'check',
      color: '#C8F135',
      reminder_enabled: 0,
      sort_order: 0,
      archived: 0,
      version: 1,
    },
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
    defaults: { value: 1, version: 1 },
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

function buildUpsertSql(spec: TableSyncSpec): string {
  const cols = spec.columns.join(', ');
  const placeholders = spec.columns.map(() => '?').join(', ');
  const updates = spec.columns
    .filter((c) => c !== 'id')
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');
  // Use ON CONFLICT(id) DO UPDATE instead of INSERT OR REPLACE so PRAGMA foreign_keys = ON
  // never fails when updating existing parent rows (exercises, routines, meals, habits, etc.)
  return `INSERT INTO ${spec.table} (${cols}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${updates}`;
}

async function runSyncInternal(): Promise<SyncResult> {
  const sb = getSupabaseClient();
  const rawMeta = await loadCloudMeta();
  if (!sb) {
    return {
      ok: false,
      pushed: 0,
      pulled: 0,
      error: 'Cloud sync is not configured (missing Supabase env keys).',
    };
  }

  const { data: userData, error: userErr } = await sb.auth.getUser();
  const user = userData?.user;
  if (userErr || !user) {
    return { ok: false, pushed: 0, pulled: 0, error: 'Not signed in.' };
  }

  // If user switched to a different Google account, reset sync cursors for a clean full union merge
  const accountChanged = Boolean(rawMeta.lastUserId && rawMeta.lastUserId !== user.id);
  const meta: CloudSyncMeta = accountChanged
    ? {
        lastSyncUtc: null,
        lastError: null,
        autoSync: rawMeta.autoSync,
        lastUserId: user.id,
        settingsUpdatedAt: null,
      }
    : rawMeta;

  let pushed = 0;
  let pulled = 0;
  let updatedProfile: UserProfile | null = null;
  let updatedTheme = false;

  try {
    const db = await getDatabase();
    const nowIso = new Date().toISOString();

    // 1. Sync user_settings (handles web-first login, fresh install restore, & bidirectional edits)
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

    const { data: remoteSettings, error: rsErr } = await sb
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    if (rsErr) throw new Error(`user_settings: ${rsErr.message}`);

    const localSettingsMs = toTimestamp(meta.settingsUpdatedAt);
    const remoteSettingsMs = remoteSettings ? toTimestamp(remoteSettings.updated_at) : 0;

    // Pull cloud settings when:
    //  - phone has no profile yet (fresh install restoring from web-first account), OR
    //  - remote settings exist and were edited more recently than local settings.
    // Push local settings when:
    //  - cloud has no settings row yet (new/empty web login — web never fabricates one), OR
    //  - local settings were edited more recently than remote.
    const shouldPullSettings =
      Boolean(remoteSettings) &&
      (!localProfile || remoteSettingsMs > localSettingsMs);

    if (shouldPullSettings && remoteSettings) {
      if (remoteSettings.profile_json) {
        updatedProfile = remoteSettings.profile_json as UserProfile;
        await saveProfile(updatedProfile, { fromCloud: true });
      }
      if (remoteSettings.theme_json) {
        await AsyncStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(remoteSettings.theme_json));
        updatedTheme = true;
      }
      if (remoteSettings.tracking_settings_json) {
        await saveTrackingSettings(remoteSettings.tracking_settings_json as TrackingSettings, {
          fromCloud: true,
        });
      }
      if (remoteSettings.workout_settings_json) {
        await saveWorkoutSettings(remoteSettings.workout_settings_json as WorkoutSettings, {
          fromCloud: true,
        });
      }
      pulled += 1;
    } else if (localProfile) {
      const { error: upSetErr } = await sb.from('user_settings').upsert(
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
      if (upSetErr) throw new Error(`user_settings push: ${upSetErr.message}`);
      pushed += 1;
    }

    // 2. Union-merge all 18 SQLite v11 tables with last-write-wins & tombstone propagation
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
            shouldPush = lm > rm || (lm === rm && lv > rv) || (Boolean(lr.deleted_at) && !rr.deleted_at && lm >= rm);
          } else if (spec.hasVersion) {
            shouldPush =
              Number(lr.version ?? 1) > Number(rr.version ?? 1) ||
              (Boolean(lr.deleted_at) && !rr.deleted_at);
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
            } else if (col === 'created_at' || col === 'updated_at') {
              payload[col] = (lr[col] as string | null) ?? nowIso;
            } else {
              const defVal = spec.defaults && col in spec.defaults ? spec.defaults[col] : null;
              payload[col] = lr[col] ?? defVal;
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
            shouldPull = rm > lm || (rm === lm && rv > lv) || (Boolean(rr.deleted_at) && !lr.deleted_at && rm >= lm);
          } else if (spec.hasVersion) {
            shouldPull =
              Number(rr.version ?? 1) > Number(lr.version ?? 1) ||
              (Boolean(rr.deleted_at) && !lr.deleted_at);
          } else {
            shouldPull = Boolean(rr.deleted_at) && !lr.deleted_at;
          }
        }
        if (shouldPull) toPull.push(rr);
      }

      if (toPull.length > 0) {
        const sql = buildUpsertSql(spec);
        await db.withTransactionAsync(async () => {
          for (const rr of toPull) {
            const vals = spec.columns.map((col) => {
              if (col === 'sync_status') return 'synced';
              if (spec.jsonCols?.includes(col)) {
                const v = rr[col];
                return typeof v === 'string'
                  ? v
                  : JSON.stringify(v ?? (col.includes('schedule') ? {} : []));
              }
              if (col === 'created_at' || col === 'updated_at') {
                return (rr[col] as string | null) ?? nowIso;
              }
              const defVal = spec.defaults && col in spec.defaults ? spec.defaults[col] : null;
              return (rr[col] as string | number | null) ?? defVal;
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
    await saveCloudMeta({
      lastSyncUtc: doneIso,
      lastError: null,
      autoSync: meta.autoSync,
      lastUserId: user.id,
      settingsUpdatedAt:
        shouldPullSettings && remoteSettings?.updated_at
          ? String(remoteSettings.updated_at)
          : localProfile
            ? nowIso
            : meta.settingsUpdatedAt,
    });
    return { ok: true, pushed, pulled, lastSyncUtc: doneIso, updatedProfile, updatedTheme };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await saveCloudMeta({
      lastSyncUtc: meta.lastSyncUtc,
      lastError: msg,
      autoSync: meta.autoSync,
      lastUserId: user.id,
      settingsUpdatedAt: meta.settingsUpdatedAt,
    });
    return { ok: false, pushed, pulled, error: msg };
  }
}

/**
 * Single-flight bidirectional sync between local SQLite v11 and Supabase PostgreSQL.
 * Safe to call from foreground listeners, debounced mutation hooks, and Sync Now.
 */
export async function syncAllWithCloud(): Promise<SyncResult> {
  if (activeSyncPromise) {
    syncQueued = true;
    return activeSyncPromise;
  }
  activeSyncPromise = (async () => {
    try {
      const first = await runSyncInternal();
      if (syncQueued) {
        syncQueued = false;
        return await runSyncInternal();
      }
      return first;
    } finally {
      activeSyncPromise = null;
      syncQueued = false;
    }
  })();
  return activeSyncPromise;
}

/**
 * Debounced background sync fired after local mutations so edits on Android appear
 * on the website within seconds without blocking UI interactions.
 */
export function scheduleCloudSync(
  onSynced?: (res: SyncResult) => void,
  delayMs = 2000,
): void {
  if (!isCloudConfigured()) return;
  if (scheduledTimer) clearTimeout(scheduledTimer);
  scheduledTimer = setTimeout(() => {
    scheduledTimer = null;
    void (async () => {
      try {
        const st = await getCloudSyncStatus();
        if (!st.configured || !st.user || !st.meta.autoSync) return;
        const res = await syncAllWithCloud();
        if (res.ok && (res.pulled > 0 || res.updatedProfile || res.updatedTheme)) {
          onSynced?.(res);
        }
      } catch {
        // Silent when offline
      }
    })();
  }, delayMs);
}
