import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, TurboModuleRegistry } from 'react-native';

import { getLocalDateString } from '../domain/exercise';
import type { UserProfile } from '../domain/profile';
import { addBodyMetricsLog } from '../storage/analysisRepository';
import { saveProfile } from '../storage/localProfileStore';
import {
  addHeartRateLog,
  upsertHealthConnectSteps,
} from '../storage/vitalsRepository';
import {
  loadTrackingSettings,
  saveTrackingSettings,
} from '../storage/vitalsStore';

const HC_STORAGE_KEY = '@gritlog/v0/health_connect';

export interface HealthConnectState {
  connected: boolean;
  syncSteps: boolean;
  syncHeartRate: boolean;
  syncBodyMetrics: boolean;
  lastSyncUtc: string | null;
  lastHrSampleUtc: string | null;
  lastWeightSampleUtc: string | null;
}

export const DEFAULT_HC_STATE: HealthConnectState = {
  connected: false,
  syncSteps: true,
  syncHeartRate: true,
  syncBodyMetrics: true,
  lastSyncUtc: null,
  lastHrSampleUtc: null,
  lastWeightSampleUtc: null,
};

export type HealthConnectAvailability =
  | 'available'
  | 'provider_missing'
  | 'unsupported'
  | 'expo_go_or_unlinked';

type HealthConnectModule = typeof import('react-native-health-connect');

function loadModule(): HealthConnectModule | null {
  if (Platform.OS !== 'android') return null;
  // Probe silently first: requiring react-native-health-connect directly calls
  // TurboModuleRegistry.getEnforcing('HealthConnect'), which logs a red error in Expo Go.
  if (!TurboModuleRegistry.get('HealthConnect')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-health-connect') as HealthConnectModule;
    return mod ?? null;
  } catch {
    return null;
  }
}

export async function loadHealthConnectState(): Promise<HealthConnectState> {
  try {
    const raw = await AsyncStorage.getItem(HC_STORAGE_KEY);
    if (!raw) return DEFAULT_HC_STATE;
    const parsed = JSON.parse(raw) as Partial<HealthConnectState>;
    return { ...DEFAULT_HC_STATE, ...parsed };
  } catch {
    return DEFAULT_HC_STATE;
  }
}

