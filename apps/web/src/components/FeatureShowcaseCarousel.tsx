'use client';

import {
  Activity,
  BarChart3,
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  Droplets,
  Dumbbell,
  Flame,
  Layers,
  Pause,
  Play,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Utensils,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import { SpotlightCard } from './react-bits/MotionPrimitives';

const SLIDE_DURATION_MS = 4500;

type SlideId = 'workout' | 'programs' | 'fuel' | 'habits' | 'sync';

interface ShowcaseSlide {
  id: SlideId;
  title: string;
  subtitle: string;
  path: string;
  meta: string;
  icon: typeof Dumbbell;
}

const SLIDES: readonly ShowcaseSlide[] = [
  {
    id: 'workout',
    title: 'Live workout & PRs',
    subtitle: 'Set logging, W/N badges, rest timer, and instant PR flags.',
    path: 'gritlog / workout',
    meta: 'Android · Offline',
    icon: Dumbbell,
  },
  {
    id: 'programs',
    title: 'Periodized splits',
    subtitle: 'Multi-phase programs driving every scheduled day.',
    path: 'gritlog / programs',
    meta: '8-week block',
    icon: Layers,
  },
  {
    id: 'fuel',
    title: 'Fuel & macros',
    subtitle: 'Fast meal logging with custom foods and 7-day rhythm.',
    path: 'gritlog / fuel',
    meta: '2,140 kcal',
    icon: Utensils,
  },
  {
    id: 'habits',
    title: 'Habits & vitals',
    subtitle: 'Daily streaks paired with 18 Health Connect signals.',
    path: 'gritlog / habits',
    meta: 'On-device sync',
    icon: CalendarCheck2,
  },
  {
    id: 'sync',
    title: 'Analytics & sync',
    subtitle: 'e1RM curves, body composition, and optional Postgres RLS.',
    path: 'gritlog / analytics',
    meta: 'SQLite v11',
    icon: BarChart3,
  },
] as const;

function delayStyle(ms: number): CSSProperties {
  return { animationDelay: `${ms}ms` };
}

function WorkoutMockup() {
  const sets = [
    { idx: '1', badge: 'W', label: 'Warmup', load: '60 kg × 10', rir: '—', done: true, pr: false },
    { idx: '2', badge: 'N', label: 'Working', load: '77.5 kg × 8', rir: '2 RIR', done: true, pr: false },
    { idx: '3', badge: 'N', label: 'Working', load: '82.5 kg × 8', rir: '1 RIR', done: true, pr: true },
    { idx: '4', badge: 'F', label: 'Failure', load: '82.5 kg × 6', rir: '0 RIR', done: false, pr: false },
  ];

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] text-ink-muted">Push B · Set 3 of 4</p>
          <h4 className="mt-1 font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            Barbell Bench Press
          </h4>
          <p className="mt-1 text-xs text-ink-secondary">Chest · Compound · 8–10 reps target</p>
        </div>

        {/* Crisp SVG circular rest timer */}
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5">
          <div className="relative h-11 w-11 shrink-0">
            <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="var(--bg-elevated)"
                strokeWidth="3.5"
              />
              <circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="var(--accent-volt)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="106.8"
                strokeDashoffset="28"
                className="grit-line-draw"
                style={{ '--dash-len': '106.8', '--dash-target': '28' } as CSSProperties}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-medium text-ink tabular-nums">
              1:12
            </span>
          </div>
          <div className="leading-tight">
            <p className="text-[11px] font-medium text-ink">Rest timer</p>
            <p className="font-mono text-[10px] text-ink-muted">Auto 90s</p>
          </div>
        </div>
      </div>

      {/* Set table */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="grid grid-cols-12 border-b border-line px-3.5 py-2 font-mono text-[10px] text-ink-muted">
          <span className="col-span-2">Set</span>
          <span className="col-span-5">Load &amp; reps</span>
          <span className="col-span-3">Effort</span>
          <span className="col-span-2 text-right">Log</span>
        </div>
        <div className="divide-y divide-line">
          {sets.map((s, i) => (
            <div
              key={s.idx}
              className={`grid grid-cols-12 items-center px-3.5 py-2.5 text-xs ${
                s.pr ? 'bg-volt-soft/60' : s.done ? 'bg-canvas/35' : ''
              }`}
            >
              <div className="col-span-2 flex items-center gap-2">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono text-[10px] font-semibold ${
                    s.badge === 'W'
                      ? 'bg-elevated text-ink-muted'
                      : s.badge === 'F'
                        ? 'bg-burn/15 text-burn'
                        : 'bg-volt/15 text-volt'
                  }`}
                >
                  {s.badge}
                </span>
              </div>
              <div className="col-span-5 flex flex-wrap items-center gap-2 font-mono text-ink tabular-nums">
                <span className={s.done ? 'text-ink' : 'text-ink-muted'}>{s.load}</span>
                {s.pr ? (
                  <span
                    className="grit-check-pop inline-flex items-center gap-1 rounded bg-volt px-1.5 py-0.5 font-sans text-[10px] font-semibold text-volt-ink"
                    style={delayStyle(260)}
                  >
                    <Trophy className="h-2.5 w-2.5" />
                    PR
                  </span>
                ) : null}
              </div>
              <span className="col-span-3 font-mono text-[11px] text-ink-secondary tabular-nums">
                {s.rir}
              </span>
              <div className="col-span-2 flex justify-end">
                {s.done ? (
                  <span
                    className="grit-check-pop inline-flex h-6 w-6 items-center justify-center rounded-md bg-volt text-volt-ink"
                    style={delayStyle(100 + i * 90)}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                ) : (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-line-strong text-ink-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-line-strong" />
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
          <TrendingUp className="h-3.5 w-3.5 text-volt" />
          Est. 1RM <strong className="text-ink">104.5 kg</strong> (+2.5 kg)
        </span>
        <span className="font-mono text-ink-muted tabular-nums">Session volume · 3,420 kg</span>
      </div>
    </div>
  );
}

function ProgramsMockup() {
  const phases = [
    { name: 'Phase 1 · Metabolic Cut', weeks: 'Wk 1–3', reps: '10–15 reps · 2 RIR', pct: 38, active: true },
    { name: 'Phase 2 · Strength Anchor', weeks: 'Wk 4–6', reps: '6–8 reps · 1 RIR', pct: 0, active: false },
    { name: 'Phase 3 · Deload', weeks: 'Wk 7–8', reps: '12 reps · 4 RIR', pct: 0, active: false },
  ];

  const days = [
    { code: 'Mon', label: 'Push A', state: 'done' },
    { code: 'Tue', label: 'Pull A', state: 'done' },
    { code: 'Wed', label: 'Legs A', state: 'done' },
    { code: 'Thu', label: 'Push B', state: 'today' },
    { code: 'Fri', label: 'Pull B', state: 'next' },
    { code: 'Sat', label: 'Legs B', state: 'next' },
  ];

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] text-volt">Active program · Week 1 of 8</p>
          <h4 className="mt-1 font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            Cut · 6 Day PPL
          </h4>
          <p className="mt-1 text-xs text-ink-secondary">3 phases · 18 split days · PDF export ready</p>
        </div>
        <span className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-secondary tabular-nums">
          +2.5 kg progression
        </span>
      </div>

      {/* Phase timeline */}
      <div className="space-y-3 rounded-xl border border-line bg-surface p-4">
        {phases.map((p, i) => (
          <div key={p.name} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={p.active ? 'font-medium text-ink' : 'text-ink-muted'}>
                {p.name}
              </span>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">{p.weeks}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
              <div
                className="grit-bar-fill h-full rounded-full"
                style={{
                  width: p.active ? `${p.pct}%` : '100%',
                  backgroundColor: p.active
                    ? 'var(--accent-volt)'
                    : 'color-mix(in srgb, var(--border-strong) 75%, transparent)',
                  opacity: p.active ? 1 : 0.45,
                  animationDelay: `${i * 90}ms`,
                }}
              />
            </div>
            <p className="font-mono text-[10px] text-ink-muted">{p.reps}</p>
          </div>
        ))}
      </div>

      {/* Weekly split pills */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {days.map((d) => (
          <div
            key={d.code}
            className={`rounded-lg border px-2.5 py-2 text-center ${
              d.state === 'today'
                ? 'border-volt bg-volt-soft text-ink'
                : d.state === 'done'
                  ? 'border-line bg-surface text-ink-secondary'
                  : 'border-line bg-canvas/60 text-ink-muted'
            }`}
          >
            <p className="font-mono text-[10px] text-ink-muted">{d.code}</p>
            <p className="mt-0.5 font-display text-xs font-semibold">{d.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function FuelMockup() {
  const macros = [
    { label: 'Protein', value: '142 / 160 g', pct: 89, color: 'var(--macro-protein)' },
    { label: 'Carbs', value: '198 / 265 g', pct: 75, color: 'var(--macro-carbs)' },
    { label: 'Fat', value: '52 / 75 g', pct: 69, color: 'var(--macro-fat)' },
  ];

  const meals = [
    { name: 'Greek yogurt & whey bowl', time: '08:20', kcal: '480' },
    { name: 'Chicken rice bowl', time: '13:15', kcal: '760' },
    { name: 'Paneer wrap & eggs', time: '19:40', kcal: '900' },
  ];

  const weekBars = [78, 86, 92, 81, 95, 72, 87];

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] text-ink-muted">Daily fuel · 310 kcal remaining</p>
          <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink tabular-nums sm:text-3xl">
            2,140 <span className="text-base font-normal text-ink-muted">/ 2,450 kcal</span>
          </p>
        </div>
        <span className="rounded-md border border-line bg-surface px-2.5 py-1 font-mono text-[10px] text-ink-secondary">
          Copy prev day
        </span>
      </div>

      {/* Macro bars */}
      <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3">
        {macros.map((m, i) => (
          <div key={m.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink">{m.label}</span>
              <span className="font-mono text-[10px] text-ink-muted tabular-nums">{m.pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
              <div
                className="grit-bar-fill h-full rounded-full"
                style={{
                  width: `${m.pct}%`,
                  backgroundColor: m.color,
                  animationDelay: `${i * 80}ms`,
                }}
              />
            </div>
            <p className="font-mono text-[10px] text-ink-secondary tabular-nums">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Meals + 7-day mini sparkline */}
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface sm:col-span-8">
          {meals.map((meal) => (
            <div key={meal.name} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{meal.name}</p>
                <p className="font-mono text-[10px] text-ink-muted">{meal.time}</p>
              </div>
              <span className="shrink-0 font-mono text-xs text-ink tabular-nums">
                {meal.kcal} <span className="text-ink-muted">kcal</span>
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-3.5 sm:col-span-4">
          <div className="flex items-center justify-between text-[10px] text-ink-muted">
            <span className="font-mono">7d avg</span>
            <span className="font-mono text-ink tabular-nums">2,190</span>
          </div>
          <div className="mt-3 flex h-20 items-end justify-between gap-1.5">
            {weekBars.map((h, i) => (
              <div
                key={i}
                className="grit-bar-col flex-1 rounded-sm"
                style={{
                  height: `${h}%`,
                  backgroundColor:
                    i === weekBars.length - 1
                      ? 'var(--accent-volt)'
                      : 'color-mix(in srgb, var(--ink-secondary) 28%, transparent)',
                  animationDelay: `${i * 55}ms`,
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between font-mono text-[9px] text-ink-muted">
            <span>M</span>
            <span>T</span>
            <span>W</span>
            <span>T</span>
            <span>F</span>
            <span>S</span>
            <span className="text-volt">S</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function HabitsMockup() {
  const habits = [
    { name: 'Creatine 5g', streak: '18d', quota: '7/7 wk', done: true },
    { name: 'Read 20 min', streak: '12d', quota: '5/7 wk', done: true },
    { name: 'Mobility work', streak: '6d', quota: '3/5 wk', done: false },
  ];

  const vitals = [
    { label: 'Resting HR', value: '61', unit: 'bpm' },
    { label: 'Sleep', value: '7h 24m', unit: '' },
    { label: 'HRV', value: '58', unit: 'ms' },
    { label: 'SpO2', value: '98', unit: '%' },
  ];

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="grid gap-4 sm:grid-cols-12">
        {/* Habit list */}
        <div className="flex flex-col gap-2.5 sm:col-span-7">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink">Active habits</span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-volt tabular-nums">
              <Flame className="h-3.5 w-3.5" /> 2 of 3
            </span>
          </div>

          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {habits.map((h, i) => (
              <div key={h.name} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  {h.done ? (
                    <span
                      className="grit-check-pop inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-volt text-volt-ink"
                      style={delayStyle(100 + i * 90)}
                    >
                      <Check className="h-3 w-3" strokeWidth={2.6} />
                    </span>
                  ) : (
                    <span className="inline-flex h-5 w-5 shrink-0 rounded-md border border-line-strong" />
                  )}
                  <div className="min-w-0">
                    <p className={`truncate text-xs font-medium ${h.done ? 'text-ink' : 'text-ink-secondary'}`}>
                      {h.name}
                    </p>
                    <p className="font-mono text-[10px] text-ink-muted">{h.quota}</p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-ink-secondary tabular-nums">
                  {h.streak}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Semicircular hydration gauge echo */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface p-4 sm:col-span-5">
          <svg viewBox="0 0 180 102" className="w-full max-w-[172px]" aria-hidden="true">
            <path
              d="M 18 90 A 72 72 0 0 1 162 90"
              fill="none"
              stroke="var(--bg-elevated)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 18 90 A 72 72 0 0 1 162 90"
              fill="none"
              stroke="var(--accent-volt)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray="226"
              strokeDashoffset="56"
              className="grit-line-draw"
              style={{ '--dash-len': '226', '--dash-target': '56' } as CSSProperties}
            />
          </svg>
          <div className="-mt-9 text-center">
            <Droplets className="mx-auto mb-1 h-4 w-4 text-volt" />
            <p className="font-display text-lg font-semibold text-ink tabular-nums">2,250 ml</p>
            <p className="font-mono text-[10px] text-ink-muted tabular-nums">75% of 3,000 ml</p>
          </div>
        </div>
      </div>

      {/* Health Connect vitals strip */}
      <div className="rounded-xl border border-line bg-surface p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink">
            <Activity className="h-3.5 w-3.5 text-volt" />
            Health Connect
          </span>
          <span className="font-mono text-[10px] text-ink-muted">18 signals mirrored</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {vitals.map((v) => (
            <div key={v.label} className="rounded-lg border border-line bg-canvas px-2.5 py-2">
              <p className="text-[10px] text-ink-muted">{v.label}</p>
              <p className="mt-0.5 font-mono text-sm font-medium text-ink tabular-nums">
                {v.value}
                {v.unit ? <span className="ml-0.5 text-[10px] text-ink-muted">{v.unit}</span> : null}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SyncMockup() {
  const checks = [
    { icon: Database, label: 'SQLite v11 local store', detail: 'Zero forced sign-in' },
    { icon: ShieldCheck, label: 'Supabase Postgres RLS', detail: 'Per-user isolated rows' },
    { icon: Check, label: 'Web alert toggles', detail: 'Applied on Android OS' },
  ];

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      {/* e1RM Curve */}
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] text-ink-muted">Estimated 1RM · Bench Press</p>
            <p className="mt-0.5 font-display text-xl font-semibold text-ink tabular-nums">
              104.5 kg <span className="font-mono text-xs font-medium text-volt">+11.2%</span>
            </p>
          </div>
          <div className="flex gap-3 font-mono text-[10px] text-ink-muted tabular-nums">
            <span>
              Visceral <strong className="text-ink">7</strong>
            </span>
            <span>
              Subcut. <strong className="text-ink">14.2%</strong>
            </span>
          </div>
        </div>

        <svg viewBox="0 0 360 112" className="mt-3 h-28 w-full" aria-hidden="true">
          <defs>
            <linearGradient id="grit-curve-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent-volt)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent-volt)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[28, 60, 92].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="360"
              y2={y}
              stroke="var(--border-subtle)"
              strokeDasharray="3 4"
            />
          ))}
          <path
            d="M 8 90 C 52 84, 78 72, 118 68 C 162 63, 192 50, 232 46 C 272 41, 304 28, 352 18 L 352 108 L 8 108 Z"
            fill="url(#grit-curve-fill)"
          />
          <path
            d="M 8 90 C 52 84, 78 72, 118 68 C 162 63, 192 50, 232 46 C 272 41, 304 28, 352 18"
            fill="none"
            stroke="var(--accent-volt)"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="grit-line-draw"
            style={{ '--dash-len': '420' } as CSSProperties}
          />
          <circle cx="352" cy="18" r="4.5" fill="var(--accent-volt)" />
          <circle
            cx="352"
            cy="18"
            r="9"
            fill="none"
            stroke="var(--accent-volt)"
            strokeOpacity="0.32"
            strokeWidth="1.5"
          />
        </svg>
        <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-muted tabular-nums">
          <span>Oct · 94.0 kg</span>
          <span>Nov · 98.5 kg</span>
          <span className="text-ink">Dec · 104.5 kg</span>
        </div>
      </div>

      {/* Sync ledger */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        {checks.map(({ icon: Icon, label, detail }) => (
          <div key={label} className="rounded-xl border border-line bg-surface p-3">
            <Icon className="h-3.5 w-3.5 text-volt" strokeWidth={1.9} />
            <p className="mt-2 text-xs font-medium text-ink">{label}</p>
            <p className="mt-0.5 font-mono text-[10px] text-ink-muted">{detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function renderSlideMockup(id: SlideId) {
  switch (id) {
    case 'workout':
      return <WorkoutMockup />;
    case 'programs':
      return <ProgramsMockup />;
    case 'fuel':
      return <FuelMockup />;
    case 'habits':
      return <HabitsMockup />;
    case 'sync':
      return <SyncMockup />;
  }
}

export function FeatureShowcaseCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isManualPaused, setIsManualPaused] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);

  const swipeStartXRef = useRef<number | null>(null);
  const elapsedMsRef = useRef<number>(0);
  const desktopBarRef = useRef<HTMLDivElement | null>(null);
  const mobileBarRef = useRef<HTMLSpanElement | null>(null);

  const paintBars = useCallback((ratio: number) => {
    const t = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
    if (desktopBarRef.current) desktopBarRef.current.style.transform = t;
    if (mobileBarRef.current) mobileBarRef.current.style.transform = t;
  }, []);

  useEffect(() => {
    const onVis = () => setIsTabHidden(document.visibilityState === 'hidden');
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const resetProgress = useCallback(() => {
    elapsedMsRef.current = 0;
    paintBars(0);
  }, [paintBars]);

  const goTo = useCallback(
    (nextIdx: number) => {
      resetProgress();
      setActiveIndex(((nextIdx % SLIDES.length) + SLIDES.length) % SLIDES.length);
    },
    [resetProgress],
  );

  const goNext = useCallback(() => {
    resetProgress();
    setActiveIndex((prev) => (prev + 1) % SLIDES.length);
  }, [resetProgress]);

  const goPrev = useCallback(() => {
    resetProgress();
    setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }, [resetProgress]);

  const isRunning = !isManualPaused && !isTabHidden;

  // Single source-of-truth clock: drives both the progress bar transform and
  // exact fixed-interval slide changes with zero drift, skips, or cut slides.
  useEffect(() => {
    if (!isRunning) {
      paintBars(elapsedMsRef.current / SLIDE_DURATION_MS);
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - lastTs));
      lastTs = now;
      elapsedMsRef.current += dt;

      if (elapsedMsRef.current >= SLIDE_DURATION_MS) {
        elapsedMsRef.current = 0;
        paintBars(0);
        setActiveIndex((prev) => (prev + 1) % SLIDES.length);
      } else {
        paintBars(elapsedMsRef.current / SLIDE_DURATION_MS);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    paintBars(elapsedMsRef.current / SLIDE_DURATION_MS);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isRunning, paintBars]);

  const activeSlide = SLIDES[activeIndex];

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    swipeStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null) return;
    const delta = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return (
    <section
      id="preview"
      aria-roledescription="carousel"
      aria-label="Inside gritlog feature showcase"
      className="mx-auto max-w-6xl px-5 py-16 sm:px-8"
      onKeyDown={handleKeyDown}
    >
      {/* Section Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Inside gritlog.
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Live walkthrough of the screens you actually use every day.
          </p>
        </div>

        {/* Quiet minimal carousel controls */}
        <div className="flex items-center gap-1.5">
          <span className="mr-2 font-mono text-[11px] text-ink-muted tabular-nums">
            {String(activeIndex + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous feature"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsManualPaused((p) => !p)}
            aria-label={isManualPaused ? 'Resume auto-advance' : 'Pause auto-advance'}
            aria-pressed={isManualPaused}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
          >
            {isManualPaused ? (
              <Play className="h-3.5 w-3.5" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next feature"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Split Stage */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Right Preview Window first on mobile, right on desktop */}
        <div
          className="order-1 flex flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_24px_64px_rgba(0,0,0,0.38)] lg:order-2 lg:col-span-7"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          {/* Quiet window chrome */}
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-line bg-canvas px-4">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-line-strong" />
              <span className="h-2 w-2 rounded-full bg-line-strong" />
              <span className="h-2 w-2 rounded-full bg-line-strong" />
            </div>
            <span className="font-mono text-[11px] text-ink-muted">{activeSlide.path}</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-ink-secondary">
              <span
                className={`h-1.5 w-1.5 rounded-full bg-volt ${
                  isRunning ? 'opacity-100' : 'opacity-45'
                }`}
              />
              {activeSlide.meta}
            </span>
          </div>

          {/* Animated Mockup Canvas */}
          <SpotlightCard className="flex-1 min-h-[340px] bg-canvas p-5 sm:min-h-[364px] sm:p-6">
            <div
              key={activeSlide.id}
              className="grit-slide-enter flex h-full min-h-[296px] flex-col sm:min-h-[316px]"
              role="group"
              aria-roledescription="slide"
              aria-label={`${activeIndex + 1} of ${SLIDES.length}: ${activeSlide.title}`}
            >
              {renderSlideMockup(activeSlide.id)}
            </div>
          </SpotlightCard>
        </div>

        {/* Left Feature Rail (desktop) / Progress Caption Strip (mobile) */}
        <div className="order-2 flex flex-col justify-between gap-2 lg:order-1 lg:col-span-5">
          {/* Desktop vertical rail */}
          <div className="hidden flex-1 flex-col gap-2 lg:flex">
            {SLIDES.map((slide, idx) => {
              const Icon = slide.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-current={active ? 'true' : undefined}
                  className={`group relative flex flex-1 flex-col justify-center overflow-hidden rounded-xl border px-4 py-3.5 text-left transition-colors ${
                    active
                      ? 'border-line-strong bg-surface'
                      : 'border-transparent bg-transparent hover:border-line hover:bg-surface/45'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        active
                          ? 'border-volt/40 bg-volt-soft text-volt'
                          : 'border-line bg-surface text-ink-muted group-hover:text-ink-secondary'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <span
                        className={`block font-display text-sm font-semibold tracking-tight transition-colors ${
                          active ? 'text-ink' : 'text-ink-secondary group-hover:text-ink'
                        }`}
                      >
                        {slide.title}
                      </span>
                      <span
                        className={`mt-0.5 block text-xs leading-relaxed transition-colors ${
                          active ? 'text-ink-secondary' : 'text-ink-muted'
                        }`}
                      >
                        {slide.subtitle}
                      </span>
                    </div>
                  </div>

                  {/* Linear synced auto-advance progress bar */}
                  {active ? (
                    <div className="absolute inset-x-0 bottom-0 h-[2px] bg-elevated">
                      <div
                        ref={desktopBarRef}
                        className="grit-carousel-bar h-full w-full bg-volt"
                      />
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Mobile compact segmented progress rail + active caption */}
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 lg:hidden">
            <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Feature slides">
              {SLIDES.map((slide, idx) => {
                const active = idx === activeIndex;
                const passed = idx < activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={slide.title}
                    onClick={() => goTo(idx)}
                    className="group py-1.5"
                  >
                    <span className="block h-[3px] w-full overflow-hidden rounded-full bg-elevated">
                      {active ? (
                        <span
                          ref={mobileBarRef}
                          className="grit-carousel-bar block h-full w-full bg-volt"
                        />
                      ) : passed ? (
                        <span className="block h-full w-full bg-volt/50" />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-volt/40 bg-volt-soft text-volt">
                <activeSlide.icon className="h-4 w-4" strokeWidth={1.8} />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-ink">{activeSlide.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                  {activeSlide.subtitle}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
