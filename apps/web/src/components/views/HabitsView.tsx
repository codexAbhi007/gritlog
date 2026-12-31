'use client';

import {
  Bell,
  Check,
  Minus,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { GritDialog } from '@/components/GritDialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import {
  ACCENT_SWATCHES,
  computeHabitBest,
  computeHabitLogsMap,
  computeHabitRate,
  computeHabitStreak,
  computeHabitWeekTotal,
  formatClock12h,
  getLocalDateString,
  HABIT_CATEGORIES,
  HABIT_COLORS,
  HABIT_UNIT_PRESETS,
  isHabitDoneToday,
  makeId,
  withAlpha,
} from '@/lib/constants';
import type { HabitDirection, HabitKind, HabitReminderTime, HabitRepeatGoal, HabitRow } from '@/lib/types';

type FilterTab = 'all' | 'daily' | 'weekly' | 'quota';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function HabitsView() {
  const { workspace, saveHabit, deleteHabit, toggleHabitDay, setHabitDayValue, showToast } = useWorkspace();
  const [filter, setFilter] = useState<FilterTab>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editing, setEditing] = useState<HabitRow | null>(null);

  const activeAccent =
    ACCENT_SWATCHES.find((s) => s.id === workspace.theme.accentId)?.accent ?? '#C8F135';

  // Composer State
  const [name, setName] = useState('');
  const [kind, setKind] = useState<HabitKind>('tick');
  const [direction, setDirection] = useState<HabitDirection>('build');
  const [repeatGoal, setRepeatGoal] = useState<HabitRepeatGoal>('daily');
  const [targetStr, setTargetStr] = useState('1');
  const [unit, setUnit] = useState('min');
  const [category, setCategory] = useState<string>('Discipline');
  const [color, setColor] = useState(activeAccent);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTimes, setReminderTimes] = useState<HabitReminderTime[]>([]);
  const [draftTime, setDraftTime] = useState('09:00');

  const todayKey = getLocalDateString();
  const habits = useMemo(
    () => workspace.habits.filter((h) => !h.deletedAt && !h.archived),
    [workspace.habits],
  );
  const logsMap = useMemo(() => computeHabitLogsMap(workspace.habitLogs), [workspace.habitLogs]);

  const filtered = useMemo(() => {
    if (filter === 'quota') return habits.filter((h) => h.kind === 'measurable');
    if (filter === 'weekly') return habits.filter((h) => h.kind === 'tick' && h.repeatGoal === 'weekly');
    if (filter === 'daily') return habits.filter((h) => h.kind === 'tick' && h.repeatGoal !== 'weekly');
    return habits;
  }, [habits, filter]);

  const gridMeta = useMemo(() => {
    const weeks = 14;
    const now = new Date();
    const end = new Date(now);
    end.setDate(now.getDate() + (6 - now.getDay()));
    const start = new Date(end);
    start.setDate(end.getDate() - (weeks * 7 - 1));
    const rows: { dateStr: string; isFuture: boolean }[][] = Array.from({ length: 7 }, () => []);
    const mLabels: (string | null)[] = Array(weeks).fill(null);
    for (let w = 0; w < weeks; w++) {
      let mo: number | null = null;
      for (let r = 0; r < 7; r++) {
        const d = new Date(start);
        d.setDate(start.getDate() + w * 7 + r);
        const key = getLocalDateString(d);
        if (d.getDate() === 1) mo = d.getMonth();
        rows[r].push({ dateStr: key, isFuture: key > todayKey });
      }
      if (mo !== null) mLabels[w] = MONTHS[mo];
    }
    if (!mLabels[0] && !mLabels[1]) mLabels[0] = MONTHS[start.getMonth()];
    if (mLabels[weeks - 1]) mLabels[weeks - 1] = null;
    return { rows, mLabels };
  }, [todayKey]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setKind('tick');
    setDirection('build');
    setRepeatGoal('daily');
    setTargetStr('1');
    setUnit('min');
    setCategory('Discipline');
    setColor(activeAccent);
    setReminderEnabled(false);
    setReminderTimes([]);
    setComposerOpen(true);
  };

  const openEdit = (h: HabitRow) => {
    setEditing(h);
    setName(h.name);
    setKind(h.kind);
    setDirection(h.direction);
    setRepeatGoal(h.repeatGoal);
    setTargetStr(String(h.targetValue));
    setUnit(h.unit ?? 'min');
    setCategory(h.category);
    setColor(h.color);
    setReminderEnabled(h.reminderEnabled);
    setReminderTimes(h.reminderTimes);
    setComposerOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    const now = new Date().toISOString();
    saveHabit({
      id: editing?.id ?? makeId('hab'),
      name: name.trim(),
      kind,
      direction: kind === 'tick' ? direction : 'build',
      repeatGoal: kind === 'measurable' ? 'daily' : repeatGoal,
      targetValue: kind === 'tick' && repeatGoal === 'daily' ? 1 : Math.max(1, parseFloat(targetStr) || 1),
      unit: kind === 'measurable' ? unit.trim() || null : null,
      category,
      icon: editing?.icon ?? (kind === 'measurable' ? 'target' : 'check'),
      color,
      reminderEnabled: reminderEnabled && reminderTimes.length > 0,
      reminderTimes,
      sortOrder: editing?.sortOrder ?? habits.length,
      archived: false,
      version: (editing?.version ?? 0) + 1,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
      deletedAt: null,
    });
    setComposerOpen(false);
    showToast('Habit saved — alert preferences sync to your Android app.');
  };

  const handleAddAlertTime = () => {
    const [hh, mm] = draftTime.split(':').map((n) => parseInt(n, 10));
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return;
    setReminderEnabled(true);
    setReminderTimes((prev) => [
      ...prev,
      { id: makeId('ht'), hour: hh, minute: mm, days: [0, 1, 2, 3, 4, 5, 6], alarm: false },
    ]);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Habit Tracker</h1>
          <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
            <Smartphone className="h-3.5 w-3.5 text-volt" />
            Discipline, sleep &amp; avoid habits. Alerts sync to Android (no desktop notifications).
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-volt px-4 font-display text-xs font-bold text-volt-ink"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          New Habit
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'daily', 'weekly', 'quota'] as FilterTab[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-lg border px-3.5 py-1.5 font-mono text-xs font-bold uppercase ${
              filter === f
                ? 'border-volt bg-volt text-volt-ink'
                : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
            }`}
          >
            {f === 'quota' ? 'Quotas' : f}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <p className="font-display text-lg font-bold">No Habits Here Yet</p>
          <p className="mt-1 text-sm text-ink-secondary">
            Track sleep, reading, mobility, or habits to avoid — separate from Water, Steps, Workouts, and Fuel.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((h) => {
            const byDate = logsMap[h.id] ?? {};
            const todayVal = byDate[todayKey] ?? 0;
            const weekVal = computeHabitWeekTotal(byDate);
            const streak = computeHabitStreak(h, byDate);
            const best = computeHabitBest(h, byDate);
            const rate = computeHabitRate(h, byDate);
            const done = isHabitDoneToday(h, todayVal);
            const step = h.kind === 'measurable' && h.targetValue >= 20 ? 5 : 1;
            const cur = h.repeatGoal === 'weekly' ? weekVal : todayVal;
            const pct = Math.min(100, Math.round((cur / Math.max(1, h.targetValue)) * 100));

            return (
              <article
                key={h.id}
                className="flex flex-col gap-3 rounded-2xl border bg-surface p-4"
                style={{ borderColor: done ? withAlpha(h.color, 0.55) : 'var(--border-subtle)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: h.color }}
                      />
                      <h2 className="truncate font-display text-base font-bold">{h.name}</h2>
                      {h.direction === 'quit' && (
                        <span className="rounded bg-error-soft px-1.5 py-0.5 font-mono text-[9px] font-bold text-error">
                          AVOID
                        </span>
                      )}
                      {h.kind === 'measurable' && (
                        <span
                          className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                          style={{ backgroundColor: withAlpha(h.color, 0.16), color: h.color }}
                        >
                          QUOTA
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10.5px] text-ink-muted">
                      <span>{h.category}</span>
                      <span>·</span>
                      <span>{h.repeatGoal === 'weekly' ? `${h.targetValue}×/wk` : h.repeatGoal === 'multiple' ? `${h.targetValue}×/day` : 'Daily'}</span>
                      {h.reminderEnabled && h.reminderTimes.length > 0 && (
                        <Bell className="h-3 w-3" style={{ color: h.color }} />
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {h.kind === 'tick' && h.repeatGoal !== 'multiple' ? (
                      <button
                        type="button"
                        onClick={() => toggleHabitDay(h.id, todayKey)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-display text-xs font-bold"
                        style={
                          done
                            ? { backgroundColor: h.color, borderColor: h.color, color: '#0B0C0B' }
                            : { backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', color: 'var(--ink-secondary)' }
                        }
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                        {done ? 'Done' : 'Log'}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setHabitDayValue(h.id, Math.max(0, todayVal - step), todayKey)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHabitDayValue(h.id, todayVal + step, todayKey)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border"
                          style={{ backgroundColor: withAlpha(h.color, 0.16), borderColor: withAlpha(h.color, 0.5), color: h.color }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(h)}
                      aria-label={`Edit ${h.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteHabit(h.id);
                        showToast('Habit deleted.');
                      }}
                      aria-label={`Delete ${h.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-error hover:border-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {(h.kind === 'measurable' || h.repeatGoal !== 'daily') && (
                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: h.color }} />
                    </div>
                    <span className="font-mono text-[11px] font-bold text-ink-secondary tabular-nums">
                      {cur} / {h.targetValue}{h.unit ? ` ${h.unit}` : ''}
                    </span>
                  </div>
                )}

                {/* 3-Metric Strip */}
                <div className="grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-elevated py-2 text-center">
                  <div>
                    <p className="font-mono text-[9px] font-bold text-ink-muted">STREAK</p>
                    <p className="font-display text-sm font-bold tabular-nums" style={streak > 0 ? { color: h.color } : undefined}>
                      {streak}{h.repeatGoal === 'weekly' ? 'w' : 'd'}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[9px] font-bold text-ink-muted">BEST</p>
                    <p className="font-display text-sm font-bold tabular-nums">
                      {best}{h.repeatGoal === 'weekly' ? 'w' : 'd'}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[9px] font-bold text-ink-muted">
                      {h.repeatGoal === 'weekly' ? '4W RATE' : '30D RATE'}
                    </p>
                    <p className="font-display text-sm font-bold tabular-nums">{rate}%</p>
                  </div>
                </div>

                {/* 14-Week Matrix */}
                <div>
                  <div className="mb-0.5 grid grid-cols-14 gap-1">
                    {gridMeta.mLabels.map((lbl, i) => (
                      <div key={i} className="relative h-3 overflow-visible">
                        {lbl && <span className="absolute left-0 font-mono text-[8.5px] text-ink-muted">{lbl}</span>}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-col gap-1">
                    {gridMeta.rows.map((row, rIdx) => (
                      <div key={rIdx} className="grid grid-cols-14 gap-1">
                        {row.map((cell) => {
                          const v = byDate[cell.dateStr] ?? 0;
                          const target = h.kind === 'tick' && h.repeatGoal !== 'multiple' ? 1 : Math.max(1, h.targetValue);
                          const ratio = v > 0 ? Math.min(1, v / target) : 0;
                          const op = ratio === 0 ? 0 : ratio < 0.35 ? 0.35 : ratio < 0.7 ? 0.65 : 1;
                          return (
                            <button
                              key={cell.dateStr}
                              type="button"
                              disabled={cell.isFuture}
                              title={`${cell.dateStr}: ${v}`}
                              onClick={() => {
                                if (h.kind === 'tick' && h.repeatGoal !== 'multiple') toggleHabitDay(h.id, cell.dateStr);
                                else setHabitDayValue(h.id, v >= h.targetValue ? 0 : h.targetValue, cell.dateStr);
                              }}
                              className={`aspect-square rounded-[3px] border ${
                                cell.dateStr === todayKey ? 'border-ink' : 'border-line'
                              } ${cell.isFuture ? 'opacity-20' : ''}`}
                              style={{ backgroundColor: op > 0 ? withAlpha(h.color, op) : 'var(--bg-elevated)' }}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Composer Dialog */}
      <GritDialog
        open={composerOpen}
        title={editing ? 'Edit Habit' : 'New Habit'}
        subtitle="Alert toggles sync to Android — zero desktop popups"
        onClose={() => setComposerOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Read 20 Pages or No Late-Night Scrolling"
            className="rounded-xl border border-line-strong bg-surface px-4 py-3 font-display text-base font-bold text-ink"
          />

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface p-1">
            {([['tick', 'Check-in'], ['measurable', 'Quota']] as [HabitKind, string][]).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`rounded-lg py-2 font-display text-xs font-bold ${
                  kind === k ? 'bg-volt text-volt-ink' : 'text-ink-secondary'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {kind === 'tick' ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDirection('build')}
                className={`rounded-lg border py-2 text-xs font-bold ${direction === 'build' ? 'border-volt bg-volt-soft text-volt' : 'border-line bg-surface text-ink-secondary'}`}
              >
                Build Routine
              </button>
              <button
                type="button"
                onClick={() => setDirection('quit')}
                className={`rounded-lg border py-2 text-xs font-bold ${direction === 'quit' ? 'border-error bg-error-soft text-error' : 'border-line bg-surface text-ink-secondary'}`}
              >
                Avoid Habit
              </button>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="number"
                value={targetStr}
                onChange={(e) => setTargetStr(e.target.value)}
                placeholder="Daily target"
                className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink"
              />
              <div className="flex flex-wrap gap-1">
                {HABIT_UNIT_PRESETS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`rounded-full border px-2.5 py-1 font-mono text-xs ${unit === u ? 'border-volt bg-volt-soft text-volt' : 'border-line text-ink-secondary'}`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind === 'tick' && (
            <div className="flex flex-wrap items-center gap-2">
              {(['daily', 'multiple', 'weekly'] as HabitRepeatGoal[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setRepeatGoal(g);
                    if (g === 'daily') setTargetStr('1');
                    else if (targetStr === '1') setTargetStr('3');
                  }}
                  className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-bold uppercase ${repeatGoal === g ? 'border-volt bg-volt-soft text-volt' : 'border-line bg-surface text-ink-secondary'}`}
                >
                  {g === 'multiple' ? 'Multi / Day' : g}
                </button>
              ))}
              {repeatGoal !== 'daily' && (
                <input
                  type="number"
                  value={targetStr}
                  onChange={(e) => setTargetStr(e.target.value)}
                  className="w-20 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-ink"
                />
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {HABIT_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-full border px-2.5 py-1 text-xs ${category === c ? 'border-volt bg-volt-soft text-ink' : 'border-line bg-surface text-ink-secondary'}`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {[activeAccent, ...HABIT_COLORS.filter((c) => c.toLowerCase() !== activeAccent.toLowerCase()).slice(0, 7)].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                aria-label={`Color ${hex}`}
                className={`h-7 w-7 rounded-full border-2 ${color.toLowerCase() === hex.toLowerCase() ? 'border-ink' : 'border-transparent'}`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          {/* Alerts for Android App */}
          <div className="rounded-xl border border-line bg-surface p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold">Phone Alerts (Android)</p>
                <p className="text-[11px] text-ink-muted">No desktop notifications — synced to your phone.</p>
              </div>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="h-5 w-5 accent-volt"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="time"
                value={draftTime}
                onChange={(e) => setDraftTime(e.target.value)}
                className="rounded-lg border border-line bg-elevated px-3 py-1.5 font-mono text-xs text-ink"
              />
              <button
                type="button"
                onClick={handleAddAlertTime}
                className="rounded-lg bg-volt px-3 py-1.5 font-display text-xs font-bold text-volt-ink"
              >
                + Add Time
              </button>
            </div>

            {reminderTimes.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {reminderTimes.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg bg-elevated px-3 py-2 text-xs">
                    <span className="font-mono font-bold tabular-nums">{formatClock12h(t.hour, t.minute)}</span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary">
                      <input
                        type="checkbox"
                        checked={t.alarm}
                        onChange={(e) =>
                          setReminderTimes((p) => p.map((x) => (x.id === t.id ? { ...x, alarm: e.target.checked } : x)))
                        }
                        className="accent-volt"
                      />
                      Alarm
                    </label>
                    <button
                      type="button"
                      onClick={() => setReminderTimes((p) => p.filter((x) => x.id !== t.id))}
                      className="text-error"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-11 rounded-xl bg-volt font-display text-sm font-bold text-volt-ink"
          >
            {editing ? 'Save Changes' : 'Create Habit'}
          </button>
        </div>
      </GritDialog>
    </div>
  );
}
