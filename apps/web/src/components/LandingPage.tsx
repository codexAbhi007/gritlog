'use client';

import {
  Activity,
  ArrowRight,
  BarChart3,
  BellOff,
  CalendarCheck2,
  Check,
  Cloud,
  Download,
  Dumbbell,
  Flame,
  Layers,
  ShieldCheck,
  Smartphone,
  Utensils,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { APK_DOWNLOAD_URL } from '@/lib/constants';
import { GritLogo } from './GritLogo';
import { useWorkspace } from './WorkspaceProvider';

const FEATURES = [
  {
    icon: Dumbbell,
    title: '897 Offline Exercises',
    desc: 'Searchable muscle, equipment & pin-loaded machine catalog with Start/Peak photos and all 9 tracking modes.',
  },
  {
    icon: Layers,
    title: 'Periodized Programs',
    desc: 'Rule-based multi-phase splits or custom phase chains driving Today’s workout and progressive overload.',
  },
  {
    icon: Utensils,
    title: 'Fuel & Macros',
    desc: '30 everyday & Indian staples, custom food CRUD, inline serving edits, Copy Prev day, and 7/14D trends.',
  },
  {
    icon: CalendarCheck2,
    title: 'Discipline Habit Tracker',
    desc: 'Original Check-in (Build / Avoid) and Quota habits with streak metrics, 14-week grids, and alarm alerts.',
  },
  {
    icon: BarChart3,
    title: 'Body Analytics & Heatmap',
    desc: 'Average or Subcutaneous + Visceral fat tracking, e1RM curves, volume charts, and 7 fitness calculators.',
  },
  {
    icon: Activity,
    title: 'Health Connect & Vitals',
    desc: 'Sync 18 on-device Android metrics — steps, heart rate, sleep, HRV, SpO2, VO2 Max, and body composition.',
  },
] as const;

const SHOWCASE_CARDS = [
  {
    tag: 'TODAY',
    title: 'Command Center',
    caption: 'Activity Grid heatmap with month/weekday labels, concentric Water & Steps dial, Daily Fuel bars, and active Habits.',
    image: '/intro/workout.jpg',
    stats: ['14-wk Grid', 'Arc Dial', 'Quick Log'],
  },
  {
    tag: 'ANALYTICS',
    title: 'Strength & Body Trends',
    caption: 'Track e1RM progression, weekly tonnage, composition trends, and interactive muscle distribution.',
    image: '/intro/progress.jpg',
    stats: ['e1RM Curves', '7 Calculators', 'PDF Reports'],
  },
  {
    tag: 'NUTRITION',
    title: 'Fuel & Macros',
    caption: 'Fast gram-level logging with custom foods, saved meals, and synced daily calorie targets.',
    image: '/intro/nutrition.jpg',
    stats: ['30 Staples', 'Copy Prev', '7/14D Trend'],
  },
  {
    tag: 'PRIVACY',
    title: 'Local-First Ownership',
    caption: 'SQLite v11 offline core with optional Google OAuth + PostgreSQL cloud sync protected by Row Level Security.',
    image: '/intro/privacy.jpg',
    stats: ['Zero Lock-in', 'JSON Backup', 'RLS Isolated'],
  },
] as const;

export function LandingPage() {
  const { user, signInWithGoogle, enterDemoMode } = useWorkspace();
  const router = useRouter();

  const handleOpenApp = () => {
    if (!user) enterDemoMode();
    router.push('/app');
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-canvas text-ink">
      <div className="grid-backdrop pointer-events-none fixed inset-0 opacity-60" aria-hidden="true" />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <GritLogo size={28} />
            <span className="font-display text-lg font-bold tracking-tight">gritlog</span>
            <span className="hidden rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[10px] font-medium text-ink-secondary sm:inline-block">
              v0.9.0 · DB v11
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 text-sm text-ink-secondary md:flex">
            <a href="#features" className="transition-colors hover:text-ink">Features</a>
            <a href="#screenshots" className="transition-colors hover:text-ink">Preview</a>
            <a href="#sync" className="transition-colors hover:text-ink">Cloud Sync</a>
            <a href="#download" className="transition-colors hover:text-ink">Download</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href={APK_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 font-mono text-[11px] font-semibold text-ink transition-colors hover:border-line-strong sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              APK
            </a>
            {user ? (
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-lg bg-volt px-4 py-2 font-display text-xs font-bold text-volt-ink transition-transform active:scale-[0.98]"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 rounded-lg bg-volt px-4 py-2 font-display text-xs font-bold text-volt-ink transition-transform active:scale-[0.98]"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 sm:px-6 md:grid-cols-12 md:py-24">
          <div className="flex flex-col gap-6 md:col-span-7">
            <p className="motion-rise inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-volt uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-volt" aria-hidden="true" />
              Android-First · Local-First · Cloud Synced
            </p>

            <h1 className="motion-rise motion-delay-1 font-display text-5xl leading-[0.98] font-bold tracking-[-0.04em] sm:text-6xl lg:text-7xl">
              Train offline.
              <br />
              <span className="text-volt">Review everywhere.</span>
            </h1>

            <p className="motion-rise motion-delay-2 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              The minimalist fitness operating system for workouts, 897 exercises, periodized
              programs, macros, habits, and body analytics. Link your Google account once to mirror
              everything between Android and the web.
            </p>

            <div className="motion-rise motion-delay-3 flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => (user ? router.push('/app') : void signInWithGoogle())}
                className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-volt px-6 font-display text-sm font-bold text-volt-ink transition-transform active:scale-[0.98]"
              >
                {user ? 'Open Web Dashboard' : 'Continue with Google'}
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleOpenApp}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-line-strong bg-surface px-5 font-display text-sm font-semibold text-ink transition-colors hover:bg-elevated"
              >
                Try Live Demo
              </button>

              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-line bg-canvas px-5 font-mono text-xs font-semibold text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
              >
                <Download className="h-4 w-4 text-volt" />
                Download Android APK
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 font-mono text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-volt" /> Zero forced login on mobile
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-volt" /> SQLite v11 ↔ Postgres v11
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-volt" /> 20 live accent themes
              </span>
            </div>
          </div>

          {/* Minimalist Interactive Product Mockup */}
          <div className="md:col-span-5">
            <div className="rounded-3xl border border-line-strong bg-surface p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <GritLogo size={22} />
                  <span className="font-display text-sm font-bold">Today</span>
                </div>
                <span className="rounded-full bg-volt-soft px-2.5 py-0.5 font-mono text-[10px] font-bold text-volt">
                  SYNCED
                </span>
              </div>

              <div className="mt-4 space-y-3">
                <div className="rounded-2xl border border-line-strong bg-elevated p-4">
                  <p className="font-mono text-[10px] font-bold tracking-wider text-volt uppercase">
                    12-WEEK LEAN RECOMP · WK 4/12
                  </p>
                  <p className="mt-1 font-display text-xl font-bold">Upper A (Strength)</p>
                  <p className="text-xs text-ink-secondary">4 exercises · 12 sets · 90s rest</p>
                </div>

                {/* Mini Activity Grid Preview */}
                <div className="rounded-2xl border border-line bg-canvas p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="font-display text-xs font-bold">Activity Grid</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-volt">
                      <Flame className="h-3 w-3" /> 6d
                    </span>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    {Array.from({ length: 48 }, (_, i) => {
                      const lvl = [0, 0.28, 0.55, 0.85, 1][(i * 7 + 3) % 5];
                      const active = (i % 3 === 0 || i % 5 === 0) && i < 46;
                      return (
                        <span
                          key={i}
                          className="aspect-square rounded-[3px] bg-elevated"
                          style={
                            active
                              ? { backgroundColor: `color-mix(in srgb, var(--accent-volt) ${Math.round(lvl * 100)}%, transparent)` }
                              : undefined
                          }
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-line bg-canvas p-2.5">
                    <p className="font-mono text-[9px] font-bold text-volt">WORKOUTS</p>
                    <p className="font-display text-lg font-bold tabular-nums">48</p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas p-2.5">
                    <p className="font-mono text-[9px] font-bold text-volt">WEIGHT</p>
                    <p className="font-display text-lg font-bold tabular-nums">76.4</p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas p-2.5">
                    <p className="font-mono text-[9px] font-bold text-volt">HR</p>
                    <p className="font-display text-lg font-bold tabular-nums">61</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
          <div className="mb-10 flex flex-col gap-2">
            <p className="font-mono text-xs font-bold tracking-[0.18em] text-volt uppercase">
              Full Operating System
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Everything you log. Zero bloat.
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <article
                key={title}
                className="card-hover flex flex-col gap-3 rounded-2xl border border-line bg-surface p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong bg-volt-soft text-volt">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-bold tracking-tight">{title}</h3>
                <p className="text-sm leading-relaxed text-ink-secondary">{desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* App Screenshots / Showcase Gallery */}
        <section id="screenshots" className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
          <div className="mb-10 flex flex-col gap-2">
            <p className="font-mono text-xs font-bold tracking-[0.18em] text-volt uppercase">
              Inside gritlog
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Built for gym floors and desktop review.
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {SHOWCASE_CARDS.map((card) => (
              <article
                key={card.tag}
                className="card-hover overflow-hidden rounded-2xl border border-line bg-surface"
              >
                <div className="relative h-52 w-full overflow-hidden border-b border-line bg-canvas">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.image}
                    alt={`${card.title} showcase`}
                    className="h-full w-full object-cover object-center opacity-90"
                    loading="lazy"
                  />
                  <span className="absolute top-3 left-3 rounded-full border border-line-strong bg-canvas/85 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-volt backdrop-blur-sm">
                    {card.tag}
                  </span>
                </div>
                <div className="flex flex-col gap-3 p-5">
                  <h3 className="font-display text-xl font-bold tracking-tight">{card.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">{card.caption}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {card.stats.map((st) => (
                      <span
                        key={st}
                        className="rounded-md border border-line bg-elevated px-2.5 py-1 font-mono text-[10px] font-semibold text-ink-secondary"
                      >
                        {st}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Web vs Mobile Sync Architecture */}
        <section id="sync" className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
          <div className="grid gap-6 rounded-3xl border border-line-strong bg-surface p-6 sm:p-8 lg:grid-cols-3">
            <div className="flex flex-col gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-volt-soft text-volt">
                <Smartphone className="h-5 w-5" />
              </div>
              <h3 className="font-display text-xl font-bold">Android App</h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Run Live Workouts with rest guards &amp; background timer, pull 18 Health Connect
                metrics, and receive real OS reminders &amp; habit alarms offline.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-volt-soft text-volt">
                <Cloud className="h-5 w-5" />
              </div>
              <h3 className="font-display text-xl font-bold">Google OAuth + Postgres</h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Link your Google account in Settings → Cloud Sync. All 18 DB v11 tables mirror to
                Supabase PostgreSQL with strict Row Level Security per user.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-volt-soft text-volt">
                <BellOff className="h-5 w-5" />
              </div>
              <h3 className="font-display text-xl font-bold">Calm Desktop Web</h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Log meals, past workouts, habits, routines, and body metrics with zero desktop
                notifications and no live session launcher. Flip alert switches on web and your
                phone updates automatically.
              </p>
            </div>
          </div>
        </section>

        {/* Download CTA */}
        <section id="download" className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-line-strong bg-elevated p-8 md:flex-row md:items-center">
            <div className="flex flex-col gap-2">
              <span className="inline-flex w-fit items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-volt uppercase">
                <ShieldCheck className="h-4 w-4" /> Free · Local-First · No Ads
              </span>
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Grab the Android APK &amp; sync to web.
              </h2>
              <p className="max-w-xl text-sm text-ink-secondary">
                Install gritlog v0.9.0 directly from GitHub Releases, then link Google inside
                Settings → Cloud Sync whenever you want web access.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-volt px-6 font-display text-sm font-bold text-volt-ink transition-transform active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Download APK
              </a>
              <button
                type="button"
                onClick={handleOpenApp}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-line-strong bg-surface px-5 font-display text-sm font-semibold text-ink hover:bg-canvas"
              >
                Open Web App
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-5 py-7 font-mono text-xs text-ink-muted sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2">
            <GritLogo size={20} />
            <span>gritlog v0.9.0 · SQLite v11 ↔ PostgreSQL v11</span>
          </div>
          <span>Expo SDK 58 · Next.js 16 · Supabase RLS</span>
        </div>
      </footer>
    </div>
  );
}
