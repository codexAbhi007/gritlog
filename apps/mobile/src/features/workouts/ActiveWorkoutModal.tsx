import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import {
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Link2,
  MapPin,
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
  Text,
  TextInput,
  View,
} from 'react-native';

import { gritAlert } from '../../components/GritDialog';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button3D } from '../../components/Button3D';
import {
  createClientId,
  getLocalDateString,
  gramsToDisplayWeight,
  TRACKING_META_MAP,
  type Exercise,
  type LoadMode,
} from '../../domain/exercise';
import type { UnitSystem } from '../../domain/profile';
import {
  getSetTypeStyle,
  SET_TYPES,
  type ActiveWorkoutExerciseDraft,
  type Routine,
  type RoutineDay,
  type SetType,
  type WorkoutSessionDetail,
} from '../../domain/routine';
import { getExercisesByIds } from '../../storage/exerciseRepository';
import {
  MIN_COMPLETED_SETS,
  MIN_WORKOUT_DURATION_SECONDS,
  saveCompletedWorkout,
  updateWorkoutSession,
} from '../../storage/routineRepository';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { ExercisePickerModal } from '../routines/ExercisePickerModal';

interface ActiveWorkoutModalProps {
  visible: boolean;
  routine: Routine | null;
  day: RoutineDay | null;
  editingSession?: WorkoutSessionDetail | null;
  units: UnitSystem;
  onClose: () => void;
  onFinished: () => void;
}

