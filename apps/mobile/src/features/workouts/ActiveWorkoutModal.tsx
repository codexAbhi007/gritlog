import * as Haptics from 'expo-haptics';
import {
  Check,
  ChevronDown,
  Clock,
  Link2,
  Plus,
  Search,
  Timer,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button3D } from '../../components/Button3D';
import { createClientId, TRACKING_META_MAP, type Exercise, type LoadMode } from '../../domain/exercise';
import type { UnitSystem } from '../../domain/profile';
import {
  formatRestLabel,
  formatTimer,
  getSetTypeStyle,
  SET_TYPES,
  type ActiveWorkoutExerciseDraft,
  type Routine,
  type RoutineDay,
  type SetType,
} from '../../domain/routine';
import {
  MIN_COMPLETED_SETS,
  MIN_WORKOUT_DURATION_SECONDS,
  saveCompletedWorkout,
} from '../../storage/routineRepository';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { ExercisePickerModal } from '../routines/ExercisePickerModal';

interface ActiveWorkoutModalProps {
  visible: boolean;
  routine: Routine | null;
  day: RoutineDay | null;
  units: UnitSystem;
  onClose: () => void;
  onFinished: () => void;
}

interface WorkoutBlockExtra {
  notes?: string | null;
  supersetGroup?: string | null;
  restSec?: number | null;
  targetRepsHints?: (string | undefined)[];
}

