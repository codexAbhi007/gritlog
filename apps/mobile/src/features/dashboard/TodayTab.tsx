import * as Haptics from 'expo-haptics';
import {
  ArrowRight,
  Calendar,
  CalendarCheck2,
  Check,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  HeartPulse,
  Play,
  Plus,
  Utensils,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import { getLocalDateString } from '../../domain/exercise';
import { formatWeight, type UserProfile } from '../../domain/profile';
import {
  countRoutineDaySets,
  WEEKDAY_LABELS,
  type Routine,
  type RoutineDay,
  type WeekdayKey,
  type WorkoutSessionDetail,
} from '../../domain/routine';
import {
  adjustHydrationAmount,
  getHydrationForDate,
  listReminders,
} from '../../storage/reminderRepository';
import type { MacroTotals } from '../../domain/nutrition';
import type { ActiveProgramPosition } from '../../domain/programEngine';
import { getDailyNutrition } from '../../storage/nutritionRepository';
import { getTodayProgramOrRoutine } from '../../storage/programRepository';
import {
  getDailyWorkoutHeatmap,
  getWeeklyWorkoutStats,
  getWorkoutSessionDetail,
  type DailyHeatmapStats,
} from '../../storage/routineRepository';
import {
  adjustStepAmount,
  getLatestHeartRateLog,
  getStepsForDate,
  HR_CONTEXT_LABELS,
  type HeartRateLogEntry,
} from '../../storage/vitalsRepository';
import {
  DEFAULT_TRACKING_SETTINGS,
  loadTrackingSettings,
  saveTrackingSettings,
  type TrackingSettings,
} from '../../storage/vitalsStore';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import {
  computeHabitStreak,
  formatHabitValue,
  getWeekTotalForHabit,
  isHabitDoneForDay,
  type Habit,
} from '../../domain/habits';
import {
  adjustHabitLogValue,
  getHabitLogsMap,
  listHabits,
  toggleTickHabitForDate,
} from '../../storage/habitRepository';
import { HabitIcon } from '../utilities/HabitIcon';
import { ActiveWorkoutModal } from '../workouts/ActiveWorkoutModal';
import { WorkoutDetailModal } from '../workouts/WorkoutDetailModal';
import { ConsistencyHeatmap } from './ConsistencyHeatmap';
import { TodayArcGauges } from './TodayArcGauges';
import { WeeklyMinutesBarGraph } from './WeeklyMinutesBarGraph';

interface TodayTabProps {
  profile: UserProfile;
  refreshToken: number;
  liveModeActive?: boolean;
  liveWorkoutTitle?: string | null;
  liveWorkoutPaused?: boolean;
  onStartZen: (routine: Routine | null, day: RoutineDay | null) => void;
  onLogManual: (routine: Routine | null, day: RoutineDay | null) => void;
  onOpenModePicker: () => void;
  onOpenQuickLog: () => void;
  onNavigateTab: (tab: 'workouts' | 'routines' | 'exercises') => void;
  onOpenFuel: () => void;
  onOpenHabits?: () => void;
  onOpenPrograms: () => void;
  onDataChanged?: () => void;
}

const WEEK_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getOrdinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export function TodayTab({
  profile,
  refreshToken,
  liveModeActive = false,
  liveWorkoutTitle = null,
  liveWorkoutPaused = false,
  onStartZen,
  onLogManual,
  onOpenModePicker,
  onOpenQuickLog,
  onNavigateTab,
  onOpenFuel,
  onOpenHabits,
  onOpenPrograms,
  onDataChanged,
}: TodayTabProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [waterMl, setWaterMl] = useState(0);
  const [waterEnabled, setWaterEnabled] = useState(false);
  const [waterGoalOverrideMl, setWaterGoalOverrideMl] = useState<number | null>(null);
  const [scheduled, setScheduled] = useState<{
    programPos: ActiveProgramPosition | null;
    routine: Routine | null;
    day: RoutineDay | null;
    weekday: WeekdayKey | null;
  }>({ programPos: null, routine: null, day: null, weekday: null });
  const [stats, setStats] = useState({ thisWeek: 0, allTime: 0, streakDays: 0 });
  const [heatmap, setHeatmap] = useState<Record<string, DailyHeatmapStats>>({});
  const [todayMacros, setTodayMacros] = useState<MacroTotals>({
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
  });
  const [tracking, setTracking] = useState<TrackingSettings>(DEFAULT_TRACKING_SETTINGS);
  const [todaySteps, setTodaySteps] = useState(0);
  const [latestHr, setLatestHr] = useState<HeartRateLogEntry | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogsMap, setHabitLogsMap] = useState<Record<string, Record<string, number>>>({});
  const [detail, setDetail] = useState<WorkoutSessionDetail | null>(null);
  const [editingDetail, setEditingDetail] = useState<WorkoutSessionDetail | null>(null);

  const { targets } = profile;

  useEffect(() => {
    let active = true;
    const sinceDateObj = new Date();
    sinceDateObj.setDate(sinceDateObj.getDate() - 370);
    const sinceDate = getLocalDateString(sinceDateObj);
    async function load() {
      const [sched, wk, hyd, rems, hmap, nut, tr, st, hr, habList, habLogs] = await Promise.all([
        getTodayProgramOrRoutine(),
        getWeeklyWorkoutStats(profile.weekStartsOn),
        getHydrationForDate(),
        listReminders(),
        getDailyWorkoutHeatmap(98),
        getDailyNutrition(),
        loadTrackingSettings(),
        getStepsForDate(),
        getLatestHeartRateLog(),
        listHabits(),
        getHabitLogsMap(sinceDate),
      ]);
      if (!active) return;
      setScheduled(sched);
      setStats(wk);
      setWaterMl(hyd.totalMl);
      setHeatmap(hmap);
      setTodayMacros(nut.totals);
      setTracking(tr);
      setTodaySteps(st.totalSteps);
      setLatestHr(hr);
      setHabits(habList);
      setHabitLogsMap(habLogs);
      const waterRem = rems.find((r) => r.templateKey === 'water');
      setWaterEnabled(Boolean(waterRem?.enabled));
      setWaterGoalOverrideMl(waterRem?.targetValue ?? null);
    }
    void load();
    return () => {
      active = false;
    };
  }, [profile.weekStartsOn, refreshToken]);

  const now = new Date();
  const todayKey = getLocalDateString(now);
  const formattedToday = `Today, ${getOrdinal(now.getDate())} ${MONTH_SHORT[now.getMonth()]}`;

  // Rolling 7-day strip ending on Today (matching sleek habit-tracker style)
  const rollingDays = useMemo(() => {
    const arr: { key: string; dayName: string; dateNum: number; isToday: boolean; trained: boolean; minutes: number }[] = [];
    for (let offset = -6; offset <= 0; offset++) {
      const d = new Date(now);
      d.setDate(now.getDate() + offset);
      const key = getLocalDateString(d);
      const info = heatmap[key];
      arr.push({
        key,
        dayName: WEEK_SHORT[d.getDay()],
        dateNum: d.getDate(),
        isToday: key === todayKey,
        trained: Boolean(info && info.durationSeconds > 0),
        minutes: info ? Math.round(info.durationSeconds / 60) : 0,
      });
    }
    return arr;
  }, [heatmap, todayKey]);

  const last7TotalMin = rollingDays.reduce((a, d) => a + d.minutes, 0);
  const waterGoalMl = waterGoalOverrideMl ?? targets.hydrationMl;
  const displayFirstName = (profile.firstName || 'Athlete').trim().split(/\s+/)[0] || 'Athlete';
  const heightM = profile.heightCm > 0 ? profile.heightCm / 100 : 0;
  const bmiVal = heightM > 0 ? profile.weightKg / (heightM * heightM) : 0;
  const bmiLabel =
    bmiVal <= 0
      ? 'Set height'
      : bmiVal < 18.5
        ? 'Underweight'
        : bmiVal < 25
          ? 'Healthy'
          : bmiVal < 30
            ? 'Overweight'
            : 'High';

  return (
    <ScrollView
      style={{ backgroundColor: palette.bgCanvas }}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      {/* Clean Header: Avatar + First Name + Quick Log button */}
      <Animated.View entering={FadeInDown.duration(260)} style={styles.headerBlock}>
        <View style={styles.headerIdentity}>
          {profile.avatarUri ? (
            <Image
              source={{ uri: profile.avatarUri }}
              style={styles.greetingAvatar}
              accessibilityLabel="Profile avatar"
            />
          ) : null}
          <Text style={styles.greetingHeadline} numberOfLines={1}>
            {displayFirstName}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onOpenQuickLog();
          }}
          style={styles.quickLogBtn}
          accessibilityRole="button"
          accessibilityLabel="Quick log daily metrics"
        >
          <Plus size={14} color={palette.accentInk} strokeWidth={2.8} />
          <Text style={styles.quickLogText}>Quick Log</Text>
        </Pressable>
      </Animated.View>

      {/* Rolling 7-Day Calendar Circle Strip */}
      <Animated.View entering={FadeInDown.delay(40).duration(280)} style={styles.weekStrip}>
        {rollingDays.map((d) => (
          <View key={d.key} style={styles.dayCol}>
            <Text style={[styles.dayLabel, d.isToday && { color: palette.accent }]}>
              {d.dayName}
            </Text>
            <View
              style={[
                styles.dateCircle,
                d.isToday && styles.dateCircleToday,
                d.trained && {
                  backgroundColor: withAlpha(palette.accent, 0.16),
                  borderColor: palette.accent,
                  borderWidth: 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.dateNum,
                  d.isToday && { color: palette.inkPrimary },
                  d.trained && { color: palette.accent },
                ]}
              >
                {d.dateNum}
              </Text>
            </View>
            <View
              style={[
                styles.trainedDot,
                d.trained ? { backgroundColor: palette.accent } : { backgroundColor: 'transparent' },
              ]}
            />
          </View>
        ))}
      </Animated.View>

      {/* Today's Routine / Always-Available Zen & Manual Launcher */}
      <Animated.View entering={FadeInDown.delay(80).duration(300)} style={styles.heroCard}>
        {(scheduled.programPos || scheduled.routine) && (
          <View style={styles.heroTopRow}>
            <Text style={styles.heroTag} numberOfLines={1}>
              {scheduled.programPos
                ? `${scheduled.programPos.program.name.toUpperCase()} · WK ${scheduled.programPos.currentWeek}/${scheduled.programPos.totalWeeks}`
                : `${scheduled.routine!.name.toUpperCase()} · ROUTINE`}
            </Text>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                if (scheduled.programPos) onOpenPrograms();
                else onNavigateTab('routines');
              }}
              style={styles.heroArrowBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={scheduled.programPos ? 'Open Programs' : 'Open Routines'}
            >
              <ArrowRight size={16} color={palette.inkSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>
        )}

        {scheduled.programPos && scheduled.programPos.currentPhase ? (
          <View style={styles.progRailWrap}>
            <View style={styles.progRailHead}>
              <Text style={styles.progRailLabel} numberOfLines={1}>
                Phase {scheduled.programPos.phaseIndex + 1}: {scheduled.programPos.currentPhase.phaseName}
              </Text>
              <Text style={styles.progRailMeta}>
                {scheduled.programPos.currentPhase.repRangeHint} · {scheduled.programPos.currentPhase.targetRir}
              </Text>
            </View>
            <View style={styles.progRailTrack}>
              <View
                style={[
                  styles.progRailFill,
                  { width: `${Math.max(4, scheduled.programPos.progressPct)}%` },
                ]}
              />
            </View>
          </View>
        ) : scheduled.routine ? (
          (() => {
            const schedDaysCount = Math.max(
              1,
              Object.values(scheduled.routine.weeklySchedule).filter(Boolean).length ||
                scheduled.routine.days.length,
            );
            const weekPct = Math.min(100, Math.round((stats.thisWeek / schedDaysCount) * 100));
            return (
              <View style={styles.progRailWrap}>
                <View style={styles.progRailHead}>
                  <Text style={styles.progRailLabel} numberOfLines={1}>
                    Weekly Split: {stats.thisWeek}/{schedDaysCount} days done
                  </Text>
                  <Text style={styles.progRailMeta}>
                    {scheduled.routine.days.length} day{scheduled.routine.days.length === 1 ? '' : 's'} ·{' '}
                    {scheduled.routine.restEnabled
                      ? `${scheduled.routine.restBetweenSetsSec}s rest`
                      : 'No rest'}
                  </Text>
                </View>
                <View style={styles.progRailTrack}>
                  <View
                    style={[
                      styles.progRailFill,
                      { width: `${Math.max(weekPct > 0 ? 4 : 0, weekPct)}%` },
                    ]}
                  />
                </View>
              </View>
            );
          })()
        ) : null}

        {liveModeActive ? (
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: liveWorkoutPaused ? palette.inkMuted : palette.accent,
                }}
              />
              <Text style={styles.heroTitle}>
                {liveWorkoutPaused ? 'Workout Paused' : 'Workout in Progress'}
              </Text>
            </View>
            <Text style={styles.heroDesc}>
              {liveWorkoutTitle
                ? `${liveWorkoutTitle} is running — tap below to resume.`
                : 'Tap the session bar below to resume.'}
            </Text>
          </View>
        ) : scheduled.routine && scheduled.day ? (
          <>
            <View style={{ gap: 3 }}>
              <Text style={styles.heroTitle}>{scheduled.day.title}</Text>
              <Text style={styles.heroDesc}>
                {scheduled.day.exercises.length} exercises · {countRoutineDaySets(scheduled.day)} sets
              </Text>
            </View>
            <Button3D
              label="Start"
              onPress={() => onStartZen(scheduled.routine!, scheduled.day!)}
              leftIcon={
                <Play
                  size={15}
                  strokeWidth={2.6}
                  color={palette.accentInk}
                  fill={palette.accentInk}
                />
              }
            />
            <View style={styles.altRow}>
              <Pressable
                onPress={() => onLogManual(scheduled.routine!, scheduled.day!)}
                style={styles.altBtn}
              >
                <Text style={styles.altText}>Log Manually</Text>
              </Pressable>
              <Pressable onPress={onOpenModePicker} style={styles.altBtn}>
                <Text style={styles.altText}>Something Else</Text>
              </Pressable>
            </View>
          </>
        ) : scheduled.routine ? (
          <>
            <View style={{ gap: 3 }}>
              <Text style={styles.heroTitle}>Rest Day</Text>
              <Text style={styles.heroDesc}>
                Recover today — or jump into a spontaneous session anytime.
              </Text>
            </View>
            <Button3D
              label="Start Workout"
              onPress={() => onStartZen(null, null)}
              leftIcon={
                <Play
                  size={15}
                  strokeWidth={2.6}
                  color={palette.accentInk}
                  fill={palette.accentInk}
                />
              }
            />
            <View style={styles.altRow}>
              <Pressable onPress={() => onLogManual(null, null)} style={styles.altBtn}>
                <Text style={styles.altText}>Log Past Workout</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View style={{ gap: 4 }}>
              <View style={styles.heroTitleRow}>
                <Text style={[styles.heroTitle, { flex: 1 }]}>Ready to Train</Text>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onOpenPrograms();
                  }}
                  style={styles.heroArrowBtn}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Open Programs"
                >
                  <ArrowRight size={16} color={palette.inkSecondary} strokeWidth={2.2} />
                </Pressable>
              </View>
              <Text style={styles.heroDesc}>
                No active routine set — start a freestyle session or build a split.
              </Text>
            </View>
            <Button3D
              label="Start Workout"
              onPress={() => onStartZen(null, null)}
              leftIcon={
                <Play
                  size={15}
                  strokeWidth={2.6}
                  color={palette.accentInk}
                  fill={palette.accentInk}
                />
              }
            />
            <View style={styles.altRow}>
              <Pressable onPress={() => onLogManual(null, null)} style={styles.altBtn}>
                <Text style={styles.altText}>Log Past Workout</Text>
              </Pressable>
              <Pressable onPress={() => onNavigateTab('routines')} style={styles.altBtn}>
                <Text style={styles.altText}>Set Routine</Text>
              </Pressable>
            </View>
          </>
        )}
      </Animated.View>

      {/* GitHub-Style Workout Consistency Commit Graph */}
      <Animated.View entering={FadeInDown.delay(130).duration(300)}>
        <ConsistencyHeatmap
          heatmap={heatmap}
          streakDays={stats.streakDays}
          weeks={14}
          onSelectSession={async (sessionId) => {
            const d = await getWorkoutSessionDetail(sessionId);
            if (d) setDetail(d);
          }}
        />
      </Animated.View>

      {/* Mini Weekly Training Minutes Bar Chart */}
      <Animated.View entering={FadeInDown.delay(175).duration(300)} style={styles.chartCard}>
        <View style={styles.chartHead}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Clock size={14} color={palette.accent} strokeWidth={2.2} />
            <Text style={styles.cardTitle}>Last 7 Days</Text>
          </View>
          <Text style={styles.chartTotal}>{last7TotalMin} min</Text>
        </View>

        <WeeklyMinutesBarGraph
          data={rollingDays.map((d) => ({
            key: d.key,
            dayShort: d.dayName.slice(0, 1),
            minutes: d.minutes,
            isToday: d.isToday,
          }))}
        />
      </Animated.View>

      {/* Compact 3-Metric Row */}
      <Animated.View entering={FadeInDown.delay(210).duration(300)} style={styles.metricsRow}>
        <Pressable onPress={() => onNavigateTab('workouts')} style={styles.metricTile}>
          <Text style={styles.metricLbl}>WORKOUTS</Text>
          <Text style={styles.metricVal}>{stats.allTime}</Text>
          <Text style={styles.metricSub}>{stats.thisWeek} this week</Text>
        </Pressable>

        <View style={styles.metricTile}>
          <Text style={styles.metricLbl}>WEIGHT</Text>
          <Text style={styles.metricVal} numberOfLines={1}>
            {formatWeight(profile.weightKg, profile.unitSystem)}
          </Text>
          <Text style={styles.metricSub}>
            Goal {formatWeight(profile.targetWeightKg, profile.unitSystem)}
          </Text>
        </View>

        {tracking.heartRateEnabled ? (
          <Pressable style={styles.metricTile} onPress={onOpenQuickLog}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <HeartPulse size={11} color={palette.accent} strokeWidth={2.3} />
              <Text style={styles.metricLbl}>HR</Text>
            </View>
            <Text style={styles.metricVal} numberOfLines={1}>
              {latestHr ? `${latestHr.bpm}` : '—'}
            </Text>
            <Text style={styles.metricSub} numberOfLines={1}>
              {latestHr ? `bpm · ${HR_CONTEXT_LABELS[latestHr.context]}` : 'Tap to log'}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.metricTile}>
            <Text style={styles.metricLbl}>BMI</Text>
            <Text style={styles.metricVal} numberOfLines={1}>
              {bmiVal > 0 ? bmiVal.toFixed(1) : '—'}
            </Text>
            <Text style={styles.metricSub} numberOfLines={1}>
              {bmiLabel}
            </Text>
          </View>
        )}
      </Animated.View>

      {/* Single Semi-Circular Progress Gauge (only shown if Water or Steps is active) */}
      {(waterEnabled || tracking.stepsEnabled) && (
        <Animated.View entering={FadeInDown.delay(230).duration(300)}>
          <TodayArcGauges
            waterEnabled={waterEnabled}
            waterMl={waterMl}
            waterGoalMl={waterGoalMl}
            waterUnit={tracking.waterUnit}
            waterStepMl={tracking.waterStepMl}
            stepsEnabled={tracking.stepsEnabled}
            todaySteps={todaySteps}
            stepGoal={tracking.dailyStepGoal}
            stepIncrement={tracking.stepIncrement}
            onAdjustWater={async (deltaMl) => {
              void Haptics.impactAsync(
                deltaMl > 0 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft,
              );
              const nextTotal = await adjustHydrationAmount(deltaMl);
              setWaterMl(nextTotal);
            }}
            onAdjustSteps={async (deltaSteps) => {
              void Haptics.impactAsync(
                deltaSteps > 0 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft,
              );
              const nextTotal = await adjustStepAmount(deltaSteps);
              setTodaySteps(nextTotal);
            }}
            onChangeWaterStepMl={(nextMl) => {
              setTracking((prev) => {
                const next = { ...prev, waterStepMl: nextMl };
                void saveTrackingSettings(next);
                return next;
              });
            }}
            onChangeStepIncrement={(nextSteps) => {
              setTracking((prev) => {
                const next = { ...prev, stepIncrement: nextSteps };
                void saveTrackingSettings(next);
                return next;
              });
            }}
          />
        </Animated.View>
      )}

      {/* Compact Daily Fuel Card */}
      <Animated.View entering={FadeInDown.delay(245).duration(300)} style={styles.fuelCard}>
        <Pressable onPress={onOpenFuel} style={styles.fuelHead}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Utensils size={14} color={palette.accent} strokeWidth={2.2} />
            <Text style={styles.cardTitle}>Daily Fuel</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={styles.calRemain}>
              {todayMacros.calories.toLocaleString()} / {targets.dailyCalories.toLocaleString()} kcal
            </Text>
            <ChevronRight size={14} color={palette.inkMuted} strokeWidth={2.2} />
          </View>
        </Pressable>

        <View style={styles.macroList}>
          <MacroBar label="Protein" value={todayMacros.proteinG} target={targets.proteinGrams} color={palette.accent} />
          <MacroBar label="Carbs" value={todayMacros.carbsG} target={targets.carbsGrams} color={withAlpha(palette.accent, 0.6)} />
          <MacroBar label="Fat" value={todayMacros.fatG} target={targets.fatGrams} color={withAlpha(palette.accent, 0.32)} />
        </View>
      </Animated.View>

      {/* Active Habits Summary Card (shown only when at least 1 active habit exists) */}
      {habits.length > 0 && (() => {
        const doneTodayCount = habits.filter((h) =>
          isHabitDoneForDay(h, habitLogsMap[h.id]?.[todayKey] ?? 0),
        ).length;
        const visibleHabits = habits.slice(0, 5);
        const hiddenCount = habits.length - visibleHabits.length;

        const handleQuickHabitAction = async (habit: Habit) => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          const sinceObj = new Date();
          sinceObj.setDate(sinceObj.getDate() - 370);
          if (habit.kind === 'tick' && habit.repeatGoal !== 'multiple') {
            await toggleTickHabitForDate(habit.id, todayKey);
          } else {
            const stepAmt =
              habit.kind === 'measurable' && habit.targetValue >= 20 ? 5 : 1;
            await adjustHabitLogValue(habit.id, stepAmt, todayKey);
          }
          setHabitLogsMap(await getHabitLogsMap(getLocalDateString(sinceObj)));
        };

        return (
          <Animated.View entering={FadeInDown.delay(275).duration(300)} style={styles.habitsCard}>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                onOpenHabits?.();
              }}
              style={styles.fuelHead}
              accessibilityRole="button"
              accessibilityLabel="Open Habit Tracker"
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <CalendarCheck2 size={14} color={palette.accent} strokeWidth={2.2} />
                <Text style={styles.cardTitle}>Habits</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={styles.calRemain}>
                  {doneTodayCount} / {habits.length} done
                </Text>
                <ChevronRight size={14} color={palette.inkMuted} strokeWidth={2.2} />
              </View>
            </Pressable>

            <View style={styles.habitsList}>
              {visibleHabits.map((h) => {
                const logs = habitLogsMap[h.id] ?? {};
                const dayVal = logs[todayKey] ?? 0;
                const weekVal = getWeekTotalForHabit(logs);
                const streak = computeHabitStreak(h, logs);
                const done = isHabitDoneForDay(h, dayVal);
                const isSimpleTick = h.kind === 'tick' && h.repeatGoal !== 'multiple';
                const checkInk =
                  h.color.toLowerCase() === palette.accent.toLowerCase()
                    ? palette.accentInk
                    : '#0B0C0B';

                return (
                  <View key={h.id} style={styles.habitRow}>
                    <Pressable
                      onPress={() => {
                        void Haptics.selectionAsync();
                        onOpenHabits?.();
                      }}
                      style={styles.habitRowMain}
                    >
                      <View
                        style={[
                          styles.habitMiniIcon,
                          { backgroundColor: withAlpha(h.color, 0.16) },
                        ]}
                      >
                        <HabitIcon name={h.icon} size={14} color={h.color} />
                      </View>
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text style={styles.habitRowName} numberOfLines={1}>
                          {h.name}
                        </Text>
                        <View style={styles.habitRowMeta}>
                          <Flame
                            size={10}
                            color={streak > 0 ? h.color : palette.inkMuted}
                            strokeWidth={2.2}
                          />
                          <Text style={styles.habitRowSub} numberOfLines={1}>
                            {streak}
                            {h.repeatGoal === 'weekly' ? 'w' : ''}
                            {h.kind === 'measurable' || h.repeatGoal !== 'daily'
                              ? ` · ${formatHabitValue(h.repeatGoal === 'weekly' ? weekVal : dayVal, h.unit)} / ${formatHabitValue(h.targetValue, h.unit)}`
                              : h.direction === 'quit'
                                ? ' · Avoid'
                                : ''}
                          </Text>
                        </View>
                      </View>
                    </Pressable>

                    <Pressable
                      onPress={() => void handleQuickHabitAction(h)}
                      style={[
                        styles.habitQuickBtn,
                        done
                          ? { backgroundColor: h.color, borderColor: h.color }
                          : {
                              backgroundColor: palette.bgElevated,
                              borderColor: isSimpleTick
                                ? palette.borderStrong
                                : withAlpha(h.color, 0.45),
                            },
                      ]}
                      accessibilityLabel={
                        isSimpleTick ? `Toggle ${h.name}` : `Add progress to ${h.name}`
                      }
                    >
                      {isSimpleTick ? (
                        <Check
                          size={14}
                          color={done ? checkInk : palette.inkMuted}
                          strokeWidth={2.8}
                        />
                      ) : (
                        <Plus
                          size={14}
                          color={done ? checkInk : h.color}
                          strokeWidth={2.6}
                        />
                      )}
                    </Pressable>
                  </View>
                );
              })}

              {hiddenCount > 0 && (
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onOpenHabits?.();
                  }}
                  style={styles.habitsMoreBtn}
                >
                  <Text style={styles.habitsMoreText}>
                    View {hiddenCount} more in Habits
                  </Text>
                  <ChevronRight size={13} color={palette.accent} strokeWidth={2.3} />
                </Pressable>
              )}
            </View>
          </Animated.View>
        );
      })()}

      <WorkoutDetailModal
        detail={detail}
        units={profile.unitSystem}
        onClose={() => setDetail(null)}
        onEdit={(d) => {
          setEditingDetail(d);
          setDetail(null);
        }}
        onDeleted={() => {
          setDetail(null);
          onDataChanged?.();
        }}
      />

      <ActiveWorkoutModal
        visible={Boolean(editingDetail)}
        routine={null}
        day={null}
        editingSession={editingDetail}
        units={profile.unitSystem}
        onClose={() => setEditingDetail(null)}
        onFinished={() => {
          setEditingDetail(null);
          onDataChanged?.();
        }}
      />
    </ScrollView>
  );
}

