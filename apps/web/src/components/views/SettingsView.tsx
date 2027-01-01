'use client';

import { Cloud, Download, LogOut, Mail, RefreshCw, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useWorkspace } from '@/components/WorkspaceProvider';
import { ACCENT_SWATCHES } from '@/lib/constants';
import { parseBackupToWorkspace } from '@/lib/cloudSync';
import type { AppearanceMode, UnitSystem, WaterUnit } from '@/lib/types';

export function SettingsView() {
  const {
    mode,
    user,
    syncing,
    lastSyncedAt,
    workspace,
    signInWithGoogle,
    signOut,
    refreshCloud,
    updateProfile,
    updateTheme,
    updateTrackingSettings,
    updateWorkoutSettings,
    replaceWorkspace,
    showToast,
  } = useWorkspace();

  const [firstName, setFirstName] = useState(workspace.profile.firstName);
  const [lastName, setLastName] = useState(workspace.profile.lastName);
  const [homeGym, setHomeGym] = useState(workspace.profile.homeGym ?? '');

  useEffect(() => {
    setFirstName(workspace.profile.firstName);
    setLastName(workspace.profile.lastName);
    setHomeGym(workspace.profile.homeGym ?? '');
  }, [workspace.profile.firstName, workspace.profile.lastName, workspace.profile.homeGym]);

  const handleExportJson = () => {
    const payload = {
      format: 'gritlog-backup',
      schemaVersion: 1,
      dbVersion: 11,
      exportedAtUtc: new Date().toISOString(),
      profile: workspace.profile,
      theme: { accentId: workspace.theme.accentId, mode: workspace.theme.appearance },
      trackingSettings: workspace.trackingSettings,
      workoutSettings: workspace.workoutSettings,
      data: {
        customExercises: workspace.customExercises,
        routines: workspace.routines,
        routineDays: workspace.routineDays,
        routineExercises: workspace.routineExercises,
        programs: workspace.programs,
        programPhases: workspace.programPhases,
        workoutSessions: workspace.workoutSessions,
        exerciseLogs: workspace.exerciseLogs,
        foods: workspace.customFoods,
        meals: workspace.meals,
        mealItems: workspace.mealItems,
        reminders: workspace.reminders,
        hydrationLogs: workspace.hydrationLogs,
        bodyMetricsLogs: workspace.bodyMetricsLogs,
        stepLogs: workspace.stepLogs,
        heartRateLogs: workspace.heartRateLogs,
        habits: workspace.habits,
        habitLogs: workspace.habitLogs,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gritlog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON exported.');
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      const nextSnapshot = parseBackupToWorkspace(parsed, workspace);
      if (!nextSnapshot) {
        showToast('Invalid gritlog backup file.');
        return;
      }
      replaceWorkspace(nextSnapshot);
      showToast(mode === 'cloud' ? 'Full backup imported & syncing to cloud.' : 'Full backup imported into demo workspace.');
    } catch {
      showToast('Could not parse JSON backup.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-xs text-ink-muted">Profile, 20 accent themes, units, Google cloud sync &amp; JSON backup.</p>
      </div>

      {/* Cloud Sync Card */}
      <section className="rounded-2xl border border-line-strong bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-volt-soft text-volt">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">
                {user ? user.email ?? 'Google Linked' : 'Demo Workspace'}
              </h2>
              <p className="font-mono text-xs text-ink-muted">
                {mode === 'cloud'
                  ? `Cloud Synced · PostgreSQL v11${lastSyncedAt ? ` · ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}`
                  : 'Connect Google to sync with your Android phone'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {user ? (
              <>
                <button type="button" onClick={() => void refreshCloud()} className="inline-flex items-center gap-1.5 rounded-lg bg-volt px-4 py-2 font-display text-xs font-bold text-volt-ink">
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  Sync Now
                </button>
                <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-1.5 rounded-lg border border-error bg-error-soft px-3.5 py-2 font-mono text-xs font-bold text-error">
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <button type="button" onClick={() => void signInWithGoogle()} className="rounded-lg bg-volt px-4 py-2 font-display text-xs font-bold text-volt-ink">
                Link Google Account
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Profile */}
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-base font-bold">Profile</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" className="rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink" />
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" className="rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink" />
          </div>
          <input value={homeGym} onChange={(e) => setHomeGym(e.target.value)} placeholder="Home gym (optional)" className="rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink" />
          <button
            type="button"
            onClick={() => {
              updateProfile({ ...workspace.profile, firstName: firstName.trim() || 'Athlete', lastName: lastName.trim(), homeGym: homeGym.trim() });
              showToast('Profile saved.');
            }}
            className="self-start rounded-lg bg-volt px-4 py-2 font-display text-xs font-bold text-volt-ink"
          >
            Save Profile
          </button>
        </section>

        {/* Units */}
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-base font-bold">Units</h2>
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink-secondary">Body &amp; Load</span>
            <div className="flex gap-1.5">
              {(['metric', 'imperial'] as UnitSystem[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => updateProfile({ ...workspace.profile, unitSystem: u })}
                  className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-bold ${workspace.profile.unitSystem === u ? 'border-volt bg-volt text-volt-ink' : 'border-line bg-elevated text-ink-secondary'}`}
                >
                  {u === 'metric' ? 'kg / cm' : 'lb / in'}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink-secondary">Water Unit</span>
            <div className="flex gap-1.5">
              {(['ml', 'oz'] as WaterUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => updateTrackingSettings({ ...workspace.trackingSettings, waterUnit: u })}
                  className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-bold ${workspace.trackingSettings.waterUnit === u ? 'border-volt bg-volt text-volt-ink' : 'border-line bg-elevated text-ink-secondary'}`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Theme Picker (all 20 mobile swatches!) */}
      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold">Theme &amp; Accent</h2>
          <div className="flex gap-1.5">
            {(['dark', 'light', 'system'] as AppearanceMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => updateTheme({ ...workspace.theme, appearance: m })}
                className={`rounded-lg border px-3 py-1 font-mono text-xs font-bold capitalize ${workspace.theme.appearance === m ? 'border-volt bg-volt text-volt-ink' : 'border-line bg-elevated text-ink-secondary'}`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-10">
          {ACCENT_SWATCHES.map((sw) => {
            const active = workspace.theme.accentId === sw.id;
            return (
              <button
                key={sw.id}
                type="button"
                title={sw.name}
                aria-label={sw.name}
                onClick={() => updateTheme({ ...workspace.theme, accentId: sw.id })}
                className={`flex h-9 items-center justify-center rounded-xl border-2 transition-transform hover:scale-105 ${active ? 'border-ink' : 'border-transparent'}`}
                style={{ backgroundColor: sw.accent }}
              />
            );
          })}
        </div>
      </section>

      {/* Android App Workout Preferences */}
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-display text-base font-bold">Workout Settings (Synced to Android)</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(
            [
              ['keepAwake', 'Keep screen awake'],
              ['rpeTracking', 'RPE column'],
              ['smartSupersetScroll', 'Smart superset scroll'],
              ['autoStartRestTimer', 'Auto-start rest timer'],
              ['livePrHaptics', 'Live PR haptics'],
              ['inlineTimer', 'Inline workout timer'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between rounded-xl bg-elevated px-3.5 py-2.5 text-sm">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={workspace.workoutSettings[key]}
                onChange={(e) => updateWorkoutSettings({ ...workspace.workoutSettings, [key]: e.target.checked })}
                className="h-4 w-4 accent-volt"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Export / Import */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5">
        <div>
          <h2 className="font-display text-base font-bold">Backup &amp; Restore</h2>
          <p className="font-mono text-xs text-ink-muted">DB v11 JSON compatible with gritlog Android app</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={handleExportJson} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-4 py-2 font-mono text-xs font-bold hover:border-volt">
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-4 py-2 font-mono text-xs font-bold hover:border-volt">
            <Upload className="h-3.5 w-3.5" />
            Import JSON
            <input type="file" accept="application/json" className="sr-only" onChange={(e) => void handleImportJson(e.target.files?.[0])} />
          </label>
        </div>
      </section>

      {/* Contact Us */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-volt-soft text-volt">
            <Mail className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">Contact Us</h2>
            <p className="text-xs text-ink-muted">Questions, bugs, or feedback — opens Gmail directly.</p>
          </div>
        </div>
        <a
          href="https://mail.google.com/mail/?view=cm&fs=1&to=gritlog.org@gmail.com&su=gritlog%20Feedback"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-4 py-2 font-mono text-xs font-bold text-ink transition-colors hover:border-volt hover:text-volt"
        >
          <Mail className="h-3.5 w-3.5" />
          gritlog.org@gmail.com
        </a>
      </section>
    </div>
  );
}
