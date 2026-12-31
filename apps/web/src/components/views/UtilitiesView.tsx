'use client';

import {
  Bell,
  BellOff,
  Droplets,
  Footprints,
  HeartPulse,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { useWorkspace } from '@/components/WorkspaceProvider';
import {
  formatClock12h,
  formatWater,
  getLocalDateString,
  makeId,
} from '@/lib/constants';
import type { HeartRateContext } from '@/lib/types';

export function UtilitiesView() {
  const {
    workspace,
    adjustWater,
    adjustSteps,
    addHeartRate,
    updateTrackingSettings,
    saveReminder,
    deleteReminder,
    showToast,
  } = useWorkspace();

  const { trackingSettings } = workspace;
  const todayKey = getLocalDateString();

  const [bpmInput, setBpmInput] = useState('');
  const [hrCtx, setHrCtx] = useState<HeartRateContext>('resting');
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('09:00');

  const todayMl = useMemo(
    () =>
      Math.max(
        0,
        workspace.hydrationLogs
          .filter((l) => !l.deletedAt && l.localDate === todayKey)
          .reduce((a, b) => a + b.amountMl, 0),
      ),
    [workspace.hydrationLogs, todayKey],
  );
  const todaySteps = useMemo(
    () =>
      Math.max(
        0,
        workspace.stepLogs
          .filter((l) => !l.deletedAt && l.localDate === todayKey)
          .reduce((a, b) => a + b.steps, 0),
      ),
    [workspace.stepLogs, todayKey],
  );
  const hrLogs = useMemo(
    () => workspace.heartRateLogs.filter((h) => !h.deletedAt).slice(0, 8),
    [workspace.heartRateLogs],
  );

  const reminders = useMemo(
    () => workspace.reminders.filter((r) => !r.deletedAt),
    [workspace.reminders],
  );

  const handleToggleReminder = (id: string, next: boolean) => {
    const r = reminders.find((x) => x.id === id);
    if (!r) return;
    saveReminder({
      ...r,
      enabled: next,
      version: r.version + 1,
      updatedAt: new Date().toISOString(),
    });
    showToast(`${r.title} turned ${next ? 'ON' : 'OFF'} for your Android app.`);
  };

  const handleAddCustomReminder = () => {
    if (!newTitle.trim()) return;
    const [hh, mm] = newTime.split(':').map((n) => parseInt(n, 10));
    const now = new Date().toISOString();
    saveReminder({
      id: makeId('rem'),
      templateKey: 'custom',
      title: newTitle.trim(),
      body: 'Reminder synced from gritlog web.',
      enabled: true,
      scheduleType: 'daily_time',
      intervalMinutes: 60,
      startHour: Number.isFinite(hh) ? hh : 9,
      startMinute: Number.isFinite(mm) ? mm : 0,
      endHour: 22,
      endMinute: 0,
      days: [0, 1, 2, 3, 4, 5, 6],
      targetValue: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    setNewTitle('');
    showToast('Reminder added — syncs to your Android phone.');
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Alerts &amp; Vitals</h1>
        <p className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] text-ink-secondary">
          <BellOff className="h-3.5 w-3.5 text-volt" />
          No desktop notifications — switches update your Android app on sync
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Water */}
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center gap-2">
            <Droplets className="h-4 w-4 text-volt" />
            <h2 className="font-display text-base font-bold">Drink Water</h2>
          </div>
          <p className="font-display text-2xl font-bold tabular-nums">
            {formatWater(todayMl, trackingSettings.waterUnit)}
          </p>
          <div className="flex gap-2">
            {[250, 500, 750].map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => adjustWater(ml)}
                className="flex-1 rounded-lg border border-line bg-elevated py-2 font-mono text-xs font-bold hover:border-volt"
              >
                +{trackingSettings.waterUnit === 'oz' ? `${Math.round(ml / 29.5735)}oz` : `${ml}`}
              </button>
            ))}
          </div>
        </section>

        {/* Steps */}
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Footprints className="h-4 w-4 text-volt" />
              <h2 className="font-display text-base font-bold">Step Count</h2>
            </div>
            <input
              type="checkbox"
              aria-label="Enable Step Count"
              checked={trackingSettings.stepsEnabled}
              onChange={(e) => updateTrackingSettings({ ...trackingSettings, stepsEnabled: e.target.checked })}
              className="h-4 w-4 accent-volt"
            />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums">
            {todaySteps.toLocaleString()}{' '}
            <span className="font-mono text-xs font-normal text-ink-muted">
              / {trackingSettings.dailyStepGoal.toLocaleString()}
            </span>
          </p>
          <div className="flex gap-2">
            {[500, 1000, 2500].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => adjustSteps(n)}
                className="flex-1 rounded-lg border border-line bg-elevated py-2 font-mono text-xs font-bold hover:border-volt"
              >
                +{n}
              </button>
            ))}
          </div>
        </section>

        {/* Heart Rate */}
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HeartPulse className="h-4 w-4 text-volt" />
              <h2 className="font-display text-base font-bold">Heart Rate</h2>
            </div>
            <input
              type="checkbox"
              aria-label="Enable Heart Rate"
              checked={trackingSettings.heartRateEnabled}
              onChange={(e) => updateTrackingSettings({ ...trackingSettings, heartRateEnabled: e.target.checked })}
              className="h-4 w-4 accent-volt"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              value={bpmInput}
              onChange={(e) => setBpmInput(e.target.value)}
              placeholder="BPM"
              className="w-20 rounded-lg border border-line bg-elevated px-2.5 py-2 font-mono text-sm text-ink"
            />
            <select
              value={hrCtx}
              onChange={(e) => setHrCtx(e.target.value as HeartRateContext)}
              className="flex-1 rounded-lg border border-line bg-elevated px-2 py-2 text-xs text-ink"
            >
              <option value="resting">Resting</option>
              <option value="general">General</option>
              <option value="post_workout">Post-Workout</option>
            </select>
            <button
              type="button"
              onClick={() => {
                const bpm = parseInt(bpmInput, 10);
                if (!Number.isFinite(bpm) || bpm < 30 || bpm > 250) return;
                addHeartRate(bpm, hrCtx);
                setBpmInput('');
                showToast('Heart rate logged.');
              }}
              className="rounded-lg bg-volt px-3 font-display text-xs font-bold text-volt-ink"
            >
              Log
            </button>
          </div>
          {hrLogs[0] && (
            <p className="font-mono text-xs text-ink-secondary tabular-nums">
              Latest: <strong className="text-ink">{hrLogs[0].bpm} bpm</strong> ({hrLogs[0].context})
            </p>
          )}
        </section>
      </div>

      {/* App Notification Switches (Synced to Android) */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Bell className="h-4 w-4 text-volt" />
              Phone Reminder Switches
            </h2>
            <p className="text-xs text-ink-muted">
              Changes made here update your Android app automatically on sync — desktop stays silent.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-volt-soft px-2.5 py-1 font-mono text-[10px] font-bold text-volt">
            <Smartphone className="h-3 w-3" /> ANDROID ONLY
          </span>
        </div>

        <div className="space-y-2.5">
          {reminders.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-elevated px-4 py-3"
            >
              <div className="min-w-0">
                <p className="font-display text-sm font-bold">{r.title}</p>
                <p className="font-mono text-[11px] text-ink-muted">
                  {r.scheduleType === 'interval'
                    ? `Every ${r.intervalMinutes}m · ${formatClock12h(r.startHour, r.startMinute)}–${formatClock12h(r.endHour, r.endMinute)}`
                    : `Daily at ${formatClock12h(r.startHour, r.startMinute)}`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs">
                  <span className={r.enabled ? 'font-bold text-volt' : 'text-ink-muted'}>
                    {r.enabled ? 'ON' : 'OFF'}
                  </span>
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={(e) => handleToggleReminder(r.id, e.target.checked)}
                    className="h-4 w-4 accent-volt"
                  />
                </label>
                {r.templateKey !== 'water' && (
                  <button
                    type="button"
                    aria-label={`Delete ${r.title}`}
                    onClick={() => deleteReminder(r.id)}
                    className="text-error hover:opacity-80"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New reminder (e.g. Evening Stretch)"
            className="min-w-52 flex-1 rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink"
          />
          <input
            type="time"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
            className="rounded-lg border border-line bg-elevated px-3 py-2 font-mono text-xs text-ink"
          />
          <button
            type="button"
            onClick={handleAddCustomReminder}
            className="inline-flex items-center gap-1.5 rounded-lg bg-volt px-4 py-2 font-display text-xs font-bold text-volt-ink"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Alert
          </button>
        </div>
      </section>
    </div>
  );
}
