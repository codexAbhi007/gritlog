import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Link2,
  Pause,
  Plus,
  Search,
  Timer,
  Trash2,
  Trophy,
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
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button3D } from '../../components/Button3D';
import {
  createClientId,
  displayWeightToGrams,
  TRACKING_META_MAP,
  type Exercise,
  type LoadMode,
} from '../../domain/exercise';
import type { UnitSystem } from '../../domain/profile';
import {
  formatRestLabel,
  formatTimer,
  formatVolume,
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
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing, springConfigs } from '../../theme/tokens';
import { ExercisePickerModal } from '../routines/ExercisePickerModal';

export interface ZenBlockExtra {
  notes?: string | null;
  supersetGroup?: string | null;
  restSec?: number | null;
  targetRepsHints?: (string | undefined)[];
}

export interface LiveZenSession {
  routine: Routine | null;
  day: RoutineDay | null;
  title: string;
  startedAtUtc: string;
  elapsedSec: number;
  paused: boolean;
  currentIdx: number;
  blocks: (ActiveWorkoutExerciseDraft & ZenBlockExtra)[];
}

export function createInitialZenSession(
  routine: Routine | null,
  day: RoutineDay | null,
): LiveZenSession {
  const defaultRest = routine?.restEnabled ? routine.restBetweenSetsSec : 0;
  const blocks: (ActiveWorkoutExerciseDraft & ZenBlockExtra)[] =
    day && day.exercises.length > 0
      ? day.exercises.map((item) => ({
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
        }))
      : [];

  return {
    routine,
    day,
    title: day ? day.title : 'Freestyle Workout',
    startedAtUtc: new Date().toISOString(),
    elapsedSec: 0,
    paused: false,
    currentIdx: 0,
    blocks,
  };
}

interface ZenWorkoutModalProps {
  visible: boolean;
  session: LiveZenSession;
  units: UnitSystem;
  onChangeSession: (updater: (prev: LiveZenSession) => LiveZenSession) => void;
  onPauseToApp: () => void;
  onDiscard: () => void;
  onFinished: () => void;
}

