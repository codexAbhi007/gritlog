import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Link2,
  List,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Search,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { gritAlert } from '../../components/GritDialog';
import Animated, {
  Easing,
  FadeIn,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { Button3D } from '../../components/Button3D';
import {
  createClientId,
  displayWeightToGrams,
  gramsToDisplayWeight,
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
  type ActiveWorkoutExerciseDraft,
  type Routine,
  type RoutineDay,
  type SetType,
} from '../../domain/routine';
import {
  computeE1rmGrams,
  getPreviousExerciseStats,
  MIN_COMPLETED_SETS,
  MIN_WORKOUT_DURATION_SECONDS,
  saveCompletedWorkout,
  type PreviousExerciseStats,
} from '../../storage/routineRepository';
import {
  DEFAULT_WORKOUT_SETTINGS,
  loadWorkoutSettings,
  type WorkoutSettings,
} from '../../storage/workoutSettingsStore';
import { computeLiveElapsedSec } from '../../storage/liveSessionStore';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing, springConfigs } from '../../theme/tokens';
import { ExerciseDetailModal } from '../exercises/ExerciseDetailModal';
import { ExercisePickerModal } from '../routines/ExercisePickerModal';
import { ExerciseOptionsSheet, SetTypeSheet } from '../routines/RoutineSheets';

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
  accumulatedSec?: number;
  resumedAtMs?: number | null;
  restEndAtMs?: number | null;
  restTotalSec?: number;
  restPausedLeftSec?: number | null;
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
    accumulatedSec: 0,
    resumedAtMs: Date.now(),
    restEndAtMs: null,
    restTotalSec: 0,
    paused: false,
    currentIdx: 0,
    blocks,
  };
}

function isBlockComplete(block: ActiveWorkoutExerciseDraft | undefined): boolean {
  if (!block || block.sets.length === 0) return false;
  return block.sets.every((s) => s.completed);
}

