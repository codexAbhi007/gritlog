'use client';

import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { GritDialog } from '@/components/GritDialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { estimateE1RM, formatVolume, getLocalDateString } from '@/lib/constants';
import type { BodyFatType } from '@/lib/types';

export function AnalysisView() {
  const { workspace, allExercises, addBodyMetrics, showToast } = useWorkspace();
  const { profile } = workspace;
  const units = profile.unitSystem;

  const [tab, setTab] = useState<'trends' | 'calculators'>('trends');
  const [logOpen, setLogOpen] = useState(false);

  // Body Metrics Log Draft
  const [date, setDate] = useState(getLocalDateString());
  const [weight, setWeight] = useState(String(profile.weightKg));
  const [waist, setWaist] = useState(profile.waistCm ? String(profile.waistCm) : '');
  const [fatMode, setFatMode] = useState<'average' | 'dual'>('average');
  const [avgFat, setAvgFat] = useState('');
  const [subFat, setSubFat] = useState('');
  const [viscFat, setViscFat] = useState('');

  // Calculator quick inputs
  const [calcLoad, setCalcLoad] = useState('80');
  const [calcReps, setCalcReps] = useState('6');

  const bodyLogs = useMemo(
    () => workspace.bodyMetricsLogs.filter((b) => !b.deletedAt).sort((a, b) => a.localDate.localeCompare(b.localDate)),
    [workspace.bodyMetricsLogs],
  );
  const sessions = useMemo(
    () => workspace.workoutSessions.filter((s) => !s.deletedAt).sort((a, b) => a.localDate.localeCompare(b.localDate)),
    [workspace.workoutSessions],
  );
  const logs = useMemo(() => workspace.exerciseLogs.filter((l) => !l.deletedAt), [workspace.exerciseLogs]);

  // Muscle Volume Distribution
  const muscleTotals = useMemo(() => {
    const exMap = new Map<string, string>();
    for (const e of allExercises) exMap.set(e.id, e.muscleGroup);
    const counts: Record<string, number> = {};
    for (const l of logs) {
      const m = exMap.get(l.exerciseId) ?? 'other';
      counts[m] = (counts[m] ?? 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [allExercises, logs]);
  const maxMuscleSets = Math.max(1, ...muscleTotals.map(([, c]) => c));

  // Best e1RM lifts
  const topE1rm = useMemo(() => {
    const exNames = new Map<string, string>();
    for (const e of allExercises) exNames.set(e.id, e.name);
    const best = new Map<string, number>();
    for (const l of logs) {
      if (!l.weightGrams || !l.reps) continue;
      const e1 = estimateE1RM(l.weightGrams / 1000, l.reps);
      if (e1 > (best.get(l.exerciseId) ?? 0)) best.set(l.exerciseId, e1);
    }
    return Array.from(best.entries())
      .map(([id, kg]) => ({ name: exNames.get(id) ?? id, kg }))
      .sort((a, b) => b.kg - a.kg)
      .slice(0, 6);
  }, [allExercises, logs]);

  const handleSaveMetrics = () => {
    const wNum = parseFloat(weight);
    if (!Number.isFinite(wNum) || wNum <= 0) return;
    const weightGrams = Math.round(units === 'imperial' ? wNum * 453.59237 : wNum * 1000);
    addBodyMetrics({
      localDate: date,
      recordedAtUtc: new Date().toISOString(),
      weightGrams,
      heightCm: profile.heightCm,
      waistCm: waist ? parseFloat(waist) : null,
      bodyFatPct: fatMode === 'average' ? (avgFat ? parseFloat(avgFat) : null) : (subFat ? parseFloat(subFat) : null),
      bodyFatType: (fatMode === 'average' ? 'average' : 'subcutaneous') as BodyFatType,
      muscleRatePct: null,
      bodyWaterPct: null,
      boneMassGrams: null,
      visceralFat: fatMode === 'dual' && viscFat ? parseInt(viscFat, 10) : null,
      notes: null,
    });
    setLogOpen(false);
    showToast('Body metrics logged & synced.');
  };

  // Calculators derived
  const hM = profile.heightCm / 100;
  const bmi = hM > 0 ? profile.weightKg / (hM * hM) : 0;
  const bmr = Math.round(10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + (profile.gender === 'female' ? -161 : 5));
  const est1Rm = Math.round(estimateE1RM(parseFloat(calcLoad) || 0, parseInt(calcReps, 10) || 1));
  const maxHr = 220 - profile.age;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Analysis</h1>
          <p className="text-xs text-ink-muted">Body composition trends, volume, muscle breakdown &amp; calculators.</p>
        </div>
        <button
          type="button"
          onClick={() => setLogOpen(true)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-volt px-4 font-display text-xs font-bold text-volt-ink"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          Log Body Metrics
        </button>
      </div>

      <div className="flex gap-2">
        {(['trends', 'calculators'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-lg border px-4 py-1.5 font-mono text-xs font-bold uppercase ${
              tab === t ? 'border-volt bg-volt text-volt-ink' : 'border-line bg-surface text-ink-secondary'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'trends' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Weight Trend */}
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-3 font-display text-base font-bold">Weight Trend</h2>
            {bodyLogs.length === 0 ? (
              <p className="text-sm text-ink-muted">Log body metrics to plot your trend.</p>
            ) : (
              <div className="space-y-2">
                {bodyLogs.slice(-8).map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-lg bg-elevated px-3 py-2 font-mono text-xs tabular-nums">
                    <span className="text-ink-secondary">{b.localDate}</span>
                    <span className="font-bold text-ink">{(b.weightGrams / 1000).toFixed(1)} kg</span>
                    <span className="text-volt">{b.bodyFatPct ? `${b.bodyFatPct}% (${b.bodyFatType})` : '—'}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Muscle Breakdown */}
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-3 font-display text-base font-bold">Muscle Volume Distribution</h2>
            {muscleTotals.length === 0 ? (
              <p className="text-sm text-ink-muted">Log workouts to see muscle distribution.</p>
            ) : (
              <div className="space-y-2.5">
                {muscleTotals.map(([m, c]) => (
                  <div key={m} className="space-y-1">
                    <div className="flex justify-between font-mono text-xs capitalize">
                      <span>{m}</span>
                      <span className="text-volt">{c} sets</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-elevated">
                      <div className="h-full rounded-full bg-volt" style={{ width: `${Math.round((c / maxMuscleSets) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Volume History */}
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-3 font-display text-base font-bold">Recent Session Volume</h2>
            <div className="space-y-2">
              {sessions.slice(-6).reverse().map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg bg-elevated px-3 py-2 text-xs">
                  <span className="font-bold">{s.title}</span>
                  <span className="font-mono text-ink-muted">{s.localDate}</span>
                  <span className="font-mono font-bold text-volt tabular-nums">{formatVolume(s.totalVolumeGrams, units)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Top e1RM */}
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-3 font-display text-base font-bold">Estimated 1RM Leaders</h2>
            {topE1rm.length === 0 ? (
              <p className="text-sm text-ink-muted">No weighted sets logged yet.</p>
            ) : (
              <div className="space-y-2">
                {topE1rm.map((item) => (
                  <div key={item.name} className="flex items-center justify-between rounded-lg bg-elevated px-3 py-2 text-xs">
                    <span className="truncate font-bold">{item.name}</span>
                    <span className="font-mono font-bold text-volt tabular-nums">{item.kg.toFixed(1)} kg</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="font-mono text-[10px] font-bold text-volt uppercase">BMI</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">{bmi.toFixed(1)}</p>
            <p className="text-xs text-ink-secondary">{bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy range' : bmi < 30 ? 'Overweight' : 'High'}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="font-mono text-[10px] font-bold text-volt uppercase">BMR (Mifflin-St Jeor)</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">{bmr} kcal</p>
            <p className="text-xs text-ink-secondary">Est. resting daily energy expenditure</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="font-mono text-[10px] font-bold text-volt uppercase">Max Heart Rate &amp; Zone 2</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">{maxHr} bpm</p>
            <p className="text-xs text-ink-secondary">Zone 2: {Math.round(maxHr * 0.6)}–{Math.round(maxHr * 0.7)} bpm</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5 md:col-span-2 lg:col-span-3">
            <p className="mb-2 font-mono text-[10px] font-bold text-volt uppercase">1-Rep Max Estimator (Epley)</p>
            <div className="flex flex-wrap items-center gap-3">
              <input type="number" value={calcLoad} onChange={(e) => setCalcLoad(e.target.value)} className="w-28 rounded-lg border border-line bg-elevated px-3 py-2 font-mono text-sm text-ink" />
              <span className="font-mono text-xs text-ink-muted">kg ×</span>
              <input type="number" value={calcReps} onChange={(e) => setCalcReps(e.target.value)} className="w-24 rounded-lg border border-line bg-elevated px-3 py-2 font-mono text-sm text-ink" />
              <span className="font-mono text-xs text-ink-muted">reps =</span>
              <span className="font-display text-2xl font-bold text-volt tabular-nums">{est1Rm} kg</span>
            </div>
          </div>
        </div>
      )}

      <GritDialog open={logOpen} title="Log Body Metrics" onClose={() => setLogOpen(false)}>
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs text-ink" />
            <input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={`Weight (${units === 'imperial' ? 'lb' : 'kg'})`} className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
            <input type="number" value={waist} onChange={(e) => setWaist(e.target.value)} placeholder="Waist (cm)" className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface p-1">
            <button type="button" onClick={() => setFatMode('average')} className={`rounded-lg py-2 text-xs font-bold ${fatMode === 'average' ? 'bg-volt text-volt-ink' : 'text-ink-secondary'}`}>
              Average Fat %
            </button>
            <button type="button" onClick={() => setFatMode('dual')} className={`rounded-lg py-2 text-xs font-bold ${fatMode === 'dual' ? 'bg-volt text-volt-ink' : 'text-ink-secondary'}`}>
              Subcutaneous + Visceral
            </button>
          </div>

          {fatMode === 'average' ? (
            <input type="number" value={avgFat} onChange={(e) => setAvgFat(e.target.value)} placeholder="Body fat %" className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <input type="number" value={subFat} onChange={(e) => setSubFat(e.target.value)} placeholder="Subcutaneous %" className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
              <input type="number" value={viscFat} onChange={(e) => setViscFat(e.target.value)} placeholder="Visceral level" className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
            </div>
          )}

          <button type="button" onClick={handleSaveMetrics} className="mt-2 min-h-11 rounded-xl bg-volt font-display text-sm font-bold text-volt-ink">
            Save Body Metrics
          </button>
        </div>
      </GritDialog>
    </div>
  );
}