export async function saveHealthConnectState(
  next: HealthConnectState,
): Promise<void> {
  try {
    await AsyncStorage.setItem(HC_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal
  }
}

export async function checkHealthConnectAvailability(): Promise<HealthConnectAvailability> {
  if (Platform.OS !== 'android') return 'unsupported';
  const hc = loadModule();
  if (!hc) return 'expo_go_or_unlinked';
  try {
    const status = await hc.getSdkStatus();
    // SdkAvailabilityStatus: 3 = AVAILABLE, 2 = UPDATE_REQUIRED, 1 = UNAVAILABLE
    if (status === 3) return 'available';
    if (status === 2) return 'provider_missing';
    return 'unsupported';
  } catch {
    return 'expo_go_or_unlinked';
  }
}

export async function openHealthConnectAppSettings(): Promise<boolean> {
  const hc = loadModule();
  if (!hc) return false;
  try {
    hc.openHealthConnectSettings();
    return true;
  } catch {
    return false;
  }
}

export async function connectHealthConnect(): Promise<{
  ok: boolean;
  reason?: string;
  state?: HealthConnectState;
}> {
  const availability = await checkHealthConnectAvailability();
  if (availability === 'expo_go_or_unlinked') {
    return {
      ok: false,
      reason:
        'Health Connect requires the standalone Android APK (or a dev build). It is not available inside Expo Go.',
    };
  }
  if (availability === 'provider_missing') {
    return {
      ok: false,
      reason:
        'Install or update the Health Connect app from Google Play, then try again.',
    };
  }
  if (availability === 'unsupported') {
    return {
      ok: false,
      reason: 'Health Connect is not supported on this device.',
    };
  }

  const hc = loadModule();
  if (!hc) return { ok: false, reason: 'Health Connect module unavailable.' };

  try {
    const initialized = await hc.initialize();
    if (!initialized) {
      return { ok: false, reason: 'Could not initialize Health Connect.' };
    }

    const granted = await hc.requestPermission([
      { accessType: 'read', recordType: 'Steps' },
      { accessType: 'read', recordType: 'HeartRate' },
      { accessType: 'read', recordType: 'Weight' },
      { accessType: 'read', recordType: 'BodyFat' },
    ]);

    if (!granted || granted.length === 0) {
      return {
        ok: false,
        reason: 'No Health Connect permissions were granted.',
      };
    }

    const prev = await loadHealthConnectState();
    const next: HealthConnectState = {
      ...prev,
      connected: true,
      syncSteps: granted.some((p) => p.recordType === 'Steps'),
      syncHeartRate: granted.some((p) => p.recordType === 'HeartRate'),
      syncBodyMetrics: granted.some(
        (p) => p.recordType === 'Weight' || p.recordType === 'BodyFat',
      ),
    };
    await saveHealthConnectState(next);

    // Automatically turn on matching vitals cards on Today & Quick Log
    const tracking = await loadTrackingSettings();
    await saveTrackingSettings({
      ...tracking,
      stepsEnabled: tracking.stepsEnabled || next.syncSteps,
      heartRateEnabled: tracking.heartRateEnabled || next.syncHeartRate,
    });

    return { ok: true, state: next };
  } catch (err) {
    return {
      ok: false,
      reason:
        err instanceof Error
          ? err.message
          : 'Failed to connect to Health Connect.',
    };
  }
}

export async function disconnectHealthConnect(): Promise<HealthConnectState> {
  const next: HealthConnectState = {
    ...DEFAULT_HC_STATE,
    connected: false,
  };
  await saveHealthConnectState(next);
  return next;
}

export interface HealthConnectSyncResult {
  ok: boolean;
  stepsSynced: number | null;
  bpmSynced: number | null;
  weightKgSynced: number | null;
  error?: string;
  state: HealthConnectState;
}

export async function syncFromHealthConnect(
  profile: UserProfile,
  onProfileUpdated?: (next: UserProfile) => void,
): Promise<HealthConnectSyncResult> {
  const prev = await loadHealthConnectState();
  if (!prev.connected) {
    return {
      ok: false,
      stepsSynced: null,
      bpmSynced: null,
      weightKgSynced: null,
      error: 'Health Connect is not connected.',
      state: prev,
    };
  }

  const hc = loadModule();
  if (!hc) {
    return {
      ok: false,
      stepsSynced: null,
      bpmSynced: null,
      weightKgSynced: null,
      error: 'Available in standalone APK / dev build only.',
      state: prev,
    };
  }

  try {
    await hc.initialize();
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const todayRange = {
      operator: 'between' as const,
      startTime: startOfToday.toISOString(),
      endTime: now.toISOString(),
    };

    let stepsSynced: number | null = null;
    let bpmSynced: number | null = null;
    let weightKgSynced: number | null = null;
    let lastHrSampleUtc = prev.lastHrSampleUtc;
    let lastWeightSampleUtc = prev.lastWeightSampleUtc;

    // 1. Steps (aggregated total for today, upserted without double-counting)
    if (prev.syncSteps) {
      try {
        const agg = await hc.aggregateRecord({
          recordType: 'Steps',
          timeRangeFilter: todayRange,
        });
        const count =
          typeof agg?.COUNT_TOTAL === 'number' ? Math.round(agg.COUNT_TOTAL) : 0;
        await upsertHealthConnectSteps(count, getLocalDateString(now));
        stepsSynced = count;
      } catch {
        // Permission may have been revoked for Steps
      }
    }

    // 2. Heart Rate (latest sample from last 24h)
    if (prev.syncHeartRate) {
      try {
        const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const hrRes = await hc.readRecords('HeartRate', {
          timeRangeFilter: {
            operator: 'between',
            startTime: since.toISOString(),
            endTime: now.toISOString(),
          },
          ascendingOrder: false,
          pageSize: 1,
        });
        const latestRec = hrRes.records?.[0];
        const latestSample = latestRec?.samples?.[latestRec.samples.length - 1];
        if (
          latestSample &&
          latestSample.time &&
          latestSample.time !== prev.lastHrSampleUtc
        ) {
          const bpm = Math.round(latestSample.beatsPerMinute);
          if (bpm >= 30 && bpm <= 250) {
            await addHeartRateLog({
              bpm,
              context: 'general',
              notes: 'Health Connect',
              localDate: getLocalDateString(new Date(latestSample.time)),
            });
            bpmSynced = bpm;
            lastHrSampleUtc = latestSample.time;
          }
        }
      } catch {
        // Permission may have been revoked for HeartRate
      }
    }

    // 3. Body Weight & Body Fat (latest within last 30 days)
    if (prev.syncBodyMetrics) {
      try {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        const range30 = {
          operator: 'between' as const,
          startTime: monthAgo.toISOString(),
          endTime: now.toISOString(),
        };
        const [wRes, bfRes] = await Promise.all([
          hc.readRecords('Weight', {
            timeRangeFilter: range30,
            ascendingOrder: false,
            pageSize: 1,
          }).catch(() => ({ records: [] })),
          hc.readRecords('BodyFat', {
            timeRangeFilter: range30,
            ascendingOrder: false,
            pageSize: 1,
          }).catch(() => ({ records: [] })),
        ]);
        const latestW = wRes.records?.[0];
        const latestBf = bfRes.records?.[0];
        if (
          latestW &&
          latestW.time &&
          latestW.time !== prev.lastWeightSampleUtc &&
          latestW.weight?.inKilograms
        ) {
          const kg = Number(latestW.weight.inKilograms.toFixed(1));
          const bfPct = latestBf?.percentage
            ? Number(latestBf.percentage.toFixed(1))
            : null;
          await addBodyMetricsLog({
            localDate: getLocalDateString(new Date(latestW.time)),
            weightKg: kg,
            heightCm: profile.heightCm,
            bodyFatPct: bfPct,
            notes: 'Health Connect',
          });
          const nextProfile: UserProfile = {
            ...profile,
            weightKg: kg,
          };
          await saveProfile(nextProfile);
          onProfileUpdated?.(nextProfile);
          weightKgSynced = kg;
          lastWeightSampleUtc = latestW.time;
        }
      } catch {
        // Permission may have been revoked
      }
    }

    const nextState: HealthConnectState = {
      ...prev,
      lastSyncUtc: now.toISOString(),
      lastHrSampleUtc,
      lastWeightSampleUtc,
    };
    await saveHealthConnectState(nextState);

    return {
      ok: true,
      stepsSynced,
      bpmSynced,
      weightKgSynced,
      state: nextState,
    };
  } catch (err) {
    return {
      ok: false,
      stepsSynced: null,
      bpmSynced: null,
      weightKgSynced: null,
      error: err instanceof Error ? err.message : 'Sync failed.',
      state: prev,
    };
  }
}
