'use client';

import { Calendar, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { GritDialog } from '@/components/GritDialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { makeId } from '@/lib/constants';
import type { RoutineDayRow } from '@/lib/types';

export function RoutinesView() {
  const { workspace, allExercises, saveRoutineBundle, setActiveRoutine, deleteRoutine, showToast } = useWorkspace();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [restEnabled, setRestEnabled] = useState(true);
  const [restSets, setRestSets] = useState('90');
  const [dayTitle, setDayTitle] = useState('Day 1');

  const exMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of allExercises) m.set(e.id, e.name);
    return m;
  }, [allExercises]);

  const routines = useMemo(() => workspace.routines.filter((r) => !r.deletedAt), [workspace.routines]);
  const allDays = useMemo(() => workspace.routineDays.filter((d) => !d.deletedAt), [workspace.routineDays]);
  const allEx = useMemo(() => workspace.routineExercises.filter((e) => !e.deletedAt), [workspace.routineExercises]);

  const handleCreate = () => {
    if (!name.trim()) return;
    const now = new Date().toISOString();
    const rtnId = makeId('rtn');
    const dayId = makeId('rday');
    const day: RoutineDayRow = {
      id: dayId,
      routineId: rtnId,
      title: dayTitle.trim() || 'Day 1',
      focusAreas: '',
      sortOrder: 0,
      deletedAt: null,
    };
    saveRoutineBundle(
      {
        id: rtnId,
        name: name.trim(),
        description: desc.trim(),
        isActive: routines.length === 0,
        restEnabled,
        restBetweenSetsSec: restEnabled ? Math.max(0, parseInt(restSets, 10) || 90) : 0,
        restBetweenExercisesSec: restEnabled ? 120 : 0,
        weeklySchedule: { mon: dayId },
        source: 'custom',
        version: 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      [day],
      [],
    );
    setCreateOpen(false);
    setName('');
    setDesc('');
    showToast('Routine saved & synced.');
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Routines</h1>
          <p className="text-xs text-ink-muted">Build splits &amp; manage rest timers synced directly to Android.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-volt px-4 font-display text-xs font-bold text-volt-ink"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          New Routine
        </button>
      </div>

      {routines.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <p className="font-display text-lg font-bold">No Routines Yet</p>
          <p className="mt-1 text-sm text-ink-secondary">Create your first split here or sync from your phone.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {routines.map((r) => {
            const days = allDays.filter((d) => d.routineId === r.id).sort((a, b) => a.sortOrder - b.sortOrder);
            return (
              <article
                key={r.id}
                className={`flex flex-col gap-3 rounded-2xl border bg-surface p-5 ${
                  r.isActive ? 'border-volt' : 'border-line'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] font-bold tracking-wider text-volt uppercase">
                      {r.isActive ? 'ACTIVE ROUTINE' : r.source}
                    </p>
                    <h2 className="font-display text-xl font-bold">{r.name}</h2>
                    {r.description && <p className="text-sm text-ink-secondary">{r.description}</p>}
                  </div>
                  <Calendar className="h-5 w-5 shrink-0 text-volt" />
                </div>

                <p className="font-mono text-[11px] text-ink-muted">
                  {days.length} day{days.length === 1 ? '' : 's'} ·{' '}
                  {r.restEnabled ? `Rest Timers: ${r.restBetweenSetsSec}s / ${r.restBetweenExercisesSec}s` : 'Rest Timers OFF'}
                </p>

                <div className="space-y-2 border-t border-line pt-3">
                  {days.map((d) => {
                    const exs = allEx.filter((e) => e.routineDayId === d.id);
                    return (
                      <div key={d.id} className="rounded-xl bg-elevated px-3.5 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold">{d.title}</span>
                          <span className="font-mono text-[10.5px] text-ink-muted">{exs.length} ex</span>
                        </div>
                        {exs.length > 0 && (
                          <p className="mt-1 text-xs text-ink-secondary">
                            {exs.map((e) => exMap.get(e.exerciseId) ?? e.exerciseId.replaceAll('_', ' ')).join(' · ')}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  {!r.isActive ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRoutine(r.id);
                        showToast(`Set "${r.name}" active.`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-volt px-3.5 py-2 font-display text-xs font-bold text-volt-ink"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Set Active
                    </button>
                  ) : (
                    <span className="font-mono text-xs font-bold text-volt">Active Weekly Split</span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      deleteRoutine(r.id);
                      showToast('Routine removed.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-error bg-error-soft px-3 py-1.5 font-mono text-xs font-bold text-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <GritDialog open={createOpen} title="New Routine" onClose={() => setCreateOpen(false)}>
        <div className="flex flex-col gap-3">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Routine name (e.g. Push Pull Legs)" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink" />
          <textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description (optional)" className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink" />
          <input value={dayTitle} onChange={(e) => setDayTitle(e.target.value)} placeholder="First training day title" className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink" />
          <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3">
            <span className="font-display text-sm font-bold">Rest Timers</span>
            <div className="flex items-center gap-3">
              <input type="number" value={restSets} onChange={(e) => setRestSets(e.target.value)} disabled={!restEnabled} className="w-20 rounded-lg border border-line bg-elevated px-2.5 py-1 font-mono text-xs text-ink" />
              <input type="checkbox" checked={restEnabled} onChange={(e) => setRestEnabled(e.target.checked)} className="h-4 w-4 accent-volt" />
            </div>
          </div>
          <button type="button" onClick={handleCreate} className="mt-2 min-h-11 rounded-xl bg-volt font-display text-sm font-bold text-volt-ink">
            Save Routine
          </button>
        </div>
      </GritDialog>
    </div>
  );
}
