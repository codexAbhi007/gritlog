'use client';

import type { User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  fetchCloudWorkspace,
  pushCloudWorkspaceSettings,
  pushFullWorkspaceToCloud,
  updateCloudRow,
  updateCloudRowsByField,
  upsertCloudRows,
} from '@/lib/cloudSync';
import {
  ACCENT_SWATCHES,
  DEFAULT_TRACKING_SETTINGS,
  DEFAULT_WORKOUT_SETTINGS,
  getLocalDateString,
  makeId,
} from '@/lib/constants';
import { createDemoWorkspace, createStaticEmptyWorkspace } from '@/lib/demoData';
import { createBrowserSupabase, isWebCloudConfigured } from '@/lib/supabase/client';
import type {
  BodyMetricsRow,
  ExerciseLogRow,
  ExerciseRecord,
  FoodRow,
  HabitLogRow,
  HabitRow,
  HeartRateContext,
  MealItemRow,
  MealRow,
  ProgramPhaseRow,
  ProgramRow,
  ReminderRow,
  RoutineDayRow,
  RoutineExerciseRow,
  RoutineRow,
  ThemeSettings,
  TrackingSettings,
  UserProfile,
  WorkoutSessionRow,
  WorkoutSettings,
  WorkspaceSnapshot,
} from '@/lib/types';

const DEMO_STORAGE_KEY = 'gritlog_web_demo_workspace_v11';

interface WorkspaceContextValue {
  mode: 'loading' | 'cloud' | 'demo' | 'guest';
  cloudConfigured: boolean;
  user: User | null;
  syncing: boolean;
  syncError: string | null;
  hasCloudSettings: boolean;
  lastSyncedAt: string | null;
  toast: string | null;
  workspace: WorkspaceSnapshot;
  seedExercises: ExerciseRecord[];
  allExercises: ExerciseRecord[];
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  enterDemoMode: () => void;
  refreshCloud: () => Promise<void>;
  showToast: (msg: string) => void;

  // Settings & Profile
  updateProfile: (next: UserProfile) => void;
  updateTheme: (next: ThemeSettings) => void;
  updateTrackingSettings: (next: TrackingSettings) => void;
  updateWorkoutSettings: (next: WorkoutSettings) => void;
  replaceWorkspace: (next: WorkspaceSnapshot) => void;

  // Daily logs
  adjustWater: (deltaMl: number, date?: string) => void;
  adjustSteps: (deltaSteps: number, date?: string) => void;
  addHeartRate: (bpm: number, context: HeartRateContext) => void;
  addBodyMetrics: (row: Omit<BodyMetricsRow, 'id' | 'version' | 'deletedAt'>) => void;

  // Workouts (Past / Manual logging — NO live workout launch on desktop)
  saveWorkoutSession: (
    session: WorkoutSessionRow,
    logs: ExerciseLogRow[],
  ) => void;
  deleteWorkoutSession: (sessionId: string) => void;

  // Exercises
  saveCustomExercise: (ex: ExerciseRecord) => void;
  deleteCustomExercise: (id: string) => void;

  // Routines & Programs
  saveRoutineBundle: (
    routine: RoutineRow,
    days: RoutineDayRow[],
    exercises: RoutineExerciseRow[],
  ) => void;
  setActiveRoutine: (id: string) => void;
  deleteRoutine: (id: string) => void;
  saveProgramBundle: (program: ProgramRow, phases: ProgramPhaseRow[]) => void;
  setActiveProgram: (id: string) => void;
  deleteProgram: (id: string) => void;

  // Nutrition / Fuel
  saveCustomFood: (food: FoodRow) => void;
  deleteCustomFood: (id: string) => void;
  saveMeal: (meal: MealRow) => void;
  deleteMeal: (id: string) => void;
  addMealItem: (item: MealItemRow) => void;
  deleteMealItem: (id: string) => void;

  // Habits
  saveHabit: (habit: HabitRow) => void;
  deleteHabit: (id: string) => void;
  toggleHabitDay: (habitId: string, date?: string) => void;
  setHabitDayValue: (habitId: string, value: number, date?: string) => void;

