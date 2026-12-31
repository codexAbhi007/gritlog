'use client';

import { ChevronRight, Clock, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { GritDialog } from '@/components/GritDialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import {
  formatTimer,
  formatVolume,
  getLocalDateString,
  makeId,
  setTypeMeta,
} from '@/lib/constants';
import type { ExerciseLogRow, SetType, WorkoutSessionRow } from '@/lib/types';

interface DraftSet {
  id: string;
  weight: string;
  reps: string;
  pinMode: boolean;
  setType: SetType;
}

interface DraftExercise {
  id: string;
  exerciseId: string;
  name: string;
  sets: DraftSet[];
}

export function WorkoutsView() {
  const { workspace, allExercises, saveWorkoutSession, deleteWorkoutSession, showToast } = useWorkspace();
  const units = workspace.profile.unitSystem;

  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<WorkoutSessionRow | null>(null);
  const [logOpen, setLogOpen] = useState(false);

  // Manual Past Workout draft (NO live workout launch on Web)
  const [title, setTitle] = useState('Workout Session');
  const [localDate, setLocalDate] = useState(getLocalDateString());
  const [durationMin, setDurationMin] = useState('50');
  const [notes, setNotes] = useState('');
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([]);
  const [exQuery, setExQuery] = useState('');

  const exNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of allExercises) m.set(e.id, e.name);
    return m;
  }, [allExercises]);

  const sessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.workoutSessions
      .filter((s) => !s.deletedAt && (!q || s.title.toLowerCase().includes(q) || s.localDate.includes(q)))
      .sort((a, b) => b.startedAtUtc.localeCompare(a.startedAtUtc));
  }, [workspace.workoutSessions, search]);

  const activeLogs = useMemo(
    () => workspace.exerciseLogs.filter((l) => !l.deletedAt),
    [workspace.exerciseLogs],
  );

  const groupedDetail = useMemo(() => {
    if (!detail) return [];
    const logs = activeLogs.filter((l) => l.sessionId === detail.id).sort((a, b) => a.setOrder - b.setOrder);
    const map = new Map<string, ExerciseLogRow[]>();
    for (const l of logs) {
      const arr = map.get(l.exerciseId) ?? [];
      arr.push(l);
      map.set(l.exerciseId, arr);
    }
    return Array.from(map.entries()).map(([id, sets]) => ({
      name: exNameMap.get(id) ?? id.replaceAll('_', ' '),
      sets,
    }));
  }, [detail, activeLogs, exNameMap]);

  const exMatches = useMemo(() => {
    const q = exQuery.trim().toLowerCase();
    if (!q) return allExercises.slice(0, 6);
    return allExercises.filter((e) => e.name.toLowerCase().includes(q) || e.muscleGroup.toLowerCase().includes(q)).slice(0, 8);
  }, [allExercises, exQuery]);

  const addDraftExercise = (exId: string, name: string) => {
    setDraftExercises((prev) => [
      ...prev,
      {
        id: makeId('de'),
        exerciseId: exId,
        name,
        sets: [{ id: makeId('ds'), weight: '', reps: '10', pinMode: false, setType: 'normal' }],
      },
    ]);
    setExQuery('');
  };

  const handleSavePastWorkout = () => {
    const now = new Date().toISOString();
    const sessionId = makeId('ws');
    const durSec = Math.max(60, Math.round((parseFloat(durationMin) || 45) * 60));
    const logs: ExerciseLogRow[] = [];
    let order = 1;
    let totalVolGrams = 0;

    for (const de of draftExercises) {
      for (const s of de.sets) {
        const wNum = parseFloat(s.weight);
        const rNum = parseInt(s.reps, 10);
        const weightGrams = !s.pinMode && Number.isFinite(wNum) && wNum > 0
          ? Math.round(units === 'imperial' ? wNum * 453.59237 : wNum * 1000)
          : null;
        const reps = Number.isFinite(rNum) && rNum > 0 ? rNum : null;
        if (weightGrams && reps) totalVolGrams += weightGrams * reps;

        logs.push({
          id: makeId('el'),
          exerciseId: de.exerciseId,
          sessionId,
          trackingType: 'weight_reps',
          loadMode: s.pinMode ? 'pin' : 'weight',
          weightGrams,
          pinNumber: s.pinMode && Number.isFinite(wNum) ? wNum : null,
          displayUnit: s.pinMode ? 'pin' : units === 'imperial' ? 'lb' : 'kg',
          reps,
          durationSeconds: null,
          distanceMeters: null,
          rpe: null,
          notes: null,
          setType: s.setType,
          setOrder: order++,
          completed: true,
          performedAtUtc: now,
          localDate,
          version: 1,
          deletedAt: null,
        });
      }
    }

    saveWorkoutSession(
      {
        id: sessionId,
        routineId: null,
        routineDayId: null,
        title: title.trim() || 'Workout Session',
        startedAtUtc: `${localDate}T18:00:00.000Z`,
        finishedAtUtc: `${localDate}T18:45:00.000Z`,
        durationSeconds: durSec,
        localDate,
        totalSets: logs.length,
        completedSets: logs.length,
        totalVolumeGrams: totalVolGrams,
        notes: notes.trim() || null,
        version: 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      logs,
    );

    setLogOpen(false);
    setDraftExercises([]);
    setNotes('');
    showToast('Past workout logged & synced.');
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Workouts</h1>
          <p className="text-xs text-ink-muted">
            Log past workouts, review history &amp; edit sets. Live workout timer runs on the Android app.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLogOpen(true)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-volt px-4 font-display text-xs font-bold text-volt-ink"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          Log Past Workout
        </button>
      </div>

      <search>
        <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workouts by title or date…"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
        </div>
      </search>

      {sessions.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <p className="font-display text-lg font-bold">No Workouts Found</p>
          <p className="mt-1 text-sm text-ink-secondary">
            Log a completed workout manually here, or sync from your Android app.
          </p>
        </div>
      ) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {sessions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setDetail(s)}
              className="card-hover flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 text-left"
            >
              <div className="min-w-0 space-y-1">
                <p className="truncate font-display text-base font-bold">{s.title}</p>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-secondary tabular-nums">
                  <span>{s.localDate}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-ink-muted" />
                    {formatTimer(s.durationSeconds)}
                  </span>
                  <span>
                    {s.completedSets} sets · {formatVolume(s.totalVolumeGrams, units)}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
            </button>
          ))}
        </div>
      )}

      {/* Detail Dialog */}
      <GritDialog
        open={Boolean(detail)}
        title={detail?.title ?? 'Workout Details'}
        subtitle={
          detail
            ? `${detail.localDate} · ${formatTimer(detail.durationSeconds)} · ${formatVolume(detail.totalVolumeGrams, units)}`
            : undefined
        }
        onClose={() => setDetail(null)}
      >
        <div className="flex flex-col gap-3">
          {groupedDetail.map((g) => (
            <div key={g.name} className="rounded-xl border border-line bg-surface p-3.5">
              <h3 className="mb-2 font-display text-sm font-bold">{g.name}</h3>
              <div className="space-y-1.5">
                {g.sets.map((s, idx) => {
                  const meta = setTypeMeta(s.setType);
                  const wt =
                    s.loadMode === 'pin' && s.pinNumber !== null
                      ? `Pin ${s.pinNumber}`
                      : s.weightGrams !== null
                        ? `${Math.round((units === 'imperial' ? s.weightGrams / 453.59237 : s.weightGrams / 1000) * 10) / 10} ${units === 'imperial' ? 'lb' : 'kg'}`
                        : '';
                  return (
                    <div key={s.id} className="flex items-center gap-3 font-mono text-xs tabular-nums">
                      <span className="w-5 text-ink-muted">{idx + 1}</span>
                      <span className="flex-1 font-bold text-volt">
                        {[wt, s.reps ? `${s.reps} reps` : ''].filter(Boolean).join(' × ') || 'Completed'}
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
          ))}
          {detail?.notes && (
            <p className="rounded-xl border border-line bg-elevated p-3 text-xs text-ink-secondary">
              {detail.notes}
            </p>
          )}
          {detail && (
            <button
              type="button"
              onClick={() => {
                deleteWorkoutSession(detail.id);
                setDetail(null);
                showToast('Workout deleted.');
              }}
              className="mt-2 inline-flex items-center gap-1.5 self-end rounded-lg border border-error bg-error-soft px-4 py-2 font-mono text-xs font-bold text-error"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Workout
            </button>
          )}
        </div>
      </GritDialog>

      {/* Log Past Workout Dialog */}
      <GritDialog
        open={logOpen}
        title="Log Past Workout"
        subtitle="Manual session entry — syncs to your Android app"
        onClose={() => setLogOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 sm:col-span-1">
              <span className="font-mono text-[10px] font-bold text-ink-muted uppercase">Title</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10px] font-bold text-ink-muted uppercase">Date</span>
              <input
                type="date"
                value={localDate}
                onChange={(e) => setLocalDate(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10px] font-bold text-ink-muted uppercase">Duration (min)</span>
              <input
                type="number"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink"
              />
            </label>
          </div>

          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="mb-2 font-mono text-[10px] font-bold text-ink-muted uppercase">Add Exercise (897 Catalog)</p>
            <input
              value={exQuery}
              onChange={(e) => setExQuery(e.target.value)}
              placeholder="Search exercise name or muscle…"
              className="mb-2 w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink"
            />
            <div className="flex flex-wrap gap-1.5">
              {exMatches.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => addDraftExercise(ex.id, ex.name)}
                  className="rounded-full border border-line-strong bg-elevated px-3 py-1 text-xs font-medium text-ink hover:border-volt hover:text-volt"
                >
                  + {ex.name}
                </button>
              ))}
            </div>
          </div>

          {draftExercises.map((de) => (
            <div key={de.id} className="rounded-xl border border-line bg-surface p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-sm font-bold">{de.name}</span>
                <button
                  type="button"
                  onClick={() => setDraftExercises((p) => p.filter((x) => x.id !== de.id))}
                  className="text-xs text-error"
                >
                  Remove
                </button>
              </div>
              <div className="space-y-2">
                {de.sets.map((s, idx) => (
                  <div key={s.id} className="flex items-center gap-2">
                    <span className="w-5 font-mono text-xs text-ink-muted">{idx + 1}</span>
                    <input
                      type="number"
                      placeholder={s.pinMode ? 'Pin #' : units === 'imperial' ? 'lb' : 'kg'}
                      value={s.weight}
                      onChange={(e) =>
                        setDraftExercises((p) =>
                          p.map((x) =>
                            x.id === de.id
                              ? { ...x, sets: x.sets.map((st) => (st.id === s.id ? { ...st, weight: e.target.value } : st)) }
                              : x,
                          ),
                        )
                      }
                      className="w-24 rounded-lg border border-line bg-elevated px-2.5 py-1.5 font-mono text-xs text-ink"
                    />
                    <input
                      type="number"
                      placeholder="Reps"
                      value={s.reps}
                      onChange={(e) =>
                        setDraftExercises((p) =>
                          p.map((x) =>
                            x.id === de.id
                              ? { ...x, sets: x.sets.map((st) => (st.id === s.id ? { ...st, reps: e.target.value } : st)) }
                              : x,
                          ),
                        )
                      }
                      className="w-20 rounded-lg border border-line bg-elevated px-2.5 py-1.5 font-mono text-xs text-ink"
                    />
                    <select
                      value={s.setType}
                      onChange={(e) =>
                        setDraftExercises((p) =>
                          p.map((x) =>
                            x.id === de.id
                              ? { ...x, sets: x.sets.map((st) => (st.id === s.id ? { ...st, setType: e.target.value as SetType } : st)) }
                              : x,
                          ),
                        )
                      }
                      className="rounded-lg border border-line bg-elevated px-2 py-1.5 font-mono text-xs text-ink"
                    >
                      <option value="normal">N</option>
                      <option value="warmup">W</option>
                      <option value="drop">D</option>
                      <option value="failure">F</option>
                    </select>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setDraftExercises((p) =>
                      p.map((x) =>
                        x.id === de.id
                          ? { ...x, sets: [...x.sets, { id: makeId('ds'), weight: '', reps: '10', pinMode: false, setType: 'normal' }] }
                          : x,
                      ),
                    )
                  }
                  className="font-mono text-[11px] font-bold text-volt"
                >
                  + Add Set
                </button>
              </div>
            </div>
          ))}

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Session notes (optional)"
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
          />

          <button
            type="button"
            onClick={handleSavePastWorkout}
            className="min-h-11 rounded-xl bg-volt font-display text-sm font-bold text-volt-ink"
          >
            Save Workout
          </button>
        </div>
      </GritDialog>
    </div>
  );
}
