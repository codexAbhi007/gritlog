import * as Haptics from 'expo-haptics';
import {
  Calendar,
  ChevronRight,
  Edit3,
  FileText,
  HelpCircle,
  Layers,
  Plus,
  Search,
  Share2,
  Timer,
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

import { gritAlert } from '../../components/GritDialog';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import { GritSpinner } from '../../components/Loaders';
import type { UnitSystem, WeekStart } from '../../domain/profile';
import {
  countRoutineDaySets,
  formatRestLabel,
  getWeekdayOrder,
  WEEKDAY_LABELS,
  type Routine,
  type RoutineDay,
} from '../../domain/routine';
import type { ActiveProgramPosition } from '../../domain/programEngine';
import {
  exportRoutineJson,
  exportRoutinePdf,
  pickAndImportRoutine,
} from '../../services/planPortabilityService';
import {
  getActiveProgram,
  getProgramRoutineLinkMap,
  setActiveProgram,
  type ProgramRoutineLink,
} from '../../storage/programRepository';
import {
  BASE_ROUTINE_TEMPLATES,
  listRoutines,
  loadSelectedBaseRoutines,
  saveRoutine,
  setActiveRoutine,
  softDeleteRoutine,
  type SaveRoutineInput,
} from '../../storage/routineRepository';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { GymGuideModal } from './GymGuideModal';
import { RoutineEditorModal } from './RoutineEditorModal';

interface RoutinesScreenProps {
  units: UnitSystem;
  weekStartsOn: WeekStart;
  refreshToken?: number;
  onStartDay: (routine: Routine, day: RoutineDay) => void;
  onOpenPrograms?: () => void;
  onDataChanged: () => void;
}

export function RoutinesScreen({
  units,
  weekStartsOn,
  refreshToken = 0,
  onOpenPrograms,
  onDataChanged,
}: RoutinesScreenProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [loading, setLoading] = useState(true);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [programLinks, setProgramLinks] = useState<Record<string, ProgramRoutineLink>>({});
  const [activeProgram, setActiveProgramState] = useState<ActiveProgramPosition | null>(null);
  const [viewing, setViewing] = useState<Routine | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Routine | null>(null);

  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [tplPickerOpen, setTplPickerOpen] = useState(false);
  const [tplSelected, setTplSelected] = useState<Record<string, boolean>>({});
  const [loadingTpls, setLoadingTpls] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [portBusy, setPortBusy] = useState<'pdf' | 'json' | 'import' | null>(null);

  const weekOrder = getWeekdayOrder(weekStartsOn);

  const refresh = useCallback(async () => {
    const [list, links, activeProg] = await Promise.all([
      listRoutines(),
      getProgramRoutineLinkMap(),
      getActiveProgram(),
    ]);
    setRoutines(list);
    setProgramLinks(links);
    setActiveProgramState(activeProg);
    setViewing((cur) => (cur ? list.find((r) => r.id === cur.id) ?? null : null));
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, refreshToken]);

  const visibleRoutines = routines.filter((r) => {
    const link = programLinks[r.id];
    // Hide auto-generated engine phase routines; keep only base & custom routines
    return !link || link.programSource === 'custom';
  });

  const filteredRoutines = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return visibleRoutines;
    return visibleRoutines.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q) ||
        r.days.some((d) => d.title.toLowerCase().includes(q)),
    );
  }, [visibleRoutines, query]);

  const existingNames = new Set(visibleRoutines.map((r) => r.name.toLowerCase()));

  const openTemplatePicker = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const initial: Record<string, boolean> = {};
    for (const tpl of BASE_ROUTINE_TEMPLATES) {
      initial[tpl.id] = false;
    }
    setTplSelected(initial);
    setTplPickerOpen(true);
  };

  const selectedTplIds = Object.entries(tplSelected)
    .filter(([, on]) => on)
    .map(([id]) => id);

  const handleLoadSelected = async () => {
    if (selectedTplIds.length === 0) return;
    setLoadingTpls(true);
    try {
      await loadSelectedBaseRoutines(selectedTplIds);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refresh();
      onDataChanged();
      setTplPickerOpen(false);
    } finally {
      setLoadingTpls(false);
    }
  };

  const handleToggleActive = async (routine: Routine, next: boolean) => {
    const linked = programLinks[routine.id];
    if (linked) {
      gritAlert(
        'Managed by Program',
        `"${routine.name}" belongs to the program "${linked.programName}" (${linked.phaseName}). You cannot activate or disable program routines separately — manage them inside Programs.`,
        onOpenPrograms
          ? [
              { text: 'Got It', style: 'cancel' },
              { text: 'Open Programs', onPress: () => onOpenPrograms() },
            ]
          : [{ text: 'Got It', style: 'cancel' }],
      );
      return;
    }

    if (next && activeProgram) {
      gritAlert(
        'Program Currently Active',
        `"${activeProgram.program.name}" is currently active on your Today screen. Turn off the active program before setting "${routine.name}" as active?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Turn Off Program',
            onPress: async () => {
              void Haptics.selectionAsync();
              await setActiveProgram(activeProgram.program.id, false);
              await setActiveRoutine(routine.id, true);
              await refresh();
              onDataChanged();
            },
          },
        ],
      );
      return;
    }

    void Haptics.selectionAsync();
    await setActiveRoutine(routine.id, next);
    await refresh();
    onDataChanged();
  };

  const handleImportRoutine = async () => {
    setPortBusy('import');
    try {
      const res = await pickAndImportRoutine();
      if (!res) return;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refresh();
      onDataChanged();
      gritAlert(
        'Routine Imported',
        `"${res.name}" (${res.dayCount} day${res.dayCount === 1 ? '' : 's'}) added to your routines.`,
      );
    } catch (err) {
      gritAlert(
        'Import Failed',
        err instanceof Error ? err.message : 'Could not import routine file.',
      );
    } finally {
      setPortBusy(null);
    }
  };

  const handleExportRoutinePdf = async (routine: Routine) => {
    setPortBusy('pdf');
    try {
      const res = await exportRoutinePdf(routine, colors.accent);
      if (!res) return;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      gritAlert('PDF Saved', `Saved ${res.fileName} to ${res.folderName}.`);
    } catch (err) {
      gritAlert(
        'Export Failed',
        err instanceof Error ? err.message : 'Could not export routine PDF.',
      );
    } finally {
      setPortBusy(null);
    }
  };

  const handleExportRoutineJson = async (routine: Routine) => {
    setPortBusy('json');
    try {
      const res = await exportRoutineJson(routine);
      void Haptics.selectionAsync();
      if (res.fileName) {
        // Native share sheet already opened
      }
    } catch (err) {
      gritAlert(
        'Export Failed',
        err instanceof Error ? err.message : 'Could not export routine JSON.',
      );
    } finally {
      setPortBusy(null);
    }
  };

  const handleSave = async (input: SaveRoutineInput) => {
    const linked = input.id ? programLinks[input.id] : undefined;
    const sanitized: SaveRoutineInput = linked
      ? { ...input, isActive: false }
      : input;

    if (!linked && sanitized.isActive && activeProgram) {
      await setActiveProgram(activeProgram.program.id, false);
    }

    await saveRoutine(sanitized);
    await refresh();
    onDataChanged();
  };

  const confirmDelete = (routine: Routine) => {
    const linked = programLinks[routine.id];
    if (linked) {
      gritAlert(
        'Cannot Delete Phase Routine',
        `"${routine.name}" is currently linked to "${linked.programName}" (${linked.phaseName}). Delete that program in Programs instead.`,
        onOpenPrograms
          ? [
              { text: 'OK', style: 'cancel' },
              { text: 'Open Programs', onPress: () => onOpenPrograms() },
            ]
          : [{ text: 'OK', style: 'cancel' }],
      );
      return;
    }

    gritAlert('Delete Routine', `Remove "${routine.name}"? Past workouts stay safe.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteRoutine(routine.id);
          setViewing(null);
          await refresh();
          onDataChanged();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loaderWrap}>
        <GritSpinner size={72} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Clean Header — Info guide + + New */}
      <View style={styles.header}>
        <Text style={styles.title}>Routines</Text>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setGuideOpen(true);
            }}
            style={styles.infoBtn}
            accessibilityLabel="Gym and routine guide"
          >
            <HelpCircle size={19} color={colors.accentVolt} strokeWidth={2.3} />
          </Pressable>
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setNewMenuOpen(true);
            }}
            style={styles.addIconBtn}
            accessibilityLabel="Add routine"
          >
            <Plus size={19} color={colors.accentVoltInk} strokeWidth={2.6} />
          </Pressable>
        </View>
      </View>

      {/* Search bar matching Workouts & Programs */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Search size={16} color={colors.inkMuted} strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search routines..."
            placeholderTextColor={colors.inkMuted}
            style={styles.searchInput}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={15} color={colors.inkMuted} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {filteredRoutines.length === 0 ? (
          <View style={styles.emptyCard}>
            <Calendar size={28} color={colors.accentVolt} strokeWidth={2.2} />
            <Text style={styles.emptyTitle}>
              {visibleRoutines.length === 0 ? 'No routines yet' : 'No matching routines'}
            </Text>
            <Text style={styles.emptySub}>
              {visibleRoutines.length === 0
                ? 'Tap + to load starter splits or build your own.'
                : 'Try a different search term.'}
            </Text>
          </View>
        ) : (
          filteredRoutines.map((routine, idx) => {
            const progLink = programLinks[routine.id];
            return (
              <Animated.View
                key={routine.id}
                entering={FadeInDown.delay(idx * 50).duration(260)}
              >
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setViewing(routine);
                  }}
                  style={[styles.card, routine.isActive && !progLink && styles.cardActive]}
                >
                  <View style={styles.cardTop}>
                    <View style={styles.cardTitleCol}>
                      <View style={styles.nameRow}>
                        <Text style={styles.cardName} numberOfLines={1}>
                          {routine.name}
                        </Text>
                        {progLink ? (
                          <View style={styles.programBadge}>
                            <Text style={styles.programBadgeText}>PROGRAM</Text>
                          </View>
                        ) : routine.isActive ? (
                          <View style={styles.activeBadge}>
                            <Text style={styles.activeBadgeText}>ACTIVE</Text>
                          </View>
                        ) : null}
                      </View>
                      {progLink ? (
                        <Text style={styles.progLinkText} numberOfLines={1}>
                          {progLink.programName} · {progLink.phaseName}
                        </Text>
                      ) : routine.description ? (
                        <Text style={styles.cardDesc} numberOfLines={2}>
                          {routine.description}
                        </Text>
                      ) : null}
                    </View>

                    {/* Hide toggle completely while routine belongs to a Program */}
                    {!progLink && (
                      <Switch
                        value={routine.isActive}
                        onValueChange={(next) => void handleToggleActive(routine, next)}
                        trackColor={{ false: colors.borderStrong, true: colors.accentVolt }}
                        thumbColor={colors.inkPrimary}
                        accessibilityLabel={`Set ${routine.name} as active`}
                      />
                    )}
                  </View>
                </Pressable>
              </Animated.View>
            );
          })
        )}

      </ScrollView>

      {/* Clean + New Action Sheet */}
      <Modal
        visible={newMenuOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setNewMenuOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setNewMenuOpen(false)}>
          <Pressable style={styles.actionSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.actionHandle} />
            <Text style={styles.actionSheetTitle}>Add Routine</Text>

            <Pressable
              onPress={() => {
                setNewMenuOpen(false);
                openTemplatePicker();
              }}
              style={styles.actionOption}
            >
              <View style={styles.actionIconBox}>
                <Layers size={18} color={colors.accentVolt} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.actionOptionTitle}>Load Base Routines</Text>
                <Text style={styles.actionOptionSub}>Pick from proven starter splits</Text>
              </View>
              <ChevronRight size={16} color={colors.inkMuted} />
            </Pressable>

            <Pressable
              onPress={() => {
                setNewMenuOpen(false);
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setEditing(null);
                setEditorOpen(true);
              }}
              style={styles.actionOption}
            >
              <View style={styles.actionIconBox}>
                <Plus size={18} color={colors.accentVolt} strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.actionOptionTitle}>Create Custom Routine</Text>
                <Text style={styles.actionOptionSub}>Build your own split from scratch</Text>
              </View>
              <ChevronRight size={16} color={colors.inkMuted} />
            </Pressable>

            <Pressable
              onPress={() => {
                setNewMenuOpen(false);
                void handleImportRoutine();
              }}
              style={styles.actionOption}
            >
              <View style={styles.actionIconBox}>
                <Upload size={18} color={colors.accentVolt} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.actionOptionTitle}>Import Routine</Text>
                <Text style={styles.actionOptionSub}>Load a gritlog .json routine file</Text>
              </View>
              <ChevronRight size={16} color={colors.inkMuted} />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Base Routine Template Picker Modal (with Toggles) */}
      <Modal
        visible={tplPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setTplPickerOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.sheetTitle}>Load Base Routines</Text>
                <Text style={styles.cardDesc}>Toggle the splits you want to add.</Text>
              </View>
              <Pressable onPress={() => setTplPickerOpen(false)} style={styles.closeBtn}>
                <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.sheetScroll} showsVerticalScrollIndicator={false}>
              {BASE_ROUTINE_TEMPLATES.map((tpl) => {
                const alreadyLoaded = existingNames.has(tpl.name.toLowerCase());
                const on = Boolean(tplSelected[tpl.id]);
                return (
                  <Pressable
                    key={tpl.id}
                    disabled={alreadyLoaded}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setTplSelected((prev) => ({ ...prev, [tpl.id]: !prev[tpl.id] }));
                    }}
                    style={[
                      styles.tplCard,
                      on && styles.tplCardActive,
                      alreadyLoaded && styles.tplCardDisabled,
                    ]}
                  >
                    <View style={styles.tplCopy}>
                      <View style={styles.nameRow}>
                        <Text style={styles.tplTitle}>{tpl.name}</Text>
                        <View style={styles.tplTag}>
                          <Text style={styles.tplTagText}>
                            {alreadyLoaded ? 'ADDED' : `${tpl.daysPerWeek}D · ${tpl.tag}`}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.cardDesc}>{tpl.description}</Text>
                    </View>
                    <Switch
                      value={alreadyLoaded ? true : on}
                      disabled={alreadyLoaded}
                      onValueChange={(next) => {
                        void Haptics.selectionAsync();
                        setTplSelected((prev) => ({ ...prev, [tpl.id]: next }));
                      }}
                      trackColor={{ false: colors.borderStrong, true: colors.accentVolt }}
                      thumbColor={colors.inkPrimary}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.sheetFooter}>
              <View style={{ flex: 1 }}>
                <Button3D
                  label={
                    selectedTplIds.length === 0
                      ? 'Select Routines'
                      : `Load Selected (${selectedTplIds.length})`
                  }
                  disabled={selectedTplIds.length === 0}
                  loading={loadingTpls}
                  onPress={() => void handleLoadSelected()}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Routine Detail Bottom Sheet (Clean — no Start buttons inside!) */}
      <Modal
        visible={Boolean(viewing)}
        animationType="slide"
        transparent
        onRequestClose={() => setViewing(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.sheetTitle} numberOfLines={1}>
                    {viewing?.name}
                  </Text>
                  {viewing?.isActive && (
                    <View style={styles.activeBadge}>
                      <Text style={styles.activeBadgeText}>ACTIVE</Text>
                    </View>
                  )}
                </View>
                {viewing?.description ? (
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {viewing.description}
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={() => setViewing(null)} style={styles.closeBtn}>
                <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.sheetScroll} showsVerticalScrollIndicator={false}>
              {viewing && (
                <View style={styles.restSummaryPill}>
                  <Timer
                    size={14}
                    color={viewing.restEnabled ? colors.accentVolt : colors.inkMuted}
                    strokeWidth={2.3}
                  />
                  <Text
                    style={[
                      styles.restSummaryText,
                      viewing.restEnabled && { color: colors.accentVolt },
                    ]}
                  >
                    {viewing.restEnabled
                      ? `Rest Timer: ${formatRestLabel(viewing.restBetweenSetsSec)} sets · ${formatRestLabel(viewing.restBetweenExercisesSec)} exercises`
                      : 'Universal Rest Timer: OFF (0s)'}
                  </Text>
                </View>
              )}

              {viewing && (
                <View style={styles.schedSection}>
                  <Text style={styles.sectionTag}>WEEKLY SCHEDULE</Text>
                  <View style={styles.schedGrid}>
                    {weekOrder.map((wk) => {
                      const dayId = viewing.weeklySchedule[wk] ?? null;
                      const assigned = dayId
                        ? viewing.days.find((d) => d.id === dayId) ?? null
                        : null;
                      return (
                        <View
                          key={wk}
                          style={[styles.schedChip, assigned && styles.schedChipActive]}
                        >
                          <Text
                            style={[
                              styles.schedWk,
                              assigned && { color: colors.accentVolt },
                            ]}
                          >
                            {WEEKDAY_LABELS[wk].short}
                          </Text>
                          <Text
                            style={[
                              styles.schedName,
                              assigned && { color: colors.inkPrimary },
                            ]}
                          >
                            {assigned ? assigned.title : 'Rest'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {viewing && (
                <View style={styles.schedSection}>
                  <Text style={styles.sectionTag}>DAYS</Text>
                  <View style={styles.daysList}>
                    {viewing.days.map((day) => {
                      const hasSupersets = day.exercises.some((ex) => Boolean(ex.supersetGroup));
                      const hasCustomRest = day.exercises.some((ex) => ex.customRestSec !== null);
                      return (
                        <View key={day.id} style={styles.dayRow}>
                          <View style={styles.dayInfo}>
                            <Text style={styles.dayTitle}>{day.title}</Text>
                            {day.focusAreas ? (
                              <Text style={styles.dayFocus}>{day.focusAreas}</Text>
                            ) : null}
                            {(hasSupersets || hasCustomRest) && (
                              <View style={styles.dayTagRow}>
                                {hasSupersets && (
                                  <Text style={styles.dayMiniTag}>SUPERSET</Text>
                                )}
                                {hasCustomRest && (
                                  <Text style={styles.dayMiniTag}>CUSTOM REST</Text>
                                )}
                              </View>
                            )}
                          </View>
                          <Text style={styles.dayMeta}>
                            {day.exercises.length} ex · {countRoutineDaySets(day)} sets
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}
            </ScrollView>

            {viewing && (
              <View style={styles.exportRow}>
                <Pressable
                  disabled={portBusy !== null}
                  onPress={() => void handleExportRoutinePdf(viewing)}
                  style={[styles.exportBtn, portBusy !== null && { opacity: 0.6 }]}
                >
                  <FileText size={15} color={colors.inkPrimary} strokeWidth={2.2} />
                  <Text style={styles.exportBtnText}>
                    {portBusy === 'pdf' ? 'Saving…' : 'Export PDF'}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={portBusy !== null}
                  onPress={() => void handleExportRoutineJson(viewing)}
                  style={[styles.exportBtn, portBusy !== null && { opacity: 0.6 }]}
                >
                  <Share2 size={15} color={colors.inkPrimary} strokeWidth={2.2} />
                  <Text style={styles.exportBtnText}>
                    {portBusy === 'json' ? 'Exporting…' : 'Export JSON'}
                  </Text>
                </Pressable>
              </View>
            )}

            {viewing && (
              <View style={styles.sheetFooter}>
                <Pressable
                  onPress={() => confirmDelete(viewing)}
                  style={styles.delBtn}
                  accessibilityLabel="Delete routine"
                >
                  <Trash2 size={18} color={colors.error} strokeWidth={2.3} />
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Button3D
                    label="Edit Routine"
                    variant="secondary"
                    onPress={() => {
                      const r = viewing;
                      setViewing(null);
                      setEditing(r);
                      setEditorOpen(true);
                    }}
                    leftIcon={<Edit3 size={16} color={colors.inkPrimary} strokeWidth={2.4} />}
                  />
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <RoutineEditorModal
        visible={editorOpen}
        editingRoutine={editing}
        units={units}
        weekStartsOn={weekStartsOn}
        activeProgramName={activeProgram?.program.name ?? null}
        managedByProgramName={editing ? programLinks[editing.id]?.programName ?? null : null}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSave={handleSave}
      />

      <GymGuideModal visible={guideOpen} onClose={() => setGuideOpen(false)} />
    </View>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 12,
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
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: -0.9,
  },
  addIconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.accentVolt,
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
    paddingTop: 6,
    paddingBottom: 32,
    gap: 12,
  },
  emptyCard: {
    marginTop: 12,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
  },
  emptySub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13.5,
    textAlign: 'center',
  },
  actionsBlock: {
    gap: 10,
    paddingTop: 4,
  },
  card: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 16,
    gap: 10,
  },
  cardActive: {
    borderColor: colors.accentVolt,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleCol: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardName: {
    flexShrink: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 17.5,
    letterSpacing: -0.3,
  },
  activeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accentVoltSoft,
    borderWidth: 1,
    borderColor: colors.accentVolt,
  },
  activeBadgeText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 9,
    letterSpacing: 0.7,
  },
  cardDesc: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  dayDotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayDotPill: {
    flex: 1,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotPillActive: {
    backgroundColor: colors.accentVoltSoft,
    borderColor: colors.accentVolt,
  },
  dayDotLetter: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 12.5,
  },
  dayDotLetterActive: {
    color: colors.accentVolt,
  },
  cardMetaFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  metaText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  openHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  openHintText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.bgCanvas,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: colors.borderStrong,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  sheetTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 23,
    letterSpacing: -0.6,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScroll: {
    padding: spacing.lg,
    gap: 12,
    paddingBottom: 24,
  },
  tplCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 14,
  },
  tplCardActive: {
    borderColor: colors.accentVolt,
    backgroundColor: colors.bgElevated,
  },
  tplCardDisabled: {
    opacity: 0.55,
  },
  tplCopy: {
    flex: 1,
    gap: 4,
  },
  tplTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 16.5,
  },
  tplTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  tplTagText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 9,
    letterSpacing: 0.5,
  },
  schedSection: {
    gap: 10,
  },
  sectionTag: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 1,
  },
  schedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  schedChip: {
    minWidth: '22%',
    flexGrow: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.sm,
    paddingVertical: 9,
    paddingHorizontal: 10,
    gap: 2,
  },
  schedChipActive: {
    backgroundColor: colors.accentVoltSoft,
    borderColor: colors.accentVolt,
  },
  schedWk: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 10,
  },
  schedName: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
  daysList: {
    gap: 8,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 12,
  },
  dayInfo: {
    flex: 1,
    gap: 2,
  },
  dayTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 15,
  },
  dayFocus: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
  },
  dayMeta: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  restSummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignSelf: 'flex-start',
  },
  restSummaryText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
  },
  dayTagRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  dayMiniTag: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 8.5,
    letterSpacing: 0.6,
  },
  sheetFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  delBtn: {
    width: 54,
    height: 54,
    borderRadius: radius.md,
    backgroundColor: colors.errorSoft,
    borderWidth: 1.5,
    borderColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  programBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  programBadgeText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 8.5,
    letterSpacing: 0.6,
  },
  progLinkText: {
    color: colors.inkMuted,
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
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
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
  exportRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
  },
  exportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 40,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  exportBtnText: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyMedium,
    fontSize: 12.5,
  },
});
