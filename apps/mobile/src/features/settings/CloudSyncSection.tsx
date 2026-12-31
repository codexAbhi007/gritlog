import * as Haptics from 'expo-haptics';
import {
  Cloud,
  CloudOff,
  LogOut,
  RefreshCw,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { Button3D } from '../../components/Button3D';
import { gritAlert } from '../../components/GritDialog';
import type { UserProfile } from '../../domain/profile';
import {
  getCloudSyncStatus,
  saveCloudMeta,
  signInWithGoogle,
  signOutCloud,
  subscribeToCloudAuth,
  syncAllWithCloud,
  type CloudSyncStatus,
} from '../../services/cloudSyncService';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

interface CloudSyncSectionProps {
  onSynced?: (updatedProfile?: UserProfile | null) => void;
}

export function CloudSyncSection({ onSynced }: CloudSyncSectionProps) {
  const { palette, reloadTheme } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<CloudSyncStatus>({
    configured: false,
    user: null,
    meta: { lastSyncUtc: null, lastError: null, autoSync: true, lastUserId: null, settingsUpdatedAt: null },
  });

  const refresh = useCallback(async () => {
    setStatus(await getCloudSyncStatus());
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    const unsub = subscribeToCloudAuth(() => {
      void refresh();
    });
    return unsub;
  }, [refresh]);

  const handleLinkGoogle = async () => {
    setBusy(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        gritAlert('Google Sign-In', res.error ?? 'Could not link Google account.');
        return;
      }
      const syncRes = await syncAllWithCloud();
      await refresh();
      if (syncRes.ok) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (syncRes.updatedTheme) await reloadTheme();
        onSynced?.(syncRes.updatedProfile);
        gritAlert(
          'Account Linked & Synced',
          `All local data is now linked to ${res.user?.email ?? 'your Google account'}. Pushed ${syncRes.pushed} · Pulled ${syncRes.pulled}.`,
        );
      } else {
        gritAlert('Linked (Sync Pending)', syncRes.error ?? 'Tap Sync Now to retry.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    setBusy(true);
    try {
      const res = await syncAllWithCloud();
      await refresh();
      if (!res.ok) {
        gritAlert('Sync Failed', res.error ?? 'Could not sync with cloud.');
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (res.updatedTheme) await reloadTheme();
      onSynced?.(res.updatedProfile);
      gritAlert(
        'Cloud Sync Complete',
        `Pushed ${res.pushed} change${res.pushed === 1 ? '' : 's'} · Pulled ${res.pulled}.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAutoSync = async (next: boolean) => {
    void Haptics.selectionAsync();
    const updatedMeta = { ...status.meta, autoSync: next };
    setStatus((s) => ({ ...s, meta: updatedMeta }));
    await saveCloudMeta(updatedMeta);
  };

  const handleUnlink = () => {
    gritAlert(
      'Unlink Google Account?',
      'Your local SQLite data stays safely on this phone. Cloud sync and web updates will pause until you sign in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unlink',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await signOutCloud();
              await refresh();
              void Haptics.selectionAsync();
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const formatLastSync = (iso: string | null) => {
    if (!iso) return 'Not synced yet';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recently';
    return `${d.toLocaleDateString()} · ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.head}>
          <View style={styles.iconBox}>
            {status.user ? (
              <Cloud size={21} color={palette.accent} strokeWidth={2.2} />
            ) : (
              <CloudOff size={21} color={palette.inkMuted} strokeWidth={2.2} />
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>
              {status.user ? status.user.name || 'Google Linked' : 'Link Google Account'}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {status.user
                ? status.user.email ?? 'Synced across Android & Web'
                : 'Optional backup & web dashboard access'}
            </Text>
          </View>
        </View>

        <Text style={styles.desc}>
          {status.user
            ? 'Your workouts, routines, programs, nutrition, body metrics, habits, vitals, and notification preferences stay synced with your Google account.'
            : 'Core tracking always works offline. Link your Google account once to mirror all data to the gritlog web app and keep notification switches in sync.'}
        </Text>

        {!status.configured && (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTag}>SETUP REQUIRED</Text>
            <Text style={styles.noticeText}>
              Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to apps/mobile/.env and run supabase/migrations/0001_gritlog_v11_schema.sql.
            </Text>
          </View>
        )}

        {status.meta.lastError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{status.meta.lastError}</Text>
          </View>
        ) : null}

        {status.user ? (
          <View style={styles.actions}>
            <Button3D
              label="Sync Now"
              loading={busy}
              onPress={() => void handleSyncNow()}
              leftIcon={<RefreshCw size={15} color={palette.accentInk} strokeWidth={2.5} />}
            />
            <Pressable
              onPress={handleUnlink}
              disabled={busy}
              style={styles.unlinkBtn}
            >
              <LogOut size={15} color={palette.error} strokeWidth={2.2} />
              <Text style={styles.unlinkText}>Unlink Account</Text>
            </Pressable>
          </View>
        ) : (
          <Button3D
            label="Continue with Google"
            loading={busy}
            onPress={() => void handleLinkGoogle()}
          />
        )}
      </View>

      {status.user && (
        <View style={styles.card}>
          <View style={styles.prefRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.prefTitle}>Auto-sync on app open</Text>
              <Text style={styles.prefSub}>
                Also applies reminder &amp; habit alert toggles changed on the web
              </Text>
            </View>
            <Switch
              value={status.meta.autoSync}
              onValueChange={(v) => void handleToggleAutoSync(v)}
              trackColor={{ false: palette.borderStrong, true: palette.accent }}
              thumbColor={palette.inkPrimary}
            />
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaKey}>Last Synced</Text>
            <Text style={styles.metaVal}>{formatLastSync(status.meta.lastSyncUtc)}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaKey}>Cloud Schema</Text>
            <Text style={styles.metaVal}>PostgreSQL v11</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    loadingWrap: {
      paddingVertical: 40,
      alignItems: 'center',
    },
    wrap: {
      gap: 14,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.4,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 13,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: withAlpha(colors.accent, 0.14),
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 17,
    },
    sub: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
    },
    desc: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
      lineHeight: 19,
    },
    noticeBox: {
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.md,
      padding: 12,
      gap: 4,
    },
    noticeTag: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.9,
    },
    noticeText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
      lineHeight: 17,
    },
    errorBox: {
      backgroundColor: colors.errorSoft,
      borderWidth: 1,
      borderColor: colors.error,
      borderRadius: radius.md,
      padding: 11,
    },
    errorText: {
      color: colors.error,
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
    },
    actions: {
      gap: 10,
    },
    unlinkBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      minHeight: 42,
      borderRadius: radius.md,
      backgroundColor: colors.errorSoft,
      borderWidth: 1,
      borderColor: colors.error,
    },
    unlinkText: {
      color: colors.error,
      fontFamily: fonts.bodyBold,
      fontSize: 13,
    },
    prefRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    prefTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 14,
    },
    prefSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
      lineHeight: 16,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    metaKey: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
    },
    metaVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 11.5,
    },
  });
