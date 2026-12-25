import * as Haptics from 'expo-haptics';
import {
  Dumbbell,
  Home,
  TrendingUp,
  User,
  Utensils,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import type { UserProfile } from '../../domain/profile';
import { colors, fonts, radius, springConfigs } from '../../theme/tokens';
import { ExercisesScreen } from '../exercises/ExercisesScreen';
import { FuelTab, ProfileTab, ProgressTab } from './PlaceholderTabs';
import { TodayTab } from './TodayTab';

type TabKey = 'today' | 'exercises' | 'fuel' | 'progress' | 'profile';

const TABS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: 'today', label: 'Today', icon: Home },
  { key: 'exercises', label: 'Exercises', icon: Dumbbell },
  { key: 'fuel', label: 'Fuel', icon: Utensils },
  { key: 'progress', label: 'Stats', icon: TrendingUp },
  { key: 'profile', label: 'You', icon: User },
];

export function MainShell({
  profile,
  onResetOnboarding,
}: {
  profile: UserProfile;
  onResetOnboarding: () => void;
}) {
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const insets = useSafeAreaInsets();

  const handleSwitch = (next: TabKey) => {
    if (next === activeTab) return;
    void Haptics.selectionAsync();
    setActiveTab(next);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.body}>
        {activeTab === 'today' && (
          <TodayTab profile={profile} onNavigateTab={handleSwitch} />
        )}
        {activeTab === 'exercises' && <ExercisesScreen units={profile.unitSystem} />}
        {activeTab === 'fuel' && <FuelTab />}
        {activeTab === 'progress' && <ProgressTab />}
        {activeTab === 'profile' && (
          <ProfileTab profile={profile} onResetOnboarding={onResetOnboarding} />
        )}
      </View>

      {/* Modern floating pill Bottom Nav Bar */}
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
        </View>
      </View>
    </SafeAreaView>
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
});
