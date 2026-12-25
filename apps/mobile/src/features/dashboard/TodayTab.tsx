import * as Haptics from 'expo-haptics';
import {
  Droplets,
  Dumbbell,
  Flame,
  Play,
  Plus,
  Scale,
  Shield,
  Utensils,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import { formatWeight, GOAL_LABELS, type UserProfile } from '../../domain/profile';
import { colors, fonts, radius, spacing } from '../../theme/tokens';

interface TodayTabProps {
  profile: UserProfile;
  onNavigateTab: (tab: 'train' | 'fuel' | 'progress' | 'profile') => void;
}

const MONDAY_WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SUNDAY_WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function TodayTab({ profile, onNavigateTab }: TodayTabProps) {
  const [waterGlasses, setWaterGlasses] = useState(0);
  const { targets } = profile;

  const weekLabels = profile.weekStartsOn === 'monday' ? MONDAY_WEEK : SUNDAY_WEEK;
  const now = new Date();
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const todayIdx = profile.weekStartsOn === 'monday' ? (jsDay + 6) % 7 : jsDay;

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Greeting + Streak */}
      <Animated.View entering={FadeInDown.duration(360)} style={styles.headerRow}>
        <View style={styles.greetCol}>
          <Text style={styles.greetSub}>{greeting.toUpperCase()}</Text>
          <Text style={styles.greetTitle}>{profile.firstName}</Text>
        </View>

        <View style={styles.streakPill}>
          <Flame size={15} color={colors.signalBurn} strokeWidth={2.6} fill={colors.signalBurnSoft} />
          <Text style={styles.streakText}>DAY 1</Text>
        </View>
      </Animated.View>

      {/* Week Strip (Honors Monday / Sunday choice) */}
      <Animated.View entering={FadeInDown.delay(60).duration(360)} style={styles.weekCard}>
        <View style={styles.weekRow}>
          {weekLabels.map((lbl, idx) => {
            const isToday = idx === todayIdx;
            return (
              <View key={`${lbl}-${idx}`} style={[styles.dayCell, isToday && styles.dayCellActive]}>
                <Text style={[styles.dayLbl, isToday && styles.dayLblActive]}>{lbl}</Text>
                <View style={[styles.dayDot, isToday && styles.dayDotActive]} />
              </View>
            );
          })}
        </View>
      </Animated.View>

      {/* Rank / RPG Teaser Banner */}
      <Animated.View entering={FadeInDown.delay(110).duration(360)} style={styles.rankCard}>
        <View style={styles.rankBadge}>
          <Shield size={18} color={colors.inkPrimary} strokeWidth={2.4} />
        </View>
        <View style={styles.rankCopy}>
          <View style={styles.rankTitleRow}>
            <Text style={styles.rankTitle}>IRON I</Text>
            <View style={styles.soonPill}>
              <Text style={styles.soonText}>RPG SOON</Text>
            </View>
          </View>
          <Text style={styles.rankSub}>
            Log sessions &amp; hit macros to unlock XP, quests, and rank tiers.
          </Text>
        </View>
      </Animated.View>

      {/* Hero Workout Card */}
      <Animated.View entering={FadeInDown.delay(160).duration(360)} style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroIconWrap}>
            <Dumbbell size={18} color={colors.accentVolt} strokeWidth={2.6} />
          </View>
          <Text style={styles.heroTag}>NEXT SESSION · {GOAL_LABELS[profile.goal].toUpperCase()}</Text>
        </View>

        <Text style={styles.heroTitle}>Ready to train?</Text>
        <Text style={styles.heroDesc}>
          Target rhythm: {profile.trainingDaysPerWeek} days / week. Active workout logger ships in
          the next milestone.
        </Text>

        <Button3D
          label="Start Workout"
          onPress={() => onNavigateTab('train')}
          leftIcon={<Play size={16} strokeWidth={2.8} color={colors.accentVoltInk} fill={colors.accentVoltInk} />}
        />
      </Animated.View>

      {/* Daily Fuel / Macros Card */}
      <Animated.View entering={FadeInDown.delay(210).duration(360)} style={styles.fuelCard}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Daily Fuel</Text>
          <Text style={styles.calRemain}>
            {targets.dailyCalories.toLocaleString()} <Text style={styles.calUnit}>kcal left</Text>
          </Text>
        </View>

        <View style={styles.macroList}>
          <MacroBar label="Protein" current={0} target={targets.proteinGrams} unit="g" color={colors.macroProtein} />
          <MacroBar label="Carbs" current={0} target={targets.carbsGrams} unit="g" color={colors.macroCarbs} />
          <MacroBar label="Fat" current={0} target={targets.fatGrams} unit="g" color={colors.macroFat} />
        </View>
      </Animated.View>

      {/* Quick Add Grid */}
      <Animated.View entering={FadeInDown.delay(260).duration(360)} style={styles.quickGrid}>
        <Pressable
          style={styles.quickTile}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onNavigateTab('fuel');
          }}
        >
          <View style={styles.quickIcon}>
            <Utensils size={17} color={colors.macroCarbs} strokeWidth={2.4} />
          </View>
          <Text style={styles.quickLabel}>Add Meal</Text>
          <Text style={styles.quickMeta}>Fuel tab</Text>
        </Pressable>

        <Pressable
          style={styles.quickTile}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setWaterGlasses((w) => Math.min(16, w + 1));
          }}
        >
          <View style={styles.quickIcon}>
            <Droplets size={17} color={colors.hydration} strokeWidth={2.4} />
          </View>
          <Text style={styles.quickLabel}>+250 ml</Text>
          <Text style={styles.quickMeta}>
            {(waterGlasses * 0.25).toFixed(2)} / {(targets.hydrationMl / 1000).toFixed(1)} L
          </Text>
        </Pressable>

        <Pressable
          style={styles.quickTile}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onNavigateTab('progress');
          }}
        >
          <View style={styles.quickIcon}>
            <Scale size={17} color={colors.accentVolt} strokeWidth={2.4} />
          </View>
          <Text style={styles.quickLabel}>Weigh-In</Text>
          <Text style={styles.quickMeta}>
            {formatWeight(profile.weightKg, profile.unitSystem)}
          </Text>
        </Pressable>
      </Animated.View>

      {/* Local-first footer note */}
      <View style={styles.localNote}>
        <Plus size={12} color={colors.inkMuted} strokeWidth={2.5} />
        <Text style={styles.localNoteText}>
          Local-first v0 · Saved on device · Optional account &amp; sync later
        </Text>
      </View>
    </ScrollView>
  );
}

