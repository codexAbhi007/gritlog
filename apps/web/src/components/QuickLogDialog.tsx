'use client';

import { Check, Droplets, Footprints, HeartPulse, Plus } from 'lucide-react';
import { useState } from 'react';

import { getLocalDateString, mlToOz, ozToMl } from '@/lib/constants';
import type { HeartRateContext } from '@/lib/types';
import { GritDialog } from './GritDialog';
import { useWorkspace } from './WorkspaceProvider';

export function QuickLogDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { workspace, adjustWater, adjustSteps, addHeartRate, addBodyMetrics, showToast } = useWorkspace();
  const { trackingSettings, profile } = workspace;

  const [waterAmt, setWaterAmt] = useState(
    String(trackingSettings.waterUnit === 'oz' ? mlToOz(250) : 250),
  );
  const [stepsAmt, setStepsAmt] = useState('1000');
  const [bpm, setBpm] = useState('');
  const [hrCtx, setHrCtx] = useState<HeartRateContext>('resting');
  const [weight, setWeight] = useState(String(profile.weightKg));
  const [savedFlag, setSavedFlag] = useState<string | null>(null);

  const flash = (msg: string) => {
    setSavedFlag(msg);
    showToast(msg);
    setTimeout(() => setSavedFlag(null), 1600);
  };

  return (
    <GritDialog
      open={open}
      title="Quick Log"
      subtitle="Water, steps, heart rate & weight (workouts stay in Workouts tab)"
      onClose={onClose}
    >
      <div className="flex flex-col gap-3.5">
        {savedFlag && (
          <div className="flex items-center gap-2 rounded-lg bg-volt-soft px-3 py-2 font-mono text-xs font-bold text-volt">
            <Check className="h-3.5 w-3.5" />
            {savedFlag}
          </div>
        )}

        {/* Water */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center gap-2.5">
            <Droplets className="h-4 w-4 text-volt" />
            <span className="font-display text-sm font-bold">Water</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={waterAmt}
              onChange={(e) => setWaterAmt(e.target.value)}
              className="w-20 rounded-lg border border-line bg-elevated px-2.5 py-1.5 font-mono text-xs text-ink"
            />
            <span className="font-mono text-[11px] text-ink-muted">{trackingSettings.waterUnit}</span>
            <button
              type="button"
              onClick={() => {
                const raw = parseFloat(waterAmt) || 0;
                const ml = trackingSettings.waterUnit === 'oz' ? ozToMl(raw) : raw;
                if (ml <= 0) return;
                adjustWater(ml);
                flash(`Logged +${raw} ${trackingSettings.waterUnit} water`);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-volt px-3 font-display text-xs font-bold text-volt-ink"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>

        {/* Steps */}
        {trackingSettings.stepsEnabled && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5">
            <div className="flex items-center gap-2.5">
              <Footprints className="h-4 w-4 text-volt" />
              <span className="font-display text-sm font-bold">Steps</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={stepsAmt}
                onChange={(e) => setStepsAmt(e.target.value)}
                className="w-24 rounded-lg border border-line bg-elevated px-2.5 py-1.5 font-mono text-xs text-ink"
              />
              <button
                type="button"
                onClick={() => {
                  const n = parseInt(stepsAmt, 10) || 0;
                  if (n <= 0) return;
                  adjustSteps(n);
                  flash(`Logged +${n} steps`);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-volt px-3 font-display text-xs font-bold text-volt-ink"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>
        )}

        {/* Heart Rate */}
        {trackingSettings.heartRateEnabled && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5">
            <div className="flex items-center gap-2.5">
              <HeartPulse className="h-4 w-4 text-volt" />
              <span className="font-display text-sm font-bold">Heart Rate</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={bpm}
                onChange={(e) => setBpm(e.target.value)}
                placeholder="BPM"
                className="w-16 rounded-lg border border-line bg-elevated px-2.5 py-1.5 font-mono text-xs text-ink"
              />
              <select
                value={hrCtx}
                onChange={(e) => setHrCtx(e.target.value as HeartRateContext)}
                className="rounded-lg border border-line bg-elevated px-2 py-1.5 text-xs text-ink"
              >
                <option value="resting">Resting</option>
                <option value="general">General</option>
                <option value="post_workout">Post</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const v = parseInt(bpm, 10);
                  if (!Number.isFinite(v) || v < 30 || v > 250) return;
                  addHeartRate(v, hrCtx);
                  setBpm('');
                  flash(`Logged ${v} bpm`);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-volt px-3 font-display text-xs font-bold text-volt-ink"
              >
                Log
              </button>
            </div>
          </div>
        )}

        {/* Quick Weight */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5">
          <span className="font-display text-sm font-bold">Weight ({profile.unitSystem === 'imperial' ? 'lb' : 'kg'})</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-20 rounded-lg border border-line bg-elevated px-2.5 py-1.5 font-mono text-xs text-ink"
            />
            <button
              type="button"
              onClick={() => {
                const w = parseFloat(weight);
                if (!Number.isFinite(w) || w <= 0) return;
                addBodyMetrics({
                  localDate: getLocalDateString(),
                  recordedAtUtc: new Date().toISOString(),
                  weightGrams: Math.round(profile.unitSystem === 'imperial' ? w * 453.59237 : w * 1000),
                  heightCm: profile.heightCm,
                  waistCm: null,
                  bodyFatPct: null,
                  bodyFatType: 'average',
                  muscleRatePct: null,
                  bodyWaterPct: null,
                  boneMassGrams: null,
                  visceralFat: null,
                  notes: null,
                });
                flash(`Updated weight to ${w} ${profile.unitSystem === 'imperial' ? 'lb' : 'kg'}`);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-volt px-3 font-display text-xs font-bold text-volt-ink"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </GritDialog>
  );
}
