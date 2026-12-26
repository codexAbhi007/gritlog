import * as Haptics from 'expo-haptics';
import {
  ChevronRight,
  Layers,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import { gritAlert } from '../../components/GritDialog';
import {
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  type UserProfile,
} from '../../domain/profile';
import {
  getActiveProgramPosition,
  type Program,
  type ProgramPhase,
} from '../../domain/programEngine';
import {
  listPrograms,
  setActiveProgram,
  softDeleteProgram,
} from '../../storage/programRepository';
import { listRoutines } from '../../storage/routineRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { ProgramBuilderModal } from './ProgramBuilderModal';

interface ProgramsScreenProps {
  profile: UserProfile;
  refreshToken?: number;
  onDataChanged: () => void;
}

export function ProgramsScreen({
  profile,
  refreshToken = 0,
  onDataChanged,
}: ProgramsScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [programs, setPrograms] = useState<Program[]>([]);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<'engine' | 'custom'>('engine');
  const [viewingPhase, setViewingPhase] = useState<{
    programName: string;
    phase: ProgramPhase;
    phaseNumber: number;
  } | null>(null);

  const load = useCallback(async () => {
    const list = await listPrograms();
    setPrograms(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshToken]);

  const handleToggleActive = async (prog: Program, nextVal: boolean) => {
    if (nextVal) {
      const routines = await listRoutines();
      const activeStandalone = routines.find((r) => r.isActive);
      if (activeStandalone) {
        gritAlert(
          'Replace Active Routine?',
          `"${activeStandalone.name}" is currently active on Today. Turn it off and activate "${prog.name}" instead?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Activate Program',
              onPress: async () => {
                void Haptics.selectionAsync();
                await setActiveProgram(prog.id, true);
                await load();
                onDataChanged();
              },
            },
          ],
        );
        return;
      }
    }

    void Haptics.selectionAsync();
    await setActiveProgram(prog.id, nextVal);
    await load();
    onDataChanged();
  };

  const handleDelete = (prog: Program) => {
    gritAlert(
      'Delete Program?',
      `Remove "${prog.name}"? Your workout history stays saved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await softDeleteProgram(prog.id);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await load();
            onDataChanged();
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Programs</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Action Strip */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setBuilderMode('engine');
              setBuilderOpen(true);
            }}
            style={styles.topActionPrimary}
          >
            <SlidersHorizontal size={14} color={palette.accentInk} strokeWidth={2.4} />
            <Text style={styles.topActionPrimaryText}>Generate</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setBuilderMode('custom');
              setBuilderOpen(true);
            }}
            style={styles.topActionSecondary}
          >
            <Plus size={14} color={palette.inkPrimary} strokeWidth={2.4} />
            <Text style={styles.topActionSecondaryText}>Custom</Text>
          </Pressable>
        </View>

        {/* All Programs List */}
        {programs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Layers size={28} color={palette.accent} strokeWidth={2} />
            <Text style={styles.emptyTitle}>No Programs Yet</Text>
            <Text style={styles.emptySub}>
              Generate a multi-phase program tailored to your goal, experience, and joint safety — or chain your existing routines into phases.
            </Text>
            <Button3D
              label="Generate Smart Program"
              onPress={() => {
                setBuilderMode('engine');
                setBuilderOpen(true);
              }}
              leftIcon={
                <SlidersHorizontal size={15} color={palette.accentInk} strokeWidth={2.4} />
              }
            />
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Text style={styles.listHeading}>All Programs ({programs.length})</Text>
            {programs.map((prog, idx) => {
              const totalWeeks = prog.phases.reduce(
                (a, p) => a + Math.max(1, p.durationWeeks),
                0,
              );
              const pos = prog.isActive ? getActiveProgramPosition(prog) : null;

              return (
                <Animated.View
                  key={prog.id}
                  entering={FadeInDown.delay(idx * 40).duration(240)}
                  style={[styles.progCard, prog.isActive && styles.progCardActive]}
                >
                  {/* Row 1: Title + Top-Right Controls (Trash + Active Switch) */}
                  <View style={styles.progHead}>
                    <View style={styles.titleRow}>
                      <Text style={styles.progTitle} numberOfLines={1}>
                        {prog.name}
                      </Text>
                      {prog.isActive && (
                        <View style={styles.activeBadge}>
                          <Text style={styles.activeBadgeText}>ACTIVE</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.headActions}>
                      <Pressable
                        onPress={() => handleDelete(prog)}
                        hitSlop={8}
                        style={styles.iconDelBtn}
                        accessibilityLabel="Delete program"
                      >
                        <Trash2 size={15} color={palette.inkMuted} strokeWidth={2} />
                      </Pressable>
                      <Switch
                        value={prog.isActive}
                        onValueChange={(v) => void handleToggleActive(prog, v)}
                        trackColor={{
                          false: palette.bgElevated,
                          true: withAlpha(palette.accent, 0.45),
                        }}
                        thumbColor={prog.isActive ? palette.accent : palette.inkMuted}
                      />
                    </View>
                  </View>

                  {/* Row 2: Full-width compact metadata */}
                  <Text style={styles.progMeta}>
                    {GOAL_LABELS[prog.goal]} · {EXPERIENCE_LABELS[prog.experienceLevel].split(' ')[0]} ·{' '}
                    {prog.daysPerWeek}d/wk · {totalWeeks} wks
                  </Text>

                  {/* Row 3: Active Phase Progress Rail */}
                  {pos && pos.currentPhase && (
                    <View style={styles.progProgressWrap}>
                      <View style={styles.progProgressHead}>
                        <Text style={styles.activePhaseNote}>
                          Week {pos.currentWeek}/{pos.totalWeeks} · {pos.currentPhase.phaseName}
                        </Text>
                        <Text style={styles.progPct}>{pos.progressPct}%</Text>
                      </View>
                      <View style={styles.progTrack}>
                        <View
                          style={[
                            styles.progFill,
                            { width: `${Math.max(5, pos.progressPct)}%` },
                          ]}
                        />
                      </View>
                    </View>
                  )}

                  {/* Row 4: Unified Phase Stack */}
                  <View style={styles.phaseGroup}>
                    {prog.phases.map((ph, pIdx) => {
                      const isCurrentPhase = Boolean(pos && pos.phaseIndex === pIdx);
                      const isLast = pIdx === prog.phases.length - 1;
                      return (
                        <Pressable
                          key={ph.id || `${prog.id}-${pIdx}`}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setViewingPhase({
                              programName: prog.name,
                              phase: ph,
                              phaseNumber: pIdx + 1,
                            });
                          }}
                          style={[
                            styles.phaseRow,
                            !isLast && styles.phaseRowBorder,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`View ${ph.phaseName} routine details`}
                        >
                          <View
                            style={[
                              styles.phaseNumBadge,
                              isCurrentPhase && styles.phaseNumBadgeActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.phaseNumText,
                                isCurrentPhase && styles.phaseNumTextActive,
                              ]}
                            >
                              {pIdx + 1}
                            </Text>
                          </View>

                          <View style={{ flex: 1, gap: 1 }}>
                            <Text
                              style={[
                                styles.phaseName,
                                isCurrentPhase && { color: palette.accent },
                              ]}
                              numberOfLines={1}
                            >
                              {ph.phaseName}
                            </Text>
                            <Text style={styles.phaseSub} numberOfLines={1}>
                              {ph.repRangeHint} · {ph.targetRir}
                            </Text>
                          </View>

                          <View style={styles.phaseRight}>
                            <Text style={styles.phaseWeeks}>{ph.durationWeeks}w</Text>
                            <ChevronRight size={14} color={palette.inkMuted} strokeWidth={2.2} />
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </Animated.View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ProgramBuilderModal
        visible={builderOpen}
        initialMode={builderMode}
        profile={profile}
        onClose={() => setBuilderOpen(false)}
        onSaved={() => {
          void load();
          onDataChanged();
        }}
      />

      {/* Phase Routine Details Modal */}
      <Modal
        visible={Boolean(viewingPhase)}
        animationType="slide"
        transparent
        onRequestClose={() => setViewingPhase(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailSheet}>
            <View style={styles.detailHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.detailEyebrow}>
                  {viewingPhase ? `${viewingPhase.programName} · PHASE ${viewingPhase.phaseNumber}` : ''}
                </Text>
                <Text style={styles.detailTitle} numberOfLines={1}>
                  {viewingPhase?.phase.phaseName}
                </Text>
                {viewingPhase && (
                  <Text style={styles.detailSub}>
                    {viewingPhase.phase.routineName} · {viewingPhase.phase.durationWeeks} wk
                    {viewingPhase.phase.durationWeeks > 1 ? 's' : ''} · {viewingPhase.phase.repRangeHint} ·{' '}
                    {viewingPhase.phase.targetRir}
                  </Text>
                )}
              </View>
              <Pressable
                onPress={() => setViewingPhase(null)}
                style={styles.detailCloseBtn}
                accessibilityLabel="Close details"
              >
                <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.detailScroll}
              showsVerticalScrollIndicator={false}
            >
              {viewingPhase?.phase.routine ? (
                viewingPhase.phase.routine.days.map((day) => (
                  <View key={day.id} style={styles.dayCard}>
                    <View style={styles.dayCardHead}>
                      <Text style={styles.dayCardTitle}>{day.title}</Text>
                      {day.focusAreas ? (
                        <Text style={styles.dayCardFocus} numberOfLines={1}>
                          {day.focusAreas}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.exList}>
                      {day.exercises.map((item) => {
                        const first = item.sets[0];
                        const repsText = first?.targetRepsMax
                          ? `${first.targetReps}–${first.targetRepsMax} reps`
                          : first?.targetReps
                            ? `${first.targetReps} reps`
                            : '';
                        return (
                          <View key={item.id} style={styles.exRow}>
                            <Text style={styles.exName} numberOfLines={1}>
                              {item.exercise.name}
                            </Text>
                            <Text style={styles.exMeta}>
                              {item.sets.length} sets{repsText ? ` · ${repsText}` : ''}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                ))
              ) : (
                <Text style={styles.detailSub}>No routine details found for this phase.</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
    },
    pageHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 6,
    },
    pageTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 28,
      letterSpacing: -0.6,
    },
    scroll: {
      paddingHorizontal: spacing.lg,
      paddingTop: 10,
      paddingBottom: 120,
      gap: 14,
    },
    actionRow: {
      flexDirection: 'row',
      gap: 8,
    },
    topActionPrimary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 11,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
    },
    topActionPrimaryText: {
      color: colors.accentInk,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    topActionSecondary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 11,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    topActionSecondaryText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    emptyCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 20,
      gap: 10,
      alignItems: 'center',
    },
    emptyTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18,
    },
    emptySub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
      textAlign: 'center',
      marginBottom: 4,
    },
    listHeading: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      letterSpacing: 0.6,
      marginTop: 2,
    },
    progCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 12,
    },
    progCardActive: {
      borderColor: withAlpha(colors.accent, 0.55),
    },
    progHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    titleRow: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    headActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    iconDelBtn: {
      width: 30,
      height: 30,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progTitle: {
      flexShrink: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 17.5,
      letterSpacing: -0.3,
    },
    activeBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(colors.accent, 0.16),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.45),
    },
    activeBadgeText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 8.5,
      letterSpacing: 0.6,
    },
    progMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      marginTop: -6,
    },
    progProgressWrap: {
      gap: 6,
    },
    progProgressHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    activePhaseNote: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    progPct: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      fontVariant: ['tabular-nums'],
    },
    progTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    progFill: {
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.accent,
    },
    phaseGroup: {
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      overflow: 'hidden',
    },
    phaseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    phaseRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    phaseNumBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    phaseNumBadgeActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    phaseNumText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      fontVariant: ['tabular-nums'],
    },
    phaseNumTextActive: {
      color: colors.accentInk,
    },
    phaseName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    phaseSub: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    phaseRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    phaseWeeks: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      fontVariant: ['tabular-nums'],
    },
    progSource: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 0.5,
    },
    delBtn: {
      padding: 4,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.68)',
      justifyContent: 'flex-end',
    },
    detailSheet: {
      maxHeight: '82%',
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xl,
    },
    detailHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
      gap: 10,
    },
    detailEyebrow: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
    },
    detailTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 22,
    },
    detailSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    detailCloseBtn: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    detailScroll: {
      padding: spacing.lg,
      gap: 10,
    },
    dayCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 13,
      gap: 8,
    },
    dayCardHead: {
      gap: 2,
      paddingBottom: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    dayCardTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15,
    },
    dayCardFocus: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    exList: {
      gap: 6,
    },
    exRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    exName: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
    },
    exMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
  });
