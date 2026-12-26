import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, TurboModuleRegistry } from 'react-native';

import { createClientId, getLocalDateString } from '../domain/exercise';
import type { UserProfile } from '../domain/profile';
import { addBodyMetricsLog } from '../storage/analysisRepository';
import { saveProfile } from '../storage/localProfileStore';
import { addMealItem, createMeal } from '../storage/nutritionRepository';
import {
  addHeartRateLog,
  upsertHealthConnectSteps,
} from '../storage/vitalsRepository';
import {
  loadTrackingSettings,
  saveTrackingSettings,
} from '../storage/vitalsStore';

const HC_STORAGE_KEY = '@gritlog/v0/health_connect';

export interface HealthConnectSnapshot {
  sleepMinutes: number | null;
  activeKcal: number | null;
  totalKcal: number | null;
  distanceMeters: number | null;
  floors: number | null;
  hrvMs: number | null;
  spo2Pct: number | null;
  respiratoryRate: number | null;
  vo2Max: number | null;
}

export const EMPTY_HC_SNAPSHOT: HealthConnectSnapshot = {
  sleepMinutes: null,
  activeKcal: null,
  totalKcal: null,
  distanceMeters: null,
  floors: null,
  hrvMs: null,
  spo2Pct: null,
  respiratoryRate: null,
  vo2Max: null,
};

export interface HealthConnectState {
  connected: boolean;
  syncSteps: boolean;
  syncHeartRate: boolean;
  syncBodyMetrics: boolean;
  syncNutrition: boolean;
  syncRecovery: boolean;
  lastSyncUtc: string | null;
  lastHrSampleUtc: string | null;
  lastRestingHrSampleUtc: string | null;
  lastWeightSampleUtc: string | null;
  lastNutritionSampleUtc: string | null;
  snapshot: HealthConnectSnapshot;
}

export const DEFAULT_HC_STATE: HealthConnectState = {
  connected: false,
  syncSteps: true,
  syncHeartRate: true,
  syncBodyMetrics: true,
  syncNutrition: true,
  syncRecovery: true,
  lastSyncUtc: null,
  lastHrSampleUtc: null,
  lastRestingHrSampleUtc: null,
  lastWeightSampleUtc: null,
  lastNutritionSampleUtc: null,
  snapshot: EMPTY_HC_SNAPSHOT,
};

export type HealthConnectAvailability =
  | 'available'
  | 'provider_missing'
  | 'unsupported'
  | 'expo_go_or_unlinked';

type HealthConnectModule = typeof import('react-native-health-connect');

const ALL_READ_PERMISSIONS = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'HeartRate' },
  { accessType: 'read', recordType: 'RestingHeartRate' },
  { accessType: 'read', recordType: 'Weight' },
  { accessType: 'read', recordType: 'BodyFat' },
  { accessType: 'read', recordType: 'Height' },
  { accessType: 'read', recordType: 'BoneMass' },
  { accessType: 'read', recordType: 'BodyWaterMass' },
  { accessType: 'read', recordType: 'Nutrition' },
  { accessType: 'read', recordType: 'SleepSession' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
  { accessType: 'read', recordType: 'TotalCaloriesBurned' },
  { accessType: 'read', recordType: 'Distance' },
  { accessType: 'read', recordType: 'FloorsClimbed' },
  { accessType: 'read', recordType: 'HeartRateVariabilityRmssd' },
  { accessType: 'read', recordType: 'OxygenSaturation' },
  { accessType: 'read', recordType: 'RespiratoryRate' },
  { accessType: 'read', recordType: 'Vo2Max' },
] as const;

