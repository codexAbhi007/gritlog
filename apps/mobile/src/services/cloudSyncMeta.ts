import AsyncStorage from '@react-native-async-storage/async-storage';

export const CLOUD_META_KEY = '@gritlog/v0/cloud_sync';

export interface CloudSyncMeta {
  lastSyncUtc: string | null;
  lastError: string | null;
  autoSync: boolean;
  lastUserId: string | null;
  settingsUpdatedAt: string | null;
}

const DEFAULT_META: CloudSyncMeta = {
  lastSyncUtc: null,
  lastError: null,
  autoSync: true,
  lastUserId: null,
  settingsUpdatedAt: null,
};

export async function loadCloudMeta(): Promise<CloudSyncMeta> {
  try {
    const raw = await AsyncStorage.getItem(CLOUD_META_KEY);
    if (!raw) return { ...DEFAULT_META };
    const parsed = JSON.parse(raw) as Partial<CloudSyncMeta>;
    return {
      lastSyncUtc: typeof parsed.lastSyncUtc === 'string' ? parsed.lastSyncUtc : null,
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
      autoSync: parsed.autoSync !== false,
      lastUserId: typeof parsed.lastUserId === 'string' ? parsed.lastUserId : null,
      settingsUpdatedAt:
        typeof parsed.settingsUpdatedAt === 'string' ? parsed.settingsUpdatedAt : null,
    };
  } catch {
    return { ...DEFAULT_META };
  }
}

export async function saveCloudMeta(next: CloudSyncMeta): Promise<void> {
  try {
    await AsyncStorage.setItem(CLOUD_META_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal
  }
}

export async function markCloudSettingsDirty(): Promise<void> {
  const cur = await loadCloudMeta();
  await saveCloudMeta({
    ...cur,
    settingsUpdatedAt: new Date().toISOString(),
  });
}
