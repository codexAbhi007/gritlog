import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter';
import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';

import type { UserProfile } from '../../domain/profile';
import type { MuscleDistributionItem } from '../../storage/analysisRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

interface MuscleHeatmapCardProps {
  profile: UserProfile;
  muscles: MuscleDistributionItem[];
}

const MUSCLE_TO_SLUGS: Record<string, Slug[]> = {
  chest: ['chest'],
  back: ['upper-back', 'lower-back', 'trapezius'],
  shoulders: ['deltoids'],
  arms: ['biceps', 'triceps', 'forearm'],
  abs: ['abs', 'obliques'],
  glutes: ['gluteal'],
  legs: ['quadriceps', 'hamstring', 'calves', 'adductors', 'tibialis'],
  neck: ['neck'],
};

const ALL_SLUGS: Slug[] = Array.from(new Set(Object.values(MUSCLE_TO_SLUGS).flat()));

const HEAT_ALPHAS = [0.22, 0.4, 0.6, 0.8, 1.0] as const;

const RADAR_BASE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'arms',
  'abs',
  'glutes',
  'legs',
] as const;

function slugToMuscleGroup(slug: Slug | undefined): string | null {
  if (!slug) return null;
  for (const [group, slugs] of Object.entries(MUSCLE_TO_SLUGS)) {
    if (slugs.includes(slug)) return group;
  }
  return null;
}

