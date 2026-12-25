import * as Haptics from 'expo-haptics';
import {
  ChevronRight,
  Cloud,
  Download,
  Dumbbell,
  Home,
  Info,
  MoreHorizontal,
  Settings,
  Shield,
  TrendingUp,
  User,
  Utensils,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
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

import type { UserProfile } from '../../domain/profile';
import { colors, fonts, radius, spacing, springConfigs } from '../../theme/tokens';
import { ExercisesScreen } from '../exercises/ExercisesScreen';
import { FuelTab, ProfileTab, ProgressTab } from './PlaceholderTabs';
import { TodayTab } from './TodayTab';

const BRAND_LOGO = require('../../../assets/brand-logo.jpg');

type TabKey = 'today' | 'exercises' | 'fuel' | 'progress';

const TABS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: 'today', label: 'Today', icon: Home },
  { key: 'exercises', label: 'Exercises', icon: Dumbbell },
  { key: 'fuel', label: 'Fuel', icon: Utensils },
  { key: 'progress', label: 'Stats', icon: TrendingUp },
];

export function MainShell({
  profile,
  onResetOnboarding,
}: {
  profile: UserProfile;
  onResetOnboarding: () => void;
}) {
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [moreOpen, setMoreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const insets = useSafeAreaInsets();

  const handleSwitch = (next: TabKey) => {
    if (next === activeTab) return;
    void Haptics.selectionAsync();
    setActiveTab(next);
  };

  const openSettings = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMoreOpen(false);
    setSettingsOpen(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Persistent Top Branding Header */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={() => handleSwitch('today')}
          style={styles.brandRow}
          accessibilityRole="button"
          accessibilityLabel="gritlog home"
        >
          <Image
            source={BRAND_LOGO}
            style={styles.brandLogo}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
          <Text style={styles.brandWordmark}>gritlog</Text>
        </Pressable>

        <Pressable
          onPress={openSettings}
          style={styles.settingsBtn}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
        >
          <Settings size={19} strokeWidth={2.3} color={colors.inkPrimary} />
        </Pressable>
      </View>

      {/* Main Content */}
      <View style={styles.body}>
        {activeTab === 'today' && (
          <TodayTab profile={profile} onNavigateTab={handleSwitch} />
        )}
        {activeTab === 'exercises' && <ExercisesScreen units={profile.unitSystem} />}
        {activeTab === 'fuel' && <FuelTab />}
        {activeTab === 'progress' && <ProgressTab />}
      </View>

      {/* Floating Pill Bottom Nav Bar (with 3-dots More button) */}
      <View style={[styles.navHost, { bottom: Math.max(14, insets.bottom + 8) }]}>
        <View style={styles.navPill}>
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
                icon={User}
                title="Profile & Targets"
                subtitle={`${profile.firstName} · Local snapshot`}
                onPress={openSettings}
              />
              <MenuRow
                icon={Settings}
                title="Settings"
                subtitle="Preferences & replay onboarding"
                onPress={openSettings}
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
                subtitle="Optional backup to Vercel dashboard"
                badge="SOON"
                disabled
              />
              <MenuRow
                icon={Download}
                title="Export Local Backup"
                subtitle="JSON snapshot of workouts & profile"
                badge="SOON"
                disabled
              />
              <View style={styles.aboutRow}>
                <Info size={14} color={colors.inkMuted} strokeWidth={2.2} />
                <Text style={styles.aboutText}>gritlog v0.2.0 · Offline-first · 897 exercises</Text>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Settings / Profile Modal */}
      <Modal
        visible={settingsOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={styles.fullModal}>
          <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
            <View style={styles.modalHeader}>
              <Text style={styles.sheetTitle}>Profile &amp; Settings</Text>
              <Pressable onPress={() => setSettingsOpen(false)} style={styles.closeBtn}>
                <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
              </Pressable>
            </View>
            <ProfileTab
              profile={profile}
              onResetOnboarding={() => {
                setSettingsOpen(false);
                onResetOnboarding();
              }}
            />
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
      <Animated.View style={[styles.navInner, active && styles.navInnerActive, animStyle]}>
        <Icon
          size={20}
          strokeWidth={active ? 2.6 : 2.1}
          color={active ? colors.accentVoltInk : colors.inkSecondary}
        />
        <Text style={[styles.navLabel, active && styles.navLabelActive]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  body: {
    flex: 1,
  },
  navHost: {
    position: 'absolute',
    left: 16,
    right: 16,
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
    fontSize: 9.5,
    letterSpacing: 0.3,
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
