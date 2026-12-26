import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter';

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
      // Keep selected muscle bright & crisp, subtly dim non-selected if one is tapped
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

  const handleBodyPress = (part: ExtendedBodyPart) => {
    const group = slugToMuscleGroup(part.slug);
    if (!group) return;
    void Haptics.selectionAsync();
    setSelectedGroup((cur) => (cur === group ? null : group));
  };

  const selectedStats = selectedGroup
    ? setsByGroup.get(selectedGroup) ?? {
        muscleGroup: selectedGroup,
        sets: 0,
        pct: 0,
      }
    : null;

  return (
    <View style={styles.stack}>
      {/* Interactive Anatomy Heatmap Card */}
      <View style={styles.card}>
        <View style={styles.headRow}>
          <View style={{ gap: 2 }}>
            <Text style={styles.cardTitle}>Muscle Heatmap</Text>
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
            <View style={[styles.legendDot, { backgroundColor: palette.bgElevated, borderWidth: 1, borderColor: palette.borderStrong }]} />
            {heatColors.map((col, idx) => (
              <View key={idx} style={[styles.legendDot, { backgroundColor: col }]} />
            ))}
          </View>
          <Text style={styles.legendText}>More</Text>
        </View>
      </View>

      {/* Ranked Muscle Breakdown Bars (Most → Least) */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Volume Share</Text>
        {muscles.length === 0 ? (
          <Text style={styles.emptyText}>Complete workouts to see muscle volume share.</Text>
        ) : (
          <View style={styles.barList}>
            {muscles.map((m) => {
              const ratio = maxSets > 0 ? m.sets / maxSets : 0;
              const active = selectedGroup === m.muscleGroup;
              const barColor = withAlpha(
                palette.accent,
                Math.max(0.24, Math.min(1, ratio)),
              );
              return (
                <Pressable
                  key={m.muscleGroup}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setSelectedGroup((cur) =>
                      cur === m.muscleGroup ? null : m.muscleGroup,
                    );
                  }}
                  style={[
                    styles.mRow,
                    active && {
                      backgroundColor: palette.bgElevated,
                      borderColor: withAlpha(palette.accent, 0.45),
                    },
                  ]}
                >
                  <View style={styles.mTop}>
                    <View style={styles.mNameWrap}>
                      <View style={[styles.mColorDot, { backgroundColor: barColor }]} />
                      <Text style={styles.mName}>{formatGroupName(m.muscleGroup)}</Text>
                    </View>
                    <Text style={styles.mVal}>
                      {m.sets} sets · {m.pct}%
                    </Text>
                  </View>
                  <View style={styles.mTrack}>
                    <View
                      style={[
                        styles.mFill,
                        {
                          width: `${Math.max(6, m.pct)}%`,
                          backgroundColor: barColor,
                        },
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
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
    emptyText: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      textAlign: 'center',
      paddingVertical: 12,
    },
    barList: {
      gap: 8,
    },
    mRow: {
      gap: 6,
      padding: 8,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    mTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    mNameWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    mColorDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    mName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    mVal: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
      fontVariant: ['tabular-nums'],
    },
    mTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    mFill: {
      height: 6,
      borderRadius: 3,
    },
  });