interface WorkoutBlockExtra {
  notes?: string | null;
  supersetGroup?: string | null;
  targetRepsHints?: (string | undefined)[];
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDisplayDate(d: Date): string {
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function formatDisplayTime(d: Date): string {
  const h24 = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min} ${ampm}`;
}

function calcDurationMinutes(start: Date, end: Date): number {
  const sMin = start.getHours() * 60 + start.getMinutes();
  const eMin = end.getHours() * 60 + end.getMinutes();
  let diff = eMin - sMin;
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export function ActiveWorkoutModal({
  visible,
  routine,
  day,
  editingSession = null,
  units,
  onClose,
  onFinished,
}: ActiveWorkoutModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [title, setTitle] = useState('Workout Session');
  const [location, setLocation] = useState('Gym');
  const [sessionDate, setSessionDate] = useState<Date>(() => new Date());
  const [startTime, setStartTime] = useState<Date>(() => new Date(Date.now() - 45 * 60 * 1000));
  const [endTime, setEndTime] = useState<Date>(() => new Date());
  const [activePicker, setActivePicker] = useState<'date' | 'start' | 'end' | null>(null);
  const [durationMinStr, setDurationMinStr] = useState('45');
  const [sessionNotes, setSessionNotes] = useState('');
  const [blocks, setBlocks] = useState<(ActiveWorkoutExerciseDraft & WorkoutBlockExtra)[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const weightUnit = units === 'imperial' ? 'LB' : 'KG';

  useEffect(() => {
    if (!visible) return;
    let active = true;

    if (editingSession) {
      const start = new Date(editingSession.startedAtUtc);
      const end = editingSession.finishedAtUtc
        ? new Date(editingSession.finishedAtUtc)
        : new Date(start.getTime() + editingSession.durationSeconds * 1000);
      const mins = Math.max(1, Math.round(editingSession.durationSeconds / 60));

      let parsedLocation = '';
      let parsedNotes = editingSession.notes ?? '';
      const locMatch = parsedNotes.match(/^Location:\s*([^·]+)(?:·\s*(.*))?$/);
      if (locMatch) {
        parsedLocation = locMatch[1].trim();
        parsedNotes = (locMatch[2] ?? '').trim();
      }

      setSessionDate(start);
      setStartTime(start);
      setEndTime(end);
      setActivePicker(null);
      setDurationMinStr(String(mins));
      setLocation(parsedLocation || 'Gym');
      setSessionNotes(parsedNotes);
      setTitle(editingSession.title);

      const exIds = editingSession.logs.map((l) => l.exerciseId);
      void getExercisesByIds(exIds).then((exMap) => {
        if (!active) return;
        const grouped = new Map<string, (ActiveWorkoutExerciseDraft & WorkoutBlockExtra)>();
        for (const l of editingSession.logs) {
          const ex: Exercise = exMap[l.exerciseId] ?? {
            id: l.exerciseId,
            name: l.exerciseName,
            muscleGroup: 'full_body',
            primaryMuscles: [],
            secondaryMuscles: [],
            equipment: null,
            level: null,
            force: null,
            mechanic: null,
            category: null,
            trackingType: l.trackingType,
            isPinLoaded: l.loadMode === 'pin',
            machineBrand: null,
            defaultLoadMode: l.loadMode ?? 'weight',
            images: [],
            instructions: [],
            formNotes: null,
            source: 'custom',
            version: 1,
            syncStatus: 'local_only',
            createdAt: editingSession.startedAtUtc,
            updatedAt: editingSession.startedAtUtc,
            deletedAt: null,
          };
          const loadVal =
            l.loadMode === 'pin'
              ? l.pinNumber !== null
                ? String(l.pinNumber)
                : ''
              : l.weightGrams !== null
                ? String(gramsToDisplayWeight(l.weightGrams, units))
                : '';
          const rowDraft = {
            id: l.id,
            loadMode: (l.loadMode ?? (ex.isPinLoaded ? ex.defaultLoadMode : 'weight')) as LoadMode,
            loadValue: loadVal,
            reps: l.reps !== null ? String(l.reps) : '',
            durationSec: l.durationSeconds !== null ? String(l.durationSeconds) : '',
            distanceM: l.distanceMeters !== null ? String(l.distanceMeters) : '',
            rpe: l.rpe !== null && l.rpe !== undefined ? String(l.rpe) : undefined,
            setType: l.setType,
            completed: l.completed,
          };
          const cur = grouped.get(l.exerciseId);
          if (cur) {
            cur.sets.push(rowDraft);
          } else {
            grouped.set(l.exerciseId, {
              id: createClientId('wb'),
              exercise: ex,
              sets: [rowDraft],
            });
          }
        }
        setBlocks(Array.from(grouped.values()));
      });

      return () => {
        active = false;
      };
    }

    const now = new Date();
    const start = new Date(now.getTime() - 45 * 60 * 1000);
    setSessionDate(now);
    setStartTime(start);
    setEndTime(now);
    setActivePicker(null);
    setDurationMinStr('45');
    setLocation('Gym');
    setSessionNotes('');
    setTitle(day ? day.title : 'Workout Session');

    if (day && day.exercises.length > 0) {
      setBlocks(
        day.exercises.map((item) => ({
          id: createClientId('wb'),
          exercise: item.exercise,
          notes: item.notes,
          supersetGroup: item.supersetGroup,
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
                  completed: true,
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
                    completed: true,
                  },
                ],
        })),
      );
    } else {
      setBlocks([]);
    }
    return () => {
      active = false;
    };
  }, [visible, day, editingSession, units]);

  // Handle native DateTimePicker selection & auto-recalculate duration
  const handlePickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    const mode = activePicker;
    if (Platform.OS === 'android') {
      setActivePicker(null);
    }
    if (event.type === 'dismissed' || !selected || !mode) return;

    void Haptics.selectionAsync();
    if (mode === 'date') {
      setSessionDate(selected);
    } else if (mode === 'start') {
      setStartTime(selected);
      setDurationMinStr(String(calcDurationMinutes(selected, endTime)));
    } else if (mode === 'end') {
      setEndTime(selected);
      setDurationMinStr(String(calcDurationMinutes(startTime, selected)));
    }
  };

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
            completed: true,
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
                if (cascade && j > sIdx) return { ...s, ...patch };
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
        return { ...b, sets: b.sets.map((s) => ({ ...s, loadMode: nextMode })) };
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
              loadMode:
                last?.loadMode ?? (b.exercise.isPinLoaded ? b.exercise.defaultLoadMode : 'weight'),
              loadValue: last?.loadValue ?? '',
              reps: last?.reps ?? '10',
              durationSec: last?.durationSec ?? '60',
              distanceM: last?.distanceM ?? '500',
              setType: 'normal' as SetType,
              completed: true,
            },
          ],
        };
      }),
    );
  };

  const checkAllSets = () => {
    void Haptics.selectionAsync();
    setBlocks((prev) =>
      prev.map((b) => ({ ...b, sets: b.sets.map((s) => ({ ...s, completed: true })) })),
    );
  };

  const handleSave = async () => {
    if (completedCount < MIN_COMPLETED_SETS) {
      gritAlert('No sets logged', 'Mark at least 1 exercise set as completed.');
      return;
    }
    const mins = parseInt(durationMinStr, 10) || 0;
    const durationSec = mins * 60;
    if (durationSec < MIN_WORKOUT_DURATION_SECONDS) {
      gritAlert('Duration too short', 'Enter a workout duration of at least 1 minute.');
      return;
    }

    const validDate = getLocalDateString(sessionDate);
    const startDate = new Date(
      sessionDate.getFullYear(),
      sessionDate.getMonth(),
      sessionDate.getDate(),
      startTime.getHours(),
      startTime.getMinutes(),
      0,
    );
    const finishDate = new Date(startDate.getTime() + durationSec * 1000);

    const combinedNotes = [location.trim() ? `Location: ${location.trim()}` : '', sessionNotes.trim()]
      .filter(Boolean)
      .join(' · ');

    setSaving(true);
    try {
      const payload = {
        routineId: editingSession ? editingSession.routineId : (routine?.id ?? null),
        routineDayId: editingSession ? editingSession.routineDayId : (day?.id ?? null),
        title: title.trim() || 'Workout Session',
        startedAtUtc: startDate.toISOString(),
        finishedAtUtc: finishDate.toISOString(),
        localDate: validDate,
        durationSeconds: durationSec,
        unitSystem: units,
        exercises: blocks,
        notes: combinedNotes || undefined,
      };
      if (editingSession) {
        await updateWorkoutSession(editingSession.id, payload);
      } else {
        await saveCompletedWorkout(payload);
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onFinished();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Top Bar */}
          <View style={styles.topBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>
                {editingSession ? 'Edit Workout Session' : 'Log Workout Session'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Session Details Card */}
            <View style={styles.metaCard}>
              <View style={styles.row2}>
                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>WORKOUT TITLE</Text>
                  <TextInput
                    value={title}
                    onChangeText={setTitle}
                    placeholder="Workout Session"
                    placeholderTextColor={palette.inkMuted}
                    style={styles.metaInput}
                  />
                </View>
                <View style={[styles.fieldWrap, { maxWidth: 128 }]}>
                  <Text style={styles.fieldLabel}>LOCATION</Text>
                  <View style={styles.iconInputWrap}>
                    <MapPin size={13} color={palette.inkMuted} strokeWidth={2.2} />
                    <TextInput
                      value={location}
                      onChangeText={setLocation}
                      placeholder="Gym"
                      placeholderTextColor={palette.inkMuted}
                      style={styles.iconInput}
                    />
                  </View>
                </View>
              </View>

              <View style={styles.row3}>
                <View style={[styles.fieldWrap, { flex: 1.35 }]}>
                  <Text style={styles.fieldLabel}>DATE</Text>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setActivePicker('date');
                    }}
                    style={styles.pickerBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Pick workout date"
                  >
                    <Calendar size={13} color={palette.accent} strokeWidth={2.2} />
                    <Text style={styles.pickerText} numberOfLines={1}>
                      {formatDisplayDate(sessionDate)}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>START</Text>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setActivePicker('start');
                    }}
                    style={styles.pickerBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Pick start time"
                  >
                    <Text style={styles.pickerText} numberOfLines={1}>
                      {formatDisplayTime(startTime)}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>END</Text>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setActivePicker('end');
                    }}
                    style={styles.pickerBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Pick end time"
                  >
                    <Text style={styles.pickerText} numberOfLines={1}>
                      {formatDisplayTime(endTime)}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {activePicker && Platform.OS === 'android' && (
                <DateTimePicker
                  value={
                    activePicker === 'date'
                      ? sessionDate
                      : activePicker === 'start'
                        ? startTime
                        : endTime
                  }
                  mode={activePicker === 'date' ? 'date' : 'time'}
                  display="default"
                  maximumDate={activePicker === 'date' ? new Date() : undefined}
                  themeVariant={palette.isDark ? 'dark' : 'light'}
                  positiveButton={{ label: 'OK', textColor: palette.accent }}
                  negativeButton={{ label: 'Cancel', textColor: palette.inkSecondary }}
                  onChange={handlePickerChange}
                />
              )}

              {activePicker && Platform.OS === 'ios' && (
                <View style={styles.iosPickerWrap}>
                  <DateTimePicker
                    value={
                      activePicker === 'date'
                        ? sessionDate
                        : activePicker === 'start'
                          ? startTime
                          : endTime
                    }
                    mode={activePicker === 'date' ? 'date' : 'time'}
                    display="spinner"
                    maximumDate={activePicker === 'date' ? new Date() : undefined}
                    themeVariant={palette.isDark ? 'dark' : 'light'}
                    onChange={handlePickerChange}
                  />
                  <Pressable
                    onPress={() => setActivePicker(null)}
                    style={styles.iosPickerDone}
                  >
                    <Text style={styles.iosPickerDoneText}>Done</Text>
                  </Pressable>
                </View>
              )}

              <View style={styles.durationBanner}>
                <Clock size={14} color={palette.accent} strokeWidth={2.3} />
                <Text style={styles.durationLabel}>Duration</Text>
                <TextInput
                  value={durationMinStr}
                  onChangeText={(v) => setDurationMinStr(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  style={styles.durationInput}
                  maxLength={4}
                />
                <Text style={styles.durationUnit}>min</Text>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={styles.fieldLabel}>NOTES (OPTIONAL)</Text>
                <TextInput
                  value={sessionNotes}
                  onChangeText={setSessionNotes}
                  placeholder="Felt strong on presses, energy was high..."
                  placeholderTextColor={palette.inkMuted}
                  style={styles.metaInput}
                  maxLength={200}
                />
              </View>
            </View>

            {/* Exercises Header */}
            <View style={styles.exSectionHead}>
              <Text style={styles.sectionTag}>
                EXERCISES &amp; SETS ({completedCount}/{totalCount})
              </Text>
              <View style={styles.exSectionBtns}>
                {blocks.length > 0 && completedCount < totalCount && (
                  <Pressable onPress={checkAllSets} style={styles.miniActionBtn}>
                    <CheckCheck size={13} color={palette.accent} strokeWidth={2.4} />
                    <Text style={styles.miniActionText}>All</Text>
                  </Pressable>
                )}
                <Pressable onPress={() => setPickerOpen(true)} style={styles.miniActionBtn}>
                  <Search size={13} color={palette.inkPrimary} strokeWidth={2.3} />
                  <Text style={[styles.miniActionText, { color: palette.inkPrimary }]}>
                    Add
                  </Text>
                </Pressable>
              </View>
            </View>

            {blocks.length === 0 ? (
              <Pressable onPress={() => setPickerOpen(true)} style={styles.emptyBox}>
                <Plus size={22} color={palette.accent} strokeWidth={2.2} />
                <Text style={styles.emptyTitle}>No exercises added</Text>
                <Text style={styles.emptySub}>Tap to add exercises from your offline library.</Text>
              </Pressable>
            ) : (
              blocks.map((block, bIdx) => {
                const meta = TRACKING_META_MAP[block.exercise.trackingType];
                const curMode = block.sets[0]?.loadMode ?? 'weight';
                return (
                  <View key={block.id} style={styles.card}>
                    <View style={styles.cardHead}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.exName} numberOfLines={1}>
                          {block.exercise.name}
                        </Text>
                        {block.supersetGroup ? (
                          <View style={styles.ssRow}>
                            <Link2 size={10} color={palette.accent} strokeWidth={2.4} />
                            <Text style={styles.ssText}>SUPERSET</Text>
                          </View>
                        ) : null}
                      </View>
                      <Pressable
                        onPress={() => setBlocks((p) => p.filter((_, i) => i !== bIdx))}
                        hitSlop={6}
                      >
                        <Trash2 size={15} color={palette.inkMuted} />
                      </Pressable>
                    </View>

                    <View style={styles.colHead}>
                      <Text style={[styles.colLbl, { width: 28, textAlign: 'center' }]}>SET</Text>
                      {meta.needsLoad &&
                        (block.exercise.isPinLoaded ? (
                          <Pressable
                            onPress={() => toggleBlockLoadMode(bIdx)}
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
                      <Text style={[styles.colLbl, { width: 40, textAlign: 'center' }]}>✓</Text>
                    </View>

                    {block.sets.map((s, sIdx) => {
                      const tStyle = getSetTypeStyle(s.setType, palette.accent, palette.accentSoft);
                      return (
                        <View key={s.id} style={styles.setRow}>
                          <Pressable
                            onPress={() => cycleSetType(bIdx, sIdx, s.setType)}
                            style={[
                              styles.setIdxWrap,
                              { backgroundColor: tStyle.bg, borderColor: tStyle.border },
                            ]}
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
                              placeholderTextColor={palette.inkMuted}
                              keyboardType="decimal-pad"
                              style={styles.input}
                            />
                          )}
                          {meta.needsReps && (
                            <TextInput
                              value={s.reps}
                              onChangeText={(v) =>
                                patchSet(bIdx, sIdx, { reps: v.replace(/[^0-9]/g, '') }, true)
                              }
                              placeholder={block.targetRepsHints?.[sIdx] ?? '10'}
                              placeholderTextColor={palette.inkMuted}
                              keyboardType="number-pad"
                              style={styles.input}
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
                              style={styles.input}
                            />
                          )}
                          <Pressable
                            onPress={() => {
                              void Haptics.selectionAsync();
                              patchSet(bIdx, sIdx, { completed: !s.completed }, false);
                            }}
                            style={[styles.checkBtn, s.completed && styles.checkBtnDone]}
                          >
                            <Check
                              size={15}
                              strokeWidth={2.8}
                              color={s.completed ? palette.accentInk : palette.inkMuted}
                            />
                          </Pressable>
                        </View>
                      );
                    })}

                    <Pressable onPress={() => addSet(bIdx)} style={styles.addSetBtn}>
                      <Plus size={13} color={palette.accent} strokeWidth={2.5} />
                      <Text style={styles.addSetText}>Add Set</Text>
                    </Pressable>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <Button3D
                label={editingSession ? 'Update Workout' : 'Save Workout'}
                onPress={() => void handleSave()}
                loading={saving}
              />
            </View>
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
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    headerTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 21,
      letterSpacing: -0.4,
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
    metaCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 15,
      gap: 12,
    },
    row2: {
      flexDirection: 'row',
      gap: 10,
    },
    row3: {
      flexDirection: 'row',
      gap: 8,
    },
    fieldWrap: {
      flex: 1,
      gap: 5,
    },
    fieldLabel: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.6,
    },
    metaInput: {
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 11,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
      fontVariant: ['tabular-nums'],
    },
    iconInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 10,
    },
    pickerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 10,
    },
    pickerText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      fontVariant: ['tabular-nums'],
    },
    iosPickerWrap: {
      backgroundColor: colors.bgElevated,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      overflow: 'hidden',
    },
    iosPickerDone: {
      alignItems: 'center',
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    iosPickerDoneText: {
      color: colors.accent,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
    iconInput: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
      paddingVertical: 0,
    },
    durationBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    durationLabel: {
      flex: 1,
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
    },
    durationInput: {
      minWidth: 52,
      textAlign: 'right',
      color: colors.accent,
      fontFamily: fonts.displayBold,
      fontSize: 16,
      paddingVertical: 0,
      fontVariant: ['tabular-nums'],
    },
    durationUnit: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
    },
    exSectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 2,
    },
    sectionTag: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      letterSpacing: 0.8,
    },
    exSectionBtns: {
      flexDirection: 'row',
      gap: 8,
    },
    miniActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    miniActionText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 11,
    },
    emptyBox: {
      paddingVertical: 30,
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.bgSurface,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    emptyTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    emptySub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 9,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    exName: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15.5,
    },
    ssRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    ssText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9,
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
      fontSize: 9.5,
    },
    setRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    setIdxWrap: {
      width: 28,
      height: 38,
      borderRadius: 8,
      borderWidth: 1.3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    setIdx: {
      fontFamily: fonts.monoBold,
      fontSize: 12.5,
    },
    input: {
      flex: 1,
      minHeight: 38,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 8,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 13.5,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    checkBtn: {
      width: 40,
      height: 38,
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
      gap: 5,
      alignSelf: 'flex-start',
      paddingTop: 2,
    },
    addSetText: {
      color: colors.accent,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: spacing.lg,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    cancelBtn: {
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    cancelText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
  });
