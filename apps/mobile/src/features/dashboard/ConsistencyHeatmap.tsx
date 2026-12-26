import * as Haptics from 'expo-haptics';
import { Flame, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';

import { getLocalDateString } from '../../domain/exercise';
import type { DailyHeatmapStats } from '../../storage/routineRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

interface ConsistencyHeatmapProps {
  heatmap: Record<string, DailyHeatmapStats>;
  streakDays: number;
  weeks?: number;
}

function getLevelOpacity(durationSec: number): number {
  if (durationSec <= 0) return 0;
  const min = durationSec / 60;
  if (min < 30) return 0.28;
  if (min < 60) return 0.55;
  if (min < 90) return 0.8;
  return 1;
}

function formatSessionTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const h24 = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min} ${ampm}`;
}

export function ConsistencyHeatmap({
  heatmap,
  streakDays,
  weeks = 14,
}: ConsistencyHeatmapProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [tooltipOpen, setTooltipOpen] = useState(false);

  // Build grid of `weeks` columns × 7 rows ending at current week's last day
  const { columns, activeDaysCount, todayStr } = useMemo(() => {
    const today = new Date();
    const todayKey = getLocalDateString(today);
    const totalCells = weeks * 7;
    // Align grid end to Saturday so rows consistently run Sun..Sat top-to-bottom
    const end = new Date(today);
    end.setDate(today.getDate() + (6 - today.getDay()));

    const start = new Date(end);
    start.setDate(end.getDate() - (totalCells - 1));

    const cols: { dateStr: string; isFuture: boolean; stats: DailyHeatmapStats | null }[][] = [];
    let activeCount = 0;

    for (let w = 0; w < weeks; w++) {
      const col: { dateStr: string; isFuture: boolean; stats: DailyHeatmapStats | null }[] = [];
      for (let r = 0; r < 7; r++) {
        const d = new Date(start);
        d.setDate(start.getDate() + w * 7 + r);
        const key = getLocalDateString(d);
        const isFuture = key > todayKey;
        const stats = heatmap[key] ?? null;
        if (stats && stats.durationSeconds > 0) activeCount += 1;
        col.push({ dateStr: key, isFuture, stats });
      }
      cols.push(col);
    }

    return { columns: cols, activeDaysCount: activeCount, todayStr: todayKey };
  }, [heatmap, weeks]);

  const inspectedKey = selectedDate ?? todayStr;
  const inspectedStats = heatmap[inspectedKey] ?? null;

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ gap: 2 }}>
          <Text style={styles.title}>Activity Grid</Text>
          <Text style={styles.sub}>
            {activeDaysCount} active {activeDaysCount === 1 ? 'day' : 'days'} · last {weeks} wks
          </Text>
        </View>
        <View style={[styles.streakPill, streakDays > 0 && styles.streakPillActive]}>
          <Flame
            size={13}
            color={streakDays > 0 ? palette.accent : palette.inkMuted}
            strokeWidth={2.3}
          />
          <Text
            style={[
              styles.streakText,
              streakDays > 0 && { color: palette.accent },
            ]}
          >
            {streakDays}
          </Text>
        </View>
      </View>

      {/* GitHub-style Commit Grid (Staggered wave animation!) */}
      <View style={styles.grid}>
        {columns.map((col, colIdx) => (
          <Animated.View
            key={`col-${colIdx}`}
            entering={FadeIn.delay(colIdx * 24).duration(220)}
            style={styles.col}
          >
            {col.map((cell) => {
              const alpha = cell.stats ? getLevelOpacity(cell.stats.durationSeconds) : 0;
              const isSelected = cell.dateStr === inspectedKey;
              const isToday = cell.dateStr === todayStr;

              return (
                <Pressable
                  key={cell.dateStr}
                  disabled={cell.isFuture}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    const hasSession = Boolean(cell.stats && cell.stats.sessionItems.length > 0);
                    if (selectedDate === cell.dateStr && tooltipOpen) {
                      setTooltipOpen(false);
                    } else {
                      setSelectedDate(cell.dateStr);
                      setTooltipOpen(hasSession);
                    }
                  }}
                  style={[
                    styles.cell,
                    cell.isFuture && styles.cellFuture,
                    alpha > 0 && { backgroundColor: withAlpha(palette.accent, alpha) },
                    isToday && alpha === 0 && styles.cellToday,
                    isSelected && { borderColor: palette.inkPrimary, borderWidth: 1.4 },
                  ]}
                  accessibilityLabel={cell.dateStr}
                />
              );
            })}
          </Animated.View>
        ))}
      </View>

      {/* Interactive Workout Tooltip (opens when tapping a trained square) */}
      {tooltipOpen && inspectedStats && inspectedStats.sessionItems.length > 0 && (
        <Animated.View
          entering={FadeInDown.duration(160)}
          exiting={FadeOut.duration(120)}
          style={styles.tooltip}
        >
          <View style={styles.tooltipHead}>
            <Text style={styles.tooltipDate}>{inspectedKey}</Text>
            <Pressable
              onPress={() => setTooltipOpen(false)}
              hitSlop={8}
              accessibilityLabel="Close tooltip"
            >
              <X size={13} color={palette.inkMuted} strokeWidth={2.4} />
            </Pressable>
          </View>
          {inspectedStats.sessionItems.map((s) => (
            <View key={s.id} style={styles.tooltipRow}>
              <Text style={styles.tooltipTitle} numberOfLines={1}>
                {s.title}
              </Text>
              <Text style={styles.tooltipMeta}>
                {formatSessionTime(s.startedAtUtc)} · {Math.round(s.durationSeconds / 60)}m · {s.completedSets} sets
              </Text>
            </View>
          ))}
        </Animated.View>
      )}

      {/* Footer: Inspected Day + Opacity Legend */}
      <View style={styles.footer}>
        <Text style={styles.inspectText} numberOfLines={1}>
          {inspectedStats
            ? `${inspectedKey} · ${Math.round(inspectedStats.durationSeconds / 60)}m · ${inspectedStats.completedSets} sets`
            : inspectedKey}
        </Text>

        <View style={styles.legend}>
          <Text style={styles.legendLbl}>Less</Text>
          {[0, 0.28, 0.55, 0.8, 1].map((lvl, idx) => (
            <View
              key={`lg-${idx}`}
              style={[
                styles.legendBox,
                lvl > 0 && { backgroundColor: withAlpha(palette.accent, lvl) },
              ]}
            />
          ))}
          <Text style={styles.legendLbl}>More</Text>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 13,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    sub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    streakPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    streakPillActive: {
      borderColor: colors.borderStrong,
    },
    streakText: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 11,
      fontVariant: ['tabular-nums'],
    },
    grid: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 4,
    },
    col: {
      flex: 1,
      gap: 4,
    },
    cell: {
      aspectRatio: 1,
      borderRadius: 4,
      backgroundColor: colors.bgElevated,
      borderWidth: 0.5,
      borderColor: colors.borderSubtle,
    },
    cellFuture: {
      opacity: 0.25,
    },
    cellToday: {
      borderColor: colors.borderStrong,
      borderWidth: 1,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingTop: 2,
    },
    inspectText: {
      flex: 1,
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      fontVariant: ['tabular-nums'],
    },
    legend: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    legendLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
    },
    legendBox: {
      width: 10,
      height: 10,
      borderRadius: 2.5,
      backgroundColor: colors.bgElevated,
    },
    tooltip: {
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.45),
      borderRadius: radius.md,
      paddingHorizontal: 11,
      paddingVertical: 9,
      gap: 6,
    },
    tooltipHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    tooltipDate: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      fontVariant: ['tabular-nums'],
    },
    tooltipRow: {
      gap: 1,
    },
    tooltipTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    tooltipMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      fontVariant: ['tabular-nums'],
    },
  });
