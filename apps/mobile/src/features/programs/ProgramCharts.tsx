import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import type { ProgramPhase } from '../../domain/programEngine';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, springConfigs } from '../../theme/tokens';

const CHART_HEIGHT = 104;

interface WeekBar {
  weekNumber: number;
  phaseIndex: number;
  phaseName: string;
  volumeMultiplier: number;
  targetRir: string;
  isCurrent: boolean;
  isPast: boolean;
  isDeload: boolean;
}

export function ProgramPhaseChart({
  phases,
  currentWeek,
  isActive,
}: {
  phases: ProgramPhase[];
  currentWeek: number;
  isActive: boolean;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const weeks: WeekBar[] = [];
  let wk = 1;
  phases.forEach((ph, phaseIndex) => {
    const dur = Math.max(1, ph.durationWeeks);
    const isDeload =
      ph.volumeMultiplier <= 0.7 || ph.phaseName.toLowerCase().includes('deload');
    for (let i = 0; i < dur; i++) {
      weeks.push({
        weekNumber: wk,
        phaseIndex,
        phaseName: ph.phaseName,
        volumeMultiplier: ph.volumeMultiplier || 1,
        targetRir: ph.targetRir,
        isCurrent: isActive && wk === currentWeek,
        isPast: isActive && wk < currentWeek,
        isDeload,
      });
      wk += 1;
    }
  });

  if (weeks.length === 0) return null;

  const maxMult = Math.max(...weeks.map((w) => w.volumeMultiplier), 1.2);

  return (
    <View style={styles.root}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Phase Volume Curve</Text>
        <Text style={styles.caption}>Relative weekly set volume</Text>
      </View>

      <View style={styles.chartRow}>
        <View style={styles.yAxis}>
          <Text style={styles.yText}>{Math.round(maxMult * 100)}%</Text>
          <Text style={styles.yText}>{Math.round((maxMult * 100) / 2)}%</Text>
          <Text style={styles.yText}>0%</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.plotScroll}
        >
          <View style={styles.plotWrap}>
            <View style={styles.gridOverlay} pointerEvents="none">
              <View style={styles.gridLine} />
              <View style={styles.gridLine} />
              <View style={[styles.gridLine, styles.baseLine]} />
            </View>

            <View style={styles.barsRow}>
              {weeks.map((w, idx) => (
                <WeekBarCol
                  key={`wk-${w.weekNumber}`}
                  week={w}
                  maxMult={maxMult}
                  index={idx}
                  accent={palette.accent}
                />
              ))}
            </View>

            <View style={styles.xRow}>
              {weeks.map((w) => (
                <Text
                  key={`lbl-${w.weekNumber}`}
                  style={[
                    styles.xLabel,
                    w.isCurrent && { color: palette.accent },
                  ]}
                >
                  W{w.weekNumber}
                </Text>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>

      {/* Clean Phase Breakdown Strip */}
      <View style={styles.phaseStrip}>
        {phases.map((ph, idx) => {
          const isDeload =
            ph.volumeMultiplier <= 0.7 || ph.phaseName.toLowerCase().includes('deload');
          return (
            <View key={ph.id || `p-${idx}`} style={styles.phasePill}>
              <View
                style={[
                  styles.phaseDot,
                  {
                    backgroundColor: isDeload
                      ? withAlpha(palette.accent, 0.25)
                      : withAlpha(palette.accent, idx % 2 === 0 ? 0.65 : 1),
                  },
                ]}
              />
              <Text style={styles.phasePillText} numberOfLines={1}>
                {ph.phaseName} · {ph.durationWeeks}w · {ph.targetRir}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function WeekBarCol({
  week,
  maxMult,
  index,
  accent,
}: {
  week: WeekBar;
  maxMult: number;
  index: number;
  accent: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const targetH = Math.max(10, (week.volumeMultiplier / maxMult) * CHART_HEIGHT);
  const hAnim = useSharedValue(4);

  useEffect(() => {
    hAnim.value = withDelay(index * 40, withSpring(targetH, springConfigs.glide));
  }, [targetH, index, hAnim]);

  const animStyle = useAnimatedStyle(() => ({
    height: hAnim.value,
  }));

  const fillColor = week.isCurrent
    ? accent
    : week.isDeload
      ? withAlpha(accent, 0.18)
      : week.isPast
        ? withAlpha(accent, 0.42)
        : withAlpha(accent, week.phaseIndex % 2 === 0 ? 0.3 : 0.56);

  return (
    <View style={styles.barCol}>
      <Text style={styles.barVal}>{Math.round(week.volumeMultiplier * 100)}</Text>
      <Animated.View
        style={[
          styles.bar,
          animStyle,
          {
            backgroundColor: fillColor,
            borderWidth: week.isCurrent ? 1.5 : week.isDeload ? 1 : 0,
            borderColor: week.isCurrent ? accent : withAlpha(accent, 0.45),
          },
        ]}
      />
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      gap: 10,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 13,
    },
    caption: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
    },
    chartRow: {
      flexDirection: 'row',
      gap: 6,
    },
    yAxis: {
      width: 34,
      height: CHART_HEIGHT,
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    yText: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
      fontVariant: ['tabular-nums'],
    },
    plotScroll: {
      flexGrow: 1,
    },
    plotWrap: {
      flex: 1,
      minWidth: 260,
      gap: 6,
    },
    gridOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: CHART_HEIGHT,
      justifyContent: 'space-between',
    },
    gridLine: {
      height: 1,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      borderStyle: 'dashed',
    },
    baseLine: {
      borderStyle: 'solid',
      borderTopColor: colors.borderStrong,
    },
    barsRow: {
      height: CHART_HEIGHT,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      paddingHorizontal: 4,
      gap: 6,
    },
    barCol: {
      flex: 1,
      minWidth: 22,
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 3,
      height: '100%',
    },
    barVal: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 8.5,
      fontVariant: ['tabular-nums'],
    },
    bar: {
      width: 16,
      borderTopLeftRadius: 5,
      borderTopRightRadius: 5,
      borderBottomLeftRadius: 2,
      borderBottomRightRadius: 2,
    },
    xRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 4,
      gap: 6,
    },
    xLabel: {
      flex: 1,
      minWidth: 22,
      textAlign: 'center',
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
      fontVariant: ['tabular-nums'],
    },
    phaseStrip: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    phasePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    phaseDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    phasePillText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
    },
  });
