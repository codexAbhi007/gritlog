import * as Haptics from 'expo-haptics';
import {
  Calendar,
  ChevronDown,
  Dumbbell,
  FileText,
  Link2,
  MoreVertical,
  Plus,
  Search,
  Timer,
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
import { gritAlert } from '../../components/GritDialog';
import { TextField } from '../../components/TextField';
import { createClientId, TRACKING_META_MAP, type Exercise } from '../../domain/exercise';
import type { UnitSystem, WeekStart } from '../../domain/profile';
import {
  formatRestLabel,
  getSetTypeStyle,
  getWeekdayOrder,
  makeDefaultSet,
  WEEKDAY_LABELS,
  type PlannedSet,
  type Routine,
  type SetType,
  type WeekdayKey,
  type WeeklySchedule,
} from '../../domain/routine';
import { getActiveProgram } from '../../storage/programRepository';
import type { SaveRoutineInput } from '../../storage/routineRepository';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { ExercisePickerModal } from './ExercisePickerModal';
import {
  CustomRestSheet,
  ExerciseNoteSheet,
  ExerciseOptionsSheet,
  ScheduleDaySheet,
  SetTypeSheet,
} from './RoutineSheets';

interface DraftExercise {
  id: string;
  exercise: Exercise;
  sets: PlannedSet[];
  notes: string;
  customRestSec: number | null;
  supersetGroup: string | null;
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
  activeProgramName?: string | null;
  managedByProgramName?: string | null;
  onClose: () => void;
  onSave: (input: SaveRoutineInput) => Promise<void>;
}

const DEFAULT_DAY_TITLES = ['Push A', 'Pull A', 'Legs A', 'Upper A', 'Lower A', 'Day 6'];

export function RoutineEditorModal({
  visible,
  editingRoutine,
  units,
  weekStartsOn,
  activeProgramName = null,
  managedByProgramName = null,
  onClose,
  onSave,
}: RoutineEditorModalProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [liveActiveProgName, setLiveActiveProgName] = useState<string | null>(activeProgramName);

  // Universal rest timer (initialized OFF / 0 per spec)
  const [restEnabled, setRestEnabled] = useState(false);
  const [restSetsInput, setRestSetsInput] = useState('0');
  const [restExInput, setRestExInput] = useState('0');

  const [tab, setTab] = useState<'days' | 'schedule'>('days');
  const [days, setDays] = useState<DraftDay[]>([]);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklySchedule>({});
  const [repRangeMode, setRepRangeMode] = useState<Record<string, boolean>>({});

  // Modals & sheets
  const [pickerOpen, setPickerOpen] = useState(false);
  const [replacingExIdx, setReplacingExIdx] = useState<number | null>(null);
  const [setTypeTarget, setSetTypeTarget] = useState<{ exIdx: number; setIdx: number } | null>(null);
  const [exOptionsIdx, setExOptionsIdx] = useState<number | null>(null);
  const [restSheetIdx, setRestSheetIdx] = useState<number | null>(null);
  const [noteSheetIdx, setNoteSheetIdx] = useState<number | null>(null);
  const [schedulePickerWk, setSchedulePickerWk] = useState<WeekdayKey | null>(null);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const weekOrder = getWeekdayOrder(weekStartsOn);
  const weightUnit = units === 'imperial' ? 'LB' : 'KG';
  const universalDefaultSetsSec = restEnabled ? parseInt(restSetsInput, 10) || 0 : 0;

  useEffect(() => {
    if (!visible) return;
    setLiveActiveProgName(activeProgramName);
    void getActiveProgram().then((pos) => {
      setLiveActiveProgName(pos?.program.name ?? null);
    });
    setTab('days');
    setSelectedDayIdx(0);
    setError('');
    setReplacingExIdx(null);
    setSetTypeTarget(null);
    setExOptionsIdx(null);
    setRestSheetIdx(null);
    setNoteSheetIdx(null);
    setSchedulePickerWk(null);

    const rangeInit: Record<string, boolean> = {};
    if (editingRoutine) {
      setName(editingRoutine.name);
      setDescription(editingRoutine.description);
      setIsActive(editingRoutine.isActive);
      setRestEnabled(Boolean(editingRoutine.restEnabled));
      setRestSetsInput(String(editingRoutine.restBetweenSetsSec ?? 0));
      setRestExInput(String(editingRoutine.restBetweenExercisesSec ?? 0));
      setWeeklySchedule({ ...editingRoutine.weeklySchedule });
      setDays(
        editingRoutine.days.map((d) => ({
          id: d.id,
          title: d.title,
          focusAreas: d.focusAreas,
          exercises: d.exercises.map((item) => {
            if (item.sets.some((s) => s.targetRepsMax && s.targetRepsMax.trim().length > 0)) {
              rangeInit[item.id] = true;
            }
            return {
              id: item.id,
              exercise: item.exercise,
              notes: item.notes ?? '',
              customRestSec: item.customRestSec ?? null,
              supersetGroup: item.supersetGroup ?? null,
              sets:
                item.sets.length > 0
                  ? item.sets.map((s) => ({ ...s }))
                  : [makeDefaultSet('normal', item.exercise.defaultLoadMode)],
            };
          }),
        })),
      );
    } else {
      const d1 = `tmp_${createClientId('d')}`;
      setName('');
      setDescription('');
      setIsActive(false);
      setRestEnabled(false);
      setRestSetsInput('0');
      setRestExInput('0');
      setDays([{ id: d1, title: 'Day 1', focusAreas: '', exercises: [] }]);
      setWeeklySchedule({});
    }
    setRepRangeMode(rangeInit);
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

  const patchExercise = (exIdx: number, patch: Partial<DraftExercise>) => {
    if (!activeDay) return;
    patchActiveDay({
      exercises: activeDay.exercises.map((ex, i) => (i === exIdx ? { ...ex, ...patch } : ex)),
    });
  };

  const handlePickerSelect = (exercise: Exercise) => {
    if (!activeDay) return;
    if (replacingExIdx !== null) {
      const nextMode = exercise.isPinLoaded ? exercise.defaultLoadMode : 'weight';
      patchActiveDay({
        exercises: activeDay.exercises.map((item, i) =>
          i !== replacingExIdx
            ? item
            : {
                ...item,
                exercise,
                sets: item.sets.map((s) => ({ ...s, targetLoadMode: nextMode })),
              },
        ),
      });
      setReplacingExIdx(null);
      return;
    }

    const defaultMode = exercise.isPinLoaded ? exercise.defaultLoadMode : 'weight';
    const nextEx: DraftExercise = {
      id: `tmp_${createClientId('e')}`,
      exercise,
      notes: '',
      customRestSec: null,
      supersetGroup: null,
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

  const cleanOrphanSupersets = (list: DraftExercise[]): DraftExercise[] => {
    const counts = new Map<string, number>();
    for (const ex of list) {
      if (ex.supersetGroup) {
        counts.set(ex.supersetGroup, (counts.get(ex.supersetGroup) ?? 0) + 1);
      }
    }
    return list.map((ex) =>
      ex.supersetGroup && (counts.get(ex.supersetGroup) ?? 0) < 2
        ? { ...ex, supersetGroup: null }
        : ex,
    );
  };

  const removeExercise = (exIdx: number) => {
    if (!activeDay) return;
    void Haptics.selectionAsync();
    const next = activeDay.exercises.filter((_, i) => i !== exIdx);
    patchActiveDay({ exercises: cleanOrphanSupersets(next) });
  };

  const toggleSuperset = (exIdx: number) => {
    if (!activeDay) return;
    void Haptics.selectionAsync();
    const current = activeDay.exercises[exIdx];
    if (!current) return;

    if (current.supersetGroup) {
      const next = activeDay.exercises.map((ex, i) =>
        i === exIdx ? { ...ex, supersetGroup: null } : ex,
      );
      patchActiveDay({ exercises: cleanOrphanSupersets(next) });
      return;
    }

    const neighborIdx = exIdx + 1 < activeDay.exercises.length ? exIdx + 1 : exIdx - 1;
    if (neighborIdx < 0) return;
    const neighbor = activeDay.exercises[neighborIdx];
    const groupId = neighbor.supersetGroup ?? createClientId('ss');

    const next = activeDay.exercises.map((ex, i) =>
      i === exIdx || i === neighborIdx ? { ...ex, supersetGroup: groupId } : ex,
    );
    patchActiveDay({ exercises: next });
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

  const toggleRepRange = (exIdx: number) => {
    if (!activeDay) return;
    const ex = activeDay.exercises[exIdx];
    if (!ex) return;
    void Haptics.selectionAsync();
    const nextOn = !repRangeMode[ex.id];
    setRepRangeMode((prev) => ({ ...prev, [ex.id]: nextOn }));

    patchActiveDay({
      exercises: activeDay.exercises.map((item, i) => {
        if (i !== exIdx) return item;
        return {
          ...item,
          sets: item.sets.map((s) => {
            if (!nextOn) return { ...s, targetRepsMax: undefined };
            const base = parseInt(s.targetReps, 10) || 8;
            return { ...s, targetRepsMax: s.targetRepsMax || String(base + 2) };
          }),
        };
      }),
    });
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
      if (last?.targetRepsMax) next.targetRepsMax = last.targetRepsMax;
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
        restEnabled,
        restBetweenSetsSec: restEnabled ? Math.max(0, parseInt(restSetsInput, 10) || 0) : 0,
        restBetweenExercisesSec: restEnabled ? Math.max(0, parseInt(restExInput, 10) || 0) : 0,
        weeklySchedule,
        days: days.map((d) => ({
          id: d.id,
          title: d.title.trim() || 'Workout Day',
          focusAreas: d.focusAreas.trim(),
          exercises: d.exercises.map((ex) => ({
            id: ex.id,
            exerciseId: ex.exercise.id,
            notes: ex.notes.trim() || null,
            customRestSec: ex.customRestSec,
            supersetGroup: ex.supersetGroup,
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

  const activeSetTypeEx =
    setTypeTarget && activeDay ? activeDay.exercises[setTypeTarget.exIdx] : null;
  const activeSetTypeRow =
    activeSetTypeEx && setTypeTarget ? activeSetTypeEx.sets[setTypeTarget.setIdx] : null;
  const activeOptionsEx =
    exOptionsIdx !== null && activeDay ? activeDay.exercises[exOptionsIdx] : null;
  const activeRestEx =
    restSheetIdx !== null && activeDay ? activeDay.exercises[restSheetIdx] : null;
  const activeNoteEx =
    noteSheetIdx !== null && activeDay ? activeDay.exercises[noteSheetIdx] : null;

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
            <Pressable onPress={onClose} style={styles.iconBtn} accessibilityLabel="Close">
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

            {/* Active Toggle (hidden completely while routine belongs to a Program) */}
            {managedByProgramName ? (
              <View style={styles.activeRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.activeLabel}>Managed by Program</Text>
                  <Text style={{ color: colors.inkMuted, fontFamily: fonts.monoMedium, fontSize: 10.5 }}>
                    Part of {managedByProgramName} · Toggle unavailable
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.activeRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.activeLabel}>Set as Active Weekly Routine</Text>
                  {liveActiveProgName ? (
                    <Text style={{ color: colors.inkMuted, fontFamily: fonts.monoMedium, fontSize: 10.5 }}>
                      Active program: {liveActiveProgName}
                    </Text>
                  ) : null}
                </View>
                <Switch
                  value={isActive}
                  onValueChange={(v) => {
                    if (v && liveActiveProgName) {
                      gritAlert(
                        'Program Currently Active',
                        `"${liveActiveProgName}" is currently active on Today. Turn off the active program before enabling this standalone routine?`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Turn Off Program',
                            onPress: () => {
                              void Haptics.selectionAsync();
                              setIsActive(true);
                            },
                          },
                        ],
                      );
                      return;
                    }
                    void Haptics.selectionAsync();
                    setIsActive(v);
                  }}
                  trackColor={{ false: colors.borderStrong, true: colors.accentVolt }}
                  thumbColor={colors.inkPrimary}
                />
              </View>
            )}

            {/* Universal Rest Timer Card */}
            <View style={[styles.restCard, restEnabled && styles.restCardOn]}>
              <View style={styles.restTop}>
                <View style={styles.restTitleWrap}>
                  <Timer
                    size={16}
                    color={restEnabled ? colors.accentVolt : colors.inkSecondary}
                    strokeWidth={2.4}
                  />
                  <Text style={styles.activeLabel}>Universal Rest Timer</Text>
                </View>
                <Switch
                  value={restEnabled}
                  onValueChange={(v) => {
                    void Haptics.selectionAsync();
                    setRestEnabled(v);
                  }}
                  trackColor={{ false: colors.borderStrong, true: colors.accentVolt }}
                  thumbColor={colors.inkPrimary}
                />
              </View>

              {restEnabled && (
                <View style={styles.restInputsRow}>
                  <View style={styles.restInputCol}>
                    <Text style={styles.restInputLabel}>BETWEEN SETS (SEC)</Text>
                    <TextInput
                      value={restSetsInput}
                      onChangeText={(v) => setRestSetsInput(v.replace(/[^0-9]/g, ''))}
                      placeholder="0"
                      placeholderTextColor={colors.inkMuted}
                      keyboardType="number-pad"
                      style={styles.restInput}
                      maxLength={4}
                    />
                  </View>
                  <View style={styles.restInputCol}>
                    <Text style={styles.restInputLabel}>BETWEEN EXERCISES (SEC)</Text>
                    <TextInput
                      value={restExInput}
                      onChangeText={(v) => setRestExInput(v.replace(/[^0-9]/g, ''))}
                      placeholder="0"
                      placeholderTextColor={colors.inkMuted}
                      keyboardType="number-pad"
                      style={styles.restInput}
                      maxLength={4}
                    />
                  </View>
                </View>
              )}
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
                    <Pressable
                      onPress={() => {
                        setReplacingExIdx(null);
                        setPickerOpen(true);
                      }}
                      style={styles.addExBtn}
                    >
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
                        const curLoadMode =
                          item.sets[0]?.targetLoadMode ??
                          (item.exercise.isPinLoaded ? item.exercise.defaultLoadMode : 'weight');
                        const isRange = Boolean(repRangeMode[item.id]);
                        const hasCustomRest = item.customRestSec !== null;
                        const effectiveRest = hasCustomRest
                          ? item.customRestSec
                          : universalDefaultSetsSec;
                        const isSuperset = Boolean(item.supersetGroup);
                        let normalCounter = 0;

                        return (
                          <View
                            key={item.id}
                            style={[styles.exCard, isSuperset && styles.exCardSuperset]}
                          >
                            {/* Exercise Header */}
                            <View style={styles.exHead}>
                              <View style={[styles.exNum, isSuperset && styles.exNumSuperset]}>
                                {isSuperset ? (
                                  <Link2 size={12} color={colors.accentVolt} strokeWidth={2.6} />
                                ) : (
                                  <Text style={styles.exNumText}>{exIdx + 1}</Text>
                                )}
                              </View>
                              <View style={styles.exTitleCol}>
                                <Text style={styles.exName} numberOfLines={1}>
                                  {item.exercise.name}
                                </Text>
                                {isSuperset && (
                                  <Text style={styles.supersetTag}>SUPERSET</Text>
                                )}
                              </View>
                              <Pressable
                                onPress={() => {
                                  void Haptics.selectionAsync();
                                  setExOptionsIdx(exIdx);
                                }}
                                style={styles.moreBtn}
                                hitSlop={8}
                                accessibilityLabel="Exercise options"
                              >
                                <MoreVertical size={18} color={colors.inkSecondary} strokeWidth={2.3} />
                              </Pressable>
                            </View>

                            {/* Action Pills: Rest, Note, optional KG/PIN toggle */}
                            <View style={styles.pillRow}>
                              <Pressable
                                onPress={() => {
                                  void Haptics.selectionAsync();
                                  setRestSheetIdx(exIdx);
                                }}
                                style={[
                                  styles.actionPill,
                                  (hasCustomRest || (effectiveRest ?? 0) > 0) &&
                                    styles.actionPillHighlight,
                                ]}
                              >
                                <Timer
                                  size={13}
                                  color={
                                    hasCustomRest || (effectiveRest ?? 0) > 0
                                      ? colors.accentVolt
                                      : colors.inkSecondary
                                  }
                                  strokeWidth={2.3}
                                />
                                <Text
                                  style={[
                                    styles.actionPillText,
                                    (hasCustomRest || (effectiveRest ?? 0) > 0) && {
                                      color: colors.accentVolt,
                                    },
                                  ]}
                                >
                                  {hasCustomRest
                                    ? `Rest: ${formatRestLabel(item.customRestSec)}`
                                    : `Rest: ${formatRestLabel(effectiveRest)}`}
                                </Text>
                              </Pressable>

                              <Pressable
                                onPress={() => {
                                  void Haptics.selectionAsync();
                                  setNoteSheetIdx(exIdx);
                                }}
                                style={[
                                  styles.actionPill,
                                  item.notes.length > 0 && styles.actionPillHighlight,
                                ]}
                              >
                                <FileText
                                  size={13}
                                  color={
                                    item.notes.length > 0
                                      ? colors.accentVolt
                                      : colors.inkSecondary
                                  }
                                  strokeWidth={2.3}
                                />
                                <Text
                                  style={[
                                    styles.actionPillText,
                                    item.notes.length > 0 && { color: colors.accentVolt },
                                  ]}
                                >
                                  Note
                                </Text>
                              </Pressable>
                            </View>

                            {item.notes.length > 0 && (
                              <Text style={styles.notePreview} numberOfLines={2}>
                                {item.notes}
                              </Text>
                            )}

                            {/* Planned Sets Column Headers */}
                            <View style={styles.setHeader}>
                              <Text style={[styles.setColLbl, { width: 32, textAlign: 'center' }]}>
                                SET
                              </Text>
                              {meta.needsLoad &&
                                (item.exercise.isPinLoaded ? (
                                  <Pressable
                                    onPress={() =>
                                      toggleExerciseLoadMode(
                                        exIdx,
                                        curLoadMode === 'pin' ? 'weight' : 'pin',
                                      )
                                    }
                                    style={styles.loadHeaderToggle}
                                  >
                                    <Text style={styles.repHeaderToggleText}>
                                      {curLoadMode === 'pin' ? 'PIN' : weightUnit}
                                    </Text>
                                    <ChevronDown
                                      size={11}
                                      color={colors.accentVolt}
                                      strokeWidth={2.6}
                                    />
                                  </Pressable>
                                ) : (
                                  <Text
                                    style={[styles.setColLbl, { flex: 1, textAlign: 'center' }]}
                                  >
                                    {weightUnit}
                                  </Text>
                                ))}
                              {meta.needsReps && (
                                <Pressable
                                  onPress={() => toggleRepRange(exIdx)}
                                  style={styles.repHeaderToggle}
                                >
                                  <Text style={styles.repHeaderToggleText}>
                                    {isRange ? 'REP RANGE' : 'REPS'}
                                  </Text>
                                  <ChevronDown
                                    size={11}
                                    color={colors.accentVolt}
                                    strokeWidth={2.6}
                                  />
                                </Pressable>
                              )}
                              {meta.needsTime && (
                                <Text style={[styles.setColLbl, { flex: 1, textAlign: 'center' }]}>
                                  SEC
                                </Text>
                              )}
                            </View>

                            {/* Set Rows */}
                            {item.sets.map((s, setIdx) => {
                              const typeStyle = getSetTypeStyle(
                                s.setType,
                                colors.accentVolt,
                                colors.accentVoltSoft,
                              );
                              let badgeText = 'W';
                              if (s.setType === 'warmup') badgeText = 'W';
                              else if (s.setType === 'failure') badgeText = 'F';
                              else if (s.setType === 'drop') badgeText = 'D';
                              else {
                                normalCounter += 1;
                                badgeText = String(normalCounter);
                              }

                              return (
                                <View key={s.id} style={styles.setRow}>
                                  {/* Tappable badge opens Select Set Type sheet */}
                                  <Pressable
                                    onPress={() => {
                                      void Haptics.selectionAsync();
                                      setSetTypeTarget({ exIdx, setIdx });
                                    }}
                                    style={[
                                      styles.setBadge,
                                      {
                                        backgroundColor: typeStyle.bg,
                                        borderColor: typeStyle.border,
                                      },
                                    ]}
                                    accessibilityLabel={`Set ${badgeText} (${typeStyle.label}). Tap to change type or remove.`}
                                  >
                                    <Text style={[styles.setBadgeText, { color: typeStyle.text }]}>
                                      {badgeText}
                                    </Text>
                                  </Pressable>

                                  {meta.needsLoad && (
                                    <TextInput
                                      value={s.targetLoad}
                                      onChangeText={(v) =>
                                        patchSet(exIdx, setIdx, {
                                          targetLoad: v.replace(/[^0-9.]/g, ''),
                                        })
                                      }
                                      placeholder={curLoadMode === 'pin' ? 'Pin' : '-'}
                                      placeholderTextColor={colors.inkMuted}
                                      keyboardType="decimal-pad"
                                      style={styles.setInput}
                                    />
                                  )}

                                  {meta.needsReps &&
                                    (isRange ? (
                                      <View style={styles.rangeWrap}>
                                        <TextInput
                                          value={s.targetReps}
                                          onChangeText={(v) =>
                                            patchSet(exIdx, setIdx, {
                                              targetReps: v.replace(/[^0-9]/g, ''),
                                            })
                                          }
                                          placeholder="8"
                                          placeholderTextColor={colors.inkMuted}
                                          keyboardType="number-pad"
                                          style={styles.rangeInput}
                                        />
                                        <Text style={styles.rangeTo}>to</Text>
                                        <TextInput
                                          value={s.targetRepsMax ?? ''}
                                          onChangeText={(v) =>
                                            patchSet(exIdx, setIdx, {
                                              targetRepsMax: v.replace(/[^0-9]/g, ''),
                                            })
                                          }
                                          placeholder="10"
                                          placeholderTextColor={colors.inkMuted}
                                          keyboardType="number-pad"
                                          style={styles.rangeInput}
                                        />
                                      </View>
                                    ) : (
                                      <TextInput
                                        value={s.targetReps}
                                        onChangeText={(v) =>
                                          patchSet(exIdx, setIdx, {
                                            targetReps: v.replace(/[^0-9]/g, ''),
                                          })
                                        }
                                        placeholder="10"
                                        placeholderTextColor={colors.inkMuted}
                                        keyboardType="number-pad"
                                        style={[styles.setInput, { flex: 1.25 }]}
                                      />
                                    ))}

                                  {meta.needsTime && (
                                    <TextInput
                                      value={s.targetTimeSec}
                                      onChangeText={(v) =>
                                        patchSet(exIdx, setIdx, {
                                          targetTimeSec: v.replace(/[^0-9]/g, ''),
                                        })
                                      }
                                      placeholder="60"
                                      placeholderTextColor={colors.inkMuted}
                                      keyboardType="number-pad"
                                      style={styles.setInput}
                                    />
                                  )}
                                </View>
                              );
                            })}

                            <Pressable onPress={() => addSet(exIdx)} style={styles.addSetBtn}>
                              <Plus size={14} color={colors.accentVolt} strokeWidth={2.6} />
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
              /* Compact Weekly Schedule Table (Tap row to assign) */
              <View style={styles.scheduleWrap}>
                <Text style={styles.schedSummary}>
                  {weekOrder.filter((wk) => Boolean(weeklySchedule[wk])).length} training ·{' '}
                  {weekOrder.filter((wk) => !weeklySchedule[wk]).length} rest
                </Text>

                <View style={styles.schedTable}>
                  {weekOrder.map((wk, i) => {
                    const assignedId = weeklySchedule[wk] ?? null;
                    const assignedDay = assignedId
                      ? days.find((d) => d.id === assignedId) ?? null
                      : null;
                    const isLast = i === weekOrder.length - 1;
                    return (
                      <Pressable
                        key={wk}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setSchedulePickerWk(wk);
                        }}
                        style={[styles.schedRow, !isLast && styles.schedRowBorder]}
                      >
                        <Text style={styles.schedDay}>{WEEKDAY_LABELS[wk].full}</Text>
                        <View
                          style={[
                            styles.schedValuePill,
                            assignedDay && styles.schedValuePillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.schedValueText,
                              assignedDay && { color: colors.inkPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {assignedDay ? assignedDay.title : 'Rest'}
                          </Text>
                          <ChevronDown
                            size={14}
                            color={assignedDay ? colors.inkSecondary : colors.inkMuted}
                            strokeWidth={2.4}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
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

      {/* Exercise Picker (Add or Replace) */}
      <ExercisePickerModal
        visible={pickerOpen}
        onClose={() => {
          setPickerOpen(false);
          setReplacingExIdx(null);
        }}
        onSelect={handlePickerSelect}
      />

      {/* Select Set Type Sheet */}
      {setTypeTarget && activeSetTypeEx && activeSetTypeRow && (
        <SetTypeSheet
          visible
          currentType={activeSetTypeRow.setType}
          canRemove={activeSetTypeEx.sets.length > 1}
          onSelectType={(type: SetType) =>
            patchSet(setTypeTarget.exIdx, setTypeTarget.setIdx, { setType: type }, true)
          }
          onRemoveSet={() => removeSet(setTypeTarget.exIdx, setTypeTarget.setIdx)}
          onClose={() => setSetTypeTarget(null)}
        />
      )}

      {/* Exercise Options (⋮) Sheet */}
      {exOptionsIdx !== null && activeOptionsEx && activeDay && (
        <ExerciseOptionsSheet
          visible
          exerciseName={activeOptionsEx.exercise.name}
          canMoveUp={exOptionsIdx > 0}
          canMoveDown={exOptionsIdx < activeDay.exercises.length - 1}
          isSupersetted={Boolean(activeOptionsEx.supersetGroup)}
          canAddSuperset={activeDay.exercises.length >= 2}
          onMoveUp={() => moveExercise(exOptionsIdx, -1)}
          onMoveDown={() => moveExercise(exOptionsIdx, 1)}
          onReplace={() => {
            setReplacingExIdx(exOptionsIdx);
            setPickerOpen(true);
          }}
          onToggleSuperset={() => toggleSuperset(exOptionsIdx)}
          onRemove={() => removeExercise(exOptionsIdx)}
          onClose={() => setExOptionsIdx(null)}
        />
      )}

      {/* Custom Rest Timer Sheet */}
      {restSheetIdx !== null && activeRestEx && (
        <CustomRestSheet
          visible
          exerciseName={activeRestEx.exercise.name}
          universalDefaultSec={universalDefaultSetsSec}
          customRestSec={activeRestEx.customRestSec}
          onSave={(val) => patchExercise(restSheetIdx, { customRestSec: val })}
          onClose={() => setRestSheetIdx(null)}
        />
      )}

      {/* Exercise Note Sheet */}
      {noteSheetIdx !== null && activeNoteEx && (
        <ExerciseNoteSheet
          visible
          exerciseName={activeNoteEx.exercise.name}
          initialNote={activeNoteEx.notes}
          onSave={(note) => patchExercise(noteSheetIdx, { notes: note })}
          onClose={() => setNoteSheetIdx(null)}
        />
      )}

      {/* Weekly Schedule Day Picker Sheet */}
      {schedulePickerWk && (
        <ScheduleDaySheet
          visible
          weekdayFull={WEEKDAY_LABELS[schedulePickerWk].full}
          selectedDayId={weeklySchedule[schedulePickerWk] ?? null}
          days={days}
          onSelect={(dayId) =>
            setWeeklySchedule((prev) => ({ ...prev, [schedulePickerWk]: dayId }))
          }
          onClose={() => setSchedulePickerWk(null)}
        />
      )}
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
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
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconBtn: {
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
    restCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 12,
      gap: 12,
    },
    restCardOn: {
      borderColor: colors.accentVolt,
    },
    restTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    restTitleWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    restSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      marginTop: 1,
    },
    restInputsRow: {
      flexDirection: 'row',
      gap: 10,
      paddingTop: 2,
    },
    restInputCol: {
      flex: 1,
      gap: 5,
    },
    restInputLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.6,
    },
    restInput: {
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 15,
      fontVariant: ['tabular-nums'],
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
      padding: 13,
      gap: 9,
    },
    exCardSuperset: {
      borderLeftWidth: 4,
      borderLeftColor: colors.accentVolt,
    },
    exHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    exNum: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.accentVoltSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    exNumSuperset: {
      borderWidth: 1,
      borderColor: colors.accentVolt,
    },
    exNumText: {
      color: colors.accentVolt,
      fontFamily: fonts.monoBold,
      fontSize: 11,
    },
    exTitleCol: {
      flex: 1,
      gap: 1,
    },
    exName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 14.5,
    },
    supersetTag: {
      color: colors.accentVolt,
      fontFamily: fonts.monoBold,
      fontSize: 9,
      letterSpacing: 0.7,
    },
    moreBtn: {
      width: 30,
      height: 30,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pillRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 7,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    actionPillHighlight: {
      backgroundColor: colors.accentVoltSoft,
      borderColor: colors.accentVolt,
    },
    actionPillText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
    },
    notePreview: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
      lineHeight: 17,
      fontStyle: 'italic',
      paddingHorizontal: 2,
    },
    loadSwitch: {
      flexDirection: 'row',
      backgroundColor: colors.bgElevated,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      padding: 2,
      gap: 2,
      marginLeft: 'auto',
    },
    loadSwitchBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    loadSwitchBtnActive: {
      backgroundColor: colors.accentVolt,
    },
    loadSwitchText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.5,
    },
    loadSwitchTextActive: {
      color: colors.accentVoltInk,
    },
    setHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 4,
    },
    setColLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.7,
    },
    loadHeaderToggle: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      paddingVertical: 2,
    },
    repHeaderToggle: {
      flex: 1.25,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      paddingVertical: 2,
    },
    repHeaderToggleText: {
      color: colors.accentVolt,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.6,
    },
    setRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    setBadge: {
      width: 32,
      height: 36,
      borderRadius: radius.sm,
      borderWidth: 1.4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    setBadgeText: {
      fontFamily: fonts.monoBold,
      fontSize: 13,
      fontVariant: ['tabular-nums'],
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
      fontSize: 13.5,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    rangeWrap: {
      flex: 1.25,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    rangeInput: {
      flex: 1,
      minHeight: 38,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 6,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 13.5,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    rangeTo: {
      color: colors.inkMuted,
      fontFamily: fonts.bodySemiBold,
      fontSize: 11.5,
    },
    addSetBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      marginTop: 4,
      paddingVertical: 9,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    addSetText: {
      color: colors.accentVolt,
      fontFamily: fonts.bodyBold,
      fontSize: 12.5,
    },
    scheduleWrap: {
      gap: 10,
    },
    schedSummary: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 11,
      letterSpacing: 0.4,
    },
    schedTable: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      overflow: 'hidden',
    },
    schedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    schedRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    schedDay: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 15,
    },
    schedValuePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      maxWidth: 160,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radius.sm,
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    schedValuePillActive: {
      backgroundColor: colors.bgElevated,
      borderColor: colors.borderStrong,
    },
    schedValueText: {
      flexShrink: 1,
      color: colors.inkMuted,
      fontFamily: fonts.bodySemiBold,
      fontSize: 13,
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
