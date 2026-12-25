import * as Haptics from 'expo-haptics';
import {
  Activity,
  BarChart3,
  Download,
  List,
  Plus,
  Scale,
  Trash2,
  TrendingUp,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { gritAlert } from '../../components/GritDialog';
import { GritSpinner } from '../../components/Loaders';
import { kgToLb, round1, type UserProfile } from '../../domain/profile';
import { exportBrandedAnalysisReport } from '../../services/reportService';
import {
  deleteBodyMetricsLog,
  derivePhysiology,
  ensureBaselineBodyMetric,
  getExerciseStrengthCurve,
  getMuscleDistribution,
  getWorkoutVolumeSeries,
  listBodyMetricsLogs,
  listLoggedExercisesForCurves,
  type AnalysisRange,
  type BodyMetricsEntry,
  type ExerciseCurvePoint,
  type LoggedExerciseOption,
  type MuscleDistributionItem,
  type VolumePoint,
} from '../../storage/analysisRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { ColumnBarChart, TrendLineChart } from './AnalysisCharts';
import { LogBodyMetricsModal } from './LogBodyMetricsModal';

type AnalysisTab = 'composition' | 'volume' | 'muscles' | 'curves' | 'logs';

const RANGES: AnalysisRange[] = ['1W', '1M', '3M', '6M', '1Y', 'ALL'];

const TABS: { key: AnalysisTab; label: string; icon: typeof Scale }[] = [
  { key: 'composition', label: 'Composition', icon: Scale },
  { key: 'volume', label: 'Volume', icon: BarChart3 },
  { key: 'muscles', label: 'Muscles', icon: Activity },
  { key: 'curves', label: 'Curves', icon: TrendingUp },
  { key: 'logs', label: 'Logs', icon: List },
];

interface AnalysisScreenProps {
  profile: UserProfile;
  refreshToken: number;
  onProfileUpdated: (next: UserProfile) => void;
}

export function AnalysisScreen({
  profile,
  refreshToken,
  onProfileUpdated,
}: AnalysisScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isImp = profile.unitSystem === 'imperial';
  const wUnit = isImp ? 'lb' : 'kg';
  const dispW = (kg: number) => round1(isImp ? kgToLb(kg) : kg);

  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AnalysisTab>('composition');
  const [range, setRange] = useState<AnalysisRange>('ALL');
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [entries, setEntries] = useState<BodyMetricsEntry[]>([]);
  const [volStats, setVolStats] = useState<{
    points: VolumePoint[];
    totalSessions: number;
    totalVolumeKg: number;
    totalSets: number;
    totalDurationMin: number;
  }>({ points: [], totalSessions: 0, totalVolumeKg: 0, totalSets: 0, totalDurationMin: 0 });
  const [muscles, setMuscles] = useState<MuscleDistributionItem[]>([]);
  const [curveExercises, setCurveExercises] = useState<LoggedExerciseOption[]>([]);
  const [selectedExId, setSelectedExId] = useState<string | null>(null);
  const [curvePoints, setCurvePoints] = useState<ExerciseCurvePoint[]>([]);

  const loadAll = useCallback(async () => {
    await ensureBaselineBodyMetric(profile);
    const [bLogs, vol, mus, exOpts] = await Promise.all([
      listBodyMetricsLogs(range),
      getWorkoutVolumeSeries(range),
      getMuscleDistribution(range),
      listLoggedExercisesForCurves(),
    ]);
    setEntries(bLogs);
    setVolStats(vol);
    setMuscles(mus);
    setCurveExercises(exOpts);
    setSelectedExId((cur) => {
      if (cur && exOpts.some((e) => e.exerciseId === cur)) return cur;
      return exOpts[0]?.exerciseId ?? null;
    });
    setLoading(false);
  }, [profile, range]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, refreshToken]);

  useEffect(() => {
    if (!selectedExId) {
      setCurvePoints([]);
      return;
    }
    let active = true;
    void getExerciseStrengthCurve(selectedExId, range).then((pts) => {
      if (active) setCurvePoints(pts);
    });
    return () => {
      active = false;
    };
  }, [selectedExId, range, refreshToken]);

  const latestDerived = useMemo(() => {
    const latestEntry = entries[entries.length - 1];
    if (latestEntry) return derivePhysiology(latestEntry, profile);
    return derivePhysiology({ weightKg: profile.weightKg, heightCm: profile.heightCm }, profile);
  }, [entries, profile]);

  const compLabels = useMemo(() => entries.map((e) => e.localDate.slice(5)), [entries]);
  const compSeries = useMemo(() => {
    const derived = entries.map((e) => derivePhysiology(e, profile));
    return {
      mass: [
        { label: `Weight (${wUnit})`, color: palette.accent, values: derived.map((d) => dispW(d.weightKg)) },
        { label: `Lean (${wUnit})`, color: withAlpha(palette.accent, 0.58), values: derived.map((d) => dispW(d.leanMassKg)) },
        { label: `Fat (${wUnit})`, color: withAlpha(palette.accent, 0.28), values: derived.map((d) => dispW(d.fatMassKg)) },
      ],
      pct: [
        { label: 'Body Fat %', color: withAlpha(palette.accent, 0.4), values: derived.map((d) => d.bodyFatPct) },
        { label: 'Muscle Rate %', color: palette.accent, values: derived.map((d) => d.muscleRatePct) },
      ],
    };
  }, [entries, profile, palette.accent, wUnit, isImp]);

  const handleExportReport = async () => {
    setExporting(true);
    try {
      const fileName = await exportBrandedAnalysisReport({
        profile,
        accentHex: palette.accent,
        range,
        latest: latestDerived,
        entries,
        volumeStats: volStats,
        muscles,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      gritAlert(
        'Report Ready',
        `Saved ${fileName}. Open it in any browser and choose Print to save as a branded PDF.`,
      );
    } catch (err) {
      gritAlert('Export Failed', err instanceof Error ? err.message : 'Unable to export report.');
    } finally {
      setExporting(false);
    }
  };

  const confirmDeleteEntry = (entry: BodyMetricsEntry) => {
    gritAlert('Delete Log?', `Remove metrics recorded on ${entry.localDate}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBodyMetricsLog(entry.id);
          await loadAll();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loaderWrap}>
        <GritSpinner size={64} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Action Bar */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setLogModalOpen(true);
            }}
            style={styles.primaryAction}
          >
            <Plus size={15} color={palette.accentInk} strokeWidth={2.5} />
            <Text style={styles.primaryActionText}>Log Metrics</Text>
          </Pressable>
          <Pressable
            disabled={exporting}
            onPress={() => void handleExportReport()}
            style={styles.secondaryAction}
          >
            <Download size={14} color={palette.inkPrimary} strokeWidth={2.3} />
            <Text style={styles.secondaryActionText}>
              {exporting ? 'Exporting...' : 'Export Report'}
            </Text>
          </Pressable>
        </View>

        {/* 6 KPI Summary Grid (Monochrome + Accent Shades) */}
        <Animated.View entering={FadeInDown.duration(240)} style={styles.kpiGrid}>
          <KpiCard label="WEIGHT" value={`${dispW(latestDerived.weightKg)} ${wUnit}`} sub={`Ideal ${dispW(latestDerived.idealWeightKg)} ${wUnit}`} />
          <KpiCard label="BODY FAT" value={`${latestDerived.bodyFatPct}%`} sub={`Fat ${dispW(latestDerived.fatMassKg)} ${wUnit}`} />
          <KpiCard label="LEAN MASS" value={`${dispW(latestDerived.leanMassKg)} ${wUnit}`} sub={`FFMI ${latestDerived.ffmi}`} />
          <KpiCard label="BMI" value={`${latestDerived.bmi}`} sub={latestDerived.bmiCategory} />
          <KpiCard label="BMR" value={`${latestDerived.bmr} kcal`} sub={`Water ${latestDerived.bodyWaterPct}%`} />
          <KpiCard label="BODY SCORE" value={`${latestDerived.bodyScore}/100`} sub={`Muscle ${latestDerived.muscleRatePct}%`} highlight />
        </Animated.View>

        {/* Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setTab(t.key);
                }}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Icon size={13} color={active ? palette.accentInk : palette.inkSecondary} strokeWidth={2.3} />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Range Filter */}
        <View style={styles.rangeRow}>
          {RANGES.map((r) => {
            const active = range === r;
            return (
              <Pressable
                key={r}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setRange(r);
                }}
                style={[styles.rangePill, active && styles.rangePillActive]}
              >
                <Text style={[styles.rangeText, active && styles.rangeTextActive]}>{r}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Tab 1: Composition */}
        {tab === 'composition' && (
          <View style={styles.stack}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Body Mass Breakdown</Text>
              <TrendLineChart labels={compLabels} series={compSeries.mass} />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Body Fat % vs Muscle Rate %</Text>
              <TrendLineChart labels={compLabels} series={compSeries.pct} unit="%" />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Physiological Breakdown</Text>
              <View style={styles.physGrid}>
                <PhysCell label="Body Water" value={`${latestDerived.bodyWaterPct}%`} />
                <PhysCell label="Bone Mass" value={`${dispW(latestDerived.boneMassKg)} ${wUnit}`} />
                <PhysCell label="Skeletal Muscle" value={`${dispW(latestDerived.skeletalMuscleKg)} ${wUnit}`} />
                <PhysCell label="Visceral Fat" value={`Level ${latestDerived.visceralFat}`} />
              </View>
            </View>
          </View>
        )}

        {/* Tab 2: Volume */}
        {tab === 'volume' && (
          <View style={styles.stack}>
            <View style={styles.kpiGrid}>
              <KpiCard label="SESSIONS" value={String(volStats.totalSessions)} />
              <KpiCard label="TOTAL SETS" value={String(volStats.totalSets)} />
              <KpiCard label="VOLUME" value={`${dispW(volStats.totalVolumeKg).toLocaleString()} ${wUnit}`} />
              <KpiCard label="TIME" value={`${volStats.totalDurationMin} min`} />
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Training Volume Over Time ({wUnit})</Text>
              <ColumnBarChart
                labels={volStats.points.map((p) => p.label)}
                values={volStats.points.map((p) => dispW(p.volumeKg))}
                color={palette.accent}
              />
            </View>
          </View>
        )}

        {/* Tab 3: Muscles */}
        {tab === 'muscles' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Muscle Distribution</Text>
            {muscles.length === 0 ? (
              <Text style={styles.emptyText}>Complete workouts to see muscle volume share.</Text>
            ) : (
              <View style={styles.barList}>
                {muscles.map((m, idx) => (
                  <View key={m.muscleGroup} style={styles.mRow}>
                    <View style={styles.mTop}>
                      <Text style={styles.mName}>{m.muscleGroup.replace('_', ' ')}</Text>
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
                            backgroundColor: withAlpha(
                              palette.accent,
                              Math.max(0.28, 1 - idx * 0.12),
                            ),
                          },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Tab 4: Strength Curves (e1RM) */}
        {tab === 'curves' && (
          <View style={styles.stack}>
            {curveExercises.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>
                  Log weighted sets inside Workouts or Zen Mode to unlock e1RM curves.
                </Text>
              </View>
            ) : (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
                  {curveExercises.map((ex) => {
                    const active = ex.exerciseId === selectedExId;
                    return (
                      <Pressable
                        key={ex.exerciseId}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setSelectedExId(ex.exerciseId);
                        }}
                        style={[styles.rangePill, active && styles.rangePillActive, { paddingHorizontal: 12 }]}
                      >
                        <Text style={[styles.rangeText, active && styles.rangeTextActive]} numberOfLines={1}>
                          {ex.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Estimated 1RM ({wUnit})</Text>
                  <TrendLineChart
                    labels={curvePoints.map((p) => p.localDate.slice(5))}
                    series={[
                      {
                        label: `e1RM (${wUnit})`,
                        color: palette.accent,
                        values: curvePoints.map((p) => dispW(p.e1RmKg)),
                      },
                    ]}
                  />
                </View>
              </>
            )}
          </View>
        )}

        {/* Tab 5: Logs */}
        {tab === 'logs' && (
          <View style={styles.stack}>
            {entries.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>No body metric entries recorded yet.</Text>
              </View>
            ) : (
              entries
                .slice()
                .reverse()
                .map((e) => (
                  <View key={e.id} style={styles.logCard}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.logDate}>{e.localDate}</Text>
                      <Text style={styles.logMain}>
                        {dispW(e.weightKg)} {wUnit}
                        {e.bodyFatPct !== null ? ` · ${e.bodyFatPct}% BF` : ''}
                        {e.steps !== null ? ` · ${e.steps.toLocaleString()} steps` : ''}
                      </Text>
                      {e.notes ? <Text style={styles.logNote}>{e.notes}</Text> : null}
                    </View>
                    <Pressable onPress={() => confirmDeleteEntry(e)} hitSlop={8}>
                      <Trash2 size={15} color={palette.inkMuted} />
                    </Pressable>
                  </View>
                ))
            )}
          </View>
        )}
      </ScrollView>

      <LogBodyMetricsModal
        visible={logModalOpen}
        profile={profile}
        onClose={() => setLogModalOpen(false)}
        onSaved={(updatedProfile) => {
          onProfileUpdated(updatedProfile);
          void loadAll();
        }}
      />
    </View>
  );
}

function KpiCard({
  label,
  value,
  sub,
  highlight = false,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.kpiCard, highlight && styles.kpiCardHighlight]}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={styles.kpiValue} numberOfLines={1}>
        {value}
      </Text>
      {sub ? (
        <Text style={styles.kpiSub} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

function PhysCell({ label, value }: { label: string; value: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.physCell}>
      <Text style={styles.physLbl}>{label}</Text>
      <Text style={styles.physVal}>{value}</Text>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
    },
    loaderWrap: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scroll: {
      padding: spacing.lg,
      gap: 14,
      paddingBottom: 60,
    },
    actionRow: {
      flexDirection: 'row',
      gap: 10,
    },
    primaryAction: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 42,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    primaryActionText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 13.5,
    },
    secondaryAction: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 42,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    secondaryActionText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    kpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    kpiCard: {
      width: '31.5%',
      flexGrow: 1,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 11,
      gap: 3,
    },
    kpiCardHighlight: {
      borderColor: colors.borderStrong,
    },
    kpiLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9,
      letterSpacing: 0.6,
    },
    kpiValue: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15.5,
      fontVariant: ['tabular-nums'],
    },
    kpiSub: {
      color: colors.accent,
      fontFamily: fonts.bodyRegular,
      fontSize: 10,
    },
    tabRow: {
      gap: 7,
    },
    tabPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    tabPillActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    tabText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
    },
    tabTextActive: {
      color: colors.accentInk,
    },
    rangeRow: {
      flexDirection: 'row',
      gap: 6,
    },
    rangePill: {
      flex: 1,
      paddingVertical: 6,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    rangePillActive: {
      backgroundColor: colors.bgElevated,
      borderColor: colors.borderStrong,
    },
    rangeText: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
    },
    rangeTextActive: {
      color: colors.accent,
    },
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
    cardTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15,
    },
    emptyText: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
      paddingVertical: 12,
      textAlign: 'center',
    },
    physGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    physCell: {
      minWidth: '47%',
      flexGrow: 1,
      backgroundColor: colors.bgElevated,
      borderRadius: radius.sm,
      padding: 11,
      gap: 2,
    },
    physLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11,
    },
    physVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15,
      fontVariant: ['tabular-nums'],
    },
    barList: {
      gap: 10,
    },
    mRow: {
      gap: 5,
    },
    mTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    mName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
      textTransform: 'capitalize',
    },
    mVal: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
    },
    mTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    mFill: {
      height: 8,
      borderRadius: 4,
    },
    logCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 13,
    },
    logDate: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 11,
    },
    logMain: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 14.5,
    },
    logNote: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
    },
  });
