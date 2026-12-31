'use client';

import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  Download,
  Dumbbell,
  Flame,
  Layers,
  Utensils,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { APK_DOWNLOAD_URL } from '@/lib/constants';
import { GritLogo } from './GritLogo';
import { BlurText, CountUp, ShinyText, SpotlightCard } from './react-bits/MotionPrimitives';
import { useWorkspace } from './WorkspaceProvider';

const CAPABILITIES = [
  { icon: Dumbbell, title: '897 exercises', line: 'Offline catalog with photos and 9 tracking modes.' },
  { icon: Layers, title: 'Periodized splits', line: 'Multi-phase programs driving your daily session.' },
  { icon: Utensils, title: 'Fuel & macros', line: 'Fast meal logging with custom foods and trends.' },
  { icon: CalendarCheck2, title: 'Habit tracker', line: 'Daily streaks, weekly quotas, and phone alarms.' },
  { icon: BarChart3, title: 'Body analytics', line: 'e1RM curves, volume charts, and 7 calculators.' },
  { icon: Activity, title: 'Health Connect', line: '18 on-device Android vitals mirrored automatically.' },
] as const;

const PREVIEW_TABS = [
  {
    id: 'today',
    label: 'Today',
    headline: 'Everything due today in one view.',
    line: 'Active split, 14-week activity grid, water/steps dial, macros, and habits.',
    image: '/intro/workout.jpg',
  },
  {
    id: 'fuel',
    label: 'Fuel',
    headline: 'Log meals in seconds.',
    line: 'Everyday staples, custom foods, serving edits, and 7/14-day macro averages.',
    image: '/intro/nutrition.jpg',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    headline: 'Track strength and composition.',
    line: 'Progressive overload trends, visceral & subcutaneous fat, and PDF reports.',
    image: '/intro/progress.jpg',
  },
  {
    id: 'privacy',
    label: 'Ownership',
    headline: 'Local SQLite first. Cloud optional.',
    line: 'Link Google once to sync Android and web with per-user Postgres RLS.',
    image: '/intro/privacy.jpg',
  },
] as const;