function MacroBar({
  label,
  current,
  target,
  unit,
  color,
}: {
  label: string;
  current: number;
  target: number;
  unit: string;
  color: string;
}) {
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  return (
    <View style={styles.macroRow}>
      <View style={styles.macroTop}>
        <Text style={styles.macroName}>{label}</Text>
        <Text style={styles.macroVal}>
          <Text style={{ color: colors.inkPrimary }}>{current}</Text> / {target}
          {unit}
        </Text>
      </View>
      <View style={styles.macroTrack}>
        <View style={[styles.macroFill, { width: `${Math.max(pct, 3)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 118,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greetCol: {
    gap: 2,
  },
  greetSub: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  greetTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 32,
    letterSpacing: -1,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.signalBurnSoft,
    borderWidth: 1.5,
    borderColor: colors.signalBurn,
  },
  streakText: {
    color: colors.signalBurn,
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.8,
    fontVariant: ['tabular-nums'],
  },
  weekCard: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    padding: 8,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radius.sm,
    gap: 5,
  },
  dayCellActive: {
    backgroundColor: colors.accentVolt,
  },
  dayLbl: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 11,
  },
  dayLblActive: {
    color: colors.accentVoltInk,
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.borderStrong,
  },
  dayDotActive: {
    backgroundColor: colors.accentVoltInk,
  },
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderBottomWidth: 3,
    borderBottomColor: colors.surfaceLip,
    borderRadius: radius.md,
    padding: 14,
  },
  rankBadge: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankCopy: {
    flex: 1,
    gap: 3,
  },
  rankTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rankTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 15,
    letterSpacing: 0.4,
  },
  soonPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  soonText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  rankSub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
  },
  heroCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderBottomWidth: 4,
    borderBottomColor: colors.surfaceLip,
    borderRadius: radius.lg,
    padding: 18,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.accentVoltSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTag: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 0.9,
  },
  heroTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 26,
    letterSpacing: -0.7,
  },
  heroDesc: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  fuelCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderBottomWidth: 3.5,
    borderBottomColor: colors.surfaceLip,
    borderRadius: radius.lg,
    padding: 18,
    gap: 14,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 18,
  },
  calRemain: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  calUnit: {
    color: colors.inkSecondary,
    fontSize: 11,
    fontFamily: fonts.monoMedium,
  },
  macroList: {
    gap: 12,
  },
  macroRow: {
    gap: 6,
  },
  macroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  macroName: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodySemiBold,
    fontSize: 12.5,
  },
  macroVal: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  macroTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  quickTile: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderBottomWidth: 3.5,
    borderBottomColor: colors.surfaceLip,
    borderRadius: radius.md,
    padding: 12,
    gap: 7,
  },
  quickIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  quickMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  localNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 4,
  },
  localNoteText: {
    color: colors.inkMuted,
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
  },
});
