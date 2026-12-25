import * as Haptics from 'expo-haptics';
import {
  Bell,
  Calculator,
  Calendar,
  ChevronRight,
  ClipboardList,
  Cloud,
  Download,
  Dumbbell,
  Home,
  Info,
  Layers,
  MoreHorizontal,
  Play,
  Settings,
  Shield,
  TrendingUp,
  User,
  Utensils,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  Image,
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

import { GritLogo } from '../../components/GritLogo';
import type { UserProfile } from '../../domain/profile';
import { formatTimer, type Routine, type RoutineDay } from '../../domain/routine';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing, springConfigs } from '../../theme/tokens';
import { AnalysisScreen } from '../analysis/AnalysisScreen';
import { CalculatorsScreen } from '../calculators/CalculatorsScreen';
import { ExercisesScreen } from '../exercises/ExercisesScreen';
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
import { FuelTab, ProgressTab } from './PlaceholderTabs';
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
  const { palette } = useTheme();
  const colors = palette;
  const styles = useThemedStyles(makeStyles);
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [moreOpen, setMoreOpen] = useState(false);
  const [overlayModal, setOverlayModal] = useState<
    'settings' | 'fuel' | 'stats' | 'calculators' | 'utilities' | 'exercises' | null
  >(null);
  const [refreshToken, setRefreshToken] = useState(0);

  // Manual past-workout modal state
  const [manualOpen, setManualOpen] = useState(false);
  const [manualRoutine, setManualRoutine] = useState<Routine | null>(null);
  const [manualDay, setManualDay] = useState<RoutineDay | null>(null);

  // Mode picker sheet (Live Zen Mode vs Log Past Workout)
  const [modeSheetOpen, setModeSheetOpen] = useState(false);
  const [pendingRoutine, setPendingRoutine] = useState<Routine | null>(null);
  const [pendingDay, setPendingDay] = useState<RoutineDay | null>(null);

  // Persistent Live Zen Mode ("Discipline Mode") session state
  const [zenSession, setZenSession] = useState<LiveZenSession | null>(null);
  const [zenVisible, setZenVisible] = useState(false);

  const insets = useSafeAreaInsets();

  // Live Zen timer ticks ONLY while session exists and is NOT paused
  useEffect(() => {
    if (!zenSession || zenSession.paused) return;
    const id = setInterval(() => {
      setZenSession((prev) =>
        prev && !prev.paused ? { ...prev, elapsedSec: prev.elapsedSec + 1 } : prev,
      );
    }, 1000);
    return () => clearInterval(id);
  }, [Boolean(zenSession), zenSession?.paused]);

  const bumpRefresh = () => setRefreshToken((n) => n + 1);

  const handleSwitch = (next: TabKey) => {
    if (next === activeTab) return;
    void Haptics.selectionAsync();
    setActiveTab(next);
  };

  const openOverlay = (
    kind: 'settings' | 'fuel' | 'stats' | 'calculators' | 'utilities' | 'exercises',
  ) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMoreOpen(false);
    setOverlayModal(kind);
  };

  const launchZen = (routine: Routine | null, day: RoutineDay | null) => {
    if (zenSession) {
      setZenSession((prev) => (prev ? { ...prev, paused: false } : prev));
      setZenVisible(true);
      return;
    }
    setZenSession(createInitialZenSession(routine, day));
    setZenVisible(true);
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
            profile.avatarUri ? { overflow: 'hidden', borderColor: palette.accent } : undefined,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
        >
          {profile.avatarUri ? (
            <Image source={{ uri: profile.avatarUri }} style={styles.headerAvatar} />
          ) : (
            <Settings size={19} strokeWidth={2.3} color={palette.inkPrimary} />
          )}
        </Pressable>
      </View>

      {/* Main Content */}
      <View style={styles.body}>
        {activeTab === 'today' && (
          <TodayTab
            profile={profile}
            refreshToken={refreshToken}
            onStartZen={launchZen}
            onLogManual={launchManual}
            onOpenModePicker={() => openModePicker(null, null)}
            onNavigateTab={(tab) => {
              if (tab === 'exercises') openOverlay('exercises');
              else handleSwitch(tab);
            }}
            onOpenFuel={() => openOverlay('fuel')}
            onOpenPrograms={() => handleSwitch('programs')}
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

      {/* Floating Paused Zen Session Bar (visible when user pauses to browse app) */}
      {zenSession && !zenVisible && (
        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setZenSession((prev) => (prev ? { ...prev, paused: false } : prev));
            setZenVisible(true);
          }}
          style={[styles.pausedBar, { bottom: Math.max(14, insets.bottom + 8) + 74 }]}
        >
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={styles.pausedTag}>SESSION PAUSED</Text>
            <Text style={styles.pausedTitle} numberOfLines={1}>
              {zenSession.title} · {formatTimer(zenSession.elapsedSec)}
            </Text>
          </View>
          <View style={styles.resumePill}>
            <Play size={13} color={palette.accentInk} fill={palette.accentInk} />
            <Text style={styles.resumeText}>Resume</Text>
          </View>
        </Pressable>
      )}

      {/* Floating Pill Bottom Nav Bar */}
      <View style={[styles.navHost, { bottom: Math.max(14, insets.bottom + 8) }]}>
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

      {/* Workout Mode Chooser (Live Zen Mode vs Log Past Workout) */}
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
            setZenSession((prev) => (prev ? { ...prev, paused: true } : prev));
            setZenVisible(false);
          }}
          onDiscard={() => {
            setZenVisible(false);
            setZenSession(null);
          }}
          onFinished={() => {
            setZenVisible(false);
            setZenSession(null);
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
                subtitle="Drink water & custom reminders"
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
                subtitle="Nutrition logger"
                badge="SOON"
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
                icon={Shield}
                title="RPG Ranks & Quests"
                subtitle="Iron → Titan ladder"
                badge="SOON"
                disabled
              />
              <MenuRow
                icon={Cloud}
                title="Cloud Sync & Web"
                subtitle="Optional backup to Vercel"
                badge="SOON"
                disabled
              />
              <MenuRow
                icon={Download}
                title="Backup & Restore"
                subtitle="Export / Import JSON"
                onPress={() => openOverlay('settings')}
              />
              <View style={styles.aboutRow}>
                <Info size={14} color={colors.inkMuted} strokeWidth={2.2} />
                <Text style={styles.aboutText}>gritlog v0.7.0 · Offline SQLite v7 · 897 exercises</Text>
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
                  ? 'Profile & Settings'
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
                onResetAllData={() => {
                  setOverlayModal(null);
                  onResetOnboarding();
                }}
              />
            )}
            {overlayModal === 'exercises' && <ExercisesScreen units={profile.unitSystem} />}
            {overlayModal === 'utilities' && (
              <UtilitiesScreen profile={profile} onHydrationChanged={bumpRefresh} />
            )}
            {overlayModal === 'calculators' && <CalculatorsScreen profile={profile} />}
            {overlayModal === 'fuel' && <FuelTab />}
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
  const { palette } = useTheme();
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
  navHost: {
    position: 'absolute',
    left: 14,
    right: 14,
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