export function LandingPage() {
  const { user, signInWithGoogle, enterDemoMode } = useWorkspace();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<(typeof PREVIEW_TABS)[number]['id']>('today');
  const currentTab = PREVIEW_TABS.find((t) => t.id === activeTab) ?? PREVIEW_TABS[0];

  const handleOpenDemo = () => {
    if (!user) enterDemoMode();
    router.push('/app');
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-canvas text-ink">
      {/* Quiet dot-field backdrop */}
      <div className="dot-field pointer-events-none fixed inset-0 opacity-70" aria-hidden="true" />

      {/* Minimal sticky header */}
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <GritLogo size={24} />
            <span className="font-display text-[17px] font-semibold tracking-tight">gritlog</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-[13px] text-ink-secondary md:flex">
            <a href="#features" className="transition-colors hover:text-ink">Features</a>
            <a href="#preview" className="transition-colors hover:text-ink">Preview</a>
            <a href="#sync" className="transition-colors hover:text-ink">Sync</a>
            <a href="#download" className="transition-colors hover:text-ink">Download</a>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <Link
                href="/app"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-volt px-3.5 font-display text-xs font-semibold text-volt-ink transition-opacity hover:opacity-90"
              >
                Open app
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex h-8 items-center rounded-lg border border-line-strong bg-surface px-3.5 font-display text-xs font-medium text-ink transition-colors hover:border-volt"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* Minimal Centered Hero */}
        <section className="mx-auto flex max-w-5xl flex-col items-center px-5 pt-20 pb-14 text-center sm:px-8 md:pt-28 md:pb-20">
          <ShinyText
            text="Local-first fitness OS for Android & web"
            className="mb-5 font-mono text-xs"
          />

          <h1 className="font-display text-[44px] leading-[1.02] font-semibold tracking-[-0.04em] sm:text-6xl md:text-[72px]">
            <BlurText text="Train offline." delayMs={40} />
            <br />
            <span className="text-ink-secondary">
              <BlurText text="Review on desktop." delayMs={220} />
            </span>
          </h1>

          <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ink-secondary sm:text-base">
            Workouts, nutrition, habits, and 897 exercises in one quiet workspace — synced through your Google account.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => (user ? router.push('/app') : void signInWithGoogle())}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-volt px-6 font-display text-sm font-semibold text-volt-ink transition-transform active:scale-[0.98]"
            >
              {user ? 'Open dashboard' : 'Continue with Google'}
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleOpenDemo}
              className="inline-flex h-11 items-center px-4 text-sm font-medium text-ink-secondary transition-colors hover:text-ink"
            >
              Try demo
            </button>

            <a
              href={APK_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-1.5 px-3 font-mono text-xs text-ink-muted transition-colors hover:text-ink"
            >
              <Download className="h-3.5 w-3.5" />
              Android APK
            </a>
          </div>
        </section>

        {/* Product-First Desktop Workspace Mockup */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_32px_80px_rgba(0,0,0,0.45)]">
            {/* Window bar */}
            <div className="flex h-10 items-center justify-between border-b border-line bg-canvas px-4">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
              </div>
              <span className="font-mono text-[11px] text-ink-muted">gritlog.vercel.app/app</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-ink-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-volt" />
                Synced
              </span>
            </div>

            {/* Simulated Desktop App Layout */}
            <div className="grid md:grid-cols-12">
              {/* Quiet Sidebar */}
              <div className="hidden border-r border-line bg-canvas/50 p-4 md:col-span-3 md:flex md:flex-col md:gap-5 lg:col-span-2">
                <div className="flex items-center gap-2 px-2">
                  <GritLogo size={20} />
                  <span className="font-display text-sm font-semibold">gritlog</span>
                </div>
                <div className="space-y-1 text-xs">
                  {['Today', 'Workouts', 'Programs', 'Routines', 'Fuel', 'Habits', 'Analysis'].map((item, idx) => (
                    <div
                      key={item}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${
                        idx === 0
                          ? 'border-l-2 border-volt bg-elevated font-medium text-ink'
                          : 'text-ink-muted'
                      }`}
                    >
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              {/* Workspace Body */}
              <div className="flex flex-col gap-4 p-5 sm:p-6 md:col-span-9 lg:col-span-10">
                {/* KPI Row */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[
                    { label: 'Workouts', value: 48, suffix: '', sub: '4 this week' },
                    { label: 'Weight', value: 76.4, decimals: 1, suffix: ' kg', sub: 'Goal 72 kg' },
                    { label: 'Resting HR', value: 61, suffix: ' bpm', sub: 'Latest' },
                    { label: 'Daily fuel', value: 2140, suffix: '', sub: 'of 2,450 kcal' },
                  ].map((k) => (
                    <SpotlightCard
                      key={k.label}
                      className="rounded-xl border border-line bg-canvas p-3.5"
                    >
                      <p className="text-[11px] text-ink-muted">{k.label}</p>
                      <p className="mt-1 font-display text-xl font-semibold">
                        <CountUp to={k.value} decimals={k.decimals ?? 0} suffix={k.suffix} />
                      </p>
                      <p className="text-[11px] text-ink-secondary">{k.sub}</p>
                    </SpotlightCard>
                  ))}
                </div>

                {/* Main Split + Grid */}
                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="flex flex-col gap-4 lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-canvas p-4">
                      <div className="space-y-1">
                        <p className="font-mono text-[11px] text-ink-muted">
                          Cut · 6 Day PPL — Week 1 of 8
                        </p>
                        <p className="font-display text-2xl font-semibold tracking-tight">Push B</p>
                        <p className="text-xs text-ink-secondary">4 exercises · 10 sets · 10–15 reps</p>
                      </div>
                      <span className="inline-flex h-9 items-center rounded-lg bg-volt px-4 font-display text-xs font-semibold text-volt-ink">
                        Log past workout
                      </span>
                    </div>

                    <div className="rounded-xl border border-line bg-canvas p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-medium text-ink">Activity grid</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-volt">
                          <Flame className="h-3.5 w-3.5" /> 6
                        </span>
                      </div>
                      <div className="grid grid-cols-14 gap-1.5">
                        {Array.from({ length: 70 }, (_, i) => {
                          const on = (i * 5 + 3) % 11 < 5;
                          const lvl = [0.28, 0.5, 0.78, 1][(i * 3) % 4];
                          return (
                            <span
                              key={i}
                              className="aspect-square rounded-[3px] bg-elevated"
                              style={
                                on
                                  ? {
                                      backgroundColor: `color-mix(in srgb, var(--accent-volt) ${Math.round(lvl * 100)}%, transparent)`,
                                    }
                                  : undefined
                              }
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 rounded-xl border border-line bg-canvas p-4 lg:col-span-4">
                    <span className="text-xs font-medium text-ink">Daily fuel</span>
                    {[
                      { label: 'Protein', pct: 74, txt: '118 / 160g', op: 100 },
                      { label: 'Carbs', pct: 62, txt: '164 / 265g', op: 65 },
                      { label: 'Fat', pct: 48, txt: '36 / 75g', op: 40 },
                    ].map((m) => (
                      <div key={m.label} className="space-y-1.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-ink-secondary">{m.label}</span>
                          <span className="font-mono text-ink-muted tabular-nums">{m.txt}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${m.pct}%`,
                              backgroundColor: `color-mix(in srgb, var(--accent-volt) ${m.op}%, transparent)`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                    <div className="mt-2 border-t border-line pt-3">
                      <span className="text-xs font-medium text-ink">Habits</span>
                      <div className="mt-2 space-y-1.5 text-xs text-ink-secondary">
                        <div className="flex justify-between">
                          <span>Read before bed</span>
                          <span className="font-mono text-volt">12/20</span>
                        </div>
                        <div className="flex justify-between">
                          <span>No late scrolling</span>
                          <span className="font-mono text-ink-muted">4d</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quiet 6-Cell Architectural Hairline Index */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <h2 className="mb-8 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Everything in one system.
          </h2>

          <div className="grid overflow-hidden rounded-2xl border border-line bg-line gap-px sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map(({ icon: Icon, title, line }) => (
              <SpotlightCard
                key={title}
                className="bg-surface p-6 transition-colors hover:bg-elevated/60"
              >
                <Icon className="h-4 w-4 text-volt" strokeWidth={1.8} />
                <h3 className="mt-4 font-display text-base font-semibold tracking-tight">
                  {title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  {line}
                </p>
              </SpotlightCard>
            ))}
          </div>
        </section>

        {/* Interactive Minimal Preview Switcher */}
        <section id="preview" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Inside gritlog.
            </h2>
            <div className="inline-flex rounded-xl border border-line bg-surface p-1">
              {PREVIEW_TABS.map((t) => {
                const active = t.id === activeTab;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-elevated text-ink'
                        : 'text-ink-muted hover:text-ink-secondary'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid items-center gap-6 overflow-hidden rounded-2xl border border-line bg-surface p-4 sm:p-6 md:grid-cols-12">
            <div className="flex flex-col gap-3 px-2 md:col-span-5">
              <h3 className="font-display text-2xl font-semibold tracking-tight">
                {currentTab.headline}
              </h3>
              <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
                {currentTab.line}
              </p>
            </div>
            <div className="overflow-hidden rounded-xl border border-line bg-canvas md:col-span-7">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentTab.image}
                alt={currentTab.headline}
                className="h-64 w-full object-cover object-center sm:h-72"
              />
            </div>
          </div>
        </section>

        {/* Quiet Sync Summary */}
        <section id="sync" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="grid gap-8 border-t border-line pt-12 md:grid-cols-3">
            <div>
              <h3 className="font-display text-base font-semibold">Android app</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Live workout timer, Health Connect vitals, and real OS reminder alarms. Works offline by default.
              </p>
            </div>
            <div>
              <h3 className="font-display text-base font-semibold">Cloud sync</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Link Google once. All 18 SQLite v11 tables mirror to Supabase Postgres with strict RLS.
              </p>
            </div>
            <div>
              <h3 className="font-display text-base font-semibold">Desktop web</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Review trends, log meals and past workouts, and toggle phone alerts without desktop notifications.
              </p>
            </div>
          </div>
        </section>

        {/* Minimal Final CTA */}
        <section id="download" className="mx-auto max-w-6xl px-5 pt-8 pb-24 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-6 border-t border-line pt-12 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Ready when you are.
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Free, local-first, no ads. v0.9.0.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-volt px-5 font-display text-xs font-semibold text-volt-ink transition-transform active:scale-[0.98]"
              >
                <Download className="h-3.5 w-3.5" />
                Download APK
              </a>
              <button
                type="button"
                onClick={handleOpenDemo}
                className="inline-flex h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-xs font-medium text-ink transition-colors hover:bg-elevated"
              >
                Open web app
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-5 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-2">
            <GritLogo size={18} />
            <span>gritlog v0.9.0</span>
          </div>
          <span className="font-mono text-[11px]">SQLite v11 · Postgres RLS · Next.js 16</span>
        </div>
      </footer>
    </div>
  );
}