function loadModule(): HealthConnectModule | null {
  if (Platform.OS !== 'android') return null;
  // Probe silently first so Expo Go never emits a red TurboModuleRegistry.getEnforcing toast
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
    return {
      ...DEFAULT_HC_STATE,
      ...parsed,
      snapshot: { ...EMPTY_HC_SNAPSHOT, ...(parsed.snapshot ?? {}) },
    };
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
      reason: 'Health Connect requires the standalone Android APK installed on your device.',
    };
  }
  if (availability === 'provider_missing') {
    return {
      ok: false,
      reason: 'Install or update Health Connect from Google Play, then try again.',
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

    const granted = await hc.requestPermission([...ALL_READ_PERMISSIONS]);
    if (!granted || granted.length === 0) {
      return {
        ok: false,
        reason: 'No Health Connect permissions were granted.',
      };
    }

    const has = (types: string[]) => granted.some((p) => types.includes(p.recordType));
    const prev = await loadHealthConnectState();
    const next: HealthConnectState = {
      ...prev,
      connected: true,
      syncSteps: has(['Steps', 'Distance', 'FloorsClimbed', 'ActiveCaloriesBurned', 'TotalCaloriesBurned']),
      syncHeartRate: has(['HeartRate', 'RestingHeartRate']),
      syncBodyMetrics: has(['Weight', 'BodyFat', 'Height', 'BoneMass', 'BodyWaterMass']),
      syncNutrition: has(['Nutrition']),
      syncRecovery: has(['SleepSession', 'HeartRateVariabilityRmssd', 'OxygenSaturation', 'RespiratoryRate', 'Vo2Max']),
    };
    await saveHealthConnectState(next);

    const tracking = await loadTrackingSettings();
    await saveTrackingSettings({
      ...tracking,
      stepsEnabled: tracking.stepsEnabled || has(['Steps']),
      heartRateEnabled: tracking.heartRateEnabled || has(['HeartRate', 'RestingHeartRate']),
    });

    return { ok: true, state: next };
  } catch (err) {
    return {
      ok: false,
      reason:
        err instanceof Error ? err.message : 'Failed to connect to Health Connect.',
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
  mealsSynced: number;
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
      mealsSynced: 0,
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
      mealsSynced: 0,
      error: 'Health Connect is unavailable in this environment.',
      state: prev,
    };
  }

  try {
    await hc.initialize();
    const now = new Date();
    const todayKey = getLocalDateString(now);
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const todayRange = {
      operator: 'between' as const,
      startTime: startOfToday.toISOString(),
      endTime: now.toISOString(),
    };
    const last24hRange = {
      operator: 'between' as const,
      startTime: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
      endTime: now.toISOString(),
    };
    const last7dRange = {
      operator: 'between' as const,
      startTime: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      endTime: now.toISOString(),
    };
    const last30dRange = {
      operator: 'between' as const,
      startTime: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      endTime: now.toISOString(),
    };

    let stepsSynced: number | null = null;
    let bpmSynced: number | null = null;
    let weightKgSynced: number | null = null;
    let mealsSynced = 0;

    let lastHrSampleUtc = prev.lastHrSampleUtc;
    let lastRestingHrSampleUtc = prev.lastRestingHrSampleUtc;
    let lastWeightSampleUtc = prev.lastWeightSampleUtc;
    let lastNutritionSampleUtc = prev.lastNutritionSampleUtc;
    const snapshot: HealthConnectSnapshot = { ...prev.snapshot };

    // 1. Steps + Distance + Floors + Calories Burned (today)
    if (prev.syncSteps) {
      try {
        const agg = await hc.aggregateRecord({
          recordType: 'Steps',
          timeRangeFilter: todayRange,
        });
        const count =
          typeof agg?.COUNT_TOTAL === 'number' ? Math.round(agg.COUNT_TOTAL) : 0;
        await upsertHealthConnectSteps(count, todayKey);
        stepsSynced = count;
      } catch {
        // Permission revoked / unavailable
      }

      try {
        const distAgg = await hc.aggregateRecord({
          recordType: 'Distance',
          timeRangeFilter: todayRange,
        });
        if (typeof distAgg?.DISTANCE?.inMeters === 'number') {
          snapshot.distanceMeters = Math.round(distAgg.DISTANCE.inMeters);
        }
      } catch {
        // Optional
      }

      try {
        const flAgg = await hc.aggregateRecord({
          recordType: 'FloorsClimbed',
          timeRangeFilter: todayRange,
        });
        if (typeof flAgg?.FLOORS_CLIMBED_TOTAL === 'number') {
          snapshot.floors = Math.round(flAgg.FLOORS_CLIMBED_TOTAL);
        }
      } catch {
        // Optional
      }

      try {
        const actAgg = await hc.aggregateRecord({
          recordType: 'ActiveCaloriesBurned',
          timeRangeFilter: todayRange,
        });
        if (typeof actAgg?.ACTIVE_CALORIES_TOTAL?.inKilocalories === 'number') {
          snapshot.activeKcal = Math.round(actAgg.ACTIVE_CALORIES_TOTAL.inKilocalories);
        }
      } catch {
        // Optional
      }

      try {
        const totAgg = await hc.aggregateRecord({
          recordType: 'TotalCaloriesBurned',
          timeRangeFilter: todayRange,
        });
        if (typeof totAgg?.ENERGY_TOTAL?.inKilocalories === 'number') {
          snapshot.totalKcal = Math.round(totAgg.ENERGY_TOTAL.inKilocalories);
        }
      } catch {
        // Optional
      }
    }

    // 2. Heart Rate + Resting Heart Rate
    if (prev.syncHeartRate) {
      try {
        const hrRes = await hc.readRecords('HeartRate', {
          timeRangeFilter: last24hRange,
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
        // Optional
      }

      try {
        const rhrRes = await hc.readRecords('RestingHeartRate', {
          timeRangeFilter: last7dRange,
          ascendingOrder: false,
          pageSize: 1,
        });
        const latestRhr = rhrRes.records?.[0];
        if (
          latestRhr &&
          latestRhr.time &&
          latestRhr.time !== prev.lastRestingHrSampleUtc
        ) {
          const bpm = Math.round(latestRhr.beatsPerMinute);
          if (bpm >= 30 && bpm <= 220) {
            await addHeartRateLog({
              bpm,
              context: 'resting',
              notes: 'Health Connect (Resting)',
              localDate: getLocalDateString(new Date(latestRhr.time)),
            });
            if (bpmSynced === null) bpmSynced = bpm;
            lastRestingHrSampleUtc = latestRhr.time;
          }
        }
      } catch {
        // Optional
      }
    }

    // 3. Body Metrics (Weight, Body Fat, Height, Bone Mass, Body Water Mass)
    if (prev.syncBodyMetrics) {
      try {
        const [wRes, bfRes, hRes, boneRes, waterMassRes] = await Promise.all([
          hc.readRecords('Weight', { timeRangeFilter: last30dRange, ascendingOrder: false, pageSize: 1 }).catch(() => ({ records: [] })),
          hc.readRecords('BodyFat', { timeRangeFilter: last30dRange, ascendingOrder: false, pageSize: 1 }).catch(() => ({ records: [] })),
          hc.readRecords('Height', { timeRangeFilter: last30dRange, ascendingOrder: false, pageSize: 1 }).catch(() => ({ records: [] })),
          hc.readRecords('BoneMass', { timeRangeFilter: last30dRange, ascendingOrder: false, pageSize: 1 }).catch(() => ({ records: [] })),
          hc.readRecords('BodyWaterMass', { timeRangeFilter: last30dRange, ascendingOrder: false, pageSize: 1 }).catch(() => ({ records: [] })),
        ]);

        const latestW = wRes.records?.[0];
        const latestBf = bfRes.records?.[0];
        const latestH = hRes.records?.[0];
        const latestBone = boneRes.records?.[0];
        const latestWaterMass = waterMassRes.records?.[0];

        const nextHeightCm =
          latestH?.height?.inMeters && latestH.height.inMeters > 0.8
            ? Math.round(latestH.height.inMeters * 100)
            : profile.heightCm;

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
          const boneKg = latestBone?.mass?.inKilograms
            ? Number(latestBone.mass.inKilograms.toFixed(2))
            : null;
          const waterPct =
            latestWaterMass?.mass?.inKilograms && kg > 0
              ? Number(((latestWaterMass.mass.inKilograms / kg) * 100).toFixed(1))
              : null;

          await addBodyMetricsLog({
            localDate: getLocalDateString(new Date(latestW.time)),
            weightKg: kg,
            heightCm: nextHeightCm,
            bodyFatPct: bfPct,
            bodyFatType: 'average',
            boneMassKg: boneKg,
            bodyWaterPct: waterPct,
            notes: 'Health Connect',
          });
          const nextProfile: UserProfile = {
            ...profile,
            weightKg: kg,
            heightCm: nextHeightCm,
          };
          await saveProfile(nextProfile);
          onProfileUpdated?.(nextProfile);
          weightKgSynced = kg;
          lastWeightSampleUtc = latestW.time;
        } else if (nextHeightCm !== profile.heightCm) {
          const nextProfile: UserProfile = { ...profile, heightCm: nextHeightCm };
          await saveProfile(nextProfile);
          onProfileUpdated?.(nextProfile);
        }
      } catch {
        // Optional
      }
    }

    // 4. Nutrition (imports new meals from last 24h)
    if (prev.syncNutrition) {
      try {
        const nutRes = await hc.readRecords('Nutrition', {
          timeRangeFilter: last24hRange,
          ascendingOrder: true,
          pageSize: 20,
        });
        const prevCutoff = prev.lastNutritionSampleUtc ?? '';
        let maxTime = prevCutoff;
        for (const rec of nutRes.records ?? []) {
          const stamp = rec.endTime || rec.startTime;
          if (!stamp || (prevCutoff && stamp <= prevCutoff)) continue;
          const kcal = Math.round(rec.energy?.inKilocalories ?? 0);
          const p = Math.round((rec.protein?.inGrams ?? 0) * 10) / 10;
          const c = Math.round((rec.totalCarbohydrate?.inGrams ?? 0) * 10) / 10;
          const f = Math.round((rec.totalFat?.inGrams ?? 0) * 10) / 10;
          if (kcal <= 0 && p <= 0 && c <= 0 && f <= 0) continue;
          const dt = new Date(stamp);
          const hhmm = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
          const mealId = await createMeal({
            localDate: getLocalDateString(dt),
            name: rec.name?.trim() || 'Health Connect Meal',
            tag: 'Synced',
            mealTimeHhmm: hhmm,
            notes: 'Imported from Health Connect',
          });
          await addMealItem({
            mealId,
            servings: 1,
            food: {
              id: createClientId('hc_food'),
              name: rec.name?.trim() || 'Synced Meal',
              servingLabel: '1 entry',
              calories: kcal,
              proteinG: p,
              carbsG: c,
              fatG: f,
              source: 'custom',
            },
          });
          mealsSynced += 1;
          if (stamp > maxTime) maxTime = stamp;
        }
        lastNutritionSampleUtc = maxTime || lastNutritionSampleUtc;
      } catch {
        // Optional
      }
    }

    // 6. Sleep & Recovery Snapshot (Sleep, HRV, SpO2, Respiratory Rate, VO2 Max)
    if (prev.syncRecovery) {
      try {
        const sleepAgg = await hc.aggregateRecord({
          recordType: 'SleepSession',
          timeRangeFilter: last24hRange,
        });
        if (typeof sleepAgg?.SLEEP_DURATION_TOTAL === 'number' && sleepAgg.SLEEP_DURATION_TOTAL > 0) {
          snapshot.sleepMinutes = Math.round(sleepAgg.SLEEP_DURATION_TOTAL / 60);
        }
      } catch {
        // Optional
      }

      try {
        const hrvRes = await hc.readRecords('HeartRateVariabilityRmssd', {
          timeRangeFilter: last7dRange,
          ascendingOrder: false,
          pageSize: 1,
        });
        const v = hrvRes.records?.[0]?.heartRateVariabilityMillis;
        if (typeof v === 'number' && v > 0) snapshot.hrvMs = Math.round(v);
      } catch {
        // Optional
      }

      try {
        const spo2Res = await hc.readRecords('OxygenSaturation', {
          timeRangeFilter: last7dRange,
          ascendingOrder: false,
          pageSize: 1,
        });
        const v = spo2Res.records?.[0]?.percentage;
        if (typeof v === 'number' && v > 0) snapshot.spo2Pct = Number(v.toFixed(1));
      } catch {
        // Optional
      }

      try {
        const rrRes = await hc.readRecords('RespiratoryRate', {
          timeRangeFilter: last7dRange,
          ascendingOrder: false,
          pageSize: 1,
        });
        const v = rrRes.records?.[0]?.rate;
        if (typeof v === 'number' && v > 0) snapshot.respiratoryRate = Number(v.toFixed(1));
      } catch {
        // Optional
      }

      try {
        const vo2Res = await hc.readRecords('Vo2Max', {
          timeRangeFilter: last30dRange,
          ascendingOrder: false,
          pageSize: 1,
        });
        const v = vo2Res.records?.[0]?.vo2MillilitersPerMinuteKilogram;
        if (typeof v === 'number' && v > 0) snapshot.vo2Max = Number(v.toFixed(1));
      } catch {
        // Optional
      }
    }

    const nextState: HealthConnectState = {
      ...prev,
      lastSyncUtc: now.toISOString(),
      lastHrSampleUtc,
      lastRestingHrSampleUtc,
      lastWeightSampleUtc,
      lastNutritionSampleUtc,
      snapshot,
    };
    await saveHealthConnectState(nextState);

    return {
      ok: true,
      stepsSynced,
      bpmSynced,
      weightKgSynced,
      mealsSynced,
      state: nextState,
    };
  } catch (err) {
    return {
      ok: false,
      stepsSynced: null,
      bpmSynced: null,
      weightKgSynced: null,
      mealsSynced: 0,
      error: err instanceof Error ? err.message : 'Sync failed.',
      state: prev,
    };
  }
}
