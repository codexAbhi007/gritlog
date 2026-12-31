'use client';

import { CheckCircle2, Layers, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { GritDialog } from '@/components/GritDialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { getLocalDateString, makeId } from '@/lib/constants';
import type { EquipmentAccess, ExperienceLevel, FitnessGoal } from '@/lib/types';

export function ProgramsView() {
  const { workspace, saveProgramBundle, setActiveProgram, deleteProgram, showToast } = useWorkspace();
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [goal, setGoal] = useState<FitnessGoal>('build_muscle');
  const [exp, setExp] = useState<ExperienceLevel>('intermediate');
  const [eq, setEq] = useState<EquipmentAccess>('full_gym');
  const [days, setDays] = useState(4);
  const [weeks, setWeeks] = useState(8);

  const programs = useMemo(
    () => workspace.programs.filter((p) => !p.deletedAt),
    [workspace.programs],
  );
  const phases = useMemo(
    () => workspace.programPhases.filter((ph) => !ph.deletedAt),
    [workspace.programPhases],
  );
  const activeRoutines = useMemo(
    () => workspace.routines.filter((r) => !r.deletedAt),
    [workspace.routines],
  );

  const handleCreate = () => {
    if (!name.trim()) return;
    const id = makeId('prg');
    const now = new Date().toISOString();
    const routineId = activeRoutines[0]?.id ?? '';
    saveProgramBundle(
      {
        id,
        name: name.trim(),
        description: desc.trim(),
        isActive: programs.length === 0,
        source: 'custom',
        goal,
        experienceLevel: exp,
        equipmentAccess: eq,
        daysPerWeek: days,
        startLocalDate: getLocalDateString(),
        totalWeeks: weeks,
        version: 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      routineId
        ? [
            {
              id: makeId('ph'),
              programId: id,
              routineId,
              phaseName: 'Foundation',
              phaseOrder: 0,
              durationWeeks: Math.max(2, Math.floor(weeks / 2)),
              targetRir: '2 RIR',
              volumeMultiplier: 1,
              repRangeHint: '8–12',
              deletedAt: null,
            },
            {
              id: makeId('ph'),
              programId: id,
              routineId,
              phaseName: 'Progression',
              phaseOrder: 1,
              durationWeeks: Math.max(2, weeks - Math.floor(weeks / 2)),
              targetRir: '1 RIR',
              volumeMultiplier: 1.05,
              repRangeHint: '6–10',
              deletedAt: null,
            },
          ]
        : [],
    );
    setCreateOpen(false);
    setName('');
    setDesc('');
    showToast('Program created & synced.');
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Programs</h1>
          <p className="text-xs text-ink-muted">Periodized multi-phase blocks driving your active split.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-volt px-4 font-display text-xs font-bold text-volt-ink"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          New Program
        </button>
      </div>

      {programs.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <p className="font-display text-lg font-bold">No Programs Yet</p>
          <p className="mt-1 text-sm text-ink-secondary">Create a custom multi-phase block or sync from Android.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {programs.map((p) => {
            const pPhases = phases.filter((ph) => ph.programId === p.id).sort((a, b) => a.phaseOrder - b.phaseOrder);
            return (
              <article
                key={p.id}
                className={`flex flex-col gap-3 rounded-2xl border bg-surface p-5 ${
                  p.isActive ? 'border-volt' : 'border-line'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] font-bold tracking-wider text-volt uppercase">
                      {p.isActive ? 'ACTIVE PROGRAM' : p.goal.replaceAll('_', ' ')}
                    </p>
                    <h2 className="mt-0.5 font-display text-xl font-bold">{p.name}</h2>
                    {p.description && <p className="mt-1 text-sm text-ink-secondary">{p.description}</p>}
                  </div>
                  <Layers className="h-5 w-5 shrink-0 text-volt" />
                </div>

                <div className="flex flex-wrap gap-2 font-mono text-[11px] text-ink-secondary">
                  <span className="rounded-md bg-elevated px-2.5 py-1">{p.totalWeeks} weeks</span>
                  <span className="rounded-md bg-elevated px-2.5 py-1">{p.daysPerWeek}d / wk</span>
                  <span className="rounded-md bg-elevated px-2.5 py-1 capitalize">{p.experienceLevel}</span>
                </div>

                {pPhases.length > 0 && (
                  <div className="space-y-1.5 border-t border-line pt-3">
                    {pPhases.map((ph) => (
                      <div key={ph.id} className="flex items-center justify-between rounded-lg bg-elevated px-3 py-2 text-xs">
                        <span className="font-display font-bold">{ph.phaseName}</span>
                        <span className="font-mono text-[11px] text-ink-muted">
                          {ph.durationWeeks}w · {ph.repRangeHint} · {ph.targetRir}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  {!p.isActive ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProgram(p.id);
                        showToast(`Activated "${p.name}".`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-volt px-3.5 py-2 font-display text-xs font-bold text-volt-ink"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Set Active
                    </button>
                  ) : (
                    <span className="font-mono text-xs font-bold text-volt">Driving Today</span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      deleteProgram(p.id);
                      showToast('Program removed.');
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

      <GritDialog open={createOpen} title="Create Program" onClose={() => setCreateOpen(false)}>
        <div className="flex flex-col gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Program name (e.g. 12-Week Hypertrophy)"
            className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
          />
          <textarea
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Description (optional)"
            className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={goal} onChange={(e) => setGoal(e.target.value as FitnessGoal)} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">
              <option value="build_muscle">Build Muscle</option>
              <option value="get_stronger">Get Stronger</option>
              <option value="lose_fat">Lose Fat</option>
              <option value="recomp">Recomp</option>
              <option value="general">General Fitness</option>
            </select>
            <select value={exp} onChange={(e) => setExp(e.target.value as ExperienceLevel)} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <select value={eq} onChange={(e) => setEq(e.target.value as EquipmentAccess)} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">
              <option value="full_gym">Full Gym</option>
              <option value="home_dumbbells">Home Dumbbells</option>
              <option value="bodyweight">Bodyweight</option>
            </select>
            <div className="flex gap-2">
              <input type="number" min={2} max={7} value={days} onChange={(e) => setDays(Number(e.target.value) || 4)} className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" placeholder="Days/wk" />
              <input type="number" min={4} max={24} value={weeks} onChange={(e) => setWeeks(Number(e.target.value) || 8)} className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" placeholder="Weeks" />
            </div>
          </div>
          <button type="button" onClick={handleCreate} className="mt-2 min-h-11 rounded-xl bg-volt font-display text-sm font-bold text-volt-ink">
            Create Program
          </button>
        </div>
      </GritDialog>
    </div>
  );
}
