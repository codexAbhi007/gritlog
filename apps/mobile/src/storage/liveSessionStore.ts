import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LiveZenSession } from '../features/workouts/ZenWorkoutModal';

const LIVE_SESSION_KEY = '@gritlog/v0/live_session';

/**
 * Computes exact wall-clock elapsed seconds so timers never drift when the app
 * is minimized, locked, or killed and reopened later.
 */
export function computeLiveElapsedSec(session: LiveZenSession, nowMs = Date.now()): number {
  const base = Math.max(0, Math.floor(session.accumulatedSec ?? session.elapsedSec ?? 0));
  if (session.paused || !session.resumedAtMs) return base;
  const delta = Math.max(0, Math.floor((nowMs - session.resumedAtMs) / 1000));
  return base + delta;
}

export async function saveLiveSession(session: LiveZenSession | null): Promise<void> {
  try {
    if (!session) {
      await AsyncStorage.removeItem(LIVE_SESSION_KEY);
      return;
    }
    await AsyncStorage.setItem(LIVE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Non-fatal storage error
  }
}

export async function loadLiveSession(): Promise<LiveZenSession | null> {
  try {
    const raw = await AsyncStorage.getItem(LIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveZenSession;
    if (!parsed || !Array.isArray(parsed.blocks) || !parsed.startedAtUtc) {
      return null;
    }
    const accumulatedSec =
      typeof parsed.accumulatedSec === 'number'
        ? parsed.accumulatedSec
        : Math.max(0, parsed.elapsedSec ?? 0);
    const hydrated: LiveZenSession = {
      ...parsed,
      accumulatedSec,
      resumedAtMs: parsed.paused ? null : (parsed.resumedAtMs ?? Date.now()),
    };
    hydrated.elapsedSec = computeLiveElapsedSec(hydrated);
    return hydrated;
  } catch {
    return null;
  }
}

export async function clearLiveSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LIVE_SESSION_KEY);
  } catch {
    // Non-fatal
  }
}