function formatGroupName(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function shortGroupName(raw: string): string {
  if (raw === 'abs') return 'Core';
  if (raw === 'full_body') return 'Full Body';
  return formatGroupName(raw);
}

function getTierLabel(ratio: number, sets: number): string {
  if (sets <= 0) return 'Untrained';
  if (ratio >= 0.8) return 'Top Focus';
  if (ratio >= 0.55) return 'High';
  if (ratio >= 0.3) return 'Moderate';
  return 'Light';
}

export function MuscleHeatmapCard({ profile, muscles }: MuscleHeatmapCardProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);

  const bodyGender: 'male' | 'female' = profile.gender === 'female' ? 'female' : 'male';

  const { maxSets, totalSets, setsByGroup } = useMemo(() => {
    const map = new Map<string, MuscleDistributionItem>();
    let max = 0;
    let total = 0;
    for (const m of muscles) {
      map.set(m.muscleGroup, m);
      if (m.sets > max) max = m.sets;
      total += m.sets;
    }
    return { maxSets: max, totalSets: total, setsByGroup: map };
  }, [muscles]);

  const heatColors = useMemo(
    () => HEAT_ALPHAS.map((a) => withAlpha(palette.accent, a)),
    [palette.accent],
  );

  const bodyData = useMemo<ExtendedBodyPart[]>(() => {
    if (maxSets <= 0) return [];
    const parts: ExtendedBodyPart[] = [];

    for (const [group, item] of setsByGroup.entries()) {
      const slugs = group === 'full_body' ? ALL_SLUGS : MUSCLE_TO_SLUGS[group];
      if (!slugs) continue;
      const ratio = item.sets / maxSets;
      const bucket = Math.min(4, Math.max(0, Math.floor(ratio * 5) - (ratio === 1 ? 1 : 0)));
      const baseAlpha = HEAT_ALPHAS[bucket];
      const finalAlpha =
        selectedGroup && selectedGroup !== group ? Math.max(0.12, baseAlpha * 0.38) : baseAlpha;

      for (const slug of slugs) {
        parts.push({
          slug,
          intensity: bucket + 1,
          color: withAlpha(palette.accent, finalAlpha),
        });
      }
    }
    return parts;
  }, [setsByGroup, maxSets, palette.accent, selectedGroup]);

  const toggleGroup = (group: string) => {
    void Haptics.selectionAsync();
    setSelectedGroup((cur) => (cur === group ? null : group));
  };

  const handleBodyPress = (part: ExtendedBodyPart) => {
    const group = slugToMuscleGroup(part.slug);
    if (!group) return;
    toggleGroup(group);
  };

  const selectedStats = selectedGroup
    ? setsByGroup.get(selectedGroup) ?? {
        muscleGroup: selectedGroup,
        sets: 0,
        pct: 0,
      }
    : null;

  const radarAxes = useMemo(() => {
    const keys: string[] = [...RADAR_BASE_GROUPS];
    for (const m of muscles) {
      if (!keys.includes(m.muscleGroup) && m.sets > 0) {
        keys.push(m.muscleGroup);
      }
    }
    return keys.map((key) => {
      const entry = setsByGroup.get(key);
      return {
        muscleGroup: key,
        label: shortGroupName(key),
        sets: entry?.sets ?? 0,
        pct: entry?.pct ?? 0,
      };
    });
  }, [muscles, setsByGroup]);

  return (
    <View style={styles.stack}>
      {/* Interactive Anatomy Heatmap Card */}
      <View style={styles.card}>
        <View style={styles.headRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.cardTitle}>Heatmap</Text>
            <Text style={styles.cardSub}>
              {totalSets > 0
                ? `${totalSets} completed sets · Tap a muscle to inspect`
                : 'Complete workouts to light up trained muscles'}
            </Text>
          </View>
          {selectedGroup && (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                setSelectedGroup(null);
              }}
              style={styles.clearPill}
            >
              <Text style={styles.clearPillText}>Reset</Text>
            </Pressable>
          )}
        </View>

        {/* Side-by-side Front & Back Body Diagrams */}
        <View style={styles.bodyStage}>
          <View style={styles.bodyCol}>
            <Body
              data={bodyData}
              side="front"
              gender={bodyGender}
              scale={0.78}
              colors={heatColors}
              defaultFill={palette.bgElevated}
              defaultStroke={palette.borderStrong}
              defaultStrokeWidth={0.8}
              border={palette.borderStrong}
              onBodyPartPress={handleBodyPress}
            />
            <Text style={styles.sideLabel}>FRONT</Text>
          </View>
          <View style={styles.bodyDivider} />
          <View style={styles.bodyCol}>
            <Body
              data={bodyData}
              side="back"
              gender={bodyGender}
              scale={0.78}
              colors={heatColors}
              defaultFill={palette.bgElevated}
              defaultStroke={palette.borderStrong}
              defaultStrokeWidth={0.8}
              border={palette.borderStrong}
              onBodyPartPress={handleBodyPress}
            />
            <Text style={styles.sideLabel}>BACK</Text>
          </View>
        </View>

        {/* Selected Muscle Inspector Strip */}
        {selectedStats ? (
          <View style={[styles.inspector, { borderColor: withAlpha(palette.accent, 0.45) }]}>
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={styles.inspName}>{formatGroupName(selectedStats.muscleGroup)}</Text>
              <Text style={styles.inspSub}>
                {getTierLabel(
                  maxSets > 0 ? selectedStats.sets / maxSets : 0,
                  selectedStats.sets,
                )}{' '}
                volume
              </Text>
            </View>
            <View style={styles.inspRight}>
              <Text style={[styles.inspSets, { color: palette.accent }]}>
                {selectedStats.sets} sets
              </Text>
              <Text style={styles.inspPct}>{selectedStats.pct}% share</Text>
            </View>
          </View>
        ) : null}

        {/* Heat Intensity Scale Legend (Most → Least) */}
        <View style={styles.legendRow}>
          <Text style={styles.legendText}>Less</Text>
          <View style={styles.legendSwatches}>
            <View
              style={[
                styles.legendDot,
                {
                  backgroundColor: palette.bgElevated,
                  borderWidth: 1,
                  borderColor: palette.borderStrong,
                },
              ]}
            />
            {heatColors.map((col, idx) => (
              <View key={idx} style={[styles.legendDot, { backgroundColor: col }]} />
            ))}
          </View>
          <Text style={styles.legendText}>More</Text>
        </View>
      </View>

      {/* Muscle Focus Radar Chart Card */}
      <View style={styles.card}>
        <View style={styles.headRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.cardTitle}>Radar Chart</Text>
            <Text style={styles.cardSub}>
              {maxSets > 0
                ? `Relative balance · Outer ring = ${maxSets} sets`
                : 'Complete workouts to map your balance'}
            </Text>
          </View>
        </View>

        <View style={styles.radarStage}>
          <MuscleRadarSvg
            axes={radarAxes}
            maxSets={maxSets}
            selectedGroup={selectedGroup}
            onSelect={toggleGroup}
          />
        </View>

        <Text style={styles.radarHint}>Tap any label or vertex to inspect</Text>
      </View>
    </View>
  );
}

