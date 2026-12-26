import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@gritlog/v0/tracking_settings';

export interface TrackingSettings {
  stepsEnabled: boolean;
  dailyStepGoal: number;
  heartRateEnabled: boolean;
}

export const DEFAULT_TRACKING_SETTINGS: TrackingSettings = {
  stepsEnabled: false,
  dailyStepGoal: 8000,
  heartRateEnabled: false,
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
    };
  } catch {
    return DEFAULT_TRACKING_SETTINGS;
  }
}

export async function saveTrackingSettings(next: TrackingSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal
  }
}