  // Reminders (updates cloud → Android phone fires actual OS notifications)
  saveReminder: (rem: ReminderRow) => void;
  deleteReminder: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function normalizeSeedExercise(raw: Record<string, unknown>): ExerciseRecord {
  return {
    id: String(raw.id),
    name: String(raw.name),
    muscleGroup: String(raw.muscleGroup ?? 'other'),
    primaryMuscles: Array.isArray(raw.primaryMuscles) ? (raw.primaryMuscles as string[]) : [],
    secondaryMuscles: Array.isArray(raw.secondaryMuscles) ? (raw.secondaryMuscles as string[]) : [],
    equipment: (raw.equipment as string | null) ?? null,
    level: (raw.level as string | null) ?? null,
    force: (raw.force as string | null) ?? null,
    mechanic: (raw.mechanic as string | null) ?? null,
    category: (raw.category as string | null) ?? null,
    trackingType: (raw.trackingType as ExerciseRecord['trackingType']) ?? 'weight_reps',
    isPinLoaded: Boolean(raw.isPinLoaded),
    machineBrand: null,
    defaultLoadMode: 'weight',
    images: Array.isArray(raw.images) ? (raw.images as string[]) : [],
    instructions: Array.isArray(raw.instructions) ? (raw.instructions as string[]) : [],
    formNotes: null,
    source: 'seed',
    version: 1,
    createdAt: '',
    updatedAt: '',
    deletedAt: null,
  };
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const cloudConfigured = isWebCloudConfigured();
  const [mode, setMode] = useState<'loading' | 'cloud' | 'demo' | 'guest'>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hasCloudSettings, setHasCloudSettings] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot>(createStaticEmptyWorkspace);
  const [seedExercises, setSeedExercises] = useState<ExerciseRecord[]>([]);

  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const userRef = useRef(user);
  userRef.current = user;
  const refreshInFlightRef = useRef(false);
  const lastRefreshMsRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  // Load 897 bundled exercises once from /data/exercises.seed.json
  useEffect(() => {
    let active = true;
    fetch('/data/exercises.seed.json')
      .then((r) => r.json())
      .then((arr: Record<string, unknown>[]) => {
        if (!active || !Array.isArray(arr)) return;
        setSeedExercises(arr.map(normalizeSeedExercise));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Apply theme CSS variables dynamically to <html>
  useEffect(() => {
    const swatch =
      ACCENT_SWATCHES.find((s) => s.id === workspace.theme.accentId) ?? ACCENT_SWATCHES[0];
    const root = document.documentElement;
    root.style.setProperty('--accent-volt', swatch.accent);
    root.style.setProperty('--accent-volt-lip', swatch.lip);
    root.style.setProperty('--accent-volt-ink', swatch.ink);
    root.style.setProperty('--accent-volt-soft', swatch.soft);
    if (workspace.theme.appearance === 'light') {
      root.setAttribute('data-theme', 'light');
    } else if (workspace.theme.appearance === 'system') {
      const prefersLight = window.matchMedia?.('(prefers-color-scheme: light)').matches;
      root.setAttribute('data-theme', prefersLight ? 'light' : 'dark');
    } else {
      root.setAttribute('data-theme', 'dark');
    }
  }, [workspace.theme]);

  const persistLocalDemo = useCallback((next: WorkspaceSnapshot) => {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota issues
    }
  }, []);

  const hydrateDemo = useCallback(() => {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceSnapshot;
        setWorkspace({
          ...createDemoWorkspace(),
          ...parsed,
          trackingSettings: { ...DEFAULT_TRACKING_SETTINGS, ...parsed.trackingSettings },
          workoutSettings: { ...DEFAULT_WORKOUT_SETTINGS, ...parsed.workoutSettings },
        });
      } else {
        setWorkspace(createDemoWorkspace());
      }
    } catch {
      setWorkspace(createDemoWorkspace());
    }
    setMode('demo');
  }, []);

  const refreshCloud = useCallback(async () => {
    const sb = createBrowserSupabase();
    if (!sb || refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setSyncing(true);
    try {
      const { data, error: authErr } = await sb.auth.getUser();
      if (authErr || !data.user) {
        setUser(null);
        userRef.current = null;
        setSyncError(null);
        setMode('guest');
        modeRef.current = 'guest';
        return;
      }
      setUser(data.user);
      userRef.current = data.user;
      const md = (data.user.user_metadata ?? {}) as Record<string, unknown>;
      const res = await fetchCloudWorkspace(sb, data.user.id, {
        name: (md.full_name as string | undefined) ?? (md.name as string | undefined) ?? null,
        email: data.user.email ?? null,
      });
      workspaceRef.current = res.snapshot;
      setWorkspace(res.snapshot);
      setHasCloudSettings(res.hasRemoteSettings);
      setSyncError(null);
      setLastSyncedAt(new Date().toISOString());
      lastRefreshMsRef.current = Date.now();
      setMode('cloud');
      modeRef.current = 'cloud';
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSyncError(msg);
      showToast(`Sync failed: ${msg}`);
    } finally {
      refreshInFlightRef.current = false;
      setSyncing(false);
    }
  }, [showToast]);

  // Surface any OAuth callback error returned via ?auth_error=
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const err = sp.get('auth_error');
    if (err) {
      showToast(`Google sign-in error: ${err}`);
      sp.delete('auth_error');
      const nextSearch = sp.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`);
    }
  }, [showToast]);

  // Boot auth session + throttled focus/visibility auto-refresh in cloud mode
  useEffect(() => {
    const sb = createBrowserSupabase();
    if (!sb) {
      hydrateDemo();
      return;
    }
    void sb.auth.getUser().then(({ data }) => {
      if (data.user) {
        void refreshCloud();
      } else {
        hydrateDemo();
        setMode('guest');
        modeRef.current = 'guest';
      }
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        userRef.current = null;
        setSyncError(null);
        setMode('guest');
        modeRef.current = 'guest';
      } else if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        if (event === 'SIGNED_IN' || modeRef.current !== 'cloud') {
          void refreshCloud();
        }
      }
    });
    const maybePullOnFocus = () => {
      if (document.visibilityState === 'hidden') return;
      if (modeRef.current !== 'cloud' || !userRef.current) return;
      if (Date.now() - lastRefreshMsRef.current < 10 * 1000) return;
      void refreshCloud();
    };
    window.addEventListener('focus', maybePullOnFocus);
    document.addEventListener('visibilitychange', maybePullOnFocus);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener('focus', maybePullOnFocus);
      document.removeEventListener('visibilitychange', maybePullOnFocus);
    };
  }, [hydrateDemo, refreshCloud]);

  const signInWithGoogle = useCallback(async () => {
    const sb = createBrowserSupabase();
    if (!sb) {
      showToast('Add Supabase env keys to enable Google OAuth (using Demo Mode).');
      hydrateDemo();
      return;
    }
    await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/app`,
        queryParams: { access_type: 'offline', prompt: 'select_account' },
      },
    });
  }, [hydrateDemo, showToast]);

  const signOut = useCallback(async () => {
    const sb = createBrowserSupabase();
    if (sb) await sb.auth.signOut().catch(() => {});
    setUser(null);
    setLastSyncedAt(null);
    setMode('guest');
    showToast('Signed out.');
  }, [showToast]);

  const enterDemoMode = useCallback(() => {
    hydrateDemo();
    showToast('Demo Workspace active — changes stay in your browser.');
  }, [hydrateDemo, showToast]);

  // Helper to commit state synchronously & run Supabase write OUTSIDE React's state updater
  // (avoids React 19 Strict Mode double-writes and always surfaces errors via toast + syncError).
  const commit = useCallback(
    (
      updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot,
      cloudSyncFn?: (
        sb: NonNullable<ReturnType<typeof createBrowserSupabase>>,
        userId: string,
        email: string | null,
        next: WorkspaceSnapshot,
      ) => Promise<void>,
    ) => {
      const prev = workspaceRef.current;
      const next = updater(prev);
      workspaceRef.current = next;
      setWorkspace(next);

      const curMode = modeRef.current;
      const curUser = userRef.current;
      if (curMode !== 'cloud' || !curUser || !cloudConfigured) {
        persistLocalDemo(next);
        return;
      }
      if (!cloudSyncFn) return;
      const sb = createBrowserSupabase();
      if (!sb) return;

      setSyncing(true);
      void cloudSyncFn(sb, curUser.id, curUser.email ?? null, next)
        .then(() => {
          setSyncError(null);
          setLastSyncedAt(new Date().toISOString());
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          setSyncError(msg);
          showToast(`Sync failed: ${msg}`);
        })
        .finally(() => setSyncing(false));
    },
    [cloudConfigured, persistLocalDemo, showToast],
  );

  const allExercises = useMemo(() => {
    const customMap = new Map<string, ExerciseRecord>();
    for (const c of workspace.customExercises) {
      if (!c.deletedAt) customMap.set(c.id, c);
    }
    const merged: ExerciseRecord[] = [];
    for (const s of seedExercises) {
      merged.push(customMap.get(s.id) ?? s);
      customMap.delete(s.id);
    }
    for (const extra of customMap.values()) merged.unshift(extra);
    return merged;
  }, [seedExercises, workspace.customExercises]);

  const updateProfile = useCallback((next: UserProfile) => {
    commit(
      (p) => ({ ...p, profile: next }),
      async (sb, uid, email, w) => {
        await pushCloudWorkspaceSettings(sb, uid, email, w);
        setHasCloudSettings(true);
      },
    );
  }, [commit]);

  const updateTheme = useCallback((next: ThemeSettings) => {
    commit(
      (p) => ({ ...p, theme: next }),
      async (sb, uid, email, w) => {
        await pushCloudWorkspaceSettings(sb, uid, email, w);
        setHasCloudSettings(true);
      },
    );
  }, [commit]);

  const updateTrackingSettings = useCallback((next: TrackingSettings) => {
    commit(
      (p) => ({ ...p, trackingSettings: next }),
      async (sb, uid, email, w) => {
        await pushCloudWorkspaceSettings(sb, uid, email, w);
        setHasCloudSettings(true);
      },
    );
  }, [commit]);

  const updateWorkoutSettings = useCallback((next: WorkoutSettings) => {
    commit(
      (p) => ({ ...p, workoutSettings: next }),
      async (sb, uid, email, w) => {
        await pushCloudWorkspaceSettings(sb, uid, email, w);
        setHasCloudSettings(true);
      },
    );
  }, [commit]);

  const replaceWorkspace = useCallback((next: WorkspaceSnapshot) => {
    workspaceRef.current = next;
    setWorkspace(next);
    if (modeRef.current === 'cloud' && userRef.current && cloudConfigured) {
      const sb = createBrowserSupabase();
      const curUser = userRef.current;
      if (sb) {
        setSyncing(true);
        void pushFullWorkspaceToCloud(sb, curUser.id, curUser.email ?? null, next)
          .then(() => {
            setHasCloudSettings(true);
            setSyncError(null);
            setLastSyncedAt(new Date().toISOString());
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : String(err);
            setSyncError(msg);
            showToast(`Cloud import failed: ${msg}`);
          })
          .finally(() => setSyncing(false));
      }
      return;
    }
    persistLocalDemo(next);
  }, [cloudConfigured, persistLocalDemo, showToast]);

  const adjustWater = useCallback((deltaMl: number, date = getLocalDateString()) => {
    const id = makeId('hyd');
    const now = new Date().toISOString();
    commit(
      (p) => {
        const cur = p.hydrationLogs
          .filter((l) => !l.deletedAt && l.localDate === date)
          .reduce((a, b) => a + b.amountMl, 0);
        const clamped = deltaMl < 0 ? -Math.min(cur, Math.abs(Math.round(deltaMl))) : Math.round(deltaMl);
        if (clamped === 0) return p;
        return {
          ...p,
          hydrationLogs: [...p.hydrationLogs, { id, amountMl: clamped, loggedAtUtc: now, localDate: date, version: 1, deletedAt: null }],
        };
      },
      async (sb, uid, _e, w) => {
        const latest = w.hydrationLogs.find((l) => l.id === id);
        if (latest) {
          await upsertCloudRows(sb, 'hydration_logs', [{ user_id: uid, id: latest.id, amount_ml: latest.amountMl, logged_at_utc: latest.loggedAtUtc, local_date: latest.localDate, version: 1, sync_status: 'synced', deleted_at: null }]);
        }
      },
    );
  }, [commit]);

  const adjustSteps = useCallback((deltaSteps: number, date = getLocalDateString()) => {
    const id = makeId('stp');
    const now = new Date().toISOString();
    commit(
      (p) => {
        const cur = p.stepLogs
          .filter((l) => !l.deletedAt && l.localDate === date)
          .reduce((a, b) => a + b.steps, 0);
        const clamped = deltaSteps < 0 ? -Math.min(cur, Math.abs(Math.round(deltaSteps))) : Math.round(deltaSteps);
        if (clamped === 0) return p;
        return {
          ...p,
          stepLogs: [...p.stepLogs, { id, localDate: date, steps: clamped, source: 'web', createdAt: now, deletedAt: null }],
        };
      },
      async (sb, uid, _e, w) => {
        const latest = w.stepLogs.find((l) => l.id === id);
        if (latest) {
          await upsertCloudRows(sb, 'step_logs', [{ user_id: uid, id: latest.id, local_date: latest.localDate, steps: latest.steps, source: latest.source, created_at: latest.createdAt, deleted_at: null }]);
        }
      },
    );
  }, [commit]);

  const addHeartRate = useCallback((bpm: number, context: HeartRateContext) => {
    const id = makeId('hr');
    const now = new Date().toISOString();
    const date = getLocalDateString();
    commit(
      (p) => ({
        ...p,
        heartRateLogs: [{ id, localDate: date, bpm: Math.round(bpm), context, notes: null, recordedAtUtc: now, deletedAt: null }, ...p.heartRateLogs],
      }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'heart_rate_logs', [{ user_id: uid, id, local_date: date, bpm: Math.round(bpm), context, notes: null, recorded_at_utc: now, deleted_at: null }]);
      },
    );
  }, [commit]);

  const addBodyMetrics = useCallback((row: Omit<BodyMetricsRow, 'id' | 'version' | 'deletedAt'>) => {
    const entry: BodyMetricsRow = { ...row, id: makeId('bm'), version: 1, deletedAt: null };
    commit(
      (p) => ({
        ...p,
        bodyMetricsLogs: [entry, ...p.bodyMetricsLogs],
        profile: {
          ...p.profile,
          weightKg: Math.round((entry.weightGrams / 1000) * 10) / 10,
          heightCm: entry.heightCm,
          waistCm: entry.waistCm ?? p.profile.waistCm,
        },
      }),
      async (sb, uid, email, w) => {
        await upsertCloudRows(sb, 'body_metrics_logs', [{
          user_id: uid, id: entry.id, local_date: entry.localDate, recorded_at_utc: entry.recordedAtUtc,
          weight_grams: entry.weightGrams, height_cm: entry.heightCm, waist_cm: entry.waistCm,
          body_fat_pct: entry.bodyFatPct, body_fat_type: entry.bodyFatType,
          muscle_rate_pct: entry.muscleRatePct, body_water_pct: entry.bodyWaterPct,
          bone_mass_grams: entry.boneMassGrams, visceral_fat: entry.visceralFat,
          notes: entry.notes, version: 1, sync_status: 'synced', deleted_at: null,
        }]);
        await pushCloudWorkspaceSettings(sb, uid, email, w);
      },
    );
  }, [commit]);

  const saveWorkoutSession = useCallback((session: WorkoutSessionRow, logs: ExerciseLogRow[]) => {
    commit(
      (p) => ({
        ...p,
        workoutSessions: [session, ...p.workoutSessions.filter((s) => s.id !== session.id)],
        exerciseLogs: [...logs, ...p.exerciseLogs.filter((l) => l.sessionId !== session.id)],
      }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'workout_sessions', [{
          user_id: uid, id: session.id, routine_id: session.routineId, routine_day_id: session.routineDayId,
          title: session.title, started_at_utc: session.startedAtUtc, finished_at_utc: session.finishedAtUtc,
          duration_seconds: session.durationSeconds, local_date: session.localDate,
          total_sets: session.totalSets, completed_sets: session.completedSets,
          total_volume_grams: session.totalVolumeGrams, notes: session.notes,
          version: session.version, sync_status: 'synced', created_at: session.createdAt, updated_at: session.updatedAt, deleted_at: session.deletedAt,
        }]);
        await upsertCloudRows(sb, 'exercise_logs', logs.map((l) => ({
          user_id: uid, id: l.id, exercise_id: l.exerciseId, session_id: l.sessionId,
          tracking_type: l.trackingType, load_mode: l.loadMode, weight_grams: l.weightGrams,
          pin_number: l.pinNumber, display_unit: l.displayUnit, reps: l.reps,
          duration_seconds: l.durationSeconds, distance_meters: l.distanceMeters,
          rpe: l.rpe, notes: l.notes, set_type: l.setType, set_order: l.setOrder,
          completed: l.completed ? 1 : 0, performed_at_utc: l.performedAtUtc,
          local_date: l.localDate, version: l.version, sync_status: 'synced', deleted_at: l.deletedAt,
        })));
      },
    );
  }, [commit]);

  const deleteWorkoutSession = useCallback((sessionId: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        workoutSessions: p.workoutSessions.map((s) =>
          s.id === sessionId ? { ...s, deletedAt: now, updatedAt: now, version: s.version + 1 } : s,
        ),
        exerciseLogs: p.exerciseLogs.map((l) =>
          l.sessionId === sessionId ? { ...l, deletedAt: now, version: l.version + 1 } : l,
        ),
      }),
      async (sb, uid, _e, w) => {
        const s = w.workoutSessions.find((x) => x.id === sessionId);
        if (s) {
          await updateCloudRow(sb, 'workout_sessions', uid, sessionId, {
            version: s.version,
            sync_status: 'synced',
            updated_at: now,
            deleted_at: now,
          });
        }
        await updateCloudRowsByField(sb, 'exercise_logs', uid, 'session_id', sessionId, {
          sync_status: 'synced',
          deleted_at: now,
        });
      },
    );
  }, [commit]);

  const saveCustomExercise = useCallback((ex: ExerciseRecord) => {
    commit(
      (p) => ({
        ...p,
        customExercises: [ex, ...p.customExercises.filter((x) => x.id !== ex.id)],
      }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'exercises', [{
          user_id: uid, id: ex.id, name: ex.name, muscle_group: ex.muscleGroup,
          primary_muscles_json: ex.primaryMuscles, secondary_muscles_json: ex.secondaryMuscles,
          equipment: ex.equipment, level: ex.level, force: ex.force, mechanic: ex.mechanic,
          category: ex.category, tracking_type: ex.trackingType, is_pin_loaded: ex.isPinLoaded ? 1 : 0,
          machine_brand: ex.machineBrand, default_load_mode: ex.defaultLoadMode,
          images_json: ex.images, instructions_json: ex.instructions, form_notes: ex.formNotes,
          source: ex.source, version: ex.version, sync_status: 'synced',
          created_at: ex.createdAt, updated_at: ex.updatedAt, deleted_at: ex.deletedAt,
        }]);
      },
    );
  }, [commit]);

  const deleteCustomExercise = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        customExercises: p.customExercises.map((x) =>
          x.id === id ? { ...x, deletedAt: now, updatedAt: now, version: x.version + 1 } : x,
        ),
      }),
      async (sb, uid, _e, w) => {
        const ex = w.customExercises.find((x) => x.id === id);
        if (ex) {
          await updateCloudRow(sb, 'exercises', uid, id, {
            version: ex.version,
            sync_status: 'synced',
            updated_at: now,
            deleted_at: now,
          });
        }
      },
    );
  }, [commit]);

  const saveRoutineBundle = useCallback((routine: RoutineRow, days: RoutineDayRow[], exercises: RoutineExerciseRow[]) => {
    commit(
      (p) => ({
        ...p,
        routines: [routine, ...p.routines.filter((r) => r.id !== routine.id)],
        routineDays: [...days, ...p.routineDays.filter((d) => d.routineId !== routine.id)],
        routineExercises: [
          ...exercises,
          ...p.routineExercises.filter((re) => !days.some((d) => d.id === re.routineDayId)),
        ],
      }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'routines', [{
          user_id: uid, id: routine.id, name: routine.name, description: routine.description,
          is_active: routine.isActive ? 1 : 0, rest_enabled: routine.restEnabled ? 1 : 0,
          rest_between_sets_sec: routine.restBetweenSetsSec,
          rest_between_exercises_sec: routine.restBetweenExercisesSec,
          weekly_schedule_json: routine.weeklySchedule, source: routine.source,
          version: routine.version, sync_status: 'synced',
          created_at: routine.createdAt, updated_at: routine.updatedAt, deleted_at: routine.deletedAt,
        }]);
        await upsertCloudRows(sb, 'routine_days', days.map((d) => ({
          user_id: uid, id: d.id, routine_id: d.routineId, title: d.title,
          focus_areas: d.focusAreas, sort_order: d.sortOrder, deleted_at: d.deletedAt,
        })));
        await upsertCloudRows(sb, 'routine_exercises', exercises.map((re) => ({
          user_id: uid, id: re.id, routine_day_id: re.routineDayId, exercise_id: re.exerciseId,
          sort_order: re.sortOrder, sets_json: re.sets, notes: re.notes,
          custom_rest_sec: re.customRestSec, superset_group: re.supersetGroup, deleted_at: re.deletedAt,
        })));
      },
    );
  }, [commit]);

  const setActiveRoutine = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        routines: p.routines.map((r) => ({ ...r, isActive: r.id === id, updatedAt: now, version: r.version + 1 })),
      }),
      async (sb, uid, _e, w) => {
        await Promise.all(
          w.routines.map((r) =>
            updateCloudRow(sb, 'routines', uid, r.id, {
              is_active: r.isActive ? 1 : 0,
              version: r.version,
              sync_status: 'synced',
              updated_at: r.updatedAt,
            }),
          ),
        );
      },
    );
  }, [commit]);

  const deleteRoutine = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        routines: p.routines.map((r) => (r.id === id ? { ...r, isActive: false, deletedAt: now, updatedAt: now, version: r.version + 1 } : r)),
      }),
      async (sb, uid, _e, w) => {
        const r = w.routines.find((x) => x.id === id);
        if (r) {
          await updateCloudRow(sb, 'routines', uid, id, {
            is_active: 0,
            version: r.version,
            sync_status: 'synced',
            updated_at: now,
            deleted_at: now,
          });
        }
      },
    );
  }, [commit]);

  const saveProgramBundle = useCallback((program: ProgramRow, phases: ProgramPhaseRow[]) => {
    commit(
      (p) => ({
        ...p,
        programs: [program, ...p.programs.filter((x) => x.id !== program.id)],
        programPhases: [...phases, ...p.programPhases.filter((ph) => ph.programId !== program.id)],
      }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'programs', [{
          user_id: uid, id: program.id, name: program.name, description: program.description,
          is_active: program.isActive ? 1 : 0, source: program.source, goal: program.goal,
          experience_level: program.experienceLevel, equipment_access: program.equipmentAccess,
          days_per_week: program.daysPerWeek, start_local_date: program.startLocalDate,
          total_weeks: program.totalWeeks, version: program.version, sync_status: 'synced',
          created_at: program.createdAt, updated_at: program.updatedAt, deleted_at: program.deletedAt,
        }]);
        await upsertCloudRows(sb, 'program_phases', phases.map((ph) => ({
          user_id: uid, id: ph.id, program_id: ph.programId, routine_id: ph.routineId,
          phase_name: ph.phaseName, phase_order: ph.phaseOrder, duration_weeks: ph.durationWeeks,
          target_rir: ph.targetRir, volume_multiplier: ph.volumeMultiplier, rep_range_hint: ph.repRangeHint, deleted_at: ph.deletedAt,
        })));
      },
    );
  }, [commit]);

  const setActiveProgram = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        programs: p.programs.map((x) => ({ ...x, isActive: x.id === id, updatedAt: now, version: x.version + 1 })),
      }),
      async (sb, uid, _e, w) => {
        await Promise.all(
          w.programs.map((x) =>
            updateCloudRow(sb, 'programs', uid, x.id, {
              is_active: x.isActive ? 1 : 0,
              version: x.version,
              sync_status: 'synced',
              updated_at: x.updatedAt,
            }),
          ),
        );
      },
    );
  }, [commit]);

  const deleteProgram = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        programs: p.programs.map((x) => (x.id === id ? { ...x, isActive: false, deletedAt: now, updatedAt: now, version: x.version + 1 } : x)),
      }),
      async (sb, uid, _e, w) => {
        const pr = w.programs.find((x) => x.id === id);
        if (pr) {
          await updateCloudRow(sb, 'programs', uid, id, {
            is_active: 0,
            version: pr.version,
            sync_status: 'synced',
            updated_at: now,
            deleted_at: now,
          });
        }
      },
    );
  }, [commit]);

  const saveCustomFood = useCallback((food: FoodRow) => {
    commit(
      (p) => ({ ...p, customFoods: [food, ...p.customFoods.filter((f) => f.id !== food.id)] }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'foods', [{
          user_id: uid, id: food.id, name: food.name, serving_label: food.servingLabel,
          calories: food.calories, protein_g: food.proteinG, carbs_g: food.carbsG, fat_g: food.fatG,
          source: 'custom', version: food.version, sync_status: 'synced',
          created_at: food.createdAt, updated_at: food.updatedAt, deleted_at: food.deletedAt,
        }]);
      },
    );
  }, [commit]);

  const deleteCustomFood = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        customFoods: p.customFoods.map((f) => (f.id === id ? { ...f, deletedAt: now, updatedAt: now, version: f.version + 1 } : f)),
      }),
      async (sb, uid, _e, w) => {
        const f = w.customFoods.find((x) => x.id === id);
        if (f) {
          await updateCloudRow(sb, 'foods', uid, id, {
            version: f.version,
            sync_status: 'synced',
            updated_at: now,
            deleted_at: now,
          });
        }
      },
    );
  }, [commit]);

  const saveMeal = useCallback((meal: MealRow) => {
    commit(
      (p) => ({ ...p, meals: [...p.meals.filter((m) => m.id !== meal.id), meal] }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'meals', [{
          user_id: uid, id: meal.id, local_date: meal.localDate, name: meal.name, tag: meal.tag,
          meal_time_hhmm: meal.mealTimeHhmm, notes: meal.notes, version: meal.version,
          sync_status: 'synced', created_at: meal.createdAt, updated_at: meal.updatedAt, deleted_at: meal.deletedAt,
        }]);
      },
    );
  }, [commit]);

  const deleteMeal = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        meals: p.meals.map((m) => (m.id === id ? { ...m, deletedAt: now, updatedAt: now, version: m.version + 1 } : m)),
      }),
      async (sb, uid, _e, w) => {
        const m = w.meals.find((x) => x.id === id);
        if (m) {
          await updateCloudRow(sb, 'meals', uid, id, {
            version: m.version,
            sync_status: 'synced',
            updated_at: now,
            deleted_at: now,
          });
        }
      },
    );
  }, [commit]);

  const addMealItem = useCallback((item: MealItemRow) => {
    commit(
      (p) => ({ ...p, mealItems: [...p.mealItems, item] }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'meal_items', [{
          user_id: uid, id: item.id, meal_id: item.mealId, food_id: item.foodId,
          name: item.name, serving_label: item.servingLabel, servings: item.servings,
          calories: item.calories, protein_g: item.proteinG, carbs_g: item.carbsG, fat_g: item.fatG,
          created_at: item.createdAt, deleted_at: null,
        }]);
      },
    );
  }, [commit]);

  const deleteMealItem = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({ ...p, mealItems: p.mealItems.map((mi) => (mi.id === id ? { ...mi, deletedAt: now } : mi)) }),
      async (sb, uid) => {
        await updateCloudRow(sb, 'meal_items', uid, id, { deleted_at: now });
      },
    );
  }, [commit]);

  const saveHabit = useCallback((habit: HabitRow) => {
    commit(
      (p) => ({ ...p, habits: [...p.habits.filter((h) => h.id !== habit.id), habit] }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'habits', [{
          user_id: uid, id: habit.id, name: habit.name, kind: habit.kind, direction: habit.direction,
          repeat_goal: habit.repeatGoal, target_value: habit.targetValue, unit: habit.unit,
          category: habit.category, icon: habit.icon, color: habit.color,
          reminder_enabled: habit.reminderEnabled ? 1 : 0, reminder_times_json: habit.reminderTimes,
          sort_order: habit.sortOrder, archived: habit.archived ? 1 : 0,
          version: habit.version, sync_status: 'synced',
          created_at: habit.createdAt, updated_at: habit.updatedAt, deleted_at: habit.deletedAt,
        }]);
      },
    );
  }, [commit]);

  const deleteHabit = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        habits: p.habits.map((h) => (h.id === id ? { ...h, reminderEnabled: false, deletedAt: now, updatedAt: now, version: h.version + 1 } : h)),
      }),
      async (sb, uid, _e, w) => {
        const h = w.habits.find((x) => x.id === id);
        if (h) {
          await updateCloudRow(sb, 'habits', uid, id, {
            reminder_enabled: 0,
            version: h.version,
            sync_status: 'synced',
            updated_at: now,
            deleted_at: now,
          });
        }
      },
    );
  }, [commit]);

  const toggleHabitDay = useCallback((habitId: string, date = getLocalDateString()) => {
    const now = new Date().toISOString();
    commit(
      (p) => {
        const existing = p.habitLogs.filter((l) => !l.deletedAt && l.habitId === habitId && l.localDate === date);
        if (existing.length > 0) {
          return {
            ...p,
            habitLogs: p.habitLogs.map((l) =>
              l.habitId === habitId && l.localDate === date && !l.deletedAt
                ? { ...l, deletedAt: now, version: l.version + 1 }
                : l,
            ),
          };
        }
        return {
          ...p,
          habitLogs: [...p.habitLogs, { id: makeId('hl'), habitId, localDate: date, value: 1, notes: null, loggedAtUtc: now, version: 1, deletedAt: null }],
        };
      },
      async (sb, uid, _e, w) => {
        const changed = w.habitLogs.filter((l) => l.habitId === habitId && l.localDate === date);
        await upsertCloudRows(sb, 'habit_logs', changed.map((l) => ({
          user_id: uid, id: l.id, habit_id: l.habitId, local_date: l.localDate,
          value: l.value, notes: l.notes, logged_at_utc: l.loggedAtUtc,
          version: l.version, sync_status: 'synced', deleted_at: l.deletedAt,
        })));
      },
    );
  }, [commit]);

  const setHabitDayValue = useCallback((habitId: string, value: number, date = getLocalDateString()) => {
    const now = new Date().toISOString();
    const safe = Math.max(0, Number(value.toFixed(2)));
    commit(
      (p) => {
        const tombstoned = p.habitLogs.map((l) =>
          l.habitId === habitId && l.localDate === date && !l.deletedAt
            ? { ...l, deletedAt: now, version: l.version + 1 }
            : l,
        );
        if (safe > 0) {
          tombstoned.push({ id: makeId('hl'), habitId, localDate: date, value: safe, notes: null, loggedAtUtc: now, version: 1, deletedAt: null });
        }
        return { ...p, habitLogs: tombstoned };
      },
      async (sb, uid, _e, w) => {
        const changed = w.habitLogs.filter((l) => l.habitId === habitId && l.localDate === date);
        await upsertCloudRows(sb, 'habit_logs', changed.map((l) => ({
          user_id: uid, id: l.id, habit_id: l.habitId, local_date: l.localDate,
          value: l.value, notes: l.notes, logged_at_utc: l.loggedAtUtc,
          version: l.version, sync_status: 'synced', deleted_at: l.deletedAt,
        })));
      },
    );
  }, [commit]);

  const saveReminder = useCallback((rem: ReminderRow) => {
    commit(
      (p) => ({ ...p, reminders: [...p.reminders.filter((r) => r.id !== rem.id), rem] }),
      async (sb, uid) => {
        await upsertCloudRows(sb, 'reminders', [{
          user_id: uid, id: rem.id, template_key: rem.templateKey, title: rem.title,
          body: rem.body, enabled: rem.enabled ? 1 : 0, schedule_type: rem.scheduleType,
          interval_minutes: rem.intervalMinutes, start_hour: rem.startHour,
          start_minute: rem.startMinute, end_hour: rem.endHour, end_minute: rem.endMinute,
          days_json: rem.days, target_value: rem.targetValue, version: rem.version,
          sync_status: 'synced', created_at: rem.createdAt, updated_at: rem.updatedAt, deleted_at: rem.deletedAt,
        }]);
      },
    );
  }, [commit]);

  const deleteReminder = useCallback((id: string) => {
    const now = new Date().toISOString();
    commit(
      (p) => ({
        ...p,
        reminders: p.reminders.map((r) => (r.id === id ? { ...r, enabled: false, deletedAt: now, updatedAt: now, version: r.version + 1 } : r)),
      }),
      async (sb, uid, _e, w) => {
        const r = w.reminders.find((x) => x.id === id);
        if (r) {
          await updateCloudRow(sb, 'reminders', uid, id, {
            enabled: 0,
            version: r.version,
            sync_status: 'synced',
            updated_at: now,
            deleted_at: now,
          });
        }
      },
    );
  }, [commit]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      mode,
      cloudConfigured,
      user,
      syncing,
      syncError,
      hasCloudSettings,
      lastSyncedAt,
      toast,
      workspace,
      seedExercises,
      allExercises,
      signInWithGoogle,
      signOut,
      enterDemoMode,
      refreshCloud,
      showToast,
      updateProfile,
      updateTheme,
      updateTrackingSettings,
      updateWorkoutSettings,
      replaceWorkspace,
      adjustWater,
      adjustSteps,
      addHeartRate,
      addBodyMetrics,
      saveWorkoutSession,
      deleteWorkoutSession,
      saveCustomExercise,
      deleteCustomExercise,
      saveRoutineBundle,
      setActiveRoutine,
      deleteRoutine,
      saveProgramBundle,
      setActiveProgram,
      deleteProgram,
      saveCustomFood,
      deleteCustomFood,
      saveMeal,
      deleteMeal,
      addMealItem,
      deleteMealItem,
      saveHabit,
      deleteHabit,
      toggleHabitDay,
      setHabitDayValue,
      saveReminder,
      deleteReminder,
    }),
    [
      mode, cloudConfigured, user, syncing, syncError, hasCloudSettings, lastSyncedAt, toast, workspace, seedExercises, allExercises,
      signInWithGoogle, signOut, enterDemoMode, refreshCloud, showToast,
      updateProfile, updateTheme, updateTrackingSettings, updateWorkoutSettings, replaceWorkspace,
      adjustWater, adjustSteps, addHeartRate, addBodyMetrics,
      saveWorkoutSession, deleteWorkoutSession, saveCustomExercise, deleteCustomExercise,
      saveRoutineBundle, setActiveRoutine, deleteRoutine, saveProgramBundle, setActiveProgram, deleteProgram,
      saveCustomFood, deleteCustomFood, saveMeal, deleteMeal, addMealItem, deleteMealItem,
      saveHabit, deleteHabit, toggleHabitDay, setHabitDayValue, saveReminder, deleteReminder,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
