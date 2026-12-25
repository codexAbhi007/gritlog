import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Dumbbell,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button3D } from '../../components/Button3D';
import { TextField } from '../../components/TextField';
import { createClientId, TRACKING_META_MAP, type Exercise } from '../../domain/exercise';
import type { UnitSystem, WeekStart } from '../../domain/profile';
import {
  getSetTypeStyle,
  getWeekdayOrder,
  makeDefaultSet,
  SET_TYPES,
  WEEKDAY_LABELS,
  type PlannedSet,
  type Routine,
  type SetType,
  type WeeklySchedule,
} from '../../domain/routine';
import type { SaveRoutineInput } from '../../storage/routineRepository';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { ExercisePickerModal } from './ExercisePickerModal';

interface DraftExercise {
  id: string;
  exercise: Exercise;
  sets: PlannedSet[];
}

interface DraftDay {
  id: string;
  title: string;
  focusAreas: string;
  exercises: DraftExercise[];
}

interface RoutineEditorModalProps {
  visible: boolean;
  editingRoutine: Routine | null;
  units: UnitSystem;
  weekStartsOn: WeekStart;
  onClose: () => void;
  onSave: (input: SaveRoutineInput) => Promise<void>;
}

const DEFAULT_DAY_TITLES = ['Push A', 'Pull A', 'Legs A', 'Upper A', 'Lower A', 'Day 6'];

