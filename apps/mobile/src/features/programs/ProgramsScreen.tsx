import * as Haptics from 'expo-haptics';
import {
  ChevronRight,
  FileText,
  HelpCircle,
  Layers,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { gritAlert } from '../../components/GritDialog';
import { GritSpinner } from '../../components/Loaders';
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
  exportProgramJson,
  exportProgramPdf,
  pickAndImportProgram,
} from '../../services/planPortabilityService';
import {
  listPrograms,
  setActiveProgram,
  softDeleteProgram,
} from '../../storage/programRepository';
import { listRoutines } from '../../storage/routineRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { ProgramHelpView } from '../settings/HelpGuidesViews';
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
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<'engine' | 'custom'>('engine');
  const [viewingPhase, setViewingPhase] = useState<{
    programName: string;
    phase: ProgramPhase;
    phaseNumber: number;
  } | null>(null);
  const [exportTarget, setExportTarget] = useState<Program | null>(null);
  const [portBusy, setPortBusy] = useState<'pdf' | 'json' | 'import' | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await listPrograms();
      setPrograms(list);
    } finally {
      setLoading(false);
    }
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

  const handleImportProgram = async () => {
    setPortBusy('import');
    try {
      const res = await pickAndImportProgram();
      if (!res) return;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await load();
      onDataChanged();
      gritAlert(
        'Program Imported',
        `"${res.name}" (${res.phaseCount} phase${res.phaseCount === 1 ? '' : 's'}) added to your programs.`,
      );
    } catch (err) {
      gritAlert(
        'Import Failed',
        err instanceof Error ? err.message : 'Could not import program file.',
      );
    } finally {
      setPortBusy(null);
    }
  };

  const handleExportProgramPdf = async (prog: Program) => {
    setExportTarget(null);
    setPortBusy('pdf');
    try {
      const res = await exportProgramPdf(prog, palette.accent);
      if (!res) return;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      gritAlert('PDF Saved', `Saved ${res.fileName} to ${res.folderName}.`);
    } catch (err) {
      gritAlert(
        'Export Failed',
        err instanceof Error ? err.message : 'Could not export program PDF.',
      );
    } finally {
      setPortBusy(null);
    }
  };

  const handleExportProgramJson = async (prog: Program) => {
    setExportTarget(null);
    setPortBusy('json');
    try {
      await exportProgramJson(prog);
      void Haptics.selectionAsync();
    } catch (err) {
      gritAlert(
        'Export Failed',
        err instanceof Error ? err.message : 'Could not export program JSON.',
      );
    } finally {
      setPortBusy(null);
    }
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

  const filteredPrograms = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        GOAL_LABELS[p.goal].toLowerCase().includes(q) ||
        EXPERIENCE_LABELS[p.experienceLevel].toLowerCase().includes(q) ||
        p.phases.some((ph) => ph.phaseName.toLowerCase().includes(q)),
    );
  }, [programs, query]);

  return (
    <View style={styles.root}>
      {/* Header matching Routines */}
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Programs</Text>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setGuideOpen(true);
            }}
            style={styles.infoBtn}
            accessibilityLabel="Program help guide"
          >
            <HelpCircle size={19} color={palette.accent} strokeWidth={2.3} />
          </Pressable>
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setNewMenuOpen(true);
            }}
            style={styles.addIconBtn}
            accessibilityLabel="Add program"
          >
            <Plus size={19} color={palette.accentInk} strokeWidth={2.6} />
          </Pressable>
        </View>
      </View>

      {/* Search bar matching Workouts */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Search size={16} color={palette.inkMuted} strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search programs..."
            placeholderTextColor={palette.inkMuted}
            style={styles.searchInput}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={15} color={palette.inkMuted} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* All Programs List */}
        {loading ? (
          <View style={{ paddingVertical: 80, alignItems: 'center', justifyContent: 'center' }}>
            <GritSpinner size={56} />
          </View>
        ) : filteredPrograms.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <Layers size={24} color={palette.accent} strokeWidth={2.1} />
            </View>
            <Text style={styles.emptyTitle}>
              {programs.length === 0 ? 'No Programs Yet' : 'No Matching Programs'}
            </Text>
            <Text style={styles.emptySub}>
              {programs.length === 0
                ? 'Tap + to generate a periodized plan or chain your routines into phases.'
                : 'Try a different search term.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Text style={styles.listHeading}>
              {query.trim()
                ? `Results (${filteredPrograms.length})`
                : `All Programs (${filteredPrograms.length})`}
            </Text>
            {filteredPrograms.map((prog, idx) => {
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
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setExportTarget(prog);
                        }}
                        hitSlop={8}
                        style={styles.iconDelBtn}
                        accessibilityLabel="Export program"
                      >
                        <Share2 size={15} color={palette.inkMuted} strokeWidth={2} />
                      </Pressable>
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

      {/* + Add Program Action Drawer (matches Routines) */}
      <Modal
        visible={newMenuOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setNewMenuOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setNewMenuOpen(false)}>
          <Pressable style={styles.actionSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.actionHandle} />
            <Text style={styles.actionSheetTitle}>Add Program</Text>

            <Pressable
              onPress={() => {
                setNewMenuOpen(false);
                void Haptics.selectionAsync();
                setBuilderMode('engine');
                setBuilderOpen(true);
              }}
              style={styles.actionOption}
            >
              <View style={styles.actionIconBox}>
                <SlidersHorizontal size={18} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.actionOptionTitle}>Generate Program</Text>
                <Text style={styles.actionOptionSub}>Auto-build a periodized plan</Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>

            <Pressable
              onPress={() => {
                setNewMenuOpen(false);
                void Haptics.selectionAsync();
                setBuilderMode('custom');
                setBuilderOpen(true);
              }}
              style={styles.actionOption}
            >
              <View style={styles.actionIconBox}>
                <Plus size={18} color={palette.accent} strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.actionOptionTitle}>Create Custom Program</Text>
                <Text style={styles.actionOptionSub}>Chain your routines into phases</Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>

            <Pressable
              onPress={() => {
                setNewMenuOpen(false);
                void handleImportProgram();
              }}
              style={styles.actionOption}
            >
              <View style={styles.actionIconBox}>
                <Upload size={18} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.actionOptionTitle}>Import Program</Text>
                <Text style={styles.actionOptionSub}>Load a gritlog .json program file</Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Export Program Action Sheet */}
      <Modal
        visible={Boolean(exportTarget)}
        animationType="fade"
        transparent
        onRequestClose={() => setExportTarget(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setExportTarget(null)}>
          <Pressable style={styles.actionSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.exportHead}>
              <Text style={styles.actionSheetTitle} numberOfLines={1}>
                Export {exportTarget?.name ?? 'Program'}
              </Text>
              <Pressable
                onPress={() => setExportTarget(null)}
                style={styles.detailCloseBtn}
                accessibilityLabel="Close export menu"
              >
                <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
              </Pressable>
            </View>

            <Pressable
              disabled={portBusy !== null}
              onPress={() => {
                if (exportTarget) void handleExportProgramPdf(exportTarget);
              }}
              style={styles.actionOption}
            >
              <View style={styles.actionIconBox}>
                <FileText size={18} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.actionOptionTitle}>Export as PDF</Text>
                <Text style={styles.actionOptionSub}>Download a printable gritlog program sheet</Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>

            <Pressable
              disabled={portBusy !== null}
              onPress={() => {
                if (exportTarget) void handleExportProgramJson(exportTarget);
              }}
              style={styles.actionOption}
            >
              <View style={styles.actionIconBox}>
                <Share2 size={18} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.actionOptionTitle}>Export as JSON</Text>
                <Text style={styles.actionOptionSub}>Share or re-import into gritlog anytime</Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Program Help Modal (reuses Settings ProgramHelpView) */}
      <Modal
        visible={guideOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setGuideOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailSheet}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>Program Help</Text>
              <Pressable
                onPress={() => setGuideOpen(false)}
                style={styles.detailCloseBtn}
                accessibilityLabel="Close program help"
              >
                <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={styles.detailScroll}
              showsVerticalScrollIndicator={false}
            >
              <ProgramHelpView />
            </ScrollView>
          </View>
        </View>
      </Modal>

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
      paddingBottom: 10,
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    infoBtn: {
      width: 38,
      height: 38,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pageTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 30,
      letterSpacing: -0.9,
    },
    addIconBtn: {
      width: 38,
      height: 38,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
      borderBottomWidth: 2.5,
      borderBottomColor: colors.accentVoltLip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchWrap: {
      paddingHorizontal: spacing.lg,
      paddingBottom: 10,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 13,
      minHeight: 44,
    },
    searchInput: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 14,
      paddingVertical: 0,
    },
    scroll: {
      paddingHorizontal: spacing.lg,
      paddingTop: 4,
      paddingBottom: 32,
      gap: 12,
    },
    emptyIconBox: {
      width: 48,
      height: 48,
      borderRadius: radius.md,
      backgroundColor: withAlpha(colors.accent, 0.14),
      alignItems: 'center',
      justifyContent: 'center',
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
    actionSheet: {
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderTopWidth: 1.5,
      borderColor: colors.borderStrong,
      paddingHorizontal: spacing.lg,
      paddingTop: 12,
      paddingBottom: 28,
      gap: 10,
    },
    actionHandle: {
      alignSelf: 'center',
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderStrong,
      marginBottom: 4,
    },
    actionSheetTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18,
      marginBottom: 2,
    },
    actionOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 13,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    actionIconBox: {
      width: 36,
      height: 36,
      borderRadius: radius.sm,
      backgroundColor: withAlpha(colors.accent, 0.14),
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionOptionTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14.5,
    },
    actionOptionSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
    },
    exportHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 2,
    },
  });
