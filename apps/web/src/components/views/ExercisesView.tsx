'use client';

import { Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { GritDialog } from '@/components/GritDialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { EXERCISE_IMAGE_BASE, makeId } from '@/lib/constants';
import type { ExerciseRecord, TrackingType } from '@/lib/types';

const MUSCLES = ['all', 'chest', 'back', 'shoulders', 'biceps', 'triceps', 'quadriceps', 'hamstrings', 'glutes', 'calves', 'abdominals'];

export function ExercisesView() {
  const { allExercises, saveCustomExercise, deleteCustomExercise, showToast } = useWorkspace();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [selected, setSelected] = useState<ExerciseRecord | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState('chest');
  const [newEquip, setNewEquip] = useState('machine');
  const [newPin, setNewPin] = useState(false);
  const [newTrack, setNewTrack] = useState<TrackingType>('weight_reps');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allExercises
      .filter((e) => {
        if (muscle !== 'all' && !e.muscleGroup.toLowerCase().includes(muscle) && !e.primaryMuscles.some((m) => m.toLowerCase().includes(muscle))) {
          return false;
        }
        if (q && !e.name.toLowerCase().includes(q) && !(e.equipment ?? '').toLowerCase().includes(q)) return false;
        return true;
      })
      .slice(0, 80);
  }, [allExercises, query, muscle]);

  const handleAdd = () => {
    if (!newName.trim()) return;
    const now = new Date().toISOString();
    saveCustomExercise({
      id: makeId('ex'),
      name: newName.trim(),
      muscleGroup: newMuscle,
      primaryMuscles: [newMuscle],
      secondaryMuscles: [],
      equipment: newEquip || null,
      level: 'intermediate',
      force: null,
      mechanic: null,
      category: 'strength',
      trackingType: newTrack,
      isPinLoaded: newPin,
      machineBrand: null,
      defaultLoadMode: newPin ? 'pin' : 'weight',
      images: [],
      instructions: [],
      formNotes: null,
      source: 'custom',
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    setAddOpen(false);
    setNewName('');
    showToast('Custom exercise added & synced.');
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Exercises</h1>
          <p className="font-mono text-xs text-ink-muted tabular-nums">
            {allExercises.length} exercises · Start/Peak photos + custom entries
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-volt px-4 font-display text-xs font-bold text-volt-ink"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          Custom Exercise
        </button>
      </div>

      <search>
        <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by exercise name or equipment…"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
        </div>
      </search>

      <div className="flex flex-wrap gap-1.5">
        {MUSCLES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMuscle(m)}
            className={`rounded-full border px-3 py-1 font-mono text-[11px] font-bold capitalize ${
              muscle === m
                ? 'border-volt bg-volt text-volt-ink'
                : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => setSelected(ex)}
            className="card-hover flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left"
          >
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-line bg-elevated">
              {ex.images[0] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={`${EXERCISE_IMAGE_BASE}${ex.images[0]}`}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-mono text-[10px] font-bold text-volt">
                  {ex.muscleGroup.slice(0, 3).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold">{ex.name}</p>
              <p className="mt-0.5 truncate font-mono text-[10.5px] text-ink-muted capitalize">
                {ex.muscleGroup} · {ex.equipment ?? 'bodyweight'}
                {ex.source === 'custom' ? ' · CUSTOM' : ''}
              </p>
            </div>
          </button>
        ))}
      </div>

      <GritDialog open={Boolean(selected)} title={selected?.name ?? 'Exercise'} subtitle={selected?.muscleGroup} onClose={() => setSelected(null)}>
        {selected && (
          <div className="flex flex-col gap-4">
            {selected.images.length > 0 && (
              <div className="grid grid-cols-2 gap-3">
                {selected.images.slice(0, 2).map((img, i) => (
                  <div key={img} className="overflow-hidden rounded-xl border border-line bg-elevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${EXERCISE_IMAGE_BASE}${img}`} alt={`${selected.name} frame ${i + 1}`} className="h-44 w-full object-cover" />
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              <span className="rounded bg-elevated px-2.5 py-1 capitalize">{selected.equipment ?? 'bodyweight'}</span>
              <span className="rounded bg-elevated px-2.5 py-1">{selected.trackingType}</span>
              {selected.isPinLoaded && <span className="rounded bg-volt-soft px-2.5 py-1 text-volt">Pin-Loaded</span>}
            </div>
            {selected.instructions.length > 0 && (
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-secondary">
                {selected.instructions.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            )}
            {selected.source === 'custom' && (
              <button
                type="button"
                onClick={() => {
                  deleteCustomExercise(selected.id);
                  setSelected(null);
                  showToast('Custom exercise removed.');
                }}
                className="inline-flex items-center gap-1.5 self-end rounded-lg border border-error bg-error-soft px-3.5 py-2 font-mono text-xs font-bold text-error"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Exercise
              </button>
            )}
          </div>
        )}
      </GritDialog>

      <GritDialog open={addOpen} title="Add Custom Exercise" onClose={() => setAddOpen(false)}>
        <div className="flex flex-col gap-3">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Exercise name" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink" />
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={newMuscle} onChange={(e) => setNewMuscle(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink capitalize">
              {MUSCLES.filter((m) => m !== 'all').map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <input value={newEquip} onChange={(e) => setNewEquip(e.target.value)} placeholder="Equipment (e.g. cable)" className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
          </div>
          <select value={newTrack} onChange={(e) => setNewTrack(e.target.value as TrackingType)} className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs text-ink">
            <option value="weight_reps">weight_reps</option>
            <option value="weight_time">weight_time</option>
            <option value="distance_time">distance_time</option>
            <option value="reps_only">reps_only</option>
            <option value="time_only">time_only</option>
            <option value="distance_only">distance_only</option>
          </select>
          <label className="inline-flex items-center gap-2 text-sm text-ink-secondary">
            <input type="checkbox" checked={newPin} onChange={(e) => setNewPin(e.target.checked)} className="h-4 w-4 accent-volt" />
            Pin-loaded weight stack machine
          </label>
          <button type="button" onClick={handleAdd} className="mt-2 min-h-11 rounded-xl bg-volt font-display text-sm font-bold text-volt-ink">
            Save Exercise
          </button>
        </div>
      </GritDialog>
    </div>
  );
}
