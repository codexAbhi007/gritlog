import AsyncStorage from '@react-native-async-storage/async-storage';

import { markCloudSettingsDirty } from '../services/cloudSyncMeta';

const STORAGE_KEY = '@gritlog/v0/tracking_settings';

export type WaterUnit = 'ml' | 'oz';

export const ML_PER_FL_OZ = 29.5735;

export function mlToOz(ml: number): number {
  return Math.round(ml / ML_PER_FL_OZ);
}

export function ozToMl(oz: number): number {
  return Math.round(oz * ML_PER_FL_OZ);
}

export function formatWaterAmount(ml: number, unit: WaterUnit): string {
  if (unit === 'oz') return `${mlToOz(ml)} oz`;
  return `${Math.round(ml).toLocaleString()} ml`;
}

export function formatWaterTotal(ml: number, unit: WaterUnit): string {
  if (unit === 'oz') return `${mlToOz(ml)} oz`;
  return `${(ml / 1000).toFixed(2)}L`;
}

export function formatWaterGoal(ml: number, unit: WaterUnit): string {
  if (unit === 'oz') return `${mlToOz(ml)} oz`;
  return `${(ml / 1000).toFixed(1)}L`;
}

export function getWaterPresets(unit: WaterUnit): number[] {
  return unit === 'oz' ? [8, 16, 24] : [250, 500, 750];
}

export interface TrackingSettings {
  stepsEnabled: boolean;
  dailyStepGoal: number;
  heartRateEnabled: boolean;
  waterUnit: WaterUnit;
  waterStepMl: number;
  stepIncrement: number;
}

export const DEFAULT_TRACKING_SETTINGS: TrackingSettings = {
  stepsEnabled: false,
  dailyStepGoal: 8000,
  heartRateEnabled: false,
  waterUnit: 'ml',
  waterStepMl: 250,
  stepIncrement: 500,
};

export async function loadTrackingSettings(): Promise<TrackingSettings> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TRACKING_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<TrackingSettings>;
    return {
      stepsEnabled: Boolean(parsed.stepsEnabled),
      dailyStepGoal:
        typeof parsed.dailyStepGoal === 'number' && parsed.dailyStepGoal >= 500
          ? Math.round(parsed.dailyStepGoal)
          : DEFAULT_TRACKING_SETTINGS.dailyStepGoal,
      heartRateEnabled: Boolean(parsed.heartRateEnabled),
      waterUnit: parsed.waterUnit === 'oz' ? 'oz' : 'ml',
      waterStepMl:
        typeof parsed.waterStepMl === 'number' && parsed.waterStepMl >= 10
          ? Math.round(parsed.waterStepMl)
          : DEFAULT_TRACKING_SETTINGS.waterStepMl,
      stepIncrement:
        typeof parsed.stepIncrement === 'number' && parsed.stepIncrement >= 10
          ? Math.round(parsed.stepIncrement)
          : DEFAULT_TRACKING_SETTINGS.stepIncrement,
    };
  } catch {
    return DEFAULT_TRACKING_SETTINGS;
  }
}

export async function saveTrackingSettings(
  next: TrackingSettings,
  options?: { fromCloud?: boolean },
): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    if (!options?.fromCloud) {
      await markCloudSettingsDirty();
    }
  } catch {
    // Non-fatal
  }
}