function MacroBar({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <View style={styles.macroItem}>
      <View style={styles.macroHead}>
        <Text style={styles.macroLabel}>{label}</Text>
        <Text style={styles.macroVal}>
          {value} / {target}g
        </Text>
      </View>
      <View style={styles.macroTrack}>
        <View style={[styles.macroFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    scroll: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 120,
      gap: 14,
    },
    headerBlock: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    headerIdentity: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      minWidth: 0,
    },
    greetingAvatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: withAlpha(colors.accent, 0.55),
    },
    greetingHeadline: {
      flexShrink: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 26,
      lineHeight: 32,
      letterSpacing: -0.5,
      includeFontPadding: false,
    },
    quickLogBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: colors.accent,
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: radius.pill,
    },
    quickLogText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 12.5,
      lineHeight: 16,
      includeFontPadding: false,
    },
    heroTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    weekStrip: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 4,
    },
    dayCol: {
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    dayLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    dateCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateCircleToday: {
      backgroundColor: colors.bgElevated,
      borderColor: colors.inkPrimary,
      borderWidth: 1.8,
    },
    dateNum: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 13.5,
      fontVariant: ['tabular-nums'],
    },
    trainedDot: {
      width: 4,
      height: 4,
      borderRadius: 2,
    },
    heroCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      borderRadius: radius.lg,
      padding: 17,
      gap: 12,
    },
    heroTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    heroIconWrap: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroTag: {
      flex: 1,
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      letterSpacing: 0.7,
    },
    heroArrowBtn: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progRailWrap: {
      gap: 5,
    },
    progRailHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    progRailLabel: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
    },
    progRailMeta: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    progRailTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    progRailFill: {
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.accent,
    },
    heroTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 23,
      letterSpacing: -0.5,
    },
    heroDesc: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
      lineHeight: 18,
    },
    altRow: {
      flexDirection: 'row',
      gap: 8,
    },
    altBtn: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    altText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    chartCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 12,
    },
    chartHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15,
    },
    chartTotal: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 12.5,
      fontVariant: ['tabular-nums'],
    },
    barsWrap: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 76,
      gap: 8,
    },
    barCol: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
      height: '100%',
    },
    barTrack: {
      flex: 1,
      width: '100%',
      justifyContent: 'flex-end',
      borderRadius: 6,
      overflow: 'hidden',
      backgroundColor: colors.bgElevated,
    },
    barFill: {
      width: '100%',
      borderRadius: 5,
    },
    barDayLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    metricsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    metricTile: {
      flex: 1,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 12,
      gap: 3,
    },
    metricLbl: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.6,
    },
    metricVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 17,
      fontVariant: ['tabular-nums'],
    },
    metricSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 10.5,
    },
    fuelCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 12,
    },
    fuelHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    calRemain: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
      fontVariant: ['tabular-nums'],
    },
    macroList: {
      gap: 9,
    },
    macroItem: {
      gap: 4,
    },
    macroHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    macroLabel: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    macroVal: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
      fontVariant: ['tabular-nums'],
    },
    macroTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    macroFill: {
      height: 6,
      borderRadius: 3,
    },
    habitsCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 12,
    },
    habitsList: {
      gap: 9,
    },
    habitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 11,
      paddingVertical: 9,
    },
    habitRowMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minWidth: 0,
    },
    habitMiniIcon: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    habitRowName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 13.5,
      includeFontPadding: false,
    },
    habitRowMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    habitRowSub: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      fontVariant: ['tabular-nums'],
      includeFontPadding: false,
    },
    habitQuickBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      borderWidth: 1.2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    habitsMoreBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingTop: 4,
    },
    habitsMoreText: {
      color: colors.accent,
      fontFamily: fonts.bodySemiBold,
      fontSize: 12,
      includeFontPadding: false,
    },
  });
