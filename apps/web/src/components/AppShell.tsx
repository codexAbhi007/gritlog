'use client';

import {
  Bell,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  Cloud,
  Download,
  Dumbbell,
  Home,
  Layers,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { APK_DOWNLOAD_URL } from '@/lib/constants';
import type { AppSectionKey } from '@/lib/types';
import { GritLogo } from './GritLogo';
import { GritSplashLoader } from './GritSplashLoader';
import { QuickLogDialog } from './QuickLogDialog';
import { useWorkspace } from './WorkspaceProvider';
import { AnalysisView } from './views/AnalysisView';
import { ExercisesView } from './views/ExercisesView';
import { FuelView } from './views/FuelView';
import { HabitsView } from './views/HabitsView';
import { ProgramsView } from './views/ProgramsView';
import { RoutinesView } from './views/RoutinesView';
import { SettingsView } from './views/SettingsView';
import { TodayView } from './views/TodayView';
import { UtilitiesView } from './views/UtilitiesView';
import { WorkoutsView } from './views/WorkoutsView';

const NAV_ITEMS: { key: AppSectionKey; label: string; icon: typeof Home }[] = [
  { key: 'today', label: 'Today', icon: Home },
  { key: 'workouts', label: 'Workouts', icon: ClipboardList },
  { key: 'programs', label: 'Programs', icon: Layers },
  { key: 'routines', label: 'Routines', icon: Calendar },
  { key: 'exercises', label: 'Exercises', icon: Dumbbell },
  { key: 'fuel', label: 'Fuel & Macros', icon: Utensils },
  { key: 'habits', label: 'Habits', icon: CalendarCheck2 },
  { key: 'analysis', label: 'Analysis', icon: TrendingUp },
  { key: 'utilities', label: 'Alerts & Vitals', icon: Bell },
  { key: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell() {
  const {
    mode,
    user,
    syncing,
    syncError,
    toast,
    signInWithGoogle,
    refreshCloud,
  } = useWorkspace();

  const [mounted, setMounted] = useState(false);
  const [splashMinDone, setSplashMinDone] = useState(false);
  const [section, setSection] = useState<AppSectionKey>('today');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    const t = window.setTimeout(() => setSplashMinDone(true), 850);
    return () => window.clearTimeout(t);
  }, []);

  const navigate = (next: AppSectionKey) => {
    setSection(next);
    setSidebarOpen(false);
  };

  const showSplash = !mounted || !splashMinDone || mode === 'loading';

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <GritSplashLoader visible={showSplash} />
      {mounted && (
        <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Persistent Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <Link href="/" className="flex h-16 items-center gap-2.5 border-b border-line px-5">
          <GritLogo size={26} />
          <span className="font-display text-lg font-bold tracking-tight">gritlog</span>
        </Link>

        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => navigate(key)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-volt font-display font-bold text-volt-ink'
                    : 'text-ink-secondary hover:bg-elevated hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-line p-3">
          <a
            href={APK_DOWNLOAD_URL}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-elevated px-3 py-2.5 font-mono text-[11px] font-bold text-ink hover:border-volt"
          >
            <Download className="h-3.5 w-3.5 text-volt" />
            Android APK v0.9.0
          </a>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="flex w-64 flex-col border-r border-line-strong bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <div className="flex items-center gap-2">
                <GritLogo size={24} />
                <span className="font-display text-base font-bold">gritlog</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setSidebarOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
                const active = section === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => navigate(key)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-volt font-bold text-volt-ink' : 'text-ink-secondary hover:bg-elevated'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
          <button
            type="button"
            aria-label="Dismiss navigation"
            onClick={() => setSidebarOpen(false)}
            className="flex-1 bg-black/60"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setSidebarOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => (user ? void refreshCloud() : undefined)}
              title={syncError ?? undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10.5px] font-bold ${
                syncError
                  ? 'border-error bg-error-soft text-error'
                  : 'border-line bg-surface text-ink'
              }`}
            >
              <Cloud className={`h-3.5 w-3.5 ${syncError ? 'text-error' : 'text-volt'}`} />
              <span>
                {syncError
                  ? 'SYNC ERROR · RETRY'
                  : mode === 'cloud'
                    ? syncing
                      ? 'SYNCING…'
                      : 'CLOUD SYNCED'
                    : mode === 'loading'
                      ? 'LOADING…'
                      : 'DEMO WORKSPACE'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => void refreshCloud()}
                aria-label="Sync now"
                className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 font-mono text-[11px] font-semibold text-ink-secondary hover:border-line-strong hover:text-ink"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="h-9 rounded-lg border border-line-strong bg-surface px-3 font-mono text-[11px] font-bold text-ink hover:border-volt"
              >
                Link Google
              </button>
            )}
            <button
              type="button"
              onClick={() => setQuickLogOpen(true)}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-volt px-3 font-display text-xs font-bold text-volt-ink"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
              <span className="hidden sm:inline">Log</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {section === 'today' && (
            <TodayView onNavigate={navigate} onOpenQuickLog={() => setQuickLogOpen(true)} />
          )}
          {section === 'workouts' && <WorkoutsView />}
          {section === 'programs' && <ProgramsView />}
          {section === 'routines' && <RoutinesView />}
          {section === 'exercises' && <ExercisesView />}
          {section === 'fuel' && <FuelView />}
          {section === 'habits' && <HabitsView />}
          {section === 'analysis' && <AnalysisView />}
          {section === 'utilities' && <UtilitiesView />}
          {section === 'settings' && <SettingsView />}
        </main>
      </div>

          <QuickLogDialog open={quickLogOpen} onClose={() => setQuickLogOpen(false)} />

          {toast && (
            <div
              role="status"
              className="fixed right-5 bottom-5 z-50 rounded-xl border border-volt/50 bg-elevated px-4 py-2.5 font-mono text-xs font-bold text-ink shadow-xl"
            >
              {toast}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