export function ZenWorkoutModal({
  visible,
  session,
  units,
  onChangeSession,
  onPauseToApp,
  onDiscard,
  onFinished,
}: ZenWorkoutModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restTotal, setRestTotal] = useState(0);
  const [saving, setSaving] = useState(false);
  const [celebration, setCelebration] = useState<{
    durationSec: number;
    completedSets: number;
    volumeGrams: number;
  } | null>(null);

  const weightUnit = units === 'imperial' ? 'LB' : 'KG';

  // Duolingo-style kinetic spring animations
  const progressAnim = useSharedValue(0);
  const cardPop = useSharedValue(1);
  const badgePop = useSharedValue(1);

  const totalSets = session.blocks.reduce((acc, b) => acc + b.sets.length, 0);
  const completedSets = session.blocks.reduce(
    (acc, b) => acc + b.sets.filter((s) => s.completed).length,
    0,
  );
  const progressRatio = totalSets > 0 ? completedSets / totalSets : 0;

  useEffect(() => {
    progressAnim.value = withSpring(progressRatio, springConfigs.punch);
  }, [progressRatio, progressAnim]);

  // Rest countdown ticker (only while Zen modal is visible & not paused)
  useEffect(() => {
    if (!visible || session.paused || restRemaining <= 0) return;
    const id = setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [visible, session.paused, restRemaining]);

  const progressBarStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(100, progressAnim.value * 100))}%`,
  }));

  const cardPopStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardPop.value }],
  }));

  const celebStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgePop.value }],
  }));

  const activeBlock = session.blocks[session.currentIdx] ?? session.blocks[0] ?? null;
  const nextBlock =
    session.currentIdx + 1 < session.blocks.length
      ? session.blocks[session.currentIdx + 1]
      : null;

  const patchSet = (
    bIdx: number,
    sIdx: number,
    patch: Partial<ActiveWorkoutExerciseDraft['sets'][number]>,
    cascade = false,
  ) => {
    onChangeSession((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) =>
        i !== bIdx
          ? b
          : {
              ...b,
              sets: b.sets.map((s, j) => {
                if (j === sIdx) return { ...s, ...patch };
                if (cascade && j > sIdx && !s.completed) return { ...s, ...patch };
                return s;
              }),
            },
      ),
    }));
  };

  const handleToggleCheck = (bIdx: number, sIdx: number, wasCompleted: boolean) => {
    const nextDone = !wasCompleted;
    void Haptics.impactAsync(
      nextDone ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light,
    );
    patchSet(bIdx, sIdx, { completed: nextDone }, false);

    if (nextDone) {
      cardPop.value = withSequence(
        withSpring(0.985, springConfigs.snap),
        withSpring(1, springConfigs.punch),
      );
      const restSec = session.blocks[bIdx]?.restSec ?? 0;
      if (restSec > 0) {
        setRestTotal(restSec);
        setRestRemaining(restSec);
      }
    }
  };

  const cycleSetType = (bIdx: number, sIdx: number, current: SetType) => {
    void Haptics.selectionAsync();
    const idx = SET_TYPES.findIndex((t) => t.value === current);
    const next = SET_TYPES[(idx + 1) % SET_TYPES.length].value;
    patchSet(bIdx, sIdx, { setType: next }, true);
  };

  const toggleLoadMode = (bIdx: number) => {
    void Haptics.selectionAsync();
    onChangeSession((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) => {
        if (i !== bIdx) return b;
        const nextMode: LoadMode = b.sets[0]?.loadMode === 'pin' ? 'weight' : 'pin';
        return { ...b, sets: b.sets.map((s) => ({ ...s, loadMode: nextMode })) };
      }),
    }));
  };

  const addSet = (bIdx: number) => {
    void Haptics.selectionAsync();
    onChangeSession((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) => {
        if (i !== bIdx) return b;
        const last = b.sets[b.sets.length - 1];
        return {
          ...b,
          sets: [
            ...b.sets,
            {
              id: createClientId('ws'),
              loadMode:
                last?.loadMode ?? (b.exercise.isPinLoaded ? b.exercise.defaultLoadMode : 'weight'),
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
    }));
  };

  const addExercise = (exercise: Exercise) => {
    const mode: LoadMode = exercise.isPinLoaded ? exercise.defaultLoadMode : 'weight';
    onChangeSession((prev) => {
      const nextBlocks = [
        ...prev.blocks,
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
              setType: 'normal' as SetType,
              completed: false,
            },
          ],
        },
      ];
      return { ...prev, blocks: nextBlocks, currentIdx: nextBlocks.length - 1 };
    });
  };

  const goStep = (dir: -1 | 1) => {
    const target = session.currentIdx + dir;
    if (target < 0 || target >= session.blocks.length) return;
    void Haptics.selectionAsync();
    onChangeSession((prev) => ({ ...prev, currentIdx: target }));
  };

  const confirmDiscard = () => {
    Alert.alert('Discard Session?', 'Your live progress will not be saved.', [
      { text: 'Keep Training', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setCelebration(null);
          setRestRemaining(0);
          onDiscard();
        },
      },
    ]);
  };

  const handleEndSession = async () => {
    if (completedSets < MIN_COMPLETED_SETS) {
      Alert.alert('No sets completed', 'Complete at least 1 set before ending your session.');
      return;
    }
    if (session.elapsedSec < MIN_WORKOUT_DURATION_SECONDS) {
      const left = MIN_WORKOUT_DURATION_SECONDS - session.elapsedSec;
      Alert.alert(
        'Too short to save',
        `Train for at least 1 minute (${left}s remaining) or pause and continue.`,
      );
      return;
    }

    setSaving(true);
    try {
      let vol = 0;
      const wUnit = units === 'imperial' ? 'lb' : 'kg';
      for (const b of session.blocks) {
        const meta = TRACKING_META_MAP[b.exercise.trackingType];
        for (const s of b.sets) {
          if (!s.completed) continue;
          if (meta.needsLoad && s.loadMode === 'weight' && s.loadValue.trim()) {
            const w = parseFloat(s.loadValue);
            const r = meta.needsReps ? parseInt(s.reps || '0', 10) : 1;
            if (!Number.isNaN(w) && w > 0 && !Number.isNaN(r) && r > 0) {
              vol += displayWeightToGrams(w, wUnit) * r;
            }
          }
        }
      }

      await saveCompletedWorkout({
        routineId: session.routine?.id ?? null,
        routineDayId: session.day?.id ?? null,
        title: session.title,
        startedAtUtc: session.startedAtUtc,
        durationSeconds: session.elapsedSec,
        unitSystem: units,
        exercises: session.blocks,
      });

      setRestRemaining(0);
      badgePop.value = withSequence(
        withSpring(0.6, springConfigs.snap),
        withSpring(1.08, springConfigs.punch),
        withSpring(1, springConfigs.glide),
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCelebration({
        durationSec: session.elapsedSec,
        completedSets,
        volumeGrams: vol,
      });
    } finally {
      setSaving(false);
    }
  };

  const bIdx = session.currentIdx;
  const meta = activeBlock ? TRACKING_META_MAP[activeBlock.exercise.trackingType] : null;
  const curMode = activeBlock?.sets[0]?.loadMode ?? 'weight';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onPauseToApp}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        {celebration ? (
          /* Duolingo-style Session Complete Celebration */
          <Animated.View entering={FadeIn.duration(240)} style={styles.celebRoot}>
            <Animated.View style={[styles.celebCircle, celebStyle]}>
              <Trophy size={44} color={palette.accentInk} strokeWidth={2.2} />
            </Animated.View>
            <View style={{ alignItems: 'center', gap: 6 }}>
              <Text style={styles.celebTitle}>Session Complete</Text>
              <Text style={styles.celebSub}>{session.title}</Text>
            </View>

            <View style={styles.celebStatsRow}>
              <View style={styles.celebStat}>
                <Text style={styles.celebStatVal}>{formatTimer(celebration.durationSec)}</Text>
                <Text style={styles.celebStatLbl}>TIME</Text>
              </View>
              <View style={styles.celebStat}>
                <Text style={styles.celebStatVal}>{celebration.completedSets}</Text>
                <Text style={styles.celebStatLbl}>SETS</Text>
              </View>
              <View style={styles.celebStat}>
                <Text style={styles.celebStatVal}>
                  {formatVolume(celebration.volumeGrams, units)}
                </Text>
                <Text style={styles.celebStatLbl}>VOLUME</Text>
              </View>
            </View>

            <View style={{ width: '100%', paddingTop: 12 }}>
              <Button3D
                label="Done"
                onPress={() => {
                  setCelebration(null);
                  onFinished();
                }}
              />
            </View>
          </Animated.View>
        ) : (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {/* Zen Top Discipline Bar */}
            <View style={styles.topBar}>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  onPauseToApp();
                }}
                style={styles.pauseBtn}
                accessibilityLabel="Pause session and unlock app"
              >
                <Pause size={15} color={palette.inkPrimary} strokeWidth={2.4} />
                <Text style={styles.pauseText}>Pause</Text>
              </Pressable>

              <View style={styles.timerCenter}>
                <Text style={styles.timerVal}>{formatTimer(session.elapsedSec)}</Text>
                <Text style={styles.timerSub}>ZEN MODE</Text>
              </View>

              <Pressable
                onPress={() => void handleEndSession()}
                disabled={saving}
                style={styles.endBtn}
                accessibilityLabel="End session"
              >
                <Text style={styles.endText}>{saving ? '...' : 'End'}</Text>
              </Pressable>
            </View>

            {/* Duolingo-style Animated Progress Rail */}
            <View style={styles.progressWrap}>
              <View style={styles.progressTrack}>
                <Animated.View style={[styles.progressFill, progressBarStyle]} />
              </View>
              <Text style={styles.progressMeta}>
                {completedSets}/{totalSets} sets
              </Text>
            </View>

            {/* Integrated Auto Rest Countdown Bar */}
            {restRemaining > 0 && (
              <View style={styles.restBar}>
                <Timer size={15} color={palette.accent} strokeWidth={2.3} />
                <Text style={styles.restVal}>
                  Rest {formatTimer(restRemaining)}
                </Text>
                <View style={styles.restActions}>
                  <Pressable
                    onPress={() => setRestRemaining((r) => Math.max(0, r - 15))}
                    style={styles.restBtn}
                  >
                    <Text style={styles.restBtnText}>−15s</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setRestRemaining((r) => r + 15)}
                    style={styles.restBtn}
                  >
                    <Text style={styles.restBtnText}>+15s</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setRestRemaining(0)}
                    style={[styles.restBtn, { borderColor: palette.accent }]}
                  >
                    <Text style={[styles.restBtnText, { color: palette.accent }]}>Skip</Text>
                  </Pressable>
                </View>
                <View style={styles.restMiniTrack}>
                  <View
                    style={[
                      styles.restMiniFill,
                      {
                        width: `${Math.max(
                          0,
                          Math.min(100, (restRemaining / Math.max(1, restTotal)) * 100),
                        )}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            )}

            {/* Spotlight: Current Exercise Only */}
            <ScrollView
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {!activeBlock || !meta ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No exercises yet</Text>
                  <Text style={styles.emptySub}>
                    Add your first movement to begin your focused session.
                  </Text>
                  <View style={{ width: '100%', paddingTop: 6 }}>
                    <Button3D
                      label="Add Exercise"
                      onPress={() => setPickerOpen(true)}
                      leftIcon={<Search size={16} color={palette.accentInk} strokeWidth={2.5} />}
                    />
                  </View>
                </View>
              ) : (
                <Animated.View style={[styles.focusCard, cardPopStyle]}>
                  <View style={styles.focusMetaRow}>
                    <Text style={styles.focusCount}>
                      EXERCISE {session.currentIdx + 1} OF {session.blocks.length}
                    </Text>
                    <View style={styles.focusRightMeta}>
                      {activeBlock.supersetGroup ? (
                        <View style={styles.miniTag}>
                          <Link2 size={10} color={palette.accent} strokeWidth={2.4} />
                          <Text style={styles.miniTagText}>SUPERSET</Text>
                        </View>
                      ) : null}
                      {activeBlock.restSec && activeBlock.restSec > 0 ? (
                        <Text style={styles.restHint}>Rest {formatRestLabel(activeBlock.restSec)}</Text>
                      ) : null}
                    </View>
                  </View>

                  <Text style={styles.exName}>{activeBlock.exercise.name}</Text>

                  {activeBlock.notes ? (
                    <Text style={styles.exNote}>{activeBlock.notes}</Text>
                  ) : null}

                  {/* Column Headers */}
                  <View style={styles.colHead}>
                    <Text style={[styles.colLbl, { width: 32, textAlign: 'center' }]}>SET</Text>
                    {meta.needsLoad &&
                      (activeBlock.exercise.isPinLoaded ? (
                        <Pressable
                          onPress={() => toggleLoadMode(bIdx)}
                          style={styles.colToggle}
                        >
                          <Text style={styles.colToggleText}>
                            {curMode === 'pin' ? 'PIN' : weightUnit}
                          </Text>
                          <ChevronDown size={11} color={palette.accent} strokeWidth={2.5} />
                        </Pressable>
                      ) : (
                        <Text style={[styles.colLbl, { flex: 1, textAlign: 'center' }]}>
                          {weightUnit}
                        </Text>
                      ))}
                    {meta.needsReps && (
                      <Text style={[styles.colLbl, { flex: 1, textAlign: 'center' }]}>REPS</Text>
                    )}
                    {meta.needsTime && (
                      <Text style={[styles.colLbl, { flex: 1, textAlign: 'center' }]}>SEC</Text>
                    )}
                    <Text style={[styles.colLbl, { width: 46, textAlign: 'center' }]}>DONE</Text>
                  </View>

                  {/* Set Rows */}
                  {activeBlock.sets.map((s, sIdx) => {
                    const tStyle = getSetTypeStyle(s.setType, palette.accent, palette.accentSoft);
                    return (
                      <View
                        key={s.id}
                        style={[styles.setRow, s.completed && styles.setRowDone]}
                      >
                        <Pressable
                          onPress={() => cycleSetType(bIdx, sIdx, s.setType)}
                          style={[
                            styles.setBadge,
                            { backgroundColor: tStyle.bg, borderColor: tStyle.border },
                          ]}
                        >
                          <Text style={[styles.setBadgeText, { color: tStyle.text }]}>
                            {s.setType === 'warmup'
                              ? 'W'
                              : s.setType === 'failure'
                                ? 'F'
                                : s.setType === 'drop'
                                  ? 'D'
                                  : sIdx + 1}
                          </Text>
                        </Pressable>

                        {meta.needsLoad && (
                          <TextInput
                            value={s.loadValue}
                            onChangeText={(v) =>
                              patchSet(bIdx, sIdx, { loadValue: v.replace(/[^0-9.]/g, '') }, true)
                            }
                            placeholder={curMode === 'pin' ? 'Pin' : '0'}
                            placeholderTextColor={palette.inkMuted}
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
                            placeholder={activeBlock.targetRepsHints?.[sIdx] ?? '10'}
                            placeholderTextColor={palette.inkMuted}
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
                            placeholderTextColor={palette.inkMuted}
                            keyboardType="number-pad"
                            style={[styles.input, s.completed && styles.inputDone]}
                          />
                        )}

                        <Pressable
                          onPress={() => handleToggleCheck(bIdx, sIdx, s.completed)}
                          style={[styles.checkBtn, s.completed && styles.checkBtnDone]}
                          accessibilityLabel={`Mark set ${sIdx + 1} complete`}
                        >
                          <Check
                            size={18}
                            strokeWidth={2.8}
                            color={s.completed ? palette.accentInk : palette.inkMuted}
                          />
                        </Pressable>
                      </View>
                    );
                  })}

                  <Pressable onPress={() => addSet(bIdx)} style={styles.addSetBtn}>
                    <Plus size={14} color={palette.accent} strokeWidth={2.4} />
                    <Text style={styles.addSetText}>Add Set</Text>
                  </Pressable>
                </Animated.View>
              )}

              {/* Subtle Secondary Controls */}
              <View style={styles.utilityRow}>
                <Pressable onPress={() => setPickerOpen(true)} style={styles.utilPill}>
                  <Plus size={13} color={palette.inkPrimary} strokeWidth={2.3} />
                  <Text style={styles.utilPillText}>Add Exercise</Text>
                </Pressable>
                <Pressable onPress={confirmDiscard} style={styles.utilPill}>
                  <Trash2 size={13} color={palette.error} strokeWidth={2.2} />
                  <Text style={[styles.utilPillText, { color: palette.error }]}>Discard</Text>
                </Pressable>
              </View>
            </ScrollView>

            {/* Bottom Next Exercise Preview + Navigation */}
            {session.blocks.length > 0 && (
              <View style={styles.bottomDock}>
                <View style={styles.nextStrip}>
                  <Text style={styles.nextLabel}>
                    {nextBlock ? 'UP NEXT' : 'FINAL EXERCISE'}
                  </Text>
                  <Text style={styles.nextName} numberOfLines={1}>
                    {nextBlock
                      ? `${nextBlock.exercise.name} · ${nextBlock.sets.length} sets`
                      : 'Finish your sets and tap End'}
                  </Text>
                </View>

                <View style={styles.navRow}>
                  <Pressable
                    disabled={session.currentIdx === 0}
                    onPress={() => goStep(-1)}
                    style={[styles.navBtn, session.currentIdx === 0 && styles.navDisabled]}
                  >
                    <ArrowLeft size={16} color={palette.inkPrimary} strokeWidth={2.3} />
                    <Text style={styles.navText}>Prev</Text>
                  </Pressable>

                  <Pressable
                    disabled={!nextBlock}
                    onPress={() => goStep(1)}
                    style={[styles.navBtnNext, !nextBlock && styles.navDisabled]}
                  >
                    <Text style={styles.navTextNext}>Next Exercise</Text>
                    <ArrowRight size={16} color={palette.accentInk} strokeWidth={2.4} />
                  </Pressable>
                </View>
              </View>
            )}
          </KeyboardAvoidingView>
        )}

        <ExercisePickerModal
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={addExercise}
        />
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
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
      paddingVertical: 12,
      gap: 10,
    },
    pauseBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    pauseText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    timerCenter: {
      alignItems: 'center',
      gap: 1,
    },
    timerVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 20,
      fontVariant: ['tabular-nums'],
    },
    timerSub: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 1.1,
    },
    endBtn: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    endText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 13.5,
    },
    progressWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: spacing.lg,
      paddingBottom: 12,
    },
    progressTrack: {
      flex: 1,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    progressFill: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    progressMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
      fontVariant: ['tabular-nums'],
    },
    restBar: {
      marginHorizontal: spacing.lg,
      marginBottom: 10,
      padding: 11,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
    },
    restVal: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 13,
      fontVariant: ['tabular-nums'],
    },
    restActions: {
      flexDirection: 'row',
      gap: 6,
    },
    restBtn: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 7,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    restBtnText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    restMiniTrack: {
      width: '100%',
      height: 3,
      borderRadius: 2,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    restMiniFill: {
      height: 3,
      backgroundColor: colors.accent,
    },
    scroll: {
      paddingHorizontal: spacing.lg,
      paddingTop: 6,
      paddingBottom: 24,
      gap: 14,
    },
    emptyCard: {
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
      fontSize: 20,
    },
    emptySub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
      textAlign: 'center',
    },
    focusCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 18,
      gap: 12,
    },
    focusMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    focusCount: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      letterSpacing: 0.8,
    },
    focusRightMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    miniTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    miniTagText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10,
    },
    restHint: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    exName: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 24,
      letterSpacing: -0.4,
    },
    exNote: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
      lineHeight: 18,
    },
    colHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 4,
    },
    colLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.6,
    },
    colToggle: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    colToggleText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10,
    },
    setRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    setRowDone: {
      opacity: 0.85,
    },
    setBadge: {
      width: 32,
      height: 44,
      borderRadius: radius.sm,
      borderWidth: 1.3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    setBadgeText: {
      fontFamily: fonts.monoBold,
      fontSize: 13,
    },
    input: {
      flex: 1,
      minHeight: 44,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 10,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 15,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    inputDone: {
      borderColor: colors.borderStrong,
      color: colors.inkSecondary,
    },
    checkBtn: {
      width: 46,
      height: 44,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkBtnDone: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    addSetBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 10,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      marginTop: 2,
    },
    addSetText: {
      color: colors.accent,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    utilityRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 10,
    },
    utilPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    utilPillText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    bottomDock: {
      paddingHorizontal: spacing.lg,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      backgroundColor: colors.bgCanvas,
      gap: 10,
    },
    nextStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    nextLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.8,
    },
    nextName: {
      flex: 1,
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
    },
    navRow: {
      flexDirection: 'row',
      gap: 10,
    },
    navBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 46,
      paddingHorizontal: 18,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    navBtnNext: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 46,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
    },
    navDisabled: {
      opacity: 0.4,
    },
    navText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
    navTextNext: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 14,
    },
    celebRoot: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      gap: 24,
    },
    celebCircle: {
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    celebTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 28,
      letterSpacing: -0.5,
    },
    celebSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 15,
    },
    celebStatsRow: {
      flexDirection: 'row',
      width: '100%',
      gap: 10,
    },
    celebStat: {
      flex: 1,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingVertical: 14,
      alignItems: 'center',
      gap: 3,
    },
    celebStatVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18,
      fontVariant: ['tabular-nums'],
    },
    celebStatLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.8,
    },
  });