export function ActiveWorkoutModal({
  visible,
  routine,
  day,
  units,
  onClose,
  onFinished,
}: ActiveWorkoutModalProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [title, setTitle] = useState('Workout Session');
  const [startedAtUtc, setStartedAtUtc] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [blocks, setBlocks] = useState<(ActiveWorkoutExerciseDraft & WorkoutBlockExtra)[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const weightUnit = units === 'imperial' ? 'LB' : 'KG';

  useEffect(() => {
    if (!visible) return;
    const nowIso = new Date().toISOString();
    setStartedAtUtc(nowIso);
    setElapsedSec(0);
    setTitle(day ? `${day.title}` : 'Freestyle Workout');

    if (day && day.exercises.length > 0) {
      const defaultRest = routine?.restEnabled ? routine.restBetweenSetsSec : 0;
      setBlocks(
        day.exercises.map((item) => ({
          id: createClientId('wb'),
          exercise: item.exercise,
          notes: item.notes,
          supersetGroup: item.supersetGroup,
          restSec: item.customRestSec !== null ? item.customRestSec : defaultRest,
          targetRepsHints: item.sets.map((s) =>
            s.targetRepsMax ? `${s.targetReps || '8'}-${s.targetRepsMax}` : undefined,
          ),
          sets:
            item.sets.length > 0
              ? item.sets.map((s) => ({
                  id: createClientId('ws'),
                  loadMode: item.exercise.isPinLoaded ? s.targetLoadMode : 'weight',
                  loadValue: s.targetLoad,
                  reps: s.targetReps,
                  durationSec: s.targetTimeSec,
                  distanceM: s.targetDistanceM,
                  setType: s.setType,
                  completed: false,
                }))
              : [
                  {
                    id: createClientId('ws'),
                    loadMode: item.exercise.isPinLoaded ? item.exercise.defaultLoadMode : 'weight',
                    loadValue: '',
                    reps: '10',
                    durationSec: '60',
                    distanceM: '500',
                    setType: 'normal',
                    completed: false,
                  },
                ],
        })),
      );
    } else {
      setBlocks([]);
    }
  }, [visible, day, routine]);

  useEffect(() => {
    if (!visible) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [visible]);

  const completedCount = blocks.reduce(
    (acc, b) => acc + b.sets.filter((s) => s.completed).length,
    0,
  );
  const totalCount = blocks.reduce((acc, b) => acc + b.sets.length, 0);

  const addExercise = (exercise: Exercise) => {
    const mode: LoadMode = exercise.isPinLoaded ? exercise.defaultLoadMode : 'weight';
    setBlocks((prev) => [
      ...prev,
      {
        id: createClientId('wb'),
        exercise,
        sets: [
          {
            id: createClientId('ws'),
            loadMode: mode,
            loadValue: '',
            reps: '10',
            durationSec: '60',
            distanceM: '500',
            setType: 'normal',
            completed: false,
          },
        ],
      },
    ]);
  };

  const patchSet = (
    bIdx: number,
    sIdx: number,
    patch: Partial<ActiveWorkoutExerciseDraft['sets'][number]>,
    cascade = false,
  ) => {
    setBlocks((prev) =>
      prev.map((b, i) =>
        i !== bIdx
          ? b
          : {
              ...b,
              sets: b.sets.map((s, j) => {
                if (j === sIdx) return { ...s, ...patch };
                // Cascade forward only to uncompleted consecutive sets below so checked sets stay locked
                if (cascade && j > sIdx && !s.completed) return { ...s, ...patch };
                return s;
              }),
            },
      ),
    );
  };

  const cycleSetType = (bIdx: number, sIdx: number, current: SetType) => {
    void Haptics.selectionAsync();
    const idx = SET_TYPES.findIndex((t) => t.value === current);
    const next = SET_TYPES[(idx + 1) % SET_TYPES.length].value;
    patchSet(bIdx, sIdx, { setType: next }, true);
  };

  const toggleBlockLoadMode = (bIdx: number) => {
    void Haptics.selectionAsync();
    setBlocks((prev) =>
      prev.map((b, i) => {
        if (i !== bIdx) return b;
        const nextMode: LoadMode = b.sets[0]?.loadMode === 'pin' ? 'weight' : 'pin';
        return {
          ...b,
          sets: b.sets.map((s) => ({ ...s, loadMode: nextMode })),
        };
      }),
    );
  };

  const addSet = (bIdx: number) => {
    void Haptics.selectionAsync();
    setBlocks((prev) =>
      prev.map((b, i) => {
        if (i !== bIdx) return b;
        const last = b.sets[b.sets.length - 1];
        return {
          ...b,
          sets: [
            ...b.sets,
            {
              id: createClientId('ws'),
              loadMode: last?.loadMode ?? (b.exercise.isPinLoaded ? b.exercise.defaultLoadMode : 'weight'),
              loadValue: last?.loadValue ?? '',
              reps: last?.reps ?? '10',
              durationSec: last?.durationSec ?? '60',
              distanceM: last?.distanceM ?? '500',
              setType: 'normal' as SetType,
              completed: false,
            },
          ],
        };
      }),
    );
  };

  const removeSet = (bIdx: number, sIdx: number) => {
    setBlocks((prev) =>
      prev.map((b, i) =>
        i !== bIdx || b.sets.length <= 1
          ? b
          : { ...b, sets: b.sets.filter((_, j) => j !== sIdx) },
      ),
    );
  };

  const confirmDiscard = () => {
    Alert.alert('Discard Workout?', 'Your current session will not be saved.', [
      { text: 'Keep Training', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };

  const handleFinish = async () => {
    if (completedCount < MIN_COMPLETED_SETS) {
      Alert.alert('No sets completed', 'Complete at least 1 exercise set before finishing.');
      return;
    }
    if (elapsedSec < MIN_WORKOUT_DURATION_SECONDS) {
      const remaining = MIN_WORKOUT_DURATION_SECONDS - elapsedSec;
      Alert.alert(
        'Session too short',
        `A workout counts once you train for at least 1 minute (${remaining}s left).`,
      );
      return;
    }
    setSaving(true);
    try {
      await saveCompletedWorkout({
        routineId: routine?.id ?? null,
        routineDayId: day?.id ?? null,
        title,
        startedAtUtc: startedAtUtc || new Date().toISOString(),
        durationSeconds: elapsedSec,
        unitSystem: units,
        exercises: blocks,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onFinished();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={confirmDiscard}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Top Bar */}
          <View style={styles.topBar}>
            <Pressable onPress={confirmDiscard} style={styles.closeBtn} accessibilityLabel="Discard">
              <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
            </Pressable>

            <View style={styles.titleCenter}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                style={styles.titleInput}
                placeholder="Workout Title"
                placeholderTextColor={colors.inkMuted}
              />
              <View style={styles.timerRow}>
                <Clock size={12} color={colors.accentVolt} strokeWidth={2.5} />
                <Text style={styles.timerText}>{formatTimer(elapsedSec)}</Text>
                <Text style={styles.countText}>
                  · {completedCount}/{totalCount} sets
                </Text>
              </View>
            </View>

            <View style={{ width: 38 }} />
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {blocks.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>Empty session</Text>
                <Text style={styles.emptySub}>Add exercises below to start logging.</Text>
              </View>
            ) : (
              blocks.map((block, bIdx) => {
                const meta = TRACKING_META_MAP[block.exercise.trackingType];
                const curMode = block.sets[0]?.loadMode ?? 'weight';
                const isSuperset = Boolean(block.supersetGroup);
                const hasRest = Boolean(block.restSec && block.restSec > 0);
                return (
                  <View key={block.id} style={[styles.card, isSuperset && styles.cardSuperset]}>
                    <View style={styles.cardHead}>
                      <View style={styles.exTitleWrap}>
                        <Text style={styles.exName} numberOfLines={1}>
                          {block.exercise.name}
                        </Text>
                        {(isSuperset || hasRest) && (
                          <View style={styles.metaPillRow}>
                            {isSuperset && (
                              <View style={styles.metaChip}>
                                <Link2 size={10} color={colors.accentVolt} strokeWidth={2.5} />
                                <Text style={styles.metaChipText}>SUPERSET</Text>
                              </View>
                            )}
                            {hasRest && (
                              <View style={styles.metaChip}>
                                <Timer size={10} color={colors.inkSecondary} strokeWidth={2.5} />
                                <Text style={[styles.metaChipText, { color: colors.inkSecondary }]}>
                                  Rest {formatRestLabel(block.restSec)}
                                </Text>
                              </View>
                            )}
                          </View>
                        )}
                      </View>
                      <Pressable
                        onPress={() => setBlocks((p) => p.filter((_, i) => i !== bIdx))}
                        hitSlop={6}
                      >
                        <Trash2 size={15} color={colors.inkMuted} />
                      </Pressable>
                    </View>

                    {block.notes ? (
                      <Text style={styles.exNote} numberOfLines={2}>
                        {block.notes}
                      </Text>
                    ) : null}

                    <View style={styles.colHead}>
                      <Text style={[styles.colLbl, { width: 24 }]}>#</Text>
                      {meta.needsLoad &&
                        (block.exercise.isPinLoaded ? (
                          <Pressable
                            onPress={() => toggleBlockLoadMode(bIdx)}
                            style={styles.colToggle}
                          >
                            <Text style={styles.colToggleText}>
                              {curMode === 'pin' ? 'PIN' : weightUnit}
                            </Text>
                            <ChevronDown size={11} color={colors.accentVolt} strokeWidth={2.6} />
                          </Pressable>
                        ) : (
                          <Text style={[styles.colLbl, { flex: 1, textAlign: 'center' }]}>
                            {weightUnit}
                          </Text>
                        ))}
                      {meta.needsReps && (
                        <Text style={[styles.colLbl, { flex: 1 }]}>REPS</Text>
                      )}
                      {meta.needsTime && (
                        <Text style={[styles.colLbl, { flex: 1 }]}>SEC</Text>
                      )}
                      {meta.needsDistance && (
                        <Text style={[styles.colLbl, { flex: 1 }]}>M</Text>
                      )}
                      <Text style={[styles.colLbl, { width: 42, textAlign: 'center' }]}>✓</Text>
                    </View>

                    {block.sets.map((s, sIdx) => {
                      const tStyle = getSetTypeStyle(
                        s.setType,
                        colors.accentVolt,
                        colors.accentVoltSoft,
                      );
                      return (
                      <View
                        key={s.id}
                        style={[styles.setRow, s.completed && styles.setRowDone]}
                      >
                        <Pressable
                          onPress={() => cycleSetType(bIdx, sIdx, s.setType)}
                          onLongPress={() => removeSet(bIdx, sIdx)}
                          style={[
                            styles.setIdxWrap,
                            { backgroundColor: tStyle.bg, borderColor: tStyle.border },
                          ]}
                          accessibilityLabel={`Set ${sIdx + 1} ${tStyle.label}. Tap to cycle type.`}
                        >
                          <Text style={[styles.setIdx, { color: tStyle.text }]}>{sIdx + 1}</Text>
                        </Pressable>
                        {meta.needsLoad && (
                          <TextInput
                            value={s.loadValue}
                            onChangeText={(v) =>
                              patchSet(bIdx, sIdx, { loadValue: v.replace(/[^0-9.]/g, '') }, true)
                            }
                            placeholder={curMode === 'pin' ? 'Pin' : '0'}
                            placeholderTextColor={colors.inkMuted}
                            keyboardType="decimal-pad"
                            style={[styles.input, s.completed && styles.inputDone]}
                          />
                        )}
                        {meta.needsReps && (
                          <TextInput
                            value={s.reps}
                            onChangeText={(v) =>
                              patchSet(bIdx, sIdx, { reps: v.replace(/[^0-9]/g, '') }, true)
                            }
                            placeholder={block.targetRepsHints?.[sIdx] ?? '10'}
                            placeholderTextColor={colors.inkMuted}
                            keyboardType="number-pad"
                            style={[styles.input, s.completed && styles.inputDone]}
                          />
                        )}
                        {meta.needsTime && (
                          <TextInput
                            value={s.durationSec}
                            onChangeText={(v) =>
                              patchSet(bIdx, sIdx, { durationSec: v.replace(/[^0-9]/g, '') }, true)
                            }
                            placeholder="60"
                            placeholderTextColor={colors.inkMuted}
                            keyboardType="number-pad"
                            style={[styles.input, s.completed && styles.inputDone]}
                          />
                        )}
                        {meta.needsDistance && (
                          <TextInput
                            value={s.distanceM}
                            onChangeText={(v) =>
                              patchSet(bIdx, sIdx, { distanceM: v.replace(/[^0-9.]/g, '') }, true)
                            }
                            placeholder="500"
                            placeholderTextColor={colors.inkMuted}
                            keyboardType="decimal-pad"
                            style={[styles.input, s.completed && styles.inputDone]}
                          />
                        )}
                        <Pressable
                          onPress={() => {
                            void Haptics.impactAsync(
                              s.completed
                                ? Haptics.ImpactFeedbackStyle.Light
                                : Haptics.ImpactFeedbackStyle.Medium,
                            );
                            patchSet(bIdx, sIdx, { completed: !s.completed }, false);
                          }}
                          style={[styles.checkBtn, s.completed && styles.checkBtnDone]}
                        >
                          <Check
                            size={16}
                            strokeWidth={3.2}
                            color={s.completed ? colors.accentVoltInk : colors.inkMuted}
                          />
                        </Pressable>
                      </View>
                      );
                    })}

                    <Pressable onPress={() => addSet(bIdx)} style={styles.addSetBtn}>
                      <Plus size={13} color={colors.accentVolt} strokeWidth={2.6} />
                      <Text style={styles.addSetText}>Add Set</Text>
                    </Pressable>
                  </View>
                );
              })
            )}

            <Pressable onPress={() => setPickerOpen(true)} style={styles.addExBtn}>
              <Search size={16} color={colors.accentVolt} strokeWidth={2.5} />
              <Text style={styles.addExText}>Add Exercise</Text>
            </Pressable>
          </ScrollView>

          <View style={styles.footer}>
            <Button3D
              label="Finish Workout"
              onPress={() => void handleFinish()}
              loading={saving}
              leftIcon={<Check size={18} strokeWidth={3} color={colors.accentVoltInk} />}
            />
          </View>
        </KeyboardAvoidingView>

        <ExercisePickerModal
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={addExercise}
        />
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: 10,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  titleInput: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 18,
    textAlign: 'center',
    paddingVertical: 0,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  timerText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  countText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  scroll: {
    padding: spacing.lg,
    gap: 14,
    paddingBottom: 32,
  },
  emptyBox: {
    paddingVertical: 36,
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.bgSurface,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  emptyTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 19,
  },
  emptySub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
  },
  card: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 14,
    gap: 9,
  },
  cardSuperset: {
    borderLeftWidth: 4,
    borderLeftColor: colors.accentVolt,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exTitleWrap: {
    flex: 1,
    gap: 3,
  },
  exName: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 16,
  },
  metaPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaChipText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.4,
  },
  exNote: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  modeChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(247, 185, 85, 0.14)',
    borderWidth: 1,
    borderColor: colors.macroCarbs,
  },
  modeChipText: {
    color: colors.macroCarbs,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  colHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  colLbl: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.7,
  },
  colToggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  colToggleText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: radius.sm,
    paddingVertical: 2,
  },
  setRowDone: {
    opacity: 0.92,
  },
  setIdxWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setIdx: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  input: {
    flex: 1,
    minHeight: 40,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    color: colors.inkPrimary,
    fontFamily: fonts.monoBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  inputDone: {
    borderColor: colors.accentVolt,
    backgroundColor: colors.accentVoltSoft,
  },
  checkBtn: {
    width: 42,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnDone: {
    backgroundColor: colors.accentVolt,
    borderColor: colors.accentVolt,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  addSetText: {
    color: colors.accentVolt,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
  addExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.accentVolt,
    backgroundColor: colors.bgSurface,
  },
  addExText: {
    color: colors.accentVolt,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
});
