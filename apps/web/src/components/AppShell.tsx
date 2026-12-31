'use client';

import {
  Bell,
  Calendar,
  CalendarCheck2,
  ClipboardList,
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

const NAV_GROUPS: {
  label: string;
  items: { key: AppSectionKey; label: string; icon: typeof Home }[];
}[] = [
  {
    label: 'Overview',
    items: [
      { key: 'today', label: 'Today', icon: Home },
      { key: 'analysis', label: 'Analysis', icon: TrendingUp },
    ],
  },
  {
    label: 'Training',
    items: [
      { key: 'workouts', label: 'Workouts', icon: ClipboardList },
      { key: 'programs', label: 'Programs', icon: Layers },
      { key: 'routines', label: 'Routines', icon: Calendar },
      { key: 'exercises', label: 'Exercises', icon: Dumbbell },
    ],
  },
  {
    label: 'Tracking',
    items: [
      { key: 'fuel', label: 'Fuel & Macros', icon: Utensils },
      { key: 'habits', label: 'Habits', icon: CalendarCheck2 },
      { key: 'utilities', label: 'Alerts & Vitals', icon: Bell },
    ],
  },
  {
    label: 'System',
    items: [{ key: 'settings', label: 'Settings', icon: Settings }],
  },
];

const SECTION_TITLES: Record<AppSectionKey, string> = {
  today: 'Today',
  workouts: 'Workouts',
  programs: 'Programs',
  routines: 'Routines',
  exercises: 'Exercises',
  fuel: 'Fuel & Macros',
  habits: 'Habits',
  analysis: 'Analysis',
  utilities: 'Alerts & Vitals',
  settings: 'Settings',
};

export function AppShell() {
  const {
    mode,
    user,
    syncing,
    syncError,
    lastSyncedAt,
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
  const syncTimeLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : null;

  const renderNavGroups = () => (
    <div className="flex flex-col gap-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="space-y-1">
          <p className="px-2.5 pb-0.5 text-[11px] font-medium text-ink-muted">
            {group.label}
          </p>
          {group.items.map(({ key, label, icon: Icon }) => {
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => navigate(key)}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                  active
                    ? 'bg-elevated font-medium text-ink'
                    : 'text-ink-secondary hover:bg-elevated/60 hover:text-ink'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-1.5 bottom-1.5 left-0 w-[2px] rounded-full bg-volt"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-volt' : 'text-ink-muted group-hover:text-ink-secondary'
                  }`}
                  strokeWidth={active ? 2 : 1.75}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <GritSplashLoader visible={showSplash} />
      {mounted && (
        <div className="flex min-h-screen bg-canvas text-ink">
          {/* Desktop Quiet SaaS Sidebar */}
          <aside className="sticky top-0 hidden h-screen w-[228px] shrink-0 flex-col border-r border-line bg-canvas md:flex">
            <Link
              href="/"
              className="flex h-14 items-center gap-2.5 border-b border-line px-4"
            >
              <GritLogo size={24} />
              <span className="font-display text-[16px] font-semibold tracking-tight">
                gritlog
              </span>
            </Link>

            <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-2.5 py-4">
              {renderNavGroups()}
            </nav>

            <div className="space-y-2 border-t border-line p-3">
              {user && (
                <button
                  type="button"
                  onClick={() => navigate('settings')}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-elevated"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-elevated font-mono text-[11px] font-semibold text-volt">
                    {(user.email ?? 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs text-ink-secondary">
                    {user.email ?? 'Google Account'}
                  </span>
                </button>
              )}
              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 font-mono text-[11px] text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
              >
                <Download className="h-3.5 w-3.5 text-volt" />
                Android APK
              </a>
            </div>
          </aside>

          {/* Mobile Drawer */}
          {sidebarOpen && (
            <div className="fixed inset-0 z-40 flex md:hidden">
              <div className="flex w-64 flex-col border-r border-line-strong bg-canvas">
                <div className="flex h-14 items-center justify-between border-b border-line px-4">
                  <div className="flex items-center gap-2">
                    <GritLogo size={22} />
                    <span className="font-display text-base font-semibold">gritlog</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setSidebarOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="flex-1 overflow-y-auto px-2.5 py-4">{renderNavGroups()}</nav>
              </div>
              <button
                type="button"
                aria-label="Dismiss navigation"
                onClick={() => setSidebarOpen(false)}
                className="flex-1 bg-black/60"
              />
            </div>
          )}

          {/* Main Content Area */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-line bg-canvas/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Open menu"
                  onClick={() => setSidebarOpen(true)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface md:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <span className="font-display text-sm font-semibold text-ink">
                  {SECTION_TITLES[section]}
                </span>
                <span className="hidden h-3.5 w-px bg-line sm:inline-block" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => (user ? void refreshCloud() : undefined)}
                  title={syncError ?? undefined}
                  className={`hidden items-center gap-1.5 text-xs sm:inline-flex ${
                    syncError ? 'text-error' : 'text-ink-muted hover:text-ink-secondary'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      syncError ? 'bg-error' : mode === 'cloud' ? 'bg-volt' : 'bg-ink-muted'
                    }`}
                  />
                  <span>
                    {syncError
                      ? 'Sync error · Retry'
                      : mode === 'cloud'
                        ? syncing
                          ? 'Syncing…'
                          : syncTimeLabel
                            ? `Synced ${syncTimeLabel}`
                            : 'Synced'
                        : 'Demo mode'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {user ? (
                  <button
                    type="button"
                    onClick={() => void refreshCloud()}
                    aria-label="Sync now"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="h-8 rounded-lg border border-line-strong bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-volt"
                  >
                    Link Google
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQuickLogOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-volt px-3 font-display text-xs font-semibold text-volt-ink transition-opacity hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.4]" />
                  <span>Quick log</span>
                </button>
              </div>
            </header>

            <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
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
              className="fixed right-5 bottom-5 z-50 rounded-xl border border-line-strong bg-elevated px-4 py-2.5 text-xs font-medium text-ink shadow-xl"
            >
              {toast}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
