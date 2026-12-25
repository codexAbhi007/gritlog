import * as Haptics from 'expo-haptics';
import {
  Calendar,
  Droplets,
  Dumbbell,
  Flame,
  Play,
  Scale,
  Shield,
  Utensils,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import { formatWeight, type UserProfile } from '../../domain/profile';
import {
  countRoutineDaySets,
  WEEKDAY_LABELS,
  type Routine,
  type RoutineDay,
  type WeekdayKey,
} from '../../domain/routine';
import {
  addHydrationLog,
  getHydrationForDate,
  listReminders,
} from '../../storage/reminderRepository';
import {
  getTodayScheduledSession,
  getWeeklyWorkoutStats,
} from '../../storage/routineRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

interface TodayTabProps {
  profile: UserProfile;
  refreshToken: number;
  onStartZen: (routine: Routine, day: RoutineDay) => void;
  onLogManual: (routine: Routine, day: RoutineDay) => void;
  onOpenModePicker: () => void;
  onNavigateTab: (tab: 'workouts' | 'routines' | 'exercises') => void;
  onOpenFuel: () => void;
}

const MONDAY_WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SUNDAY_WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function TodayTab({
  profile,
  refreshToken,
  onStartZen,
  onLogManual,
  onOpenModePicker,
  onNavigateTab,
  onOpenFuel,
}: TodayTabProps) {
  const { palette } = useTheme();
  const colors = palette;
  const styles = useThemedStyles(makeStyles);
  const [waterMl, setWaterMl] = useState(0);
  const [waterGoalOverrideMl, setWaterGoalOverrideMl] = useState<number | null>(null);
  const [scheduled, setScheduled] = useState<{
    routine: Routine | null;
    day: RoutineDay | null;
    weekday: WeekdayKey | null;
  }>({ routine: null, day: null, weekday: null });
  const [stats, setStats] = useState({ thisWeek: 0, allTime: 0, streakDays: 0 });

  const { targets } = profile;

  useEffect(() => {
    let active = true;
    async function load() {
      const [sched, wk, hyd, rems] = await Promise.all([
        getTodayScheduledSession(),
        getWeeklyWorkoutStats(profile.weekStartsOn),
        getHydrationForDate(),
        listReminders(),
      ]);
      if (!active) return;
      setScheduled(sched);
      setStats(wk);
      setWaterMl(hyd.totalMl);
      const waterRem = rems.find((r) => r.templateKey === 'water');
      setWaterGoalOverrideMl(waterRem?.targetValue ?? null);
    }
    void load();
    return () => {
      active = false;
    };
  }, [profile.weekStartsOn, refreshToken]);

  const weekLabels = profile.weekStartsOn === 'monday' ? MONDAY_WEEK : SUNDAY_WEEK;
  const now = new Date();
  const jsDay = now.getDay();
  const todayIdx = profile.weekStartsOn === 'monday' ? (jsDay + 6) % 7 : jsDay;

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <ScrollView
      style={{ backgroundColor: palette.bgCanvas }}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      {/* Greeting + Streak */}
      <Animated.View entering={FadeInDown.duration(320)} style={styles.headerRow}>
        <View style={styles.greetCol}>
          <Text style={[styles.greetSub, { color: palette.inkSecondary }]}>
            {greeting.toUpperCase()}
          </Text>
          <Text style={[styles.greetTitle, { color: palette.inkPrimary }]}>
            {profile.firstName}
          </Text>
        </View>

        <View
          style={[
            styles.streakPill,
            stats.streakDays === 0 && {
              backgroundColor: palette.bgSurface,
              borderColor: palette.borderSubtle,
            },
          ]}
        >
          <Flame
            size={15}
            color={stats.streakDays > 0 ? colors.signalBurn : palette.inkMuted}
            strokeWidth={2.6}
            fill={stats.streakDays > 0 ? colors.signalBurnSoft : 'transparent'}
          />
          <Text
            style={[
              styles.streakText,
              stats.streakDays === 0 && { color: palette.inkSecondary },
            ]}
          >
            {stats.streakDays === 1 ? '1 DAY' : `${stats.streakDays} DAYS`}
          </Text>
        </View>
      </Animated.View>

      {/* Week Strip (Honors Monday / Sunday choice) */}
      <Animated.View
        entering={FadeInDown.delay(45).duration(320)}
        style={[
          styles.weekCard,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <View style={styles.weekRow}>
          {weekLabels.map((lbl, idx) => {
            const isToday = idx === todayIdx;
            return (
              <View
                key={`${lbl}-${idx}`}
                style={[styles.dayCell, isToday && { backgroundColor: palette.accent }]}
              >
                <Text
                  style={[
                    styles.dayLbl,
                    { color: isToday ? palette.accentInk : palette.inkSecondary },
                  ]}
                >
                  {lbl}
                </Text>
                <View
                  style={[
                    styles.dayDot,
                    { backgroundColor: isToday ? palette.accentInk : palette.borderStrong },
                  ]}
                />
              </View>
            );
          })}
        </View>
      </Animated.View>

      {/* Compact Stats Row */}
      <Animated.View entering={FadeInDown.delay(85).duration(320)} style={styles.statsRow}>
        <Pressable
          onPress={() => onNavigateTab('workouts')}
          style={[
            styles.statCard,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <Text style={[styles.statLabel, { color: palette.inkMuted }]}>THIS WEEK</Text>
          <Text style={[styles.statValue, { color: palette.inkPrimary }]}>{stats.thisWeek}</Text>
          <Text style={[styles.statMeta, { color: palette.inkSecondary }]}>
            {stats.allTime} total sessions
          </Text>
        </Pressable>
        <View
          style={[
            styles.statCard,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <Text style={[styles.statLabel, { color: palette.inkMuted }]}>BODY WEIGHT</Text>
          <Text style={[styles.statValue, { color: palette.inkPrimary }]}>
            {formatWeight(profile.weightKg, profile.unitSystem)}
          </Text>
          <Text style={[styles.statMeta, { color: palette.inkSecondary }]}>
            Target {formatWeight(profile.targetWeightKg, profile.unitSystem)}
          </Text>
        </View>
      </Animated.View>

      {/* Today's Scheduled Routine Session Hero */}
      <Animated.View
        entering={FadeInDown.delay(130).duration(320)}
        style={[
          styles.heroCard,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderStrong },
        ]}
      >
        <View style={styles.heroTopRow}>
          <View style={[styles.heroIconWrap, { backgroundColor: palette.accentSoft }]}>
            {scheduled.day ? (
              <Dumbbell size={18} color={palette.accent} strokeWidth={2.6} />
            ) : (
              <Calendar size={18} color={palette.accent} strokeWidth={2.5} />
            )}
          </View>
          <Text style={[styles.heroTag, { color: palette.accent }]}>
            {scheduled.weekday ? `${WEEKDAY_LABELS[scheduled.weekday].short} · ` : ''}
            {scheduled.routine ? scheduled.routine.name.toUpperCase() : 'NO ACTIVE ROUTINE'}
          </Text>
        </View>

        {scheduled.routine && scheduled.day ? (
          <>
            <View style={{ gap: 4 }}>
              <Text style={[styles.heroTitle, { color: palette.inkPrimary }]}>
                {scheduled.day.title}
              </Text>
              <Text style={[styles.heroDesc, { color: palette.inkSecondary }]}>
                {scheduled.day.exercises.length} exercises · {countRoutineDaySets(scheduled.day)} sets
                {scheduled.day.focusAreas ? ` · ${scheduled.day.focusAreas}` : ''}
              </Text>
            </View>
            <Button3D
              label={`Start ${scheduled.day.title} · Zen Mode`}
              onPress={() => onStartZen(scheduled.routine!, scheduled.day!)}
              leftIcon={
                <Play
                  size={16}
                  strokeWidth={2.8}
                  color={palette.accentInk}
                  fill={palette.accentInk}
                />
              }
            />
            <View style={styles.altActionsRow}>
              <Pressable
                onPress={() => onLogManual(scheduled.routine!, scheduled.day!)}
                style={styles.altActionBtn}
              >
                <Text style={styles.altActionText}>Log Manually</Text>
              </Pressable>
              <Pressable onPress={onOpenModePicker} style={styles.altActionBtn}>
                <Text style={styles.altActionText}>Something Else</Text>
              </Pressable>
            </View>
          </>
        ) : scheduled.routine ? (
          <>
            <View style={{ gap: 4 }}>
              <Text style={[styles.heroTitle, { color: palette.inkPrimary }]}>Rest Day</Text>
              <Text style={[styles.heroDesc, { color: palette.inkSecondary }]}>
                Recovery is part of your split. Start or log a session anytime.
              </Text>
            </View>
            <Button3D
              label="Start / Log Workout"
              variant="secondary"
              onPress={onOpenModePicker}
            />
          </>
        ) : (
          <>
            <View style={{ gap: 4 }}>
              <Text style={[styles.heroTitle, { color: palette.inkPrimary }]}>
                Pick your split
              </Text>
              <Text style={[styles.heroDesc, { color: palette.inkSecondary }]}>
                Activate a routine to see today&apos;s session here automatically.
              </Text>
            </View>
            <Button3D
              label="Open Routines"
              onPress={() => onNavigateTab('routines')}
            />
          </>
        )}
      </Animated.View>

      {/* Rank / RPG Teaser */}
      <Animated.View entering={FadeInDown.delay(175).duration(320)} style={styles.rankCard}>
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
          <Text style={styles.rankSub}>Earn XP from logged workouts &amp; streaks.</Text>
        </View>
      </Animated.View>

      {/* Daily Fuel / Macros */}
      <Animated.View entering={FadeInDown.delay(210).duration(320)} style={styles.fuelCard}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Daily Fuel</Text>
          <Text style={styles.calRemain}>
            {targets.dailyCalories.toLocaleString()} <Text style={styles.calUnit}>kcal left</Text>
          </Text>
        </View>

        <View style={styles.macroList}>
          <MacroBar label="Protein" current={0} target={targets.proteinGrams} unit="g" color={palette.accent} />
          <MacroBar label="Carbs" current={0} target={targets.carbsGrams} unit="g" color={withAlpha(palette.accent, 0.65)} />
          <MacroBar label="Fat" current={0} target={targets.fatGrams} unit="g" color={withAlpha(palette.accent, 0.35)} />
        </View>
      </Animated.View>

      {/* Quick Actions */}
      <Animated.View entering={FadeInDown.delay(250).duration(320)} style={styles.quickGrid}>
        <Pressable
          style={styles.quickTile}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onOpenFuel();
          }}
        >
          <View style={styles.quickIcon}>
            <Utensils size={17} color={palette.accent} strokeWidth={2.2} />
          </View>
          <Text style={styles.quickLabel}>Fuel Log</Text>
          <Text style={styles.quickMeta}>Soon</Text>
        </Pressable>

        <Pressable
          style={styles.quickTile}
          onPress={async () => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            await addHydrationLog(250);
            const hyd = await getHydrationForDate();
            setWaterMl(hyd.totalMl);
          }}
        >
          <View style={styles.quickIcon}>
            <Droplets size={17} color={palette.accent} strokeWidth={2.2} />
          </View>
          <Text style={styles.quickLabel}>+250 ml</Text>
          <Text style={styles.quickMeta}>
            {(waterMl / 1000).toFixed(2)} / {((waterGoalOverrideMl ?? targets.hydrationMl) / 1000).toFixed(1)} L
          </Text>
        </Pressable>

        <Pressable
          style={styles.quickTile}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onNavigateTab('exercises');
          }}
        >
          <View style={styles.quickIcon}>
            <Scale size={17} color={colors.accentVolt} strokeWidth={2.4} />
          </View>
          <Text style={styles.quickLabel}>Exercises</Text>
          <Text style={styles.quickMeta}>897 offline</Text>
        </Pressable>
      </Animated.View>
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
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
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

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 118,
    gap: 13,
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
    fontSize: 30,
    letterSpacing: -0.9,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.signalBurnSoft,
    borderWidth: 1.5,
    borderColor: colors.signalBurn,
  },
  streakPillIdle: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderSubtle,
  },
  streakText: {
    color: colors.signalBurn,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    fontVariant: ['tabular-nums'],
  },
  streakTextIdle: {
    color: colors.inkSecondary,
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
    paddingVertical: 7,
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
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 14,
    gap: 3,
  },
  statLabel: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.8,
  },
  statValue: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
  },
  statMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  heroCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    padding: 18,
    gap: 13,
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
    flex: 1,
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 0.8,
  },
  heroTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 25,
    letterSpacing: -0.7,
  },
  altActionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  altActionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  altActionText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyMedium,
    fontSize: 12.5,
  },
  heroDesc: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 13,
  },
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankCopy: {
    flex: 1,
    gap: 2,
  },
  rankTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rankTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 14.5,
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
  },
  fuelCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 17,
  },
  calRemain: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 14.5,
    fontVariant: ['tabular-nums'],
  },
  calUnit: {
    color: colors.inkSecondary,
    fontSize: 11,
    fontFamily: fonts.monoMedium,
  },
  macroList: {
    gap: 10,
  },
  macroRow: {
    gap: 5,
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
    height: 7,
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
    borderRadius: radius.md,
    padding: 12,
    gap: 6,
  },
  quickIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
  quickMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
});