function cleanOrphanSupersets(
  list: (ActiveWorkoutExerciseDraft & ZenBlockExtra)[],
): (ActiveWorkoutExerciseDraft & ZenBlockExtra)[] {
  const counts = new Map<string, number>();
  for (const b of list) {
    if (b.supersetGroup) {
      counts.set(b.supersetGroup, (counts.get(b.supersetGroup) ?? 0) + 1);
    }
  }
  return list.map((b) =>
    b.supersetGroup && (counts.get(b.supersetGroup) ?? 0) < 2
      ? { ...b, supersetGroup: null }
      : b,
  );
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
  const [replacingIdx, setReplacingIdx] = useState<number | null>(null);
  const [listSheetOpen, setListSheetOpen] = useState(false);
  const [setTypeTarget, setSetTypeTarget] = useState<{ bIdx: number; sIdx: number } | null>(null);
  const [exOptionsIdx, setExOptionsIdx] = useState<number | null>(null);
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);

  const [restRemaining, setRestRemaining] = useState(0);
  const [restTotal, setRestTotal] = useState(0);
  const [restTransitionTargetIdx, setRestTransitionTargetIdx] = useState<number | null>(null);
  const [clockNowMs, setClockNowMs] = useState(() => Date.now());
  const restCompletedForEndRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [saving, setSaving] = useState(false);
  const [workoutSettings, setWorkoutSettings] = useState<WorkoutSettings>(DEFAULT_WORKOUT_SETTINGS);
  const [prevStats, setPrevStats] = useState<Record<string, PreviousExerciseStats>>({});
  const [prBanner, setPrBanner] = useState<string | null>(null);
  const [prSetIds, setPrSetIds] = useState<Record<string, boolean>>({});
  const [liveBestMap, setLiveBestMap] = useState<
    Record<string, { weightGrams: number; e1rmGrams: number; pinNumber: number }>
  >({});
  const [celebration, setCelebration] = useState<{
    durationSec: number;
    completedSets: number;
    volumeGrams: number;
    prCount: number;
  } | null>(null);

  const weightUnit = units === 'imperial' ? 'LB' : 'KG';
  const weightUnitLower = units === 'imperial' ? 'lb' : 'kg';

  // Reload workout runtime preferences every time the live session opens
  useEffect(() => {
    if (!visible) return;
    let active = true;
    void loadWorkoutSettings().then((s) => {
      if (active) setWorkoutSettings(s);
    });
    return () => {
      active = false;
    };
  }, [visible]);

  // Honor Keep Screen Awake preference while session is active and not paused
  useEffect(() => {
    const tag = 'gritlog-live-workout';
    const shouldKeepAwake = visible && !session.paused && !celebration && workoutSettings.keepAwake;
    if (shouldKeepAwake) {
      void activateKeepAwakeAsync(tag).catch(() => {});
    } else {
      void deactivateKeepAwake(tag).catch(() => {});
    }
    return () => {
      void deactivateKeepAwake(tag).catch(() => {});
    };
  }, [visible, session.paused, celebration, workoutSettings.keepAwake]);

  // Load previous-session hints & all-time PR baselines for exercises in this workout
  const exerciseIdKey = session.blocks.map((b) => b.exercise.id).join('|');
  useEffect(() => {
    if (!visible || session.blocks.length === 0) return;
    let active = true;
    const ids = session.blocks.map((b) => b.exercise.id);
    void getPreviousExerciseStats(ids).then((stats) => {
      if (active) setPrevStats(stats);
    });
    return () => {
      active = false;
    };
  }, [visible, exerciseIdKey]);

  // Auto-dismiss PR toast after 3.2s
  useEffect(() => {
    if (!prBanner) return;
    const t = setTimeout(() => setPrBanner(null), 3200);
    return () => clearTimeout(t);
  }, [prBanner]);

  const progressAnim = useSharedValue(0);
  const cardPop = useSharedValue(1);
  const badgePop = useSharedValue(1);
  const { height: screenHeight } = useWindowDimensions();
  const sheetY = useSharedValue(screenHeight);
  const backdropOpacity = useSharedValue(0);
  const isClosingRef = useRef(false);
  const initialExerciseIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      initialExerciseIdRef.current = session.blocks[session.currentIdx]?.id ?? null;
      sheetY.value = screenHeight;
      backdropOpacity.value = 0;
      sheetY.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
      backdropOpacity.value = withTiming(1, { duration: 200 });
    }
  }, [visible, screenHeight, sheetY, backdropOpacity]);

  const handleSmoothMinimize = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Keyboard.dismiss();
    void Haptics.selectionAsync();
    backdropOpacity.value = withTiming(0, { duration: 180 });
    sheetY.value = withTiming(
      screenHeight,
      { duration: 210, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          scheduleOnRN(onPauseToApp);
        }
      },
    );
  };

  const sheetSlideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const totalSets = session.blocks.reduce((acc, b) => acc + b.sets.length, 0);
  const completedSets = session.blocks.reduce(
    (acc, b) => acc + b.sets.filter((s) => s.completed).length,
    0,
  );
  const progressRatio = totalSets > 0 ? completedSets / totalSets : 0;

  useEffect(() => {
    progressAnim.value = withSpring(progressRatio, springConfigs.punch);
  }, [progressRatio, progressAnim]);

  const handleTogglePauseInPlace = () => {
    void Haptics.selectionAsync();
    onChangeSession((prev) => {
      const now = Date.now();
      const acc = computeLiveElapsedSec(prev, now);
      if (!prev.paused) {
        const restLeft =
          prev.restEndAtMs && prev.restEndAtMs > now
            ? Math.max(0, Math.ceil((prev.restEndAtMs - now) / 1000))
            : null;
        return {
          ...prev,
          paused: true,
          accumulatedSec: acc,
          resumedAtMs: null,
          elapsedSec: acc,
          restEndAtMs: null,
          restPausedLeftSec: restLeft,
        };
      }
      const nextRestEnd =
        prev.restPausedLeftSec && prev.restPausedLeftSec > 0
          ? now + prev.restPausedLeftSec * 1000
          : prev.restEndAtMs ?? null;
      return {
        ...prev,
        paused: false,
        accumulatedSec: acc,
        resumedAtMs: now,
        elapsedSec: acc,
        restEndAtMs: nextRestEnd,
        restPausedLeftSec: null,
      };
    });
  };

  // Single master 250ms clock driving BOTH live workout elapsed timer AND rest countdown in exact lockstep
  useEffect(() => {
    if (!visible || session.paused) return;
    setClockNowMs(Date.now());
    const id = setInterval(() => {
      setClockNowMs(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [visible, session.paused]);

  const displayElapsedSec = computeLiveElapsedSec(session, clockNowMs);

  // Derive rest countdown synchronously from the exact same clockNowMs snapshot
  useEffect(() => {
    if (session.paused) {
      if (session.restPausedLeftSec && session.restPausedLeftSec > 0) {
        setRestRemaining(session.restPausedLeftSec);
        setRestTotal((t) => Math.max(t, session.restTotalSec ?? session.restPausedLeftSec ?? 0));
      } else {
        setRestRemaining(0);
      }
      return;
    }

    const endAt = session.restEndAtMs;
    if (!endAt) {
      setRestRemaining(0);
      restCompletedForEndRef.current = null;
      return;
    }

    const totalSec = Math.max(1, session.restTotalSec ?? restTotal);
    const msLeft = endAt - clockNowMs;
    if (msLeft <= 0) {
      setRestRemaining(0);
      if (restCompletedForEndRef.current !== endAt) {
        restCompletedForEndRef.current = endAt;
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const jumpTo = restTransitionTargetIdx;
        setRestTransitionTargetIdx(null);
        onChangeSession((prev) => {
          if (jumpTo !== null && jumpTo >= 0 && jumpTo < prev.blocks.length) {
            return { ...prev, restEndAtMs: null, restTotalSec: 0, currentIdx: jumpTo };
          }
          return { ...prev, restEndAtMs: null, restTotalSec: 0 };
        });
      }
      return;
    }

    // Clamp to totalSec so initial frame always shows exact 1:30 → 1:29 → 1:28 with zero skips
    const secsLeft = Math.min(totalSec, Math.max(1, Math.ceil(msLeft / 1000)));
    setRestRemaining(secsLeft);
    setRestTotal(totalSec);
  }, [
    clockNowMs,
    session.paused,
    session.restEndAtMs,
    session.restTotalSec,
    session.restPausedLeftSec,
    restTransitionTargetIdx,
  ]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const skipRestAndAdvance = () => {
    void Haptics.selectionAsync();
    const jumpTo = restTransitionTargetIdx;
    setRestRemaining(0);
    setRestTotal(0);
    setRestTransitionTargetIdx(null);
    onChangeSession((prev) => ({
      ...prev,
      restEndAtMs: null,
      restTotalSec: 0,
      restPausedLeftSec: null,
      currentIdx:
        jumpTo !== null && jumpTo >= 0 && jumpTo < prev.blocks.length
          ? jumpTo
          : prev.currentIdx,
    }));
  };

  const setRestTimerSeconds = (seconds: number) => {
    if (seconds <= 0) {
      setRestRemaining(0);
      setRestTotal(0);
      onChangeSession((prev) => ({ ...prev, restEndAtMs: null, restTotalSec: 0 }));
      return;
    }
    const endAt = Date.now() + seconds * 1000;
    setRestRemaining(seconds);
    setRestTotal(seconds);
    onChangeSession((prev) => ({ ...prev, restEndAtMs: endAt, restTotalSec: seconds }));
  };

  const adjustRestTimerSeconds = (delta: number) => {
    const currentLeft = session.restEndAtMs
      ? Math.max(0, Math.ceil((session.restEndAtMs - Date.now()) / 1000))
      : restRemaining;
    const nextLeft = Math.max(0, currentLeft + delta);
    if (nextLeft <= 0) {
      setRestTimerSeconds(0);
      return;
    }
    const nextTotal = Math.max(nextLeft, session.restTotalSec ?? restTotal);
    const endAt = Date.now() + nextLeft * 1000;
    setRestRemaining(nextLeft);
    setRestTotal(nextTotal);
    onChangeSession((prev) => ({ ...prev, restEndAtMs: endAt, restTotalSec: nextTotal }));
  };

  const progressBarStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(100, progressAnim.value * 100))}%`,
  }));

  const cardPopStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardPop.value }],
  }));

  const celebStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgePop.value }],
  }));

  const safeIdx = Math.max(0, Math.min(session.currentIdx, Math.max(0, session.blocks.length - 1)));
  const activeBlock = session.blocks[safeIdx] ?? null;
  const activeBlockDone = isBlockComplete(activeBlock ?? undefined);
  const nextBlock = safeIdx + 1 < session.blocks.length ? session.blocks[safeIdx + 1] : null;

  // Discipline check: can user access exercise at `targetIdx`?
  // Allowed if all exercises strictly before `targetIdx` are complete.
  const canAccessIndex = (targetIdx: number): boolean => {
    for (let i = 0; i < targetIdx; i++) {
      if (!isBlockComplete(session.blocks[i])) return false;
    }
    return true;
  };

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
    const block = session.blocks[bIdx];
    const row = block?.sets[sIdx];

    if (nextDone && block && row) {
      const now = Date.now();
      const blockRest = block.restSec ?? 0;
      const effectiveRest = workoutSettings.autoStartRestTimer
        ? blockRest > 0
          ? blockRest
          : workoutSettings.defaultRestTimerSec
        : 0;

      // Single atomic update: mark set done, auto-resume workout if paused, and start/resume rest
      onChangeSession((prev) => {
        const acc = computeLiveElapsedSec(prev, now);
        const shouldResume = prev.paused;
        let nextRestEnd = prev.restEndAtMs ?? null;
        let nextRestTotal = prev.restTotalSec ?? 0;
        let nextRestPausedLeft = prev.restPausedLeftSec ?? null;

        if (effectiveRest > 0) {
          nextRestEnd = now + effectiveRest * 1000;
          nextRestTotal = effectiveRest;
          nextRestPausedLeft = null;
        } else if (shouldResume && prev.restPausedLeftSec && prev.restPausedLeftSec > 0) {
          nextRestEnd = now + prev.restPausedLeftSec * 1000;
          nextRestPausedLeft = null;
        }

        return {
          ...prev,
          paused: shouldResume ? false : prev.paused,
          accumulatedSec: shouldResume ? acc : prev.accumulatedSec,
          resumedAtMs: shouldResume ? now : prev.resumedAtMs,
          elapsedSec: shouldResume ? acc : prev.elapsedSec,
          restEndAtMs: nextRestEnd,
          restTotalSec: nextRestTotal,
          restPausedLeftSec: nextRestPausedLeft,
          blocks: prev.blocks.map((b, i) =>
            i !== bIdx
              ? b
              : {
                  ...b,
                  sets: b.sets.map((s, j) => (j === sIdx ? { ...s, completed: true } : s)),
                },
          ),
        };
      });

      if (effectiveRest > 0) {
        setRestRemaining(effectiveRest);
        setRestTotal(effectiveRest);
      }

      cardPop.value = withSequence(
        withSpring(0.985, springConfigs.snap),
        withSpring(1, springConfigs.punch),
      );

      // Real-time PR detection against historical DB bests & current session bests
      let hitPrLabel: string | null = null;
      const metaForBlock = TRACKING_META_MAP[block.exercise.trackingType];
      const base = prevStats[block.exercise.id];
      const live = liveBestMap[block.exercise.id];
      const bestWeight = Math.max(base?.bestWeightGrams ?? 0, live?.weightGrams ?? 0);
      const bestE1rm = Math.max(base?.bestE1rmGrams ?? 0, live?.e1rmGrams ?? 0);
      const bestPin = Math.max(base?.bestPinNumber ?? 0, live?.pinNumber ?? 0);
      const valNum = parseFloat(row.loadValue);

      if (metaForBlock.needsLoad && !Number.isNaN(valNum) && valNum > 0) {
        if (row.loadMode === 'pin') {
          if (bestPin > 0 && valNum > bestPin) {
            hitPrLabel = `New Pin PR · Pin ${valNum}`;
          }
          if (valNum > bestPin) {
            setLiveBestMap((prev) => ({
              ...prev,
              [block.exercise.id]: {
                weightGrams: bestWeight,
                e1rmGrams: bestE1rm,
                pinNumber: valNum,
              },
            }));
          }
        } else {
          const grams = displayWeightToGrams(valNum, weightUnitLower);
          const repsNum = metaForBlock.needsReps ? Math.max(1, parseInt(row.reps || '1', 10) || 1) : 1;
          const e1rm = computeE1rmGrams(grams, repsNum);
          if (bestWeight > 0 && grams > bestWeight) {
            hitPrLabel = `New Weight PR · ${valNum} ${weightUnitLower}`;
          } else if (bestE1rm > 0 && e1rm > bestE1rm) {
            hitPrLabel = `New Est. 1RM PR · ${gramsToDisplayWeight(e1rm, units)} ${weightUnitLower}`;
          }
          if (grams > bestWeight || e1rm > bestE1rm) {
            setLiveBestMap((prev) => ({
              ...prev,
              [block.exercise.id]: {
                weightGrams: Math.max(bestWeight, grams),
                e1rmGrams: Math.max(bestE1rm, e1rm),
                pinNumber: bestPin,
              },
            }));
          }
        }
      }

      if (hitPrLabel) {
        setPrSetIds((prev) => ({ ...prev, [row.id]: true }));
        setPrBanner(`${block.exercise.name}: ${hitPrLabel}`);
        if (workoutSettings.livePrHaptics) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }

      // Smart Superset Scroll: jump to paired partner if still has incomplete sets
      let jumpedToSuperset = false;
      if (workoutSettings.smartSupersetScroll && block.supersetGroup) {
        const partnerIdx = session.blocks.findIndex(
          (other, idx) =>
            idx !== bIdx &&
            other.supersetGroup === block.supersetGroup &&
            !isBlockComplete(other),
        );
        if (partnerIdx !== -1) {
          jumpedToSuperset = true;
          onChangeSession((prev) => ({ ...prev, currentIdx: partnerIdx }));
        }
      }

      // Auto-advance when ALL sets of the current exercise are now marked complete
      const allSetsNowDone =
        !jumpedToSuperset &&
        block.sets.every((s, idx) => (idx === sIdx ? true : s.completed));
      const hasNextExercise = bIdx + 1 < session.blocks.length;

      if (allSetsNowDone && hasNextExercise) {
        const nextIdx = bIdx + 1;
        const betweenExRest = session.routine?.restEnabled
          ? session.routine.restBetweenExercisesSec
          : 0;
        const transitionRest = workoutSettings.autoStartRestTimer
          ? betweenExRest > 0
            ? betweenExRest
            : effectiveRest
          : 0;

        if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = setTimeout(() => {
          if (transitionRest > 0) {
            const endAt = Date.now() + transitionRest * 1000;
            setRestRemaining(transitionRest);
            setRestTotal(transitionRest);
            setRestTransitionTargetIdx(nextIdx);
            onChangeSession((prev) => ({
              ...prev,
              restEndAtMs: endAt,
              restTotalSec: transitionRest,
              restPausedLeftSec: null,
            }));
          } else {
            setRestTransitionTargetIdx(null);
            onChangeSession((prev) => ({ ...prev, currentIdx: nextIdx }));
          }
        }, 220);
      }
    } else {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      setRestTransitionTargetIdx(null);
      setRestRemaining(0);
      setRestTotal(0);
      onChangeSession((prev) => ({
        ...prev,
        restEndAtMs: null,
        restTotalSec: 0,
        restPausedLeftSec: null,
        blocks: prev.blocks.map((b, i) =>
          i !== bIdx
            ? b
            : {
                ...b,
                sets: b.sets.map((s, j) => (j === sIdx ? { ...s, completed: false } : s)),
              },
        ),
      }));
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (row) {
        setPrSetIds((prev) => {
          if (!prev[row.id]) return prev;
          const next = { ...prev };
          delete next[row.id];
          return next;
        });
      }
    }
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

  const removeSet = (bIdx: number, sIdx: number) => {
    const removedRowId = session.blocks[bIdx]?.sets[sIdx]?.id;
    void Haptics.selectionAsync();
    onChangeSession((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) =>
        i !== bIdx || b.sets.length <= 1
          ? b
          : { ...b, sets: b.sets.filter((_, j) => j !== sIdx) },
      ),
    }));
    if (removedRowId) {
      setPrSetIds((prev) => {
        if (!prev[removedRowId]) return prev;
        const next = { ...prev };
        delete next[removedRowId];
        return next;
      });
    }
  };

  const handlePickerSelect = (exercise: Exercise) => {
    const mode: LoadMode = exercise.isPinLoaded ? exercise.defaultLoadMode : 'weight';

    if (replacingIdx !== null) {
      onChangeSession((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b, i) =>
          i !== replacingIdx
            ? b
            : {
                ...b,
                exercise,
                sets: b.sets.map((s) => ({ ...s, loadMode: mode })),
              },
        ),
      }));
      setReplacingIdx(null);
      return;
    }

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
      return {
        ...prev,
        blocks: nextBlocks,
        currentIdx: prev.blocks.length === 0 ? 0 : prev.currentIdx,
      };
    });
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= session.blocks.length) return;
    void Haptics.selectionAsync();
    onChangeSession((prev) => {
      const copy = [...prev.blocks];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return { ...prev, blocks: copy };
    });
  };

  const toggleBlockSuperset = (idx: number) => {
    void Haptics.selectionAsync();
    onChangeSession((prev) => {
      const cur = prev.blocks[idx];
      if (!cur) return prev;
      if (cur.supersetGroup) {
        const next = prev.blocks.map((b, i) =>
          i === idx ? { ...b, supersetGroup: null } : b,
        );
        return { ...prev, blocks: cleanOrphanSupersets(next) };
      }
      const neighborIdx = idx + 1 < prev.blocks.length ? idx + 1 : idx - 1;
      if (neighborIdx < 0) return prev;
      const groupId = prev.blocks[neighborIdx].supersetGroup ?? createClientId('ss');
      const next = prev.blocks.map((b, i) =>
        i === idx || i === neighborIdx ? { ...b, supersetGroup: groupId } : b,
      );
      return { ...prev, blocks: next };
    });
  };

  const removeBlockFromWorkout = (idx: number) => {
    void Haptics.selectionAsync();
    onChangeSession((prev) => {
      const next = cleanOrphanSupersets(prev.blocks.filter((_, i) => i !== idx));
      let nextIdx = prev.currentIdx;
      if (idx < prev.currentIdx) {
        nextIdx = prev.currentIdx - 1;
      }
      nextIdx = Math.max(0, Math.min(nextIdx, Math.max(0, next.length - 1)));
      return { ...prev, blocks: next, currentIdx: nextIdx };
    });
  };

  const goStep = (dir: -1 | 1) => {
    const target = safeIdx + dir;
    if (target < 0 || target >= session.blocks.length) return;
    if (dir === 1 && !activeBlockDone) return;
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    setRestTransitionTargetIdx(null);
    void Haptics.selectionAsync();
    onChangeSession((prev) => ({ ...prev, currentIdx: target }));
  };

  const handleEndSession = async () => {
    const liveDurationSec = computeLiveElapsedSec(session);
    if (completedSets < MIN_COMPLETED_SETS || liveDurationSec < MIN_WORKOUT_DURATION_SECONDS) {
      gritAlert(
        'End Session?',
        'A minimum of 1 completed set and 1 minute is required to log this as a workout. Ending now will discard this session without saving.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'End Anyway',
            style: 'destructive',
            onPress: () => {
              if (transitionTimerRef.current) {
                clearTimeout(transitionTimerRef.current);
                transitionTimerRef.current = null;
              }
              setRestTransitionTargetIdx(null);
              setRestTimerSeconds(0);
              setCelebration(null);
              onDiscard();
            },
          },
        ],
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
        durationSeconds: liveDurationSec,
        unitSystem: units,
        exercises: session.blocks,
      });

      setRestTimerSeconds(0);
      badgePop.value = withSequence(
        withSpring(0.6, springConfigs.snap),
        withSpring(1.08, springConfigs.punch),
        withSpring(1, springConfigs.glide),
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCelebration({
        durationSec: liveDurationSec,
        completedSets,
        volumeGrams: vol,
        prCount: Object.keys(prSetIds).length,
      });
    } finally {
      setSaving(false);
    }
  };

  const meta = activeBlock ? TRACKING_META_MAP[activeBlock.exercise.trackingType] : null;
  const curMode = activeBlock?.sets[0]?.loadMode ?? 'weight';
  const activeSetTypeBlock = setTypeTarget ? session.blocks[setTypeTarget.bIdx] : null;
  const activeSetTypeRow =
    activeSetTypeBlock && setTypeTarget ? activeSetTypeBlock.sets[setTypeTarget.sIdx] : null;
  const activeOptionsBlock = exOptionsIdx !== null ? session.blocks[exOptionsIdx] : null;
  let normalSetCounter = 0;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleSmoothMinimize}
    >
      <View style={styles.sheetHost}>
        <Animated.View style={[styles.sheetBackdropFill, backdropStyle]} />
        <Animated.View style={[styles.sheetFrame, sheetSlideStyle]}>
          <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        {celebration ? (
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
            {celebration.prCount > 0 && (
              <View style={styles.celebPrPill}>
                <Trophy size={13} color={palette.accent} strokeWidth={2.4} />
                <Text style={styles.celebPrText}>
                  {celebration.prCount} Personal {celebration.prCount === 1 ? 'Record' : 'Records'}
                </Text>
              </View>
            )}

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
            {/* Top Bar with explicit Minimize button (smooth 60fps UI-thread slide down) */}
            <View style={styles.topHeaderZone}>
              <Pressable
                onPress={handleSmoothMinimize}
                hitSlop={8}
                style={styles.minimizeBtn}
                accessibilityRole="button"
                accessibilityLabel="Minimize workout"
              >
                <ChevronDown size={18} color={palette.inkSecondary} strokeWidth={2.4} />
              </Pressable>

              <View style={styles.topBar}>
                <Pressable
                  onPress={handleTogglePauseInPlace}
                  style={[
                    styles.pauseBtn,
                    session.paused && {
                      borderColor: palette.accent,
                      backgroundColor: palette.accentSoft,
                    },
                  ]}
                  accessibilityLabel={session.paused ? 'Resume workout timer' : 'Pause workout timer'}
                >
                  {session.paused ? (
                    <Play size={14} color={palette.accent} fill={palette.accent} strokeWidth={2.4} />
                  ) : (
                    <Pause size={15} color={palette.inkPrimary} strokeWidth={2.4} />
                  )}
                  <Text
                    style={[
                      styles.pauseText,
                      session.paused && { color: palette.accent },
                    ]}
                  >
                    {session.paused ? 'Resume' : 'Pause'}
                  </Text>
                </Pressable>

                <View style={styles.timerCenter}>
                  {workoutSettings.inlineTimer ? (
                    <Text style={styles.timerVal}>{formatTimer(displayElapsedSec)}</Text>
                  ) : (
                    <Text style={styles.timerVal}>{session.paused ? 'Paused' : 'Active'}</Text>
                  )}
                  <Text
                    style={[
                      styles.timerSub,
                      session.paused && { color: palette.inkMuted },
                    ]}
                  >
                    {session.paused ? 'PAUSED' : 'LIVE WORKOUT'}
                  </Text>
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
            </View>

            {/* Animated Progress Rail */}
            <View style={styles.progressWrap}>
              <View style={styles.progressTrack}>
                <Animated.View style={[styles.progressFill, progressBarStyle]} />
              </View>
              <Text style={styles.progressMeta}>
                {completedSets}/{totalSets} sets
              </Text>
            </View>

            {/* Real-time PR Celebration Toast */}
            {prBanner && (
              <Animated.View entering={FadeIn.duration(180)} style={styles.prBanner}>
                <Trophy size={15} color={palette.accent} strokeWidth={2.4} />
                <Text style={styles.prBannerText} numberOfLines={1}>
                  {prBanner}
                </Text>
              </Animated.View>
            )}

            {/* Integrated Auto Rest Countdown Bar (hidden when full Circular Rest card is active) */}
            {restRemaining > 0 && restTransitionTargetIdx === null && (
              <View style={styles.restBar}>
                <Timer size={15} color={palette.accent} strokeWidth={2.3} />
                <Text style={styles.restVal}>Rest {formatTimer(restRemaining)}</Text>
                <View style={styles.restActions}>
                  <Pressable
                    onPress={() => adjustRestTimerSeconds(-15)}
                    style={styles.restBtn}
                  >
                    <Text style={styles.restBtnText}>−15s</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => adjustRestTimerSeconds(15)}
                    style={styles.restBtn}
                  >
                    <Text style={styles.restBtnText}>+15s</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setRestTimerSeconds(0)}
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
                      onPress={() => {
                        setReplacingIdx(null);
                        setPickerOpen(true);
                      }}
                      leftIcon={<Search size={16} color={palette.accentInk} strokeWidth={2.5} />}
                    />
                  </View>
                </View>
              ) : restTransitionTargetIdx !== null && session.blocks[restTransitionTargetIdx] ? (
                <CircularRestCard
                  remainingSec={restRemaining}
                  totalSec={Math.max(1, restTotal)}
                  completedExerciseName={activeBlock.exercise.name}
                  nextExerciseName={session.blocks[restTransitionTargetIdx].exercise.name}
                  nextExerciseSets={session.blocks[restTransitionTargetIdx].sets.length}
                  onAdjust={adjustRestTimerSeconds}
                  onSkip={skipRestAndAdvance}
                />
              ) : (
                <Animated.View
                  key={activeBlock.id}
                  entering={
                    initialExerciseIdRef.current !== null &&
                    initialExerciseIdRef.current !== activeBlock.id
                      ? SlideInRight.duration(220)
                      : undefined
                  }
                  style={[styles.focusCard, cardPopStyle]}
                >
                  <View style={styles.focusMetaRow}>
                    <Text style={styles.focusCount}>
                      EXERCISE {safeIdx + 1} OF {session.blocks.length}
                    </Text>
                    <View style={styles.focusRightMeta}>
                      {activeBlock.supersetGroup ? (
                        <View style={styles.miniTag}>
                          <Link2 size={10} color={palette.accent} strokeWidth={2.4} />
                          <Text style={styles.miniTagText}>SUPERSET</Text>
                        </View>
                      ) : null}
                      {activeBlock.restSec && activeBlock.restSec > 0 ? (
                        <Text style={styles.restHint}>
                          Rest {formatRestLabel(activeBlock.restSec)}
                        </Text>
                      ) : null}
                      <Pressable
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setExOptionsIdx(safeIdx);
                        }}
                        hitSlop={8}
                        accessibilityLabel="Exercise options"
                      >
                        <MoreVertical size={17} color={palette.inkSecondary} strokeWidth={2.2} />
                      </Pressable>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setDetailExercise(activeBlock.exercise);
                    }}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={`View details for ${activeBlock.exercise.name}`}
                  >
                    <Text style={styles.exName}>{activeBlock.exercise.name}</Text>
                  </Pressable>

                  {activeBlock.notes ? (
                    <Text style={styles.exNote}>{activeBlock.notes}</Text>
                  ) : null}

                  {/* Column Headers */}
                  <View style={styles.colHead}>
                    <Text style={[styles.colLbl, { width: 32, textAlign: 'center' }]}>SET</Text>
                    {meta.needsLoad &&
                      (activeBlock.exercise.isPinLoaded ? (
                        <Pressable
                          onPress={() => toggleLoadMode(safeIdx)}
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
                    {workoutSettings.rpeTracking && (
                      <Text style={[styles.colLbl, { width: 42, textAlign: 'center' }]}>RPE</Text>
                    )}
                    <Text style={[styles.colLbl, { width: 42, textAlign: 'center' }]}>DONE</Text>
                    {activeBlock.sets.length > 1 && <View style={{ width: 26 }} />}
                  </View>

                  {/* Set Rows: editable & deletable anytime, ONLY Done check waits for previous set */}
                  {activeBlock.sets.map((s, sIdx) => {
                    const tStyle = getSetTypeStyle(s.setType, palette.accent, palette.accentSoft);
                    const prevDone = sIdx === 0 || activeBlock.sets[sIdx - 1].completed;
                    // While rest between sets is running, uncompleted sets stay grayed out until rest ends or is skipped
                    const canCheck = s.completed ? true : prevDone && restRemaining <= 0;
                    const isPrRow = Boolean(prSetIds[s.id]);
                    const prevRow = prevStats[activeBlock.exercise.id]?.lastSets[sIdx];
                    let prevHint = '';
                    if (prevRow) {
                      if (meta.needsLoad && prevRow.loadMode === 'pin' && prevRow.pinNumber !== null) {
                        prevHint = `Last: Pin ${prevRow.pinNumber}${prevRow.reps ? ` × ${prevRow.reps}` : ''}`;
                      } else if (meta.needsLoad && prevRow.weightGrams !== null) {
                        prevHint = `Last: ${gramsToDisplayWeight(prevRow.weightGrams, units)} ${weightUnitLower}${prevRow.reps ? ` × ${prevRow.reps}` : ''}`;
                      } else if (meta.needsReps && prevRow.reps !== null) {
                        prevHint = `Last: ${prevRow.reps} reps`;
                      } else if (meta.needsTime && prevRow.durationSeconds !== null) {
                        prevHint = `Last: ${prevRow.durationSeconds}s`;
                      }
                    }
                    let badgeText = 'W';
                    if (s.setType === 'warmup') badgeText = 'W';
                    else if (s.setType === 'failure') badgeText = 'F';
                    else if (s.setType === 'drop') badgeText = 'D';
                    else {
                      normalSetCounter += 1;
                      badgeText = String(normalSetCounter);
                    }

                    return (
                      <View key={s.id} style={styles.setRowGroup}>
                        <View style={[styles.setRow, s.completed && styles.setRowDone]}>
                          <Pressable
                            onPress={() => {
                              void Haptics.selectionAsync();
                              setSetTypeTarget({ bIdx: safeIdx, sIdx });
                            }}
                            style={[
                              styles.setBadge,
                              { backgroundColor: tStyle.bg, borderColor: tStyle.border },
                            ]}
                          >
                            <Text style={[styles.setBadgeText, { color: tStyle.text }]}>
                              {badgeText}
                            </Text>
                          </Pressable>

                          {meta.needsLoad && (
                            <TextInput
                              value={s.loadValue}
                              onChangeText={(v) =>
                                patchSet(safeIdx, sIdx, { loadValue: v.replace(/[^0-9.]/g, '') }, true)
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
                                patchSet(safeIdx, sIdx, { reps: v.replace(/[^0-9]/g, '') }, true)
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
                                patchSet(
                                  safeIdx,
                                  sIdx,
                                  { durationSec: v.replace(/[^0-9]/g, '') },
                                  true,
                                )
                              }
                              placeholder="60"
                              placeholderTextColor={palette.inkMuted}
                              keyboardType="number-pad"
                              style={[styles.input, s.completed && styles.inputDone]}
                            />
                          )}
                          {workoutSettings.rpeTracking && (
                            <TextInput
                              value={s.rpe ?? ''}
                              onChangeText={(v) => {
                                const clean = v.replace(/[^0-9.]/g, '');
                                patchSet(safeIdx, sIdx, { rpe: clean }, false);
                              }}
                              placeholder="8"
                              placeholderTextColor={palette.inkMuted}
                              keyboardType="decimal-pad"
                              maxLength={3}
                              style={[styles.rpeInput, s.completed && styles.inputDone]}
                            />
                          )}

                          <Pressable
                            disabled={!canCheck}
                            onPress={() => handleToggleCheck(safeIdx, sIdx, s.completed)}
                            style={[
                              styles.checkBtn,
                              !canCheck && styles.checkBtnDisabled,
                              s.completed && styles.checkBtnDone,
                            ]}
                            accessibilityLabel={`Mark set ${sIdx + 1} complete`}
                          >
                            <Check
                              size={18}
                              strokeWidth={2.8}
                              color={s.completed ? palette.accentInk : palette.inkMuted}
                            />
                          </Pressable>

                          {activeBlock.sets.length > 1 && (
                            <Pressable
                              onPress={() => removeSet(safeIdx, sIdx)}
                              hitSlop={6}
                              style={styles.deleteSetBtn}
                              accessibilityRole="button"
                              accessibilityLabel={`Delete set ${sIdx + 1}`}
                            >
                              <Trash2 size={15} color={palette.inkMuted} strokeWidth={2.1} />
                            </Pressable>
                          )}
                        </View>
                        {(prevHint || isPrRow) && (
                          <View style={styles.setHintRow}>
                            {prevHint ? (
                              <Text style={styles.setHintText}>{prevHint}</Text>
                            ) : (
                              <View />
                            )}
                            {isPrRow && (
                              <View style={styles.prTag}>
                                <Trophy size={10} color={palette.accent} strokeWidth={2.5} />
                                <Text style={styles.prTagText}>PR</Text>
                              </View>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}

                  <Pressable onPress={() => addSet(safeIdx)} style={styles.addSetBtn}>
                    <Plus size={14} color={palette.accent} strokeWidth={2.4} />
                    <Text style={styles.addSetText}>Add Set</Text>
                  </Pressable>
                </Animated.View>
              )}

            </ScrollView>

            {/* Fixed Add Exercise + Exercise List bar (never jumps during card slide animations) */}
            <View style={styles.fixedUtilityBar}>
              <Pressable
                onPress={() => {
                  setReplacingIdx(null);
                  setPickerOpen(true);
                }}
                style={styles.utilPill}
              >
                <Plus size={13} color={palette.inkPrimary} strokeWidth={2.3} />
                <Text style={styles.utilPillText}>Add Exercise</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setListSheetOpen(true);
                }}
                style={styles.utilPill}
              >
                <List size={13} color={palette.inkPrimary} strokeWidth={2.3} />
                <Text style={styles.utilPillText}>Exercise List</Text>
              </Pressable>
            </View>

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
                    disabled={safeIdx === 0}
                    onPress={() => goStep(-1)}
                    style={[styles.navBtn, safeIdx === 0 && styles.navDisabled]}
                  >
                    <ArrowLeft size={16} color={palette.inkPrimary} strokeWidth={2.3} />
                    <Text style={styles.navText}>Prev</Text>
                  </Pressable>

                  <Pressable
                    disabled={!nextBlock || !activeBlockDone}
                    onPress={() => goStep(1)}
                    style={[
                      styles.navBtnNext,
                      (!nextBlock || !activeBlockDone) && styles.navDisabled,
                    ]}
                  >
                    <Text style={styles.navTextNext}>Next Exercise</Text>
                    <ArrowRight size={16} color={palette.accentInk} strokeWidth={2.4} />
                  </Pressable>
                </View>
              </View>
            )}
          </KeyboardAvoidingView>
        )}

        {/* Full Workout Exercise List Drawer (edit/reorder/superset/remove for THIS workout only) */}
        <Modal
          visible={listSheetOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setListSheetOpen(false)}
        >
          <View style={styles.sheetBackdrop}>
            <View style={styles.listSheet}>
              <View style={styles.listHead}>
                <Text style={styles.listTitle}>Workout Exercises ({session.blocks.length})</Text>
                <Pressable onPress={() => setListSheetOpen(false)} style={styles.closeBtn}>
                  <X size={17} color={palette.inkSecondary} strokeWidth={2.4} />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={styles.listScroll} showsVerticalScrollIndicator={false}>
                {session.blocks.map((b, idx) => {
                  const doneCount = b.sets.filter((s) => s.completed).length;
                  const blockComplete = doneCount === b.sets.length && b.sets.length > 0;
                  const accessible = canAccessIndex(idx);
                  const isCurrent = idx === safeIdx;
                  return (
                    <Pressable
                      key={b.id}
                      onPress={() => {
                        if (!accessible) return;
                        void Haptics.selectionAsync();
                        onChangeSession((prev) => ({ ...prev, currentIdx: idx }));
                        setListSheetOpen(false);
                      }}
                      style={[
                        styles.listRow,
                        isCurrent && styles.listRowCurrent,
                      ]}
                    >
                      <View
                        style={[
                          styles.listIdx,
                          blockComplete && { backgroundColor: palette.accent },
                        ]}
                      >
                        {blockComplete ? (
                          <Check size={12} color={palette.accentInk} strokeWidth={3} />
                        ) : (
                          <Text style={styles.listIdxText}>{idx + 1}</Text>
                        )}
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.listExName} numberOfLines={1}>
                          {b.exercise.name}
                        </Text>
                        <View style={styles.listMetaRow}>
                          <Text style={styles.listMeta}>
                            {doneCount}/{b.sets.length} sets
                          </Text>
                          {b.supersetGroup ? (
                            <Text style={styles.listSuperset}>SUPERSET</Text>
                          ) : null}
                        </View>
                      </View>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          void Haptics.selectionAsync();
                          setListSheetOpen(false);
                          setExOptionsIdx(idx);
                        }}
                        hitSlop={8}
                        accessibilityLabel="Exercise options"
                      >
                        <MoreVertical size={17} color={palette.inkSecondary} strokeWidth={2.2} />
                      </Pressable>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.listFooter}>
                <Button3D
                  label="Add Exercise"
                  onPress={() => {
                    setListSheetOpen(false);
                    setReplacingIdx(null);
                    setPickerOpen(true);
                  }}
                  leftIcon={<Plus size={16} color={palette.accentInk} strokeWidth={2.6} />}
                />
              </View>
            </View>
          </View>
        </Modal>

        {/* Add / Replace Exercise Picker */}
        <ExercisePickerModal
          visible={pickerOpen}
          onClose={() => {
            setPickerOpen(false);
            setReplacingIdx(null);
          }}
          onSelect={handlePickerSelect}
        />

        {/* Shared Routine Select Set Type Sheet (W / Normal / Failure / Drop / Remove) */}
        {setTypeTarget && activeSetTypeBlock && activeSetTypeRow && (
          <SetTypeSheet
            visible
            currentType={activeSetTypeRow.setType}
            canRemove={activeSetTypeBlock.sets.length > 1}
            onSelectType={(type: SetType) =>
              patchSet(setTypeTarget.bIdx, setTypeTarget.sIdx, { setType: type }, true)
            }
            onRemoveSet={() => removeSet(setTypeTarget.bIdx, setTypeTarget.sIdx)}
            onClose={() => setSetTypeTarget(null)}
          />
        )}

        {/* Shared Routine Exercise Options Sheet (Move upcoming / Replace / Superset / Remove from workout) */}
        {exOptionsIdx !== null && activeOptionsBlock && (
          <ExerciseOptionsSheet
            visible
            exerciseName={activeOptionsBlock.exercise.name}
            canMoveUp={
              exOptionsIdx > safeIdx + 1 && !isBlockComplete(session.blocks[exOptionsIdx])
            }
            canMoveDown={
              exOptionsIdx > safeIdx &&
              exOptionsIdx < session.blocks.length - 1 &&
              !isBlockComplete(session.blocks[exOptionsIdx])
            }
            isSupersetted={Boolean(activeOptionsBlock.supersetGroup)}
            canAddSuperset={session.blocks.length >= 2}
            onViewDetails={() => setDetailExercise(activeOptionsBlock.exercise)}
            onMoveUp={() => moveBlock(exOptionsIdx, -1)}
            onMoveDown={() => moveBlock(exOptionsIdx, 1)}
            onReplace={() => {
              setReplacingIdx(exOptionsIdx);
              setPickerOpen(true);
            }}
            onToggleSuperset={() => toggleBlockSuperset(exOptionsIdx)}
            onRemove={() => removeBlockFromWorkout(exOptionsIdx)}
            onClose={() => setExOptionsIdx(null)}
          />
        )}
        {/* Read-only Exercise Library Detail Sheet */}
        <ExerciseDetailModal
          exercise={detailExercise}
          onClose={() => setDetailExercise(null)}
        />
      </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function CircularRestCard({
  remainingSec,
  totalSec,
  completedExerciseName,
  nextExerciseName,
  nextExerciseSets,
  onAdjust,
  onSkip,
}: {
  remainingSec: number;
  totalSec: number;
  completedExerciseName: string;
  nextExerciseName: string;
  nextExerciseSets: number;
  onAdjust: (delta: number) => void;
  onSkip: () => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const size = 184;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, remainingSec / Math.max(1, totalSec)));
  const dashOffset = circumference * (1 - ratio);

  return (
    <Animated.View
      entering={SlideInRight.duration(220)}
      style={styles.circleRestCard}
    >
      <Text style={styles.circleDoneLabel} numberOfLines={1}>
        {completedExerciseName} · Complete
      </Text>

      <View style={styles.ringWrap}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={palette.bgElevated}
            strokeWidth={stroke}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={palette.accent}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            rotation={-90}
            originX={size / 2}
            originY={size / 2}
          />
        </Svg>
        <View style={styles.ringCenter}>
          <Text style={styles.ringLabel}>REST</Text>
          <Text style={styles.ringTime}>{formatTimer(remainingSec)}</Text>
        </View>
      </View>

      <View style={styles.circleNextBox}>
        <Text style={styles.circleNextTag}>UP NEXT</Text>
        <Text style={styles.circleNextName} numberOfLines={1}>
          {nextExerciseName}
        </Text>
        <Text style={styles.circleNextMeta}>
          {nextExerciseSets} {nextExerciseSets === 1 ? 'set' : 'sets'}
        </Text>
      </View>

      <View style={styles.circleControls}>
        <Pressable onPress={() => onAdjust(-15)} style={styles.circleAdjBtn}>
          <Text style={styles.circleAdjText}>−15s</Text>
        </Pressable>
        <Pressable onPress={() => onAdjust(15)} style={styles.circleAdjBtn}>
          <Text style={styles.circleAdjText}>+15s</Text>
        </Pressable>
        <Pressable onPress={onSkip} style={styles.circleSkipBtn}>
          <Text style={styles.circleSkipText}>Skip Rest</Text>
          <ArrowRight size={14} color={palette.accentInk} strokeWidth={2.5} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    sheetHost: {
      flex: 1,
    },
    sheetBackdropFill: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    sheetFrame: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
    },
    safeArea: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
    },
    flex: {
      flex: 1,
    },
    topHeaderZone: {
      paddingTop: 6,
    },
    minimizeBtn: {
      alignSelf: 'center',
      paddingHorizontal: 18,
      paddingVertical: 3,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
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
    circleRestCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      paddingVertical: 24,
      paddingHorizontal: 18,
      alignItems: 'center',
      gap: 18,
    },
    circleDoneLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      letterSpacing: 0.4,
    },
    ringWrap: {
      width: 184,
      height: 184,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ringCenter: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    ringLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 11,
      letterSpacing: 1.2,
    },
    ringTime: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 40,
      fontVariant: ['tabular-nums'],
      letterSpacing: -1,
    },
    circleNextBox: {
      alignItems: 'center',
      gap: 3,
      width: '100%',
    },
    circleNextTag: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 1,
    },
    circleNextName: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 19,
      textAlign: 'center',
    },
    circleNextMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
    },
    circleControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      width: '100%',
    },
    circleAdjBtn: {
      paddingHorizontal: 13,
      paddingVertical: 11,
      borderRadius: radius.md,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    circleAdjText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 12.5,
    },
    circleSkipBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 11,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
    },
    circleSkipText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 13.5,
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
      gap: 6,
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
    setRowGroup: {
      gap: 4,
    },
    setRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    deleteSetBtn: {
      width: 26,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    setHintRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 40,
    },
    setHintText: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      fontVariant: ['tabular-nums'],
    },
    prTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    prTagText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.4,
    },
    rpeInput: {
      width: 42,
      minHeight: 44,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 4,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 14,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    prBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: spacing.lg,
      marginBottom: 8,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    prBannerText: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    celebPrPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    celebPrText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 12,
    },
    setRowLocked: {
      opacity: 0.34,
    },
    setRowDone: {
      opacity: 0.88,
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
      width: 42,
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
    checkBtnDisabled: {
      opacity: 0.3,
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
    fixedUtilityBar: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 10,
      paddingHorizontal: spacing.lg,
      paddingTop: 10,
      paddingBottom: 10,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      backgroundColor: colors.bgCanvas,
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
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    utilPillText: {
      color: colors.inkPrimary,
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
      opacity: 0.35,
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
    sheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      justifyContent: 'flex-end',
    },
    listSheet: {
      maxHeight: '82%',
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
    },
    listHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    listTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 19,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    listScroll: {
      padding: spacing.lg,
      gap: 9,
      paddingBottom: 20,
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 13,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    listRowCurrent: {
      borderColor: colors.accent,
    },
    listRowLocked: {
      opacity: 0.42,
    },
    listIdx: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: colors.bgElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    listIdxText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 11.5,
    },
    listExName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14.5,
    },
    listMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    listMeta: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    listSuperset: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
    },
    listFooter: {
      paddingHorizontal: spacing.lg,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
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
