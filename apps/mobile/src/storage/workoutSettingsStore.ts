import AsyncStorage from '@react-native-async-storage/async-storage';

import { markCloudSettingsDirty } from '../services/cloudSyncMeta';

const STORAGE_KEY = '@gritlog/v0/workout_settings';

export interface WorkoutSettings {
  defaultRestTimerSec: number; // 0 = Off
  keepAwake: boolean;
  rpeTracking: boolean;
  smartSupersetScroll: boolean;
  inlineTimer: boolean;
  livePrHaptics: boolean;
  autoStartRestTimer: boolean;
}

export const DEFAULT_WORKOUT_SETTINGS: WorkoutSettings = {
  defaultRestTimerSec: 0,
  keepAwake: true,
  rpeTracking: false,
  smartSupersetScroll: true,
  inlineTimer: true,
  livePrHaptics: true,
  autoStartRestTimer: true,
};

export async function loadWorkoutSettings(): Promise<WorkoutSettings> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WORKOUT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WorkoutSettings>;
    return { ...DEFAULT_WORKOUT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_WORKOUT_SETTINGS;
  }
}

export async function saveWorkoutSettings(
  next: WorkoutSettings,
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
