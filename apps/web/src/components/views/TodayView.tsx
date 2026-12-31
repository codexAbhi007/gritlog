'use client';

import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Flame,
  Footprints,
  HeartPulse,
  Minus,
  Plus,
  Utensils,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { GritDialog } from '@/components/GritDialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import {
  computeHabitLogsMap,
  computeHabitStreak,
  computeWorkoutStreak,
  formatTimer,
  formatVolume,
  formatWater,
  getLocalDateString,
  isHabitDoneToday,
  mlToOz,
  ozToMl,
  setTypeMeta,
  withAlpha,
} from '@/lib/constants';
import type { AppSectionKey, WorkoutSessionRow } from '@/lib/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ROW_LABELS: Record<number, string> = { 1: 'Mon', 3: 'Wed', 5: 'Fri' };

export function TodayView({
  onNavigate,
  onOpenQuickLog,
}: {
  onNavigate: (s: AppSectionKey) => void;
  onOpenQuickLog: () => void;
}) {
  const {
    mode,
    hasCloudSettings,
    workspace,
    allExercises,
    adjustWater,
    adjustSteps,
    updateTrackingSettings,
    toggleHabitDay,
    setHabitDayValue,
    deleteWorkoutSession,
    showToast,
  } = useWorkspace();

  const { profile, trackingSettings } = workspace;
  const todayKey = getLocalDateString();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [detailSession, setDetailSession] = useState<WorkoutSessionRow | null>(null);
  const [dialMode, setDialMode] = useState<'water' | 'steps'>('water');

  const activeSessions = useMemo(
    () => workspace.workoutSessions.filter((s) => !s.deletedAt),
    [workspace.workoutSessions],
  );
  const activeLogs = useMemo(
    () => workspace.exerciseLogs.filter((l) => !l.deletedAt),
    [workspace.exerciseLogs],
  );
  const exNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of allExercises) m.set(e.id, e.name);
    return m;
  }, [allExercises]);

  // Heatmap aggregation
  const { heatmap, streakDays, thisWeekCount, rows, monthLabels } = useMemo(() => {
    const hmap: Record<string, { duration: number; sets: number; items: WorkoutSessionRow[] }> = {};
    const validDates = new Set<string>();
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const weekAgoKey = getLocalDateString(weekAgo);
    let wkCnt = 0;

    for (const s of activeSessions) {
      if (!hmap[s.localDate]) hmap[s.localDate] = { duration: 0, sets: 0, items: [] };
      hmap[s.localDate].duration += s.durationSeconds;
      hmap[s.localDate].sets += s.completedSets;
      hmap[s.localDate].items.push(s);
      if (s.completedSets >= 1 && s.durationSeconds >= 60) {
        validDates.add(s.localDate);
        if (s.localDate >= weekAgoKey) wkCnt += 1;
      }
    }

    const weeks = 14;
    const end = new Date(now);
    end.setDate(now.getDate() + (6 - now.getDay()));
    const start = new Date(end);
    start.setDate(end.getDate() - (weeks * 7 - 1));
    const gridRows: { dateStr: string; isFuture: boolean }[][] = Array.from({ length: 7 }, () => []);
    const mLabels: (string | null)[] = Array(weeks).fill(null);

    for (let w = 0; w < weeks; w++) {
      let monthInCol: number | null = null;
      for (let r = 0; r < 7; r++) {
        const d = new Date(start);
        d.setDate(start.getDate() + w * 7 + r);
        const key = getLocalDateString(d);
        if (d.getDate() === 1) monthInCol = d.getMonth();
        gridRows[r].push({ dateStr: key, isFuture: key > todayKey });
      }
      if (monthInCol !== null) mLabels[w] = MONTHS[monthInCol];
    }
    if (!mLabels[0] && !mLabels[1]) mLabels[0] = MONTHS[start.getMonth()];
    if (mLabels[weeks - 1]) mLabels[weeks - 1] = null;

    return {
      heatmap: hmap,
      streakDays: computeWorkoutStreak(validDates),
      thisWeekCount: wkCnt,
      rows: gridRows,
      monthLabels: mLabels,
    };
  }, [activeSessions, todayKey]);

  const rollingDays = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now);
      d.setDate(now.getDate() + (i - 6));
      const key = getLocalDateString(d);
      const mins = Math.round((heatmap[key]?.duration ?? 0) / 60);
      return { key, dayShort: WEEK_DAYS[d.getDay()], dateNum: d.getDate(), isToday: key === todayKey, mins };
    });
  }, [heatmap, todayKey]);

  const maxMins = Math.max(30, ...rollingDays.map((d) => d.mins));
  const last7Total = rollingDays.reduce((a, b) => a + b.mins, 0);

  // Active Program or Routine card (mirrors mobile's getTodayProgramOrRoutine() 1:1)
  const scheduled = useMemo(() => {
    const weekdayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
    const nowLocal = new Date();
    const weekdayKey = weekdayKeys[nowLocal.getDay()];

    const activeProgram = workspace.programs.find((p) => !p.deletedAt && p.isActive) ?? null;
    if (activeProgram) {
      const pPhases = workspace.programPhases
        .filter((ph) => !ph.deletedAt && ph.programId === activeProgram.id)
        .sort((a, b) => a.phaseOrder - b.phaseOrder);
      const totalWeeks = Math.max(
        1,
        activeProgram.totalWeeks || pPhases.reduce((acc, ph) => acc + ph.durationWeeks, 0),
      );
      const [sy, sm, sd] = (activeProgram.startLocalDate || todayKey).split('-').map(Number);
      const startUtc =
        Number.isFinite(sy) && Number.isFinite(sm) && Number.isFinite(sd)
          ? Date.UTC(sy, sm - 1, sd)
          : Date.UTC(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate());
      const todayUtc = Date.UTC(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate());
      const daysSince = Math.max(0, Math.floor((todayUtc - startUtc) / 86400000));
      const currentWeek = Math.min(totalWeeks, Math.floor(daysSince / 7) + 1);
      const progressPct = Math.min(100, Math.round(((daysSince + 1) / (totalWeeks * 7)) * 100));

      let cursor = 0;
      let phaseIndex = 0;
      let currentPhase = pPhases[0] ?? null;
      for (let i = 0; i < pPhases.length; i++) {
        const endWk = cursor + Math.max(1, pPhases[i].durationWeeks);
        if (currentWeek <= endWk || i === pPhases.length - 1) {
          phaseIndex = i;
          currentPhase = pPhases[i];
          break;
        }
        cursor = endWk;
      }

      const routine = currentPhase
        ? workspace.routines.find((r) => !r.deletedAt && r.id === currentPhase.routineId) ?? null
        : null;
      const dayId = routine?.weeklySchedule?.[weekdayKey] ?? null;
      const day = dayId
        ? workspace.routineDays.find((d) => !d.deletedAt && d.id === dayId) ?? null
        : null;
      const dayExercises = day
        ? workspace.routineExercises.filter((re) => !re.deletedAt && re.routineDayId === day.id)
        : [];
      const daySetCount = dayExercises.reduce((acc, re) => acc + re.sets.length, 0);

      return {
        programPos: {
          program: activeProgram,
          currentPhase,
          phaseIndex,
          currentWeek,
          totalWeeks,
          progressPct,
        },
        routine,
        day,
        dayExerciseCount: dayExercises.length,
        daySetCount,
      };
    }

    const activeRoutine = workspace.routines.find((r) => !r.deletedAt && r.isActive) ?? null;
    if (!activeRoutine) {
      return { programPos: null, routine: null, day: null, dayExerciseCount: 0, daySetCount: 0 };
    }
    const dayId = activeRoutine.weeklySchedule?.[weekdayKey] ?? null;
    const day = dayId
      ? workspace.routineDays.find((d) => !d.deletedAt && d.id === dayId) ?? null
      : null;
    const dayExercises = day
      ? workspace.routineExercises.filter((re) => !re.deletedAt && re.routineDayId === day.id)
      : [];
    const daySetCount = dayExercises.reduce((acc, re) => acc + re.sets.length, 0);
    return {
      programPos: null,
      routine: activeRoutine,
      day,
      dayExerciseCount: dayExercises.length,
      daySetCount,
    };
  }, [
    workspace.programs,
    workspace.programPhases,
    workspace.routines,
    workspace.routineDays,
    workspace.routineExercises,
    todayKey,
  ]);

  // Daily Water, Steps, HR, Macros & Habits
  const waterRem = workspace.reminders.find((r) => !r.deletedAt && r.templateKey === 'water');
  const waterEnabled = Boolean(waterRem?.enabled);
  const waterMl = useMemo(
    () =>
      Math.max(
        0,
        workspace.hydrationLogs
          .filter((l) => !l.deletedAt && l.localDate === todayKey)
          .reduce((a, b) => a + b.amountMl, 0),
      ),
    [workspace.hydrationLogs, todayKey],
  );
  const waterGoalMl = waterRem?.targetValue ?? profile.targets.hydrationMl;
  const stepsToday = useMemo(
    () =>
      Math.max(
        0,
        workspace.stepLogs
          .filter((l) => !l.deletedAt && l.localDate === todayKey)
          .reduce((a, b) => a + b.steps, 0),
      ),
    [workspace.stepLogs, todayKey],
  );
  const latestHr = useMemo(
    () => workspace.heartRateLogs.filter((h) => !h.deletedAt).sort((a, b) => b.recordedAtUtc.localeCompare(a.recordedAtUtc))[0] ?? null,
    [workspace.heartRateLogs],
  );
  const todayMacros = useMemo(() => {
    const todayMealIds = new Set(
      workspace.meals.filter((m) => !m.deletedAt && m.localDate === todayKey).map((m) => m.id),
    );
    return workspace.mealItems
      .filter((mi) => !mi.deletedAt && todayMealIds.has(mi.mealId))
      .reduce(
        (acc, it) => ({
          calories: acc.calories + it.calories,
          proteinG: acc.proteinG + it.proteinG,
          carbsG: acc.carbsG + it.carbsG,
          fatG: acc.fatG + it.fatG,
        }),
        { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
      );
  }, [workspace.meals, workspace.mealItems, todayKey]);

  const activeHabits = useMemo(
    () => workspace.habits.filter((h) => !h.deletedAt && !h.archived),
    [workspace.habits],
  );
  const habitLogsMap = useMemo(
    () => computeHabitLogsMap(workspace.habitLogs),
    [workspace.habitLogs],
  );
  const doneHabitsCount = activeHabits.filter((h) =>
    isHabitDoneToday(h, habitLogsMap[h.id]?.[todayKey] ?? 0),
  ).length;

  // Horseshoe Arc Dial computation
  const showDial = waterEnabled || trackingSettings.stepsEnabled;
  const currentDial =
    waterEnabled && trackingSettings.stepsEnabled
      ? dialMode
      : waterEnabled
        ? 'water'
        : 'steps';
  const dialPct =
    currentDial === 'water'
      ? Math.min(1, waterMl / Math.max(1, waterGoalMl))
      : Math.min(1, stepsToday / Math.max(1, trackingSettings.dailyStepGoal));
  const arcRadius = 46;
  const arcCirc = 2 * Math.PI * arcRadius;
  const arcLength = arcCirc * (220 / 360);
  const arcDashOffset = arcLength * (1 - dialPct);

  const bmi = profile.heightCm > 0 ? profile.weightKg / Math.pow(profile.heightCm / 100, 2) : 0;
  const inspectedKey = selectedDate ?? todayKey;
  const inspectedDay = heatmap[inspectedKey];

  const groupedDetail = useMemo(() => {
    if (!detailSession) return [];
    const logs = activeLogs.filter((l) => l.sessionId === detailSession.id).sort((a, b) => a.setOrder - b.setOrder);
    const map = new Map<string, typeof logs>();
    for (const l of logs) {
      const arr = map.get(l.exerciseId) ?? [];
      arr.push(l);
      map.set(l.exerciseId, arr);
    }
    return Array.from(map.entries()).map(([exId, sets]) => ({
      name: exNameMap.get(exId) ?? exId.replaceAll('_', ' '),
      sets,
    }));
  }, [detailSession, activeLogs, exNameMap]);

  return (
    <div className="flex flex-col gap-5">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            {profile.firstName || 'Athlete'}
          </h1>
          <p className="font-mono text-xs text-ink-muted">
            Web Companion · Read, log &amp; manage alerts (no live workout timer)
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenQuickLog}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-volt px-4 font-display text-xs font-bold text-volt-ink transition-transform active:scale-[0.97]"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          Quick Log
        </button>
      </div>

      {/* First-time Web Login Notice (when Android app hasn't synced yet) */}
      {mode === 'cloud' && !hasCloudSettings && activeSessions.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-volt/40 bg-volt-soft px-4 py-3">
          <p className="text-xs text-ink">
            <strong className="font-mono text-[11px] uppercase tracking-wider text-volt">
              Account Linked · Waiting for Phone Sync:
            </strong>{' '}
            Open gritlog on Android → Settings → Cloud Sync to mirror your history here, or start logging right now.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="rounded-lg bg-volt px-3 py-1.5 font-mono text-[11px] font-bold text-volt-ink"
          >
            Settings
          </button>
        </div>
      )}

      {/* 7-Day Circle Strip */}
      <div className="grid grid-cols-7 gap-2 rounded-2xl border border-line bg-surface p-3.5">
        {rollingDays.map((d) => {
          const trained = d.mins > 0;
          return (
            <div key={d.key} className="flex flex-col items-center gap-1.5">
              <span className={`font-mono text-[10px] ${d.isToday ? 'font-bold text-volt' : 'text-ink-muted'}`}>
                {d.dayShort}
              </span>
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full border font-mono text-xs font-bold tabular-nums ${
                  trained
                    ? 'border-volt bg-volt-soft text-volt'
                    : d.isToday
                      ? 'border-ink bg-elevated text-ink'
                      : 'border-line bg-elevated text-ink-secondary'
                }`}
              >
                {d.dateNum}
              </div>
              <span className={`h-1 w-1 rounded-full ${trained ? 'bg-volt' : 'bg-transparent'}`} />
            </div>
          );
        })}
      </div>

      {/* Main Responsive Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Active Training Card (NO Live Workout Launch on Desktop) */}
          <section className="rounded-2xl border border-line-strong bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="truncate font-mono text-[10px] font-bold tracking-wider text-volt uppercase">
                {scheduled.programPos
                  ? `${scheduled.programPos.program.name} · WK ${scheduled.programPos.currentWeek}/${scheduled.programPos.totalWeeks}`
                  : scheduled.routine
                    ? `${scheduled.routine.name} · ROUTINE`
                    : 'TRAINING PLAN'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate(scheduled.programPos ? 'programs' : 'routines')}
                aria-label={scheduled.programPos ? 'Open Programs' : 'Open Routines'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary hover:border-line-strong hover:text-ink"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {scheduled.programPos?.currentPhase && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-mono font-semibold text-ink-secondary">
                    Phase {scheduled.programPos.phaseIndex + 1}: {scheduled.programPos.currentPhase.phaseName}
                  </span>
                  <span className="shrink-0 font-mono text-ink-muted">
                    {scheduled.programPos.currentPhase.repRangeHint} · {scheduled.programPos.currentPhase.targetRir}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
                  <div
                    className="h-full rounded-full bg-volt"
                    style={{ width: `${Math.max(4, scheduled.programPos.progressPct)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-3">
              <h2 className="font-display text-2xl font-bold tracking-tight">
                {scheduled.day
                  ? scheduled.day.title
                  : scheduled.routine
                    ? 'Rest Day'
                    : 'No Active Split'}
              </h2>
              <p className="mt-0.5 text-sm text-ink-secondary">
                {scheduled.day
                  ? `${scheduled.dayExerciseCount} exercise${scheduled.dayExerciseCount === 1 ? '' : 's'} · ${scheduled.daySetCount} set${scheduled.daySetCount === 1 ? '' : 's'}${scheduled.day.focusAreas ? ` · ${scheduled.day.focusAreas}` : ''}`
                  : scheduled.routine
                    ? scheduled.routine.description || 'Recovery day on your current split.'
                    : 'Create a routine or log a past session from desktop.'}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('workouts')}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-volt px-4 font-display text-xs font-bold text-volt-ink"
              >
                <Plus className="h-4 w-4" />
                Log Past Workout
              </button>
              <button
                type="button"
                onClick={() => onNavigate(scheduled.programPos ? 'programs' : 'routines')}
                className="inline-flex min-h-10 items-center rounded-xl border border-line bg-elevated px-4 font-display text-xs font-semibold text-ink-secondary hover:border-line-strong hover:text-ink"
              >
                {scheduled.programPos ? 'View Program' : 'Manage Routines'}
              </button>
            </div>
          </section>

          {/* GitHub-Style Activity Grid */}
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Activity Grid</h2>
                <p className="text-xs text-ink-muted">
                  {Object.keys(heatmap).length} active day{Object.keys(heatmap).length === 1 ? '' : 's'} · last 14 wks
                </p>
              </div>
              <div className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-elevated px-2.5 py-1 font-mono text-xs font-bold text-volt tabular-nums">
                <Flame className="h-3.5 w-3.5" />
                {streakDays}
              </div>
            </div>

            {/* Month Labels */}
            <div className="flex items-center gap-1.5">
              <div className="w-7 shrink-0" />
              <div className="grid flex-1 grid-cols-14 gap-1">
                {monthLabels.map((lbl, idx) => (
                  <div key={idx} className="relative h-3.5 overflow-visible">
                    {lbl && (
                      <span className="absolute left-0 font-mono text-[9.5px] text-ink-muted">
                        {lbl}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 7 Rows (Sun..Sat) */}
            <div className="mt-1 flex flex-col gap-1">
              {rows.map((row, rIdx) => (
                <div key={rIdx} className="flex items-center gap-1.5">
                  <div className="w-7 shrink-0 font-mono text-[9.5px] text-ink-muted">
                    {ROW_LABELS[rIdx] ?? ''}
                  </div>
                  <div className="grid flex-1 grid-cols-14 gap-1">
                    {row.map((cell) => {
                      const dur = heatmap[cell.dateStr]?.duration ?? 0;
                      const mins = dur / 60;
                      const alpha = dur <= 0 ? 0 : mins < 30 ? 0.3 : mins < 60 ? 0.58 : mins < 90 ? 0.82 : 1;
                      const isSel = cell.dateStr === inspectedKey;
                      return (
                        <button
                          key={cell.dateStr}
                          type="button"
                          disabled={cell.isFuture}
                          aria-label={cell.dateStr}
                          onClick={() => {
                            if (selectedDate === cell.dateStr && tooltipOpen) {
                              setTooltipOpen(false);
                              setSelectedDate(null);
                            } else {
                              setSelectedDate(cell.dateStr);
                              setTooltipOpen(Boolean(heatmap[cell.dateStr]?.items.length));
                            }
                          }}
                          className={`aspect-square rounded-[4px] border transition-transform ${
                            cell.isFuture ? 'cursor-default opacity-25' : 'cursor-pointer hover:scale-105'
                          } ${isSel ? 'border-ink' : 'border-line'}`}
                          style={
                            alpha > 0
                              ? { backgroundColor: `color-mix(in srgb, var(--accent-volt) ${Math.round(alpha * 100)}%, transparent)` }
                              : { backgroundColor: 'var(--bg-elevated)' }
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Tooltip */}
            {tooltipOpen && inspectedDay && inspectedDay.items.length > 0 && (
              <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-volt/40 bg-elevated px-3.5 py-2.5">
                <div className="flex flex-1 flex-col gap-1.5">
                  {inspectedDay.items.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setDetailSession(s)}
                      className="flex items-center justify-between gap-2 text-left hover:opacity-85"
                    >
                      <div>
                        <p className="font-display text-sm font-bold text-volt">{s.title}</p>
                        <p className="font-mono text-[11px] text-ink-secondary tabular-nums">
                          {Math.round(s.durationSeconds / 60)}m · {s.completedSets} sets · {formatVolume(s.totalVolumeGrams, profile.unitSystem)}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-ink-muted" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTooltipOpen(false);
                    setSelectedDate(null);
                  }}
                  aria-label="Close tooltip"
                  className="p-1 text-ink-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-ink-muted">
              <span className="tabular-nums">{inspectedKey}</span>
              <div className="flex items-center gap-1">
                <span>Less</span>
                {[0, 0.3, 0.58, 0.82, 1].map((a, i) => (
                  <span
                    key={i}
                    className="h-2.5 w-2.5 rounded-[2px] border border-line"
                    style={
                      a > 0
                        ? { backgroundColor: `color-mix(in srgb, var(--accent-volt) ${Math.round(a * 100)}%, transparent)` }
                        : { backgroundColor: 'var(--bg-elevated)' }
                    }
                  />
                ))}
                <span>More</span>
              </div>
            </div>
          </section>

          {/* Last 7 Days Bar Chart */}
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-volt" />
                <h2 className="font-display text-base font-bold">Last 7 Days</h2>
              </div>
              <span className="font-mono text-xs font-bold text-volt tabular-nums">
                {last7Total} min
              </span>
            </div>
            <div className="grid h-24 grid-cols-7 items-end gap-2.5">
              {rollingDays.map((d) => (
                <div key={d.key} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <div className="flex w-full flex-1 items-end rounded-md bg-elevated p-0.5">
                    <div
                      className="w-full rounded-[4px] bg-volt transition-all"
                      style={{ height: `${d.mins > 0 ? Math.max(8, Math.round((d.mins / maxMins) * 100)) : 0}%` }}
                    />
                  </div>
                  <span className={`font-mono text-[10px] ${d.isToday ? 'font-bold text-volt' : 'text-ink-muted'}`}>
                    {d.dayShort.slice(0, 1)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* 3-Metric Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="rounded-2xl border border-line bg-surface p-3.5 text-left hover:border-line-strong"
            >
              <p className="font-mono text-[10px] font-bold text-volt">WORKOUTS</p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums">{activeSessions.length}</p>
              <p className="text-[11px] text-ink-secondary">{thisWeekCount} this wk</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="rounded-2xl border border-line bg-surface p-3.5 text-left hover:border-line-strong"
            >
              <p className="font-mono text-[10px] font-bold text-volt">WEIGHT</p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums">
                {profile.unitSystem === 'imperial'
                  ? `${(profile.weightKg * 2.20462).toFixed(1)}`
                  : `${profile.weightKg.toFixed(1)}`}
              </p>
              <p className="text-[11px] text-ink-secondary">
                {profile.unitSystem === 'imperial' ? 'lb' : 'kg'}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('utilities')}
              className="rounded-2xl border border-line bg-surface p-3.5 text-left hover:border-line-strong"
            >
              <p className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-volt">
                {trackingSettings.heartRateEnabled ? (
                  <>
                    <HeartPulse className="h-3 w-3" /> HR
                  </>
                ) : (
                  'BMI'
                )}
              </p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums">
                {trackingSettings.heartRateEnabled
                  ? latestHr ? latestHr.bpm : '—'
                  : bmi > 0 ? bmi.toFixed(1) : '—'}
              </p>
              <p className="text-[11px] text-ink-secondary">
                {trackingSettings.heartRateEnabled ? (latestHr ? 'bpm' : 'Log HR') : 'Index'}
              </p>
            </button>
          </div>

          {/* Single Concentric Horseshoe Arc Dial */}
          {showDial && (
            <section className="rounded-2xl border border-line bg-surface p-5">
              <div className="mb-2 flex items-center justify-between">
                {waterEnabled && trackingSettings.stepsEnabled ? (
                  <button
                    type="button"
                    aria-label="Previous gauge"
                    onClick={() => setDialMode((m) => (m === 'water' ? 'steps' : 'water'))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                ) : <span className="w-8" />}
                <span className="font-mono text-[10.5px] font-bold tracking-widest text-volt uppercase">
                  {currentDial === 'water' ? 'WATER' : 'STEPS'}
                </span>
                {waterEnabled && trackingSettings.stepsEnabled ? (
                  <button
                    type="button"
                    aria-label="Next gauge"
                    onClick={() => setDialMode((m) => (m === 'water' ? 'steps' : 'water'))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : <span className="w-8" />}
              </div>

              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  aria-label="Decrease"
                  onClick={() =>
                    currentDial === 'water'
                      ? adjustWater(-trackingSettings.waterStepMl)
                      : adjustSteps(-trackingSettings.stepIncrement)
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-line-strong bg-elevated text-ink hover:border-volt"
                >
                  <Minus className="h-5 w-5" />
                </button>

                <div className="relative flex h-28 w-28 items-center justify-center">
                  <svg viewBox="0 0 112 112" className="h-full w-full" aria-hidden="true">
                    <g transform="rotate(160 56 56)">
                      <circle
                        cx="56"
                        cy="56"
                        r={arcRadius}
                        fill="none"
                        stroke="var(--bg-elevated)"
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={`${arcLength} ${arcCirc}`}
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={arcRadius}
                        fill="none"
                        stroke="var(--accent-volt)"
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={`${arcLength} ${arcCirc}`}
                        strokeDashoffset={arcDashOffset}
                      />
                    </g>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    {currentDial === 'water' ? (
                      <Droplets className="h-5 w-5 text-volt" />
                    ) : (
                      <Footprints className="h-5 w-5 text-volt" />
                    )}
                    <span className="mt-1 font-mono text-[10px] font-bold text-ink-muted">
                      {Math.round(dialPct * 100)}%
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Increase"
                  onClick={() =>
                    currentDial === 'water'
                      ? adjustWater(trackingSettings.waterStepMl)
                      : adjustSteps(trackingSettings.stepIncrement)
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-volt text-volt-ink hover:opacity-90"
                >
                  <Plus className="h-5 w-5 stroke-[2.6]" />
                </button>
              </div>

              <div className="mt-2 flex flex-col items-center gap-2">
                <p className="font-display text-xl font-bold tabular-nums">
                  {currentDial === 'water'
                    ? formatWater(waterMl, trackingSettings.waterUnit)
                    : stepsToday.toLocaleString()}{' '}
                  <span className="font-mono text-xs font-normal text-ink-muted">
                    / {currentDial === 'water' ? formatWater(waterGoalMl, trackingSettings.waterUnit) : trackingSettings.dailyStepGoal.toLocaleString()}
                  </span>
                </p>
                <div className="flex items-center gap-1.5 rounded-full border border-line bg-elevated px-3 py-1">
                  <input
                    type="number"
                    aria-label={currentDial === 'water' ? 'Water step amount' : 'Step increment'}
                    value={
                      currentDial === 'water'
                        ? trackingSettings.waterUnit === 'oz'
                          ? mlToOz(trackingSettings.waterStepMl)
                          : trackingSettings.waterStepMl
                        : trackingSettings.stepIncrement
                    }
                    onChange={(e) => {
                      const v = Math.max(10, parseInt(e.target.value, 10) || 10);
                      if (currentDial === 'water') {
                        updateTrackingSettings({
                          ...trackingSettings,
                          waterStepMl: trackingSettings.waterUnit === 'oz' ? ozToMl(v) : v,
                        });
                      } else {
                        updateTrackingSettings({ ...trackingSettings, stepIncrement: v });
                      }
                    }}
                    className="w-16 bg-transparent text-center font-mono text-xs font-bold text-ink focus:outline-none tabular-nums"
                  />
                  <span className="font-mono text-[10px] text-ink-muted">
                    {currentDial === 'water' ? trackingSettings.waterUnit : 'steps'}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Daily Fuel Card */}
          <section className="rounded-2xl border border-line bg-surface p-5">
            <button
              type="button"
              onClick={() => onNavigate('fuel')}
              className="mb-3 flex w-full items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <Utensils className="h-4 w-4 text-volt" />
                <h2 className="font-display text-base font-bold">Daily Fuel</h2>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-secondary tabular-nums">
                {Math.round(todayMacros.calories).toLocaleString()} / {profile.targets.dailyCalories.toLocaleString()} kcal
                <ChevronRight className="h-3.5 w-3.5 text-ink-muted" />
              </span>
            </button>
            <div className="space-y-2.5">
              {[
                { label: 'Protein', val: Math.round(todayMacros.proteinG), target: profile.targets.proteinGrams, opacity: 100 },
                { label: 'Carbs', val: Math.round(todayMacros.carbsG), target: profile.targets.carbsGrams, opacity: 60 },
                { label: 'Fat', val: Math.round(todayMacros.fatG), target: profile.targets.fatGrams, opacity: 35 },
              ].map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-secondary">{m.label}</span>
                    <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                      {m.val} / {m.target}g
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.round((m.val / Math.max(1, m.target)) * 100))}%`,
                        backgroundColor: `color-mix(in srgb, var(--accent-volt) ${m.opacity}%, transparent)`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Active Habits Card */}
          {activeHabits.length > 0 && (
            <section className="rounded-2xl border border-line bg-surface p-5">
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="mb-3 flex w-full items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <CalendarCheck2 className="h-4 w-4 text-volt" />
                  <h2 className="font-display text-base font-bold">Habits</h2>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-secondary tabular-nums">
                  {doneHabitsCount} / {activeHabits.length} done
                  <ChevronRight className="h-3.5 w-3.5 text-ink-muted" />
                </span>
              </button>
              <div className="space-y-2">
                {activeHabits.slice(0, 5).map((h) => {
                  const byDate = habitLogsMap[h.id] ?? {};
                  const val = byDate[todayKey] ?? 0;
                  const done = isHabitDoneToday(h, val);
                  const streak = computeHabitStreak(h, byDate);
                  const isSimple = h.kind === 'tick' && h.repeatGoal !== 'multiple';
                  return (
                    <div
                      key={h.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-line bg-elevated px-3 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onNavigate('habits')}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-display text-sm font-bold">{h.name}</p>
                        <p className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                          {streak}{h.repeatGoal === 'weekly' ? 'w' : 'd'} streak
                          {h.kind === 'measurable' || h.repeatGoal !== 'daily'
                            ? ` · ${val}/${h.targetValue}${h.unit ? ` ${h.unit}` : ''}`
                            : h.direction === 'quit' ? ' · Avoid' : ''}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isSimple) toggleHabitDay(h.id, todayKey);
                          else setHabitDayValue(h.id, val + (h.targetValue >= 20 ? 5 : 1), todayKey);
                        }}
                        aria-label={isSimple ? `Toggle ${h.name}` : `Increment ${h.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors"
                        style={
                          done
                            ? { backgroundColor: h.color, borderColor: h.color, color: '#0B0C0B' }
                            : { backgroundColor: 'var(--bg-surface)', borderColor: withAlpha(h.color, 0.45), color: h.color }
                        }
                      >
                        {isSimple ? <Check className="h-4 w-4 stroke-[2.6]" /> : <Plus className="h-4 w-4 stroke-[2.6]" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Workout Detail Dialog */}
      <GritDialog
        open={Boolean(detailSession)}
        title={detailSession?.title ?? 'Workout Details'}
        subtitle={
          detailSession
            ? `${detailSession.localDate} · ${formatTimer(detailSession.durationSeconds)} · ${formatVolume(detailSession.totalVolumeGrams, profile.unitSystem)}`
            : undefined
        }
        onClose={() => setDetailSession(null)}
      >
        <div className="flex flex-col gap-3">
          {groupedDetail.length === 0 ? (
            <p className="text-sm text-ink-muted">No individual set logs recorded for this session.</p>
          ) : (
            groupedDetail.map((g) => (
              <div key={g.name} className="rounded-xl border border-line bg-surface p-3.5">
                <h3 className="mb-2 font-display text-sm font-bold">{g.name}</h3>
                <div className="space-y-1.5">
                  {g.sets.map((s, idx) => {
                    const meta = setTypeMeta(s.setType);
                    const wt =
                      s.loadMode === 'pin' && s.pinNumber !== null
                        ? `Pin ${s.pinNumber}`
                        : s.weightGrams !== null
                          ? `${Math.round((profile.unitSystem === 'imperial' ? s.weightGrams / 453.59237 : s.weightGrams / 1000) * 10) / 10} ${profile.unitSystem === 'imperial' ? 'lb' : 'kg'}`
                          : '';
                    return (
                      <div key={s.id} className="flex items-center gap-3 font-mono text-xs tabular-nums">
                        <span className="w-5 text-ink-muted">{idx + 1}</span>
                        <span className="flex-1 font-bold text-volt">
                          {[wt, s.reps ? `${s.reps} reps` : ''].filter(Boolean).join(' × ') || 'Completed'}
                          {s.rpe ? ` · RPE ${s.rpe}` : ''}
                        </span>
                        <span
                          className="inline-flex h-5 w-6 items-center justify-center rounded border text-[10px] font-bold"
                          style={{ color: meta.color, backgroundColor: meta.bg, borderColor: meta.color }}
                        >
                          {meta.short}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
          {detailSession && (
            <button
              type="button"
              onClick={() => {
                deleteWorkoutSession(detailSession.id);
                setDetailSession(null);
                showToast('Workout removed.');
              }}
              className="mt-2 self-end rounded-lg border border-error bg-error-soft px-4 py-2 font-mono text-xs font-bold text-error"
            >
              Delete Workout
            </button>
          )}
        </div>
      </GritDialog>
    </div>
  );
}