function MuscleRadarSvg({
  axes,
  maxSets,
  selectedGroup,
  onSelect,
}: {
  axes: { muscleGroup: string; label: string; sets: number; pct: number }[];
  maxSets: number;
  selectedGroup: string | null;
  onSelect: (group: string) => void;
}) {
  const { palette } = useTheme();
  const width = 340;
  const height = 282;
  const cx = width / 2;
  const cy = height / 2 + 4;
  const outerR = 82;
  const labelR = 112;
  const n = axes.length;
  const rings = [0.25, 0.5, 0.75, 1];

  const getPoint = (idx: number, r: number) => {
    const angle = -Math.PI / 2 + (idx / n) * Math.PI * 2;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      cos: Math.cos(angle),
      sin: Math.sin(angle),
    };
  };

  const dataPolygon = axes
    .map((a, idx) => {
      const ratio = maxSets > 0 ? (a.sets > 0 ? Math.max(0.08, a.sets / maxSets) : 0.03) : 0.04;
      const p = getPoint(idx, ratio * outerR);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      {/* Concentric polygon grid rings */}
      {rings.map((lvl) => {
        const pts = axes
          .map((_, idx) => {
            const p = getPoint(idx, lvl * outerR);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <Polygon
            key={`ring-${lvl}`}
            points={pts}
            fill={lvl === 1 ? withAlpha(palette.inkPrimary, 0.02) : 'none'}
            stroke={lvl === 1 ? palette.borderStrong : palette.borderSubtle}
            strokeWidth={lvl === 1 ? 1.15 : 0.9}
            strokeDasharray={lvl === 1 ? undefined : '3,3'}
          />
        );
      })}

      {/* Radial axis spokes */}
      {axes.map((a, idx) => {
        const p = getPoint(idx, outerR);
        const isSel = selectedGroup === a.muscleGroup;
        return (
          <Line
            key={`spoke-${a.muscleGroup}`}
            x1={cx}
            y1={cy}
            x2={p.x}
            y2={p.y}
            stroke={isSel ? withAlpha(palette.accent, 0.72) : palette.borderSubtle}
            strokeWidth={isSel ? 1.5 : 0.9}
          />
        );
      })}

      {/* Scale numbers on top axis */}
      {maxSets > 0 &&
        [0.5, 1].map((lvl) => (
          <SvgText
            key={`tick-${lvl}`}
            x={cx + 5}
            y={cy - lvl * outerR + 3}
            fill={palette.inkMuted}
            fontSize={8.5}
            textAnchor="start"
          >
            {Math.round(lvl * maxSets)}
          </SvgText>
        ))}

      {/* Filled radar polygon */}
      <Polygon
        points={dataPolygon}
        fill={withAlpha(palette.accent, maxSets > 0 ? 0.24 : 0.05)}
        stroke={maxSets > 0 ? palette.accent : palette.borderStrong}
        strokeWidth={maxSets > 0 ? 2 : 1.1}
        strokeLinejoin="round"
      />

      {/* Vertex dots */}
      {axes.map((a, idx) => {
        const ratio = maxSets > 0 ? (a.sets > 0 ? Math.max(0.08, a.sets / maxSets) : 0.03) : 0.04;
        const p = getPoint(idx, ratio * outerR);
        const isSel = selectedGroup === a.muscleGroup;
        const hasSets = a.sets > 0;
        return (
          <Circle
            key={`dot-${a.muscleGroup}`}
            cx={p.x}
            cy={p.y}
            r={isSel ? 5.5 : hasSets ? 4 : 2.3}
            fill={hasSets ? palette.accent : palette.inkMuted}
            stroke={isSel ? palette.inkPrimary : palette.bgCanvas}
            strokeWidth={isSel ? 1.8 : 1.2}
            onPress={() => onSelect(a.muscleGroup)}
          />
        );
      })}

      {/* Perimeter axis names */}
      {axes.map((a, idx) => {
        const lp = getPoint(idx, labelR);
        const anchor: 'start' | 'middle' | 'end' =
          lp.cos > 0.28 ? 'start' : lp.cos < -0.28 ? 'end' : 'middle';
        const isSel = selectedGroup === a.muscleGroup;
        const hasSets = a.sets > 0;
        const yOff = lp.sin > 0.5 ? 2 : lp.sin < -0.5 ? -5 : -2;
        return (
          <SvgText
            key={`lbl-${a.muscleGroup}`}
            x={lp.x}
            y={lp.y + yOff}
            fill={isSel ? palette.accent : hasSets ? palette.inkPrimary : palette.inkMuted}
            fontSize={10.5}
            fontWeight={isSel || hasSets ? '600' : '400'}
            textAnchor={anchor}
            onPress={() => onSelect(a.muscleGroup)}
          >
            {a.label}
          </SvgText>
        );
      })}

      {/* Set count & share sub-labels */}
      {axes.map((a, idx) => {
        const lp = getPoint(idx, labelR);
        const anchor: 'start' | 'middle' | 'end' =
          lp.cos > 0.28 ? 'start' : lp.cos < -0.28 ? 'end' : 'middle';
        const isSel = selectedGroup === a.muscleGroup;
        const hasSets = a.sets > 0;
        const yOff = lp.sin > 0.5 ? 2 : lp.sin < -0.5 ? -5 : -2;
        return (
          <SvgText
            key={`sub-${a.muscleGroup}`}
            x={lp.x}
            y={lp.y + yOff + 12}
            fill={isSel ? palette.accent : palette.inkMuted}
            fontSize={9}
            textAnchor={anchor}
            onPress={() => onSelect(a.muscleGroup)}
          >
            {hasSets ? `${a.sets}s · ${a.pct}%` : '0'}
          </SvgText>
        );
      })}
    </Svg>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    stack: {
      gap: 12,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 15,
      gap: 12,
    },
    headRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    cardTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15,
    },
    cardSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    clearPill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    clearPillText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    bodyStage: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-evenly',
      backgroundColor: colors.bgCanvas,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingVertical: 14,
      paddingHorizontal: 4,
    },
    radarStage: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.bgCanvas,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingVertical: 6,
      paddingHorizontal: 2,
    },
    bodyCol: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
    },
    bodyDivider: {
      width: 1,
      height: 180,
      backgroundColor: colors.borderSubtle,
      opacity: 0.7,
    },
    sideLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 1.2,
    },
    inspector: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderRadius: radius.md,
      paddingHorizontal: 13,
      paddingVertical: 10,
    },
    inspName: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 14.5,
    },
    inspSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    inspRight: {
      alignItems: 'flex-end',
      gap: 1,
    },
    inspSets: {
      fontFamily: fonts.monoBold,
      fontSize: 13,
      fontVariant: ['tabular-nums'],
    },
    inspPct: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    legendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    legendText: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
    },
    legendSwatches: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendDot: {
      width: 14,
      height: 14,
      borderRadius: 4,
    },
    radarHint: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      textAlign: 'center',
    },
  });
