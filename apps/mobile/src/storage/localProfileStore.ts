import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OnboardingDraft, UserProfile } from '../domain/profile';
import { markCloudSettingsDirty } from '../services/cloudSyncMeta';

const KEYS = {
  profile: '@gritlog/v0/profile',
  draft: '@gritlog/v0/onboarding_draft',
  theme: '@gritlog/v0/theme',
  workoutSettings: '@gritlog/v0/workout_settings',
  liveSession: '@gritlog/v0/live_session',
  trackingSettings: '@gritlog/v0/tracking_settings',
  healthConnect: '@gritlog/v0/health_connect',
  cloudSync: '@gritlog/v0/cloud_sync',
} as const;

export async function loadProfile(): Promise<UserProfile | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.profile);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export async function saveProfile(
  profile: UserProfile,
  options?: { fromCloud?: boolean },
): Promise<void> {
  await AsyncStorage.setItem(KEYS.profile, JSON.stringify(profile));
  await AsyncStorage.removeItem(KEYS.draft);
  if (!options?.fromCloud) {
    await markCloudSettingsDirty();
  }
}

export async function loadDraft(): Promise<Partial<OnboardingDraft> | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.draft);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<OnboardingDraft>;
  } catch {
    return null;
  }
}

export async function saveDraft(draft: OnboardingDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.draft, JSON.stringify(draft));
  } catch {
    // Non-fatal in v0 draft persistence
  }
}

export async function clearAllLocalData(): Promise<void> {
  await AsyncStorage.multiRemove([
    KEYS.profile,
    KEYS.draft,
    KEYS.theme,
    KEYS.workoutSettings,
    KEYS.liveSession,
    KEYS.trackingSettings,
    KEYS.healthConnect,
    KEYS.cloudSync,
  ]);
}