export function RoutineEditorModal({
  visible,
  editingRoutine,
  units,
  weekStartsOn,
  onClose,
  onSave,
}: RoutineEditorModalProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [tab, setTab] = useState<'days' | 'schedule'>('days');
  const [days, setDays] = useState<DraftDay[]>([]);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklySchedule>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const weekOrder = getWeekdayOrder(weekStartsOn);
  const weightUnit = units === 'imperial' ? 'LB' : 'KG';

  useEffect(() => {
    if (!visible) return;
    setTab('days');
    setSelectedDayIdx(0);
    setError('');
    if (editingRoutine) {
      setName(editingRoutine.name);
      setDescription(editingRoutine.description);
      setIsActive(editingRoutine.isActive);
      setWeeklySchedule({ ...editingRoutine.weeklySchedule });
      setDays(
        editingRoutine.days.map((d) => ({
          id: d.id,
          title: d.title,
          focusAreas: d.focusAreas,
          exercises: d.exercises.map((item) => ({
            id: item.id,
            exercise: item.exercise,
            sets: item.sets.length > 0 ? item.sets.map((s) => ({ ...s })) : [makeDefaultSet('normal', item.exercise.defaultLoadMode)],
          })),
        })),
      );
    } else {
      const d1 = `tmp_${createClientId('d')}`;
      setName('');
      setDescription('');
      setIsActive(true);
      setDays([{ id: d1, title: 'Day 1', focusAreas: '', exercises: [] }]);
      setWeeklySchedule({});
    }
  }, [visible, editingRoutine]);

  const activeDay = days[selectedDayIdx] ?? days[0] ?? null;

  const addDay = () => {
    void Haptics.selectionAsync();
    const title = DEFAULT_DAY_TITLES[days.length] ?? `Day ${days.length + 1}`;
    const next: DraftDay = { id: `tmp_${createClientId('d')}`, title, focusAreas: '', exercises: [] };
    setDays((prev) => [...prev, next]);
    setSelectedDayIdx(days.length);
  };

  const removeDay = (idx: number) => {
    if (days.length <= 1) return;
    void Haptics.selectionAsync();
    const removedId = days[idx].id;
    setDays((prev) => prev.filter((_, i) => i !== idx));
    setWeeklySchedule((prev) => {
      const next = { ...prev };
      for (const k of weekOrder) {
        if (next[k] === removedId) next[k] = null;
      }
      return next;
    });
    setSelectedDayIdx((cur) => Math.max(0, cur >= idx ? cur - 1 : cur));
  };

  const patchActiveDay = (patch: Partial<DraftDay>) => {
    setDays((prev) => prev.map((d, i) => (i === selectedDayIdx ? { ...d, ...patch } : d)));
  };

  const handleAddExercise = (exercise: Exercise) => {
    if (!activeDay) return;
    const defaultMode = exercise.isPinLoaded ? exercise.defaultLoadMode : 'weight';
    const nextEx: DraftExercise = {
      id: `tmp_${createClientId('e')}`,
      exercise,
      sets: [
        makeDefaultSet('warmup', defaultMode),
        makeDefaultSet('normal', defaultMode),
        makeDefaultSet('normal', defaultMode),
      ],
    };
    patchActiveDay({ exercises: [...activeDay.exercises, nextEx] });
  };

  const moveExercise = (exIdx: number, dir: -1 | 1) => {
    if (!activeDay) return;
    const target = exIdx + dir;
    if (target < 0 || target >= activeDay.exercises.length) return;
    void Haptics.selectionAsync();
    const copy = [...activeDay.exercises];
    const [moved] = copy.splice(exIdx, 1);
    copy.splice(target, 0, moved);
    patchActiveDay({ exercises: copy });
  };

  const removeExercise = (exIdx: number) => {
    if (!activeDay) return;
    void Haptics.selectionAsync();
    patchActiveDay({ exercises: activeDay.exercises.filter((_, i) => i !== exIdx) });
  };

  const patchSet = (exIdx: number, setIdx: number, patch: Partial<PlannedSet>, cascade = true) => {
    if (!activeDay) return;
    const copy = activeDay.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      return {
        ...ex,
        sets: ex.sets.map((s, j) => {
          // Smart cascade: editing row i updates row i and all consecutive rows below it
          if (cascade ? j >= setIdx : j === setIdx) {
            return { ...s, ...patch };
          }
          return s;
        }),
      };
    });
    patchActiveDay({ exercises: copy });
  };

  const toggleExerciseLoadMode = (exIdx: number, nextMode: 'weight' | 'pin') => {
    if (!activeDay) return;
    void Haptics.selectionAsync();
    const copy = activeDay.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      return {
        ...ex,
        sets: ex.sets.map((s) => ({ ...s, targetLoadMode: nextMode })),
      };
    });
    patchActiveDay({ exercises: copy });
  };

  const addSet = (exIdx: number) => {
    if (!activeDay) return;
    void Haptics.selectionAsync();
    const copy = activeDay.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      const last = ex.sets[ex.sets.length - 1];
      const mode = last?.targetLoadMode ?? ex.exercise.defaultLoadMode;
      const next = makeDefaultSet('normal', mode);
      if (last?.targetLoad) next.targetLoad = last.targetLoad;
      if (last?.targetReps) next.targetReps = last.targetReps;
      return { ...ex, sets: [...ex.sets, next] };
    });
    patchActiveDay({ exercises: copy });
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    if (!activeDay) return;
    const copy = activeDay.exercises.map((ex, i) => {
      if (i !== exIdx || ex.sets.length <= 1) return ex;
      return { ...ex, sets: ex.sets.filter((_, j) => j !== setIdx) };
    });
    patchActiveDay({ exercises: copy });
  };

  const cycleSetType = (exIdx: number, setIdx: number, current: SetType) => {
    void Haptics.selectionAsync();
    const idx = SET_TYPES.findIndex((t) => t.value === current);
    const next = SET_TYPES[(idx + 1) % SET_TYPES.length].value;
    patchSet(exIdx, setIdx, { setType: next });
  };

  const handleSave = async () => {
    if (!name.trim() || name.trim().length < 2) {
      setError('Enter a routine name.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: editingRoutine?.id,
        name: name.trim(),
        description: description.trim(),
        isActive,
        weeklySchedule,
        days: days.map((d) => ({
          id: d.id,
          title: d.title.trim() || 'Workout Day',
          focusAreas: d.focusAreas.trim(),
          exercises: d.exercises.map((ex) => ({
            id: ex.id,
            exerciseId: ex.exercise.id,
            sets: ex.sets,
          })),
        })),
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{editingRoutine ? 'Edit Routine' : 'Create Routine'}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Meta */}
            <TextField
              label="Routine Name"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (error) setError('');
              }}
              placeholder="e.g. 6 Day PPL"
              error={error}
              maxLength={48}
            />

            <TextField
              label="Description"
              optional
              value={description}
              onChangeText={setDescription}
              placeholder="Optional note"
              maxLength={90}
            />

            {/* Active Toggle */}
            <View style={styles.activeRow}>
              <Text style={styles.activeLabel}>Set as Active Weekly Routine</Text>
              <Switch
                value={isActive}
                onValueChange={(v) => {
                  void Haptics.selectionAsync();
                  setIsActive(v);
                }}
                trackColor={{ false: colors.borderStrong, true: colors.accentVolt }}
                thumbColor={colors.inkPrimary}
              />
            </View>

            {/* Tabs: Days / Weekly Schedule */}
            <View style={styles.tabRow}>
              <Pressable
                onPress={() => setTab('days')}
                style={[styles.tabBtn, tab === 'days' && styles.tabBtnActive]}
              >
                <Dumbbell
                  size={14}
                  color={tab === 'days' ? colors.accentVolt : colors.inkSecondary}
                  strokeWidth={2.4}
                />
                <Text style={[styles.tabText, tab === 'days' && styles.tabTextActive]}>
                  Days ({days.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setTab('schedule')}
                style={[styles.tabBtn, tab === 'schedule' && styles.tabBtnActive]}
              >
                <Calendar
                  size={14}
                  color={tab === 'schedule' ? colors.accentVolt : colors.inkSecondary}
                  strokeWidth={2.4}
                />
                <Text style={[styles.tabText, tab === 'schedule' && styles.tabTextActive]}>
                  Weekly Schedule
                </Text>
              </Pressable>
            </View>

            {tab === 'days' ? (
              <View style={styles.daysArea}>
                {/* Horizontal Day Pills */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.dayPills}
                >
                  {days.map((d, idx) => {
                    const active = idx === selectedDayIdx;
                    return (
                      <Pressable
                        key={d.id}
                        onPress={() => setSelectedDayIdx(idx)}
                        style={[styles.dayPill, active && styles.dayPillActive]}
                      >
                        <Text style={[styles.dayPillText, active && styles.dayPillTextActive]}>
                          {d.title || `Day ${idx + 1}`}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable onPress={addDay} style={styles.addDayPill}>
                    <Plus size={14} color={colors.accentVolt} strokeWidth={2.8} />
                    <Text style={styles.addDayText}>Add Day</Text>
                  </Pressable>
                </ScrollView>

                {activeDay && (
                  <View style={styles.dayEditor}>
                    <View style={styles.dayMetaRow}>
                      <TextField
                        label="Day Title"
                        value={activeDay.title}
                        onChangeText={(title) => patchActiveDay({ title })}
                        placeholder="Push A"
                        containerStyle={styles.flex}
                      />
                      {days.length > 1 && (
                        <Pressable
                          onPress={() => removeDay(selectedDayIdx)}
                          style={styles.delDayBtn}
                          accessibilityLabel="Delete day"
                        >
                          <Trash2 size={16} color={colors.error} strokeWidth={2.3} />
                        </Pressable>
                      )}
                    </View>

                    <TextField
                      label="Focus Areas"
                      optional
                      value={activeDay.focusAreas}
                      onChangeText={(focusAreas) => patchActiveDay({ focusAreas })}
                      placeholder="Chest, Shoulders, Triceps"
                    />

                    {/* Add Exercise Button */}
                    <Pressable onPress={() => setPickerOpen(true)} style={styles.addExBtn}>
                      <Search size={15} color={colors.accentVolt} strokeWidth={2.5} />
                      <Text style={styles.addExText}>Add Exercise (897 + Custom)</Text>
                    </Pressable>

                    {activeDay.exercises.length === 0 ? (
                      <View style={styles.emptyEx}>
                        <Dumbbell size={22} color={colors.inkMuted} strokeWidth={2} />
                        <Text style={styles.emptyExText}>No exercises in {activeDay.title}</Text>
                      </View>
                    ) : (
                      activeDay.exercises.map((item, exIdx) => {
                        const meta = TRACKING_META_MAP[item.exercise.trackingType];
                        const curLoadMode = item.sets[0]?.targetLoadMode ?? (item.exercise.isPinLoaded ? item.exercise.defaultLoadMode : 'weight');
                        return (
                          <View key={item.id} style={styles.exCard}>
                            <View style={styles.exHead}>
                              <View style={styles.exNum}>
                                <Text style={styles.exNumText}>{exIdx + 1}</Text>
                              </View>
                              <Text style={styles.exName} numberOfLines={1}>
                                {item.exercise.name}
                              </Text>
                              <View style={styles.exControls}>
                                <Pressable onPress={() => moveExercise(exIdx, -1)} hitSlop={6}>
                                  <ArrowUp size={15} color={colors.inkSecondary} />
                                </Pressable>
                                <Pressable onPress={() => moveExercise(exIdx, 1)} hitSlop={6}>
                                  <ArrowDown size={15} color={colors.inkSecondary} />
                                </Pressable>
                                <Pressable onPress={() => removeExercise(exIdx)} hitSlop={6}>
                                  <Trash2 size={15} color={colors.error} />
                                </Pressable>
                              </View>
                            </View>

                            {/* KG / PIN segmented switch for pin-loaded machines */}
                            {meta.needsLoad && item.exercise.isPinLoaded && (
                              <View style={styles.loadSwitch}>
                                {(['weight', 'pin'] as const).map((m) => {
                                  const active = curLoadMode === m;
                                  return (
                                    <Pressable
                                      key={m}
                                      onPress={() => toggleExerciseLoadMode(exIdx, m)}
                                      style={[
                                        styles.loadSwitchBtn,
                                        active && styles.loadSwitchBtnActive,
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.loadSwitchText,
                                          active && styles.loadSwitchTextActive,
                                        ]}
                                      >
                                        {m === 'pin' ? 'PIN #' : weightUnit}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                            )}

                            {/* Planned Sets */}
                            <View style={styles.setHeader}>
                              <Text style={[styles.setColLbl, { width: 24 }]}>#</Text>
                              {meta.needsLoad && (
                                <Text style={[styles.setColLbl, { flex: 1 }]}>
                                  {curLoadMode === 'pin' ? 'PIN' : weightUnit}
                                </Text>
                              )}
                              {meta.needsReps && (
                                <Text style={[styles.setColLbl, { flex: 1 }]}>REPS</Text>
                              )}
                              {meta.needsTime && (
                                <Text style={[styles.setColLbl, { flex: 1 }]}>SEC</Text>
                              )}
                              <Text style={[styles.setColLbl, { width: 62 }]}>TYPE</Text>
                              <View style={{ width: 22 }} />
                            </View>

                            {item.sets.map((s, setIdx) => {
                              const typeStyle = getSetTypeStyle(
                                s.setType,
                                colors.accentVolt,
                                colors.accentVoltSoft,
                              );
                              return (
                                <View key={s.id} style={styles.setRow}>
                                  <View style={[styles.setIdxDot, { borderColor: typeStyle.border }]}>
                                    <Text style={[styles.setIdx, { color: typeStyle.text }]}>
                                      {setIdx + 1}
                                    </Text>
                                  </View>
                                  {meta.needsLoad && (
                                    <TextInput
                                      value={s.targetLoad}
                                      onChangeText={(v) =>
                                        patchSet(exIdx, setIdx, { targetLoad: v.replace(/[^0-9.]/g, '') })
                                      }
                                      placeholder={curLoadMode === 'pin' ? 'Pin' : '0'}
                                      placeholderTextColor={colors.inkMuted}
                                      keyboardType="decimal-pad"
                                      style={styles.setInput}
                                    />
                                  )}
                                  {meta.needsReps && (
                                    <TextInput
                                      value={s.targetReps}
                                      onChangeText={(v) =>
                                        patchSet(exIdx, setIdx, { targetReps: v.replace(/[^0-9]/g, '') })
                                      }
                                      placeholder="10"
                                      placeholderTextColor={colors.inkMuted}
                                      keyboardType="number-pad"
                                      style={styles.setInput}
                                    />
                                  )}
                                  {meta.needsTime && (
                                    <TextInput
                                      value={s.targetTimeSec}
                                      onChangeText={(v) =>
                                        patchSet(exIdx, setIdx, { targetTimeSec: v.replace(/[^0-9]/g, '') })
                                      }
                                      placeholder="60"
                                      placeholderTextColor={colors.inkMuted}
                                      keyboardType="number-pad"
                                      style={styles.setInput}
                                    />
                                  )}
                                  <Pressable
                                    onPress={() => cycleSetType(exIdx, setIdx, s.setType)}
                                    style={[
                                      styles.typePill,
                                      {
                                        backgroundColor: typeStyle.bg,
                                        borderColor: typeStyle.border,
                                      },
                                    ]}
                                  >
                                    <Text style={[styles.typePillText, { color: typeStyle.text }]}>
                                      {typeStyle.label}
                                    </Text>
                                  </Pressable>
                                  <Pressable
                                    onPress={() => removeSet(exIdx, setIdx)}
                                    style={styles.delSet}
                                    hitSlop={6}
                                  >
                                    <Trash2 size={13} color={colors.inkMuted} />
                                  </Pressable>
                                </View>
                              );
                            })}

                            <Pressable onPress={() => addSet(exIdx)} style={styles.addSetBtn}>
                              <Plus size={13} color={colors.accentVolt} strokeWidth={2.6} />
                              <Text style={styles.addSetText}>Add Set</Text>
                            </Pressable>
                          </View>
                        );
                      })
                    )}
                  </View>
                )}
              </View>
            ) : (
              /* Weekly Assignment Tab */
              <View style={styles.scheduleList}>
                {weekOrder.map((wk) => {
                  const assignedId = weeklySchedule[wk] ?? null;
                  return (
                    <View key={wk} style={styles.schedCard}>
                      <View style={styles.schedHead}>
                        <Text style={styles.schedDay}>{WEEKDAY_LABELS[wk].full}</Text>
                        <Text
                          style={[
                            styles.schedStatus,
                            assignedId ? { color: colors.accentVolt } : { color: colors.inkMuted },
                          ]}
                        >
                          {assignedId ? 'WORKOUT' : 'REST'}
                        </Text>
                      </View>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.schedChoices}
                      >
                        <Pressable
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setWeeklySchedule((prev) => ({ ...prev, [wk]: null }));
                          }}
                          style={[styles.schedPill, !assignedId && styles.schedPillRest]}
                        >
                          <Text
                            style={[
                              styles.schedPillText,
                              !assignedId && { color: colors.inkPrimary },
                            ]}
                          >
                            Rest
                          </Text>
                        </Pressable>
                        {days.map((d) => {
                          const active = assignedId === d.id;
                          return (
                            <Pressable
                              key={d.id}
                              onPress={() => {
                                void Haptics.selectionAsync();
                                setWeeklySchedule((prev) => ({ ...prev, [wk]: d.id }));
                              }}
                              style={[styles.schedPill, active && styles.schedPillActive]}
                            >
                              <Text
                                style={[
                                  styles.schedPillText,
                                  active && { color: colors.accentVoltInk },
                                ]}
                              >
                                {d.title}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <View style={styles.saveWrap}>
              <Button3D
                label="Save Routine"
                onPress={() => void handleSave()}
                loading={saving}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      <ExercisePickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleAddExercise}
      />
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '92%',
    backgroundColor: colors.bgCanvas,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: colors.borderStrong,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
    letterSpacing: -0.5,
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
  scroll: {
    padding: spacing.lg,
    gap: 14,
    paddingBottom: 32,
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  activeLabel: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
  },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: 8,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: colors.accentVolt,
  },
  tabText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  tabTextActive: {
    color: colors.accentVolt,
  },
  daysArea: {
    gap: 14,
  },
  dayPills: {
    gap: 7,
  },
  dayPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  dayPillActive: {
    backgroundColor: colors.accentVolt,
    borderColor: colors.accentVolt,
  },
  dayPillText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
  dayPillTextActive: {
    color: colors.accentVoltInk,
  },
  addDayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.accentVolt,
    backgroundColor: colors.accentVoltSoft,
  },
  addDayText: {
    color: colors.accentVolt,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
  dayEditor: {
    gap: 12,
  },
  dayMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  delDayBtn: {
    width: 48,
    height: 54,
    borderRadius: radius.md,
    backgroundColor: colors.errorSoft,
    borderWidth: 1.5,
    borderColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.accentVolt,
  },
  addExText: {
    color: colors.accentVolt,
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
  },
  emptyEx: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 28,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface,
  },
  emptyExText: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  exCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 12,
    gap: 8,
  },
  exHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accentVoltSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exNumText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 11,
  },
  exName: {
    flex: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
  },
  exControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  setHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 4,
  },
  setColLbl: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  setIdxDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setIdx: {
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  loadSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.bgElevated,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 3,
    gap: 3,
    alignSelf: 'flex-start',
  },
  loadSwitchBtn: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 7,
  },
  loadSwitchBtnActive: {
    backgroundColor: colors.accentVolt,
  },
  loadSwitchText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 0.6,
  },
  loadSwitchTextActive: {
    color: colors.accentVoltInk,
  },
  setInput: {
    flex: 1,
    minHeight: 38,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.sm,
    paddingHorizontal: 9,
    color: colors.inkPrimary,
    fontFamily: fonts.monoBold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  typePill: {
    width: 62,
    minHeight: 38,
    borderRadius: radius.sm,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typePillText: {
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.5,
  },
  delSet: {
    width: 22,
    alignItems: 'center',
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  addSetText: {
    color: colors.accentVolt,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
  },
  scheduleList: {
    gap: 10,
  },
  schedCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 12,
    gap: 9,
  },
  schedHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  schedDay: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  schedStatus: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  schedChoices: {
    gap: 6,
  },
  schedPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  schedPillRest: {
    borderColor: colors.borderStrong,
  },
  schedPillActive: {
    backgroundColor: colors.accentVolt,
    borderColor: colors.accentVolt,
  },
  schedPillText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  cancelText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  saveWrap: {
    flex: 1,
  },
});
