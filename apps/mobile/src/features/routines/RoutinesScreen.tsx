import * as Haptics from 'expo-haptics';
import {
  Calendar,
  ChevronRight,
  Edit3,
  Layers,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
import { GritSpinner } from '../../components/Loaders';
import type { UnitSystem, WeekStart } from '../../domain/profile';
import {
  countRoutineDaySets,
  getWeekdayOrder,
  WEEKDAY_LABELS,
  type Routine,
  type RoutineDay,
} from '../../domain/routine';
import {
  listRoutines,
  loadBaseRoutines,
  saveRoutine,
  setActiveRoutine,
  softDeleteRoutine,
  type SaveRoutineInput,
} from '../../storage/routineRepository';
import { colors, fonts, radius, spacing } from '../../theme/tokens';
import { RoutineEditorModal } from './RoutineEditorModal';

interface RoutinesScreenProps {
  units: UnitSystem;
  weekStartsOn: WeekStart;
  onStartDay: (routine: Routine, day: RoutineDay) => void;
  onDataChanged: () => void;
}

export function RoutinesScreen({
  units,
  weekStartsOn,
  onStartDay,
  onDataChanged,
}: RoutinesScreenProps) {
  const [loading, setLoading] = useState(true);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [viewing, setViewing] = useState<Routine | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Routine | null>(null);
  const [seedingTemplates, setSeedingTemplates] = useState(false);

  const weekOrder = getWeekdayOrder(weekStartsOn);

  const refresh = useCallback(async () => {
    const list = await listRoutines();
    setRoutines(list);
    setViewing((cur) => (cur ? list.find((r) => r.id === cur.id) ?? null : null));
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleToggleActive = async (routine: Routine, next: boolean) => {
    void Haptics.selectionAsync();
    await setActiveRoutine(routine.id, next);
    await refresh();
    onDataChanged();
  };

  const handleLoadTemplates = async () => {
    setSeedingTemplates(true);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await loadBaseRoutines();
      await refresh();
      onDataChanged();
    } finally {
      setSeedingTemplates(false);
    }
  };

  const handleSave = async (input: SaveRoutineInput) => {
    await saveRoutine(input);
    await refresh();
    onDataChanged();
  };

  const confirmDelete = (routine: Routine) => {
    Alert.alert('Delete Routine', `Remove "${routine.name}"? Past workouts stay safe.`, [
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
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Routines</Text>
        <View style={styles.headActions}>
          <Pressable
            onPress={() => void handleLoadTemplates()}
            disabled={seedingTemplates}
            style={styles.tplBtn}
          >
            <Layers size={14} color={colors.inkPrimary} strokeWidth={2.3} />
            <Text style={styles.tplText}>Templates</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setEditing(null);
              setEditorOpen(true);
            }}
            style={styles.newBtn}
          >
            <Plus size={15} color={colors.accentVoltInk} strokeWidth={3} />
            <Text style={styles.newText}>New</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {routines.length === 0 ? (
          <View style={styles.emptyCard}>
            <Calendar size={28} color={colors.accentVolt} strokeWidth={2.2} />
            <Text style={styles.emptyTitle}>No routines yet</Text>
            <Text style={styles.emptySub}>
              Load starter splits or build your own routine.
            </Text>
            <View style={styles.emptyBtns}>
              <Button3D
                label="Load Base Routines"
                onPress={() => void handleLoadTemplates()}
                loading={seedingTemplates}
              />
              <Button3D
                label="Create Custom Routine"
                variant="secondary"
                onPress={() => {
                  setEditing(null);
                  setEditorOpen(true);
                }}
              />
            </View>
          </View>
        ) : (
          routines.map((routine, idx) => {
            const trainingDaysCount = Object.values(routine.weeklySchedule).filter(Boolean).length;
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
                  style={[styles.card, routine.isActive && styles.cardActive]}
                >
                  {/* Top Row: Name + Badge + Toggle */}
                  <View style={styles.cardTop}>
                    <View style={styles.cardTitleCol}>
                      <View style={styles.nameRow}>
                        <Text style={styles.cardName} numberOfLines={1}>
                          {routine.name}
                        </Text>
                        {routine.isActive && (
                          <View style={styles.activeBadge}>
                            <Text style={styles.activeBadgeText}>ACTIVE</Text>
                          </View>
                        )}
                      </View>
                      {routine.description ? (
                        <Text style={styles.cardDesc} numberOfLines={2}>
                          {routine.description}
                        </Text>
                      ) : null}
                    </View>

                    <Switch
                      value={routine.isActive}
                      onValueChange={(next) => void handleToggleActive(routine, next)}
                      trackColor={{ false: colors.borderStrong, true: colors.accentVolt }}
                      thumbColor={colors.inkPrimary}
                      accessibilityLabel={`Set ${routine.name} as active`}
                    />
                  </View>

                  {/* Breathable 7-Day Visual Strip */}
                  <View style={styles.dayDotRow}>
                    {weekOrder.map((wk) => {
                      const assigned = Boolean(routine.weeklySchedule[wk]);
                      return (
                        <View
                          key={wk}
                          style={[styles.dayDotPill, assigned && styles.dayDotPillActive]}
                        >
                          <Text
                            style={[
                              styles.dayDotLetter,
                              assigned && styles.dayDotLetterActive,
                            ]}
                          >
                            {WEEKDAY_LABELS[wk].short.slice(0, 1)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  {/* Minimal Footer Meta + Chevron */}
                  <View style={styles.cardMetaFoot}>
                    <Text style={styles.metaText}>
                      {routine.days.length} split days · {trainingDaysCount}/wk scheduled
                    </Text>
                    <View style={styles.openHint}>
                      <Text style={styles.openHintText}>Open</Text>
                      <ChevronRight size={15} color={colors.inkSecondary} strokeWidth={2.4} />
                    </View>
                  </View>
                </Pressable>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      {/* Routine Detail Bottom Sheet (All Days + Start + Edit + Delete) */}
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
              {/* Readable Weekly Schedule Pills */}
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

              {/* Split Days with Start Buttons */}
              {viewing && (
                <View style={styles.schedSection}>
                  <Text style={styles.sectionTag}>DAYS</Text>
                  <View style={styles.daysList}>
                    {viewing.days.map((day) => (
                      <View key={day.id} style={styles.dayRow}>
                        <View style={styles.dayInfo}>
                          <Text style={styles.dayTitle}>{day.title}</Text>
                          <Text style={styles.dayMeta}>
                            {day.exercises.length} exercises · {countRoutineDaySets(day)} sets
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => {
                            const r = viewing;
                            setViewing(null);
                            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            onStartDay(r, day);
                          }}
                          style={styles.startBtn}
                        >
                          <Play
                            size={12}
                            color={colors.accentVoltInk}
                            fill={colors.accentVoltInk}
                            strokeWidth={2.5}
                          />
                          <Text style={styles.startText}>Start</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </ScrollView>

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
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSave={handleSave}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: -0.9,
  },
  headActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tplBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  tplText: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accentVolt,
    borderBottomWidth: 3.5,
    borderBottomColor: colors.accentVoltLip,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  newText: {
    color: colors.accentVoltInk,
    fontFamily: fonts.displayBold,
    fontSize: 13,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: 6,
    paddingBottom: 118,
    gap: 14,
  },
  emptyCard: {
    marginTop: 18,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 24,
    alignItems: 'center',
    gap: 10,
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
  emptyBtns: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  card: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 18,
    gap: 16,
  },
  cardActive: {
    borderColor: colors.accentVolt,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleCol: {
    flex: 1,
    gap: 5,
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
    fontSize: 21,
    letterSpacing: -0.5,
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
    maxHeight: '86%',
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
    gap: 20,
    paddingBottom: 24,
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
    paddingHorizontal: 14,
    paddingVertical: 13,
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
  dayMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentVolt,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  startText: {
    color: colors.accentVoltInk,
    fontFamily: fonts.displayBold,
    fontSize: 12.5,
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
});
