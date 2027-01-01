import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import {
  Bell,
  Calculator,
  Calendar,
  ChevronRight,
  ClipboardList,
  Download,
  Dumbbell,
  Home,
  Info,
  Layers,
  MoreHorizontal,
  Play,
  Settings,
  TrendingUp,
  User,
  Utensils,
  X,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { gritAlert } from '../../components/GritDialog';
import { GritLogo } from '../../components/GritLogo';
import type { UserProfile } from '../../domain/profile';
import { formatTimer, type Routine, type RoutineDay } from '../../domain/routine';
import {
  completeOAuthFromUrl,
  getCloudSyncStatus,
  isOAuthCallbackUrl,
  scheduleCloudSync,
  syncAllWithCloud,
} from '../../services/cloudSyncService';
import {
  loadHealthConnectState,
  syncFromHealthConnect,
} from '../../services/healthConnectService';
import {
  clearLiveWorkoutNotifications,
  scheduleRestCompleteNotification,
  showOngoingWorkoutNotification,
  syncAllHabitNotifications,
  syncAllReminderNotifications,
} from '../../services/notificationService';
import { listHabits } from '../../storage/habitRepository';
import { listReminders } from '../../storage/reminderRepository';
import {
  clearLiveSession,
  computeLiveElapsedSec,
  loadLiveSession,
  saveLiveSession,
} from '../../storage/liveSessionStore';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing, springConfigs } from '../../theme/tokens';
import { AnalysisScreen } from '../analysis/AnalysisScreen';
import { CalculatorsScreen } from '../calculators/CalculatorsScreen';
import { ExercisesScreen } from '../exercises/ExercisesScreen';
import { FuelScreen } from '../fuel/FuelScreen';
import { ProgramsScreen } from '../programs/ProgramsScreen';
import { RoutinesScreen } from '../routines/RoutinesScreen';
import { UtilitiesScreen } from '../utilities/UtilitiesScreen';
import { ActiveWorkoutModal } from '../workouts/ActiveWorkoutModal';
import { WorkoutModeSheet } from '../workouts/WorkoutModeSheet';
import { WorkoutsScreen } from '../workouts/WorkoutsScreen';
import {
  createInitialZenSession,
  ZenWorkoutModal,
  type LiveZenSession,
} from '../workouts/ZenWorkoutModal';
import { ProfileSettingsView } from '../settings/ProfileSettingsView';
import { QuickLogSheet } from './QuickLogSheet';
import { TodayTab } from './TodayTab';

type TabKey = 'today' | 'workouts' | 'programs' | 'routines';

const TABS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: 'today', label: 'Today', icon: Home },
  { key: 'workouts', label: 'Workouts', icon: ClipboardList },
  { key: 'programs', label: 'Programs', icon: Layers },
  { key: 'routines', label: 'Routines', icon: Calendar },
];

