import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, springConfigs } from '../../theme/tokens';

export interface WeeklyBarDatum {
  key: string;
  dayShort: string;
  minutes: number;
  isToday: boolean;
}

const CHART_HEIGHT = 108;

export function WeeklyMinutesBarGraph({ data }: { data: WeeklyBarDatum[] }) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const rawMax = Math.max(...data.map((d) => d.minutes), 0);
  // Nice rounded Y-axis ceiling (minimum 30m so chart scale feels calm when empty)
  const yMax = rawMax <= 30 ? 30 : Math.ceil(rawMax / 30) * 30;
  const yMid = Math.round(yMax / 2);

  return (
    <View style={styles.root}>
      {/* Left Y-Axis Labels */}
      <View style={styles.yAxis}>
        <Text style={styles.yLabel}>{yMax}m</Text>
        <Text style={styles.yLabel}>{yMid}m</Text>
        <Text style={styles.yLabel}>0</Text>
      </View>

      {/* Plot Area (Horizontal gridlines + animated bars) */}
      <View style={styles.plotArea}>
        <View style={styles.gridOverlay} pointerEvents="none">
          <View style={styles.gridLine} />
          <View style={styles.gridLine} />
          <View style={[styles.gridLine, styles.baseLine]} />
        </View>

        <View style={styles.barsRow}>
          {data.map((d, idx) => (
            <AnimatedBarColumn
              key={d.key}
              datum={d}
              yMax={yMax}
              index={idx}
              accent={palette.accent}
            />
          ))}
        </View>

        <View style={styles.xAxisRow}>
          {data.map((d) => (
            <Text
              key={`xlbl-${d.key}`}
              style={[
                styles.xLabel,
                d.isToday && { color: palette.accent },
              ]}
            >
              {d.dayShort}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

function AnimatedBarColumn({
  datum,
  yMax,
  index,
  accent,
}: {
  datum: WeeklyBarDatum;
  yMax: number;
  index: number;
  accent: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const targetH = datum.minutes > 0 ? Math.max(8, (datum.minutes / yMax) * CHART_HEIGHT) : 2;
  const hAnim = useSharedValue(2);

  useEffect(() => {
    hAnim.value = withDelay(index * 45, withSpring(targetH, springConfigs.glide));
  }, [targetH, index, hAnim]);

  const barStyle = useAnimatedStyle(() => ({
    height: hAnim.value,
  }));

  return (
    <View style={styles.barCol}>
      {datum.minutes > 0 && (
        <Text style={styles.valLabel}>{datum.minutes}</Text>
      )}
      <Animated.View
        style={[
          styles.bar,
          barStyle,
          {
            backgroundColor:
              datum.minutes > 0
                ? datum.isToday
                  ? accent
                  : withAlpha(accent, 0.58)
                : withAlpha(accent, 0.14),
          },
        ]}
      />
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flexDirection: 'row',
      gap: 8,
      paddingTop: 6,
    },
    yAxis: {
      width: 30,
      height: CHART_HEIGHT,
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    yLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
      fontVariant: ['tabular-nums'],
    },
    plotArea: {
      flex: 1,
      gap: 7,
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
      justifyContent: 'space-around',
      paddingHorizontal: 4,
    },
    barCol: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 3,
      height: '100%',
    },
    valLabel: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 9,
      fontVariant: ['tabular-nums'],
    },
    bar: {
      width: 14,
      borderTopLeftRadius: 5,
      borderTopRightRadius: 5,
      borderBottomLeftRadius: 2,
      borderBottomRightRadius: 2,
    },
    xAxisRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingHorizontal: 4,
    },
    xLabel: {
      flex: 1,
      textAlign: 'center',
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
  });