export function MainShell({
  profile,
  onProfileUpdated,
  onResetOnboarding,
}: {
  profile: UserProfile;
  onProfileUpdated: (next: UserProfile) => void;
  onResetOnboarding: () => void;
}) {
  const { palette, reloadTheme } = useTheme();
  const colors = palette;
  const styles = useThemedStyles(makeStyles);
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [moreOpen, setMoreOpen] = useState(false);
  const [overlayModal, setOverlayModal] = useState<
    'settings' | 'fuel' | 'stats' | 'calculators' | 'utilities' | 'exercises' | null
  >(null);
  const [utilitiesInitialSection, setUtilitiesInitialSection] = useState<'hub' | 'habits'>('hub');
  const [refreshToken, setRefreshToken] = useState(0);

  // Manual past-workout modal state
  const [manualOpen, setManualOpen] = useState(false);
  const [manualRoutine, setManualRoutine] = useState<Routine | null>(null);
  const [manualDay, setManualDay] = useState<RoutineDay | null>(null);

  // Mode picker sheet (Live Zen Mode vs Log Past Workout)
  const [modeSheetOpen, setModeSheetOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [pendingRoutine, setPendingRoutine] = useState<Routine | null>(null);
  const [pendingDay, setPendingDay] = useState<RoutineDay | null>(null);

  // Persistent Live Workout session state (crash-safe & wall-clock accurate)
  const [zenSession, setZenSession] = useState<LiveZenSession | null>(null);
  const [zenVisible, setZenVisible] = useState(false);
  const [liveHydrated, setLiveHydrated] = useState(false);
  const zenSessionRef = useRef<LiveZenSession | null>(null);
  zenSessionRef.current = zenSession;

  const insets = useSafeAreaInsets();

  const buildNotifPayload = (s: LiveZenSession) => {
    const safeIdx = Math.max(0, Math.min(s.currentIdx, Math.max(0, s.blocks.length - 1)));
    const curEx = s.blocks[safeIdx]?.exercise.name ?? s.title;
    const totalSets = s.blocks.reduce((acc, b) => acc + b.sets.length, 0);
    const completedSets = s.blocks.reduce(
      (acc, b) => acc + b.sets.filter((row) => row.completed).length,
      0,
    );
    const d = new Date(s.startedAtUtc);
    const h24 = d.getHours();
    const min = String(d.getMinutes()).padStart(2, '0');
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const startedAtLabel = `${h12}:${min} ${ampm}`;
    return {
      exerciseName: curEx,
      workoutTitle: s.title,
      startedAtLabel,
      completedSets,
      totalSets,
      paused: s.paused,
    };
  };

  // Quiet throttled Cloud Sync on foreground (applies web-updated reminders & habits on Android!)
  const reloadThemeRef = useRef(reloadTheme);
  reloadThemeRef.current = reloadTheme;
  const cloudSyncingRef = useRef(false);
  useEffect(() => {
    const maybeSyncCloud = async (force = false) => {
      if (cloudSyncingRef.current) return;
      try {
        const st = await getCloudSyncStatus();
        if (!st.configured || !st.user || !st.meta.autoSync) return;
        const lastMs = st.meta.lastSyncUtc ? new Date(st.meta.lastSyncUtc).getTime() : 0;
        if (!force && Date.now() - lastMs < 30 * 1000) return;
        cloudSyncingRef.current = true;
        const res = await syncAllWithCloud();
        if (res.ok) {
          if (res.updatedTheme) await reloadThemeRef.current();
          if (res.updatedProfile) onProfileUpdatedRef.current(res.updatedProfile);
          setRefreshToken((n) => n + 1);
        }
      } catch {
        // Silent when offline
      } finally {
        cloudSyncingRef.current = false;
      }
    };
    void maybeSyncCloud(false);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void maybeSyncCloud(false);
    });

    // Catch cold-start or background OAuth redirects delivered directly via Android Linking
    const handleAuthUrl = async (url: string | null | undefined) => {
      if (!isOAuthCallbackUrl(url)) return;
      const exchanged = await completeOAuthFromUrl(url);
      if (exchanged.skipped || !exchanged.ok) return;
      const syncRes = await syncAllWithCloud();
      if (syncRes.ok) {
        if (syncRes.updatedTheme) await reloadThemeRef.current();
        if (syncRes.updatedProfile) onProfileUpdatedRef.current(syncRes.updatedProfile);
        setRefreshToken((n) => n + 1);
        gritAlert(
          'Account Linked & Synced',
          `Connected ${exchanged.user?.email ?? 'your Google account'}. Pushed ${syncRes.pushed} · Pulled ${syncRes.pulled}.`,
        );
      }
    };
    void Linking.getInitialURL().then((u) => handleAuthUrl(u)).catch(() => {});
    const linkSub = Linking.addEventListener('url', (ev) => {
      void handleAuthUrl(ev.url);
    });

    return () => {
      sub.remove();
      linkSub.remove();
    };
  }, []);

  // Re-sync enabled reminders & habits silently on app start so OS schedules stay fresh after updates/restores
  useEffect(() => {
    void listReminders()
      .then((list) => syncAllReminderNotifications(list))
      .catch(() => {});
    void listHabits()
      .then((list) => syncAllHabitNotifications(list))
      .catch(() => {});
  }, []);

  // Quiet throttled Health Connect foreground auto-sync (at most once every 5 min when connected)
  const hcSyncingRef = useRef(false);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const onProfileUpdatedRef = useRef(onProfileUpdated);
  onProfileUpdatedRef.current = onProfileUpdated;

  useEffect(() => {
    const maybeSyncHc = async () => {
      if (hcSyncingRef.current) return;
      try {
        const st = await loadHealthConnectState();
        if (!st.connected) return;
        const lastMs = st.lastSyncUtc ? new Date(st.lastSyncUtc).getTime() : 0;
        if (Date.now() - lastMs < 5 * 60 * 1000) return;
        hcSyncingRef.current = true;
        const res = await syncFromHealthConnect(profileRef.current, (next) => {
          onProfileUpdatedRef.current(next);
        });
        if (res.ok) setRefreshToken((n) => n + 1);
      } catch {
        // Silent in Expo Go / if provider is unavailable
      } finally {
        hcSyncingRef.current = false;
      }
    };
    void maybeSyncHc();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void maybeSyncHc();
    });
    return () => sub.remove();
  }, []);

  // Restore any unfinished live workout after accidental close or OS kill
  useEffect(() => {
    let active = true;
    async function hydrateLive() {
      const saved = await loadLiveSession();
      if (!active) return;
      if (saved) {
        setZenSession(saved);
        // If user launched app by tapping the ongoing or rest notification, jump right in
        try {
          const lastResp = await Notifications.getLastNotificationResponseAsync();
          const dataType = lastResp?.notification?.request?.content?.data?.type;
          if (dataType === 'live_workout' || dataType === 'rest_complete') {
            setZenVisible(true);
            void Notifications.clearLastNotificationResponseAsync().catch(() => {});
            void clearLiveWorkoutNotifications();
          }
        } catch {
          // Non-fatal in Expo Go
        }
      }
      setLiveHydrated(true);
    }
    void hydrateLive();
    return () => {
      active = false;
    };
  }, []);

  // Persist live session whenever it changes (debounced so typing stays snappy)
  useEffect(() => {
    if (!liveHydrated) return;
    if (!zenSession) {
      void clearLiveSession();
      void clearLiveWorkoutNotifications();
      return;
    }
    const t = setTimeout(() => {
      void saveLiveSession(zenSession);
    }, 200);
    return () => clearTimeout(t);
  }, [zenSession, liveHydrated]);

  // Tap-to-resume listener when user taps ongoing workout or rest-complete notification
  useEffect(() => {
    let sub: Notifications.EventSubscription | null = null;
    try {
      sub = Notifications.addNotificationResponseReceivedListener((response) => {
        try {
          const dataType = response?.notification?.request?.content?.data?.type;
          if (dataType === 'live_workout' || dataType === 'rest_complete') {
            const cur = zenSessionRef.current;
            if (cur) {
              setZenSession((prev) =>
                prev
                  ? {
                      ...prev,
                      // Keep running continuously — only unpause if user explicitly tapped Pause earlier
                      paused: false,
                      accumulatedSec: computeLiveElapsedSec(prev),
                      resumedAtMs: Date.now(),
                      elapsedSec: computeLiveElapsedSec(prev),
                    }
                  : prev,
              );
              setZenVisible(true);
            }
            void Notifications.clearLastNotificationResponseAsync().catch(() => {});
            void clearLiveWorkoutNotifications();
          }
        } catch {
          // Never crash JS thread from notification response payload
        }
      });
    } catch {
      // Non-fatal in Expo Go
    }
    return () => sub?.remove();
  }, []);

  // Handle minimize / lock / foreground transitions
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const cur = zenSessionRef.current;
      if (!cur) return;

      if (nextState === 'background') {
        // NOTE: NEVER pause the workout timer on minimize — user may switch to music/apps.
        const syncedElapsed = computeLiveElapsedSec(cur);
        void saveLiveSession({ ...cur, elapsedSec: syncedElapsed });
        void showOngoingWorkoutNotification(buildNotifPayload(cur));
        if (!cur.paused && cur.restEndAtMs && cur.restEndAtMs > Date.now()) {
          const secsLeft = Math.ceil((cur.restEndAtMs - Date.now()) / 1000);
          const safeIdx = Math.max(0, Math.min(cur.currentIdx, Math.max(0, cur.blocks.length - 1)));
          const exName = cur.blocks[safeIdx]?.exercise.name;
          void scheduleRestCompleteNotification(secsLeft, exName);
        }
      } else if (nextState === 'active') {
        void clearLiveWorkoutNotifications();
        setZenSession((prev) =>
          prev ? { ...prev, elapsedSec: computeLiveElapsedSec(prev) } : prev,
        );
      }
    });
    return () => sub.remove();
  }, []);

  // Separate lightweight mini-bar clock — NEVER mutates zenSession or writes AsyncStorage every second!
  const [miniBarNowMs, setMiniBarNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!zenSession || zenVisible || zenSession.paused) return;
    setMiniBarNowMs(Date.now());
    const id = setInterval(() => {
      setMiniBarNowMs(Date.now());
    }, 500);
    return () => clearInterval(id);
  }, [Boolean(zenSession), zenVisible, zenSession?.paused]);

  const bumpRefresh = () => {
    setRefreshToken((n) => n + 1);
    scheduleCloudSync((res) => {
      if (res.updatedTheme) void reloadThemeRef.current();
      if (res.updatedProfile) onProfileUpdatedRef.current(res.updatedProfile);
      setRefreshToken((n) => n + 1);
    });
  };

  const handleSwitch = (next: TabKey) => {
    if (next === activeTab) return;
    void Haptics.selectionAsync();
    setActiveTab(next);
  };

  const openOverlay = (
    kind: 'settings' | 'fuel' | 'stats' | 'calculators' | 'utilities' | 'exercises',
    options?: { utilitiesSection?: 'hub' | 'habits' },
  ) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (kind === 'utilities') {
      setUtilitiesInitialSection(options?.utilitiesSection ?? 'hub');
    }
    setMoreOpen(false);
    setOverlayModal(kind);
  };

  const launchZen = (routine: Routine | null, day: RoutineDay | null) => {
    if (zenSession) {
      setZenSession((prev) => {
        if (!prev) return prev;
        const acc = computeLiveElapsedSec(prev);
        return { ...prev, paused: false, accumulatedSec: acc, resumedAtMs: Date.now(), elapsedSec: acc };
      });
      setZenVisible(true);
      void clearLiveWorkoutNotifications();
      return;
    }
    const created = createInitialZenSession(routine, day);
    setZenSession(created);
    setZenVisible(true);
    void saveLiveSession(created);
  };

  const launchManual = (routine: Routine | null, day: RoutineDay | null) => {
    setManualRoutine(routine);
    setManualDay(day);
    setManualOpen(true);
  };

  const openModePicker = (routine: Routine | null, day: RoutineDay | null) => {
    setPendingRoutine(routine);
    setPendingDay(day);
    setModeSheetOpen(true);
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: palette.bgCanvas }]}
      edges={['top', 'left', 'right']}
    >
      {/* Persistent Top Branding Header */}
      <View style={[styles.topHeader, { borderBottomColor: palette.borderSubtle }]}>
        <Pressable
          onPress={() => handleSwitch('today')}
          style={styles.brandRow}
          accessibilityRole="button"
          accessibilityLabel="gritlog home"
        >
          <GritLogo size={30} />
          <Text style={[styles.brandWordmark, { color: palette.inkPrimary }]}>gritlog</Text>
        </Pressable>

        <Pressable
          onPress={() => openOverlay('settings')}
          style={[
            styles.settingsBtn,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
        >
          <Settings size={19} strokeWidth={2.3} color={palette.inkPrimary} />
        </Pressable>
      </View>

      {/* Main Content */}
      <View style={styles.body}>
        {activeTab === 'today' && (
          <TodayTab
            profile={profile}
            refreshToken={refreshToken}
            liveModeActive={Boolean(zenSession)}
            liveWorkoutTitle={zenSession?.title ?? null}
            liveWorkoutPaused={Boolean(zenSession?.paused)}
            onStartZen={launchZen}
            onLogManual={launchManual}
            onOpenModePicker={() => openModePicker(null, null)}
            onOpenQuickLog={() => setQuickLogOpen(true)}
            onNavigateTab={(tab) => {
              if (tab === 'exercises') openOverlay('exercises');
              else handleSwitch(tab);
            }}
            onOpenFuel={() => openOverlay('fuel')}
            onOpenHabits={() => openOverlay('utilities', { utilitiesSection: 'habits' })}
            onOpenPrograms={() => handleSwitch('programs')}
            onDataChanged={bumpRefresh}
          />
        )}
        {activeTab === 'workouts' && (
          <WorkoutsScreen
            units={profile.unitSystem}
            refreshToken={refreshToken}
            onStartEmptyWorkout={() => openModePicker(null, null)}
            onDataChanged={bumpRefresh}
          />
        )}
        {activeTab === 'programs' && (
          <ProgramsScreen
            profile={profile}
            refreshToken={refreshToken}
            onDataChanged={bumpRefresh}
          />
        )}
        {activeTab === 'routines' && (
          <RoutinesScreen
            units={profile.unitSystem}
            weekStartsOn={profile.weekStartsOn}
            refreshToken={refreshToken}
            onStartDay={launchZen}
            onOpenPrograms={() => handleSwitch('programs')}
            onDataChanged={bumpRefresh}
          />
        )}
      </View>

      {/* Floating Active / Paused Live Session Bar (visible when browsing app or after app restart) */}
      {zenSession && !zenVisible && (
        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setZenSession((prev) => {
              if (!prev) return prev;
              const acc = computeLiveElapsedSec(prev);
              return { ...prev, paused: false, accumulatedSec: acc, resumedAtMs: Date.now(), elapsedSec: acc };
            });
            setZenVisible(true);
          }}
          style={[styles.pausedBar, { bottom: Math.max(10, insets.bottom + 4) + 86 }]}
        >
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={styles.pausedTag}>
              {zenSession.paused ? 'SESSION PAUSED' : 'WORKOUT IN PROGRESS'}
            </Text>
            <Text style={styles.pausedTitle} numberOfLines={1}>
              {zenSession.title} · {formatTimer(computeLiveElapsedSec(zenSession, miniBarNowMs))}
            </Text>
          </View>
          <View style={styles.resumePill}>
            <Play size={13} color={palette.accentInk} fill={palette.accentInk} />
            <Text style={styles.resumeText}>
              {zenSession.paused ? 'Resume' : 'Open'}
            </Text>
          </View>
        </Pressable>
      )}

      {/* Bottom Pill Nav Dock (never lets content bleed behind or beneath navbar) */}
      <View
        style={[
          styles.navDock,
          {
            backgroundColor: palette.bgCanvas,
            borderTopColor: palette.borderSubtle,
            paddingBottom: Math.max(10, insets.bottom + 4),
          },
        ]}
      >
        <View
          style={[
            styles.navPill,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderStrong },
          ]}
        >
          {TABS.map((tab) => (
            <NavButton
              key={tab.key}
              label={tab.label}
              icon={tab.icon}
              active={activeTab === tab.key}
              onPress={() => handleSwitch(tab.key)}
            />
          ))}
          <NavButton
            label="More"
            icon={MoreHorizontal}
            active={moreOpen}
            onPress={() => {
              void Haptics.selectionAsync();
              setMoreOpen(true);
            }}
          />
        </View>
      </View>

      {/* Non-Workout Quick Log Sheet (Water, Meal, Body Metrics, Steps, Heart Rate) */}
      <QuickLogSheet
        visible={quickLogOpen}
        profile={profile}
        onClose={() => setQuickLogOpen(false)}
        onOpenFuel={() => openOverlay('fuel')}
        onProfileUpdated={(next) => {
          onProfileUpdated(next);
          bumpRefresh();
        }}
        onDataChanged={bumpRefresh}
      />

      {/* Workout Mode Chooser (Live Workout vs Log Past Workout) */}
      <WorkoutModeSheet
        visible={modeSheetOpen}
        subtitle={pendingDay ? pendingDay.title : 'Freestyle session'}
        onChooseZen={() => launchZen(pendingRoutine, pendingDay)}
        onChooseManual={() => launchManual(pendingRoutine, pendingDay)}
        onClose={() => setModeSheetOpen(false)}
      />

      {/* Live Zen Focus Mode ("Discipline Mode") */}
      {zenSession && (
        <ZenWorkoutModal
          visible={zenVisible}
          session={zenSession}
          units={profile.unitSystem}
          onChangeSession={(updater) =>
            setZenSession((prev) => (prev ? updater(prev) : prev))
          }
          onPauseToApp={() => {
            // Minimizes the sheet while keeping current running/paused state intact
            setZenVisible(false);
          }}
          onDiscard={() => {
            setZenVisible(false);
            setZenSession(null);
            void clearLiveSession();
            void clearLiveWorkoutNotifications();
          }}
          onFinished={() => {
            setZenVisible(false);
            setZenSession(null);
            void clearLiveSession();
            void clearLiveWorkoutNotifications();
            bumpRefresh();
            setActiveTab('workouts');
          }}
        />
      )}

      {/* Manual / Past Workout Session Logger */}
      <ActiveWorkoutModal
        visible={manualOpen}
        routine={manualRoutine}
        day={manualDay}
        units={profile.unitSystem}
        onClose={() => setManualOpen(false)}
        onFinished={() => {
          bumpRefresh();
          setActiveTab('workouts');
        }}
      />

      {/* More Options Bottom Sheet */}
      <Modal
        visible={moreOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setMoreOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setMoreOpen(false)}>
          <Pressable style={styles.moreSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>More</Text>
              <Pressable onPress={() => setMoreOpen(false)} style={styles.closeBtn}>
                <X size={17} color={colors.inkSecondary} strokeWidth={2.5} />
              </Pressable>
            </View>

            <View style={styles.menuList}>
              <MenuRow
                icon={Dumbbell}
                title="Exercises"
                subtitle="897 offline + custom library"
                onPress={() => openOverlay('exercises')}
              />
              <MenuRow
                icon={Bell}
                title="Utilities"
                subtitle="Water, habits, steps, HR & reminders"
                onPress={() => openOverlay('utilities')}
              />
              <MenuRow
                icon={Calculator}
                title="Calculators"
                subtitle="BMI, Body Fat, BMR, 1RM & HR"
                onPress={() => openOverlay('calculators')}
              />
              <MenuRow
                icon={Utensils}
                title="Fuel & Macros"
                subtitle="Meals, calories & macros"
                onPress={() => openOverlay('fuel')}
              />
              <MenuRow
                icon={TrendingUp}
                title="Analysis"
                subtitle="Trends, graphs & report export"
                onPress={() => openOverlay('stats')}
              />
              <MenuRow
                icon={User}
                title="Profile & Settings"
                subtitle={`${profile.firstName} · Preferences`}
                onPress={() => openOverlay('settings')}
              />
              <MenuRow
                icon={Download}
                title="Backup & Restore"
                subtitle="Export / Import JSON"
                onPress={() => openOverlay('settings')}
              />
              <View style={styles.aboutRow}>
                <Info size={14} color={colors.inkMuted} strokeWidth={2.2} />
                <Text style={styles.aboutText}>gritlog v0.9.0 · Offline SQLite v11 · 897 exercises</Text>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Secondary Overlay Modal (Settings / Fuel / Stats) */}
      <Modal
        visible={overlayModal !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setOverlayModal(null)}
      >
        <View style={[styles.fullModal, { backgroundColor: palette.bgCanvas }]}>
          <SafeAreaView
            style={[styles.safeArea, { backgroundColor: palette.bgCanvas }]}
            edges={['top', 'left', 'right', 'bottom']}
          >
            <View style={[styles.modalHeader, { borderBottomColor: palette.borderSubtle }]}>
              <Text style={[styles.sheetTitle, { color: palette.inkPrimary }]}>
                {overlayModal === 'settings'
                  ? 'Settings'
                  : overlayModal === 'exercises'
                    ? 'Exercises'
                    : overlayModal === 'utilities'
                      ? 'Utilities'
                      : overlayModal === 'calculators'
                        ? 'Calculators'
                        : overlayModal === 'fuel'
                          ? 'Fuel & Macros'
                          : 'Analysis'}
              </Text>
              <Pressable
                onPress={() => setOverlayModal(null)}
                style={[
                  styles.closeBtn,
                  { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                ]}
              >
                <X size={18} color={palette.inkSecondary} strokeWidth={2.5} />
              </Pressable>
            </View>
            {overlayModal === 'settings' && (
              <ProfileSettingsView
                profile={profile}
                onProfileUpdated={(next) => {
                  onProfileUpdated(next);
                  bumpRefresh();
                }}
                onDataRestored={(restoredProfile) => {
                  if (restoredProfile) onProfileUpdated(restoredProfile);
                  bumpRefresh();
                }}
                onOpenNotifications={() => setOverlayModal('utilities')}
                onResetAllData={() => {
                  setOverlayModal(null);
                  onResetOnboarding();
                }}
              />
            )}
            {overlayModal === 'exercises' && <ExercisesScreen units={profile.unitSystem} />}
            {overlayModal === 'utilities' && (
              <UtilitiesScreen
                profile={profile}
                initialSection={utilitiesInitialSection}
                onHydrationChanged={bumpRefresh}
                onProfileUpdated={(next) => {
                  onProfileUpdated(next);
                  bumpRefresh();
                }}
              />
            )}
            {overlayModal === 'calculators' && <CalculatorsScreen profile={profile} />}
            {overlayModal === 'fuel' && (
              <FuelScreen profile={profile} onDataChanged={bumpRefresh} />
            )}
            {overlayModal === 'stats' && (
              <AnalysisScreen
                profile={profile}
                refreshToken={refreshToken}
                onProfileUpdated={(next) => {
                  onProfileUpdated(next);
                  bumpRefresh();
                }}
              />
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function MenuRow({
  icon: Icon,
  title,
  subtitle,
  badge,
  disabled = false,
  onPress,
}: {
  icon: typeof User;
  title: string;
  subtitle: string;
  badge?: string;
  disabled?: boolean;
  onPress?: () => void;
}) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      style={[styles.menuRow, disabled && styles.menuRowDisabled]}
    >
      <View style={styles.menuIconBox}>
        <Icon
          size={18}
          strokeWidth={2.3}
          color={disabled ? colors.inkMuted : colors.accentVolt}
        />
      </View>
      <View style={styles.menuCopy}>
        <Text style={[styles.menuTitle, disabled && { color: colors.inkSecondary }]}>
          {title}
        </Text>
        <Text style={styles.menuSub}>{subtitle}</Text>
      </View>
      {badge ? (
        <View style={styles.soonBadge}>
          <Text style={styles.soonBadgeText}>{badge}</Text>
        </View>
      ) : (
        <ChevronRight size={17} color={colors.inkMuted} strokeWidth={2.3} />
      )}
    </Pressable>
  );
}

function NavButton({
  label,
  icon: Icon,
  active,
  onPress,
}: {
  label: string;
  icon: typeof Home;
  active: boolean;
  onPress: () => void;
}) {
  const { palette, reloadTheme } = useTheme();
  const colors = palette;
  const styles = useThemedStyles(makeStyles);
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPressIn={() => {
        scale.value = withSpring(0.9, springConfigs.snap);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, springConfigs.punch);
      }}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={styles.navBtn}
    >
      <Animated.View
        style={[
          styles.navInner,
          active && { backgroundColor: palette.accent },
          animStyle,
        ]}
      >
        <Icon
          size={19}
          strokeWidth={active ? 2.6 : 2.1}
          color={active ? palette.accentInk : palette.inkSecondary}
        />
        <Text
          style={[
            styles.navLabel,
            { color: active ? palette.accentInk : palette.inkSecondary },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandLogo: {
    width: 30,
    height: 30,
    borderRadius: 8,
  },
  brandWordmark: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 20,
    letterSpacing: -0.7,
  },
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 38,
    height: 38,
  },
  body: {
    flex: 1,
  },
  pausedBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.accent,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pausedTag: {
    color: colors.accent,
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.9,
  },
  pausedTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  resumePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  resumeText: {
    color: colors.accentInk,
    fontFamily: fonts.displayBold,
    fontSize: 12,
  },
  navDock: {
    paddingHorizontal: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: colors.bgSurface,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    padding: 5,
    gap: 2,
  },
  navBtn: {
    flex: 1,
  },
  navInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: radius.lg,
    gap: 3,
  },
  navInnerActive: {
    backgroundColor: colors.accentVolt,
  },
  navLabel: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 9,
    letterSpacing: 0.2,
  },
  navLabelActive: {
    color: colors.accentVoltInk,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  moreSheet: {
    backgroundColor: colors.bgCanvas,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: 14,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuList: {
    gap: 8,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
  },
  menuRowDisabled: {
    opacity: 0.65,
  },
  menuIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuCopy: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 14.5,
  },
  menuSub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
  },
  soonBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  soonBadgeText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 8,
  },
  aboutText: {
    color: colors.inkMuted,
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
  },
  fullModal: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
});
