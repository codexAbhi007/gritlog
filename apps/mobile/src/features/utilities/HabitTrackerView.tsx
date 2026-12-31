import * as Haptics from 'expo-haptics';
import {
  Bell,
  Check,
  Minus,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { gritAlert } from '../../components/GritDialog';
import { GritSpinner } from '../../components/Loaders';
import { getLocalDateString } from '../../domain/exercise';
import {
  computeHabitBestStreak,
  computeHabitRecentRate,
  computeHabitStreak,
  formatHabitValue,
  getWeekTotalForHabit,
  isHabitDoneForDay,
  type Habit,
} from '../../domain/habits';
import { syncAllHabitNotifications } from '../../services/notificationService';
import {
  adjustHabitLogValue,
  getHabitLogsMap,
  listHabits,
  saveHabit,
  setHabitLogValue,
  softDeleteHabit,
  toggleTickHabitForDate,
  type SaveHabitInput,
} from '../../storage/habitRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { HabitIcon } from './HabitIcon';
import { HabitWizardModal } from './HabitWizardModal';

type HabitFilterTab = 'all' | 'daily' | 'weekly' | 'quota';

const HEATMAP_WEEKS = 14;
const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const WEEKDAY_SHORT: Record<number, string> = {
  1: 'M',
  3: 'W',
  5: 'F',
};

interface HabitTrackerViewProps {
  onChanged?: () => void;
}

export function HabitTrackerView({ onChanged }: HabitTrackerViewProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<HabitFilterTab>('all');
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logsMap, setLogsMap] = useState<Record<string, Record<string, number>>>({});

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [menuHabit, setMenuHabit] = useState<Habit | null>(null);

  const [valueHabit, setValueHabit] = useState<Habit | null>(null);
  const [valueDate, setValueDate] = useState<string>(getLocalDateString());
  const [valueInput, setValueInput] = useState('');

  const sinceDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 370);
    return getLocalDateString(d);
  }, []);

  const refresh = useCallback(async () => {
    const [list, lmap] = await Promise.all([
      listHabits(),
      getHabitLogsMap(sinceDate),
    ]);
    setHabits(list);
    setLogsMap(lmap);
    setLoading(false);
  }, [sinceDate]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const todayStr = getLocalDateString();

  const filteredHabits = useMemo(() => {
    if (tab === 'quota') return habits.filter((h) => h.kind === 'measurable');
    if (tab === 'weekly') return habits.filter((h) => h.kind === 'tick' && h.repeatGoal === 'weekly');
    if (tab === 'daily') return habits.filter((h) => h.kind === 'tick' && h.repeatGoal !== 'weekly');
    return habits;
  }, [habits, tab]);

  const tabCounts = useMemo(
    () => ({
      all: habits.length,
      daily: habits.filter((h) => h.kind === 'tick' && h.repeatGoal !== 'weekly').length,
      weekly: habits.filter((h) => h.kind === 'tick' && h.repeatGoal === 'weekly').length,
      quota: habits.filter((h) => h.kind === 'measurable').length,
    }),
    [habits],
  );

  const handleSaveHabit = async (input: SaveHabitInput) => {
    await saveHabit(input);
    const updated = await listHabits();
    setHabits(updated);
    await syncAllHabitNotifications(updated);
    setLogsMap(await getHabitLogsMap(sinceDate));
    onChanged?.();
  };

  const handleDeleteHabit = (habit: Habit) => {
    setMenuHabit(null);
    gritAlert('Delete Habit?', `Remove "${habit.name}" and hide its history?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteHabit(habit.id);
          const updated = await listHabits();
          setHabits(updated);
          await syncAllHabitNotifications(updated);
          onChanged?.();
        },
      },
    ]);
  };

  const handleToggleDay = async (habit: Habit, dateStr: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (habit.kind === 'tick' && habit.repeatGoal !== 'multiple') {
      await toggleTickHabitForDate(habit.id, dateStr);
    } else if (habit.kind === 'tick' && habit.repeatGoal === 'multiple') {
      const cur = logsMap[habit.id]?.[dateStr] ?? 0;
      const next = cur >= habit.targetValue ? 0 : cur + 1;
      await setHabitLogValue(habit.id, next, dateStr);
    } else {
      setValueHabit(habit);
      setValueDate(dateStr);
      const cur = logsMap[habit.id]?.[dateStr] ?? 0;
      setValueInput(cur > 0 ? String(cur) : '');
      return;
    }
    setLogsMap(await getHabitLogsMap(sinceDate));
    onChanged?.();
  };

  const handleAdjust = async (habit: Habit, delta: number) => {
    void Haptics.impactAsync(
      delta > 0 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft,
    );
    await adjustHabitLogValue(habit.id, delta, todayStr);
    setLogsMap(await getHabitLogsMap(sinceDate));
    onChanged?.();
  };

  const handleSaveCustomValue = async () => {
    if (!valueHabit) return;
    const raw = parseFloat(valueInput);
    const val = Number.isFinite(raw) ? Math.max(0, raw) : 0;
    await setHabitLogValue(valueHabit.id, val, valueDate);
    setValueHabit(null);
    setLogsMap(await getHabitLogsMap(sinceDate));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onChanged?.();
  };

  const gridMeta = useMemo(() => {
    const today = new Date();
    const todayKey = getLocalDateString(today);
    const totalCells = HEATMAP_WEEKS * 7;
    const end = new Date(today);
    end.setDate(today.getDate() + (6 - today.getDay()));
    const start = new Date(end);
    start.setDate(end.getDate() - (totalCells - 1));

    const rows: { dateStr: string; isFuture: boolean }[][] = Array.from(
      { length: 7 },
      () => [],
    );
    const monthLabels: (string | null)[] = Array(HEATMAP_WEEKS).fill(null);

    for (let w = 0; w < HEATMAP_WEEKS; w++) {
      let monthInCol: number | null = null;
      for (let r = 0; r < 7; r++) {
        const d = new Date(start);
        d.setDate(start.getDate() + w * 7 + r);
        const key = getLocalDateString(d);
        if (d.getDate() === 1) monthInCol = d.getMonth();
        rows[r].push({ dateStr: key, isFuture: key > todayKey });
      }
      if (monthInCol !== null) {
        monthLabels[w] = MONTH_SHORT[monthInCol];
      }
    }
    if (!monthLabels[0] && !monthLabels[1]) {
      monthLabels[0] = MONTH_SHORT[start.getMonth()];
    }
    if (HEATMAP_WEEKS > 1 && monthLabels[HEATMAP_WEEKS - 1]) {
      monthLabels[HEATMAP_WEEKS - 1] = null;
    }

    return { rows, monthLabels, todayKey };
  }, []);

  if (loading) {
    return (
      <View style={styles.loaderWrap}>
        <GritSpinner size={56} />
      </View>
    );
  }

  const doneTodayTotal = habits.filter((h) =>
    isHabitDoneForDay(h, logsMap[h.id]?.[todayStr] ?? 0),
  ).length;

  return (
    <View style={styles.root}>
      {/* Compact Header Summary + Pill Filter Row */}
      <View style={styles.topControls}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryMeta}>
            {habits.length === 0
              ? 'Discipline, recovery & lifestyle routines'
              : `${doneTodayTotal} of ${habits.length} completed today`}
          </Text>
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setEditingHabit(null);
              setComposerOpen(true);
            }}
            style={styles.newBtn}
          >
            <Plus size={14} color={palette.accentInk} strokeWidth={2.8} />
            <Text style={styles.newBtnText}>New</Text>
          </Pressable>
        </View>

        <View style={styles.filterRow}>
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'daily', label: 'Daily' },
              { key: 'weekly', label: 'Weekly' },
              { key: 'quota', label: 'Quotas' },
            ] as { key: HabitFilterTab; label: string }[]
          ).map((f) => {
            const active = tab === f.key;
            const cnt = tabCounts[f.key];
            return (
              <Pressable
                key={f.key}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setTab(f.key);
                }}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                  numberOfLines={1}
                >
                  {f.label}
                  {cnt > 0 ? ` ${cnt}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {filteredHabits.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Habits Here Yet</Text>
            <Text style={styles.emptySub}>
              Track sleep, mobility, reading, or habits to avoid — water, steps, workouts, and meals stay in their dedicated trackers.
            </Text>
            <Pressable
              onPress={() => {
                setEditingHabit(null);
                setComposerOpen(true);
              }}
              style={styles.emptyCta}
            >
              <Plus size={14} color={palette.accentInk} strokeWidth={2.7} />
              <Text style={styles.emptyCtaText}>Create Habit</Text>
            </Pressable>
          </View>
        ) : (
          filteredHabits.map((habit, idx) => {
            const habitLogs = logsMap[habit.id] ?? {};
            const todayVal = habitLogs[todayStr] ?? 0;
            const weekVal = getWeekTotalForHabit(habitLogs);
            const streak = computeHabitStreak(habit, habitLogs);
            const best = computeHabitBestStreak(habit, habitLogs);
            const rate = computeHabitRecentRate(habit, habitLogs);
            const doneToday = isHabitDoneForDay(habit, todayVal);
            const stepAmt =
              habit.kind === 'measurable' && habit.targetValue >= 20 ? 5 : 1;
            const progressCurrent =
              habit.repeatGoal === 'weekly' ? weekVal : todayVal;
            const progressPct = Math.min(
              100,
              Math.round((progressCurrent / Math.max(1, habit.targetValue)) * 100),
            );
            const inkOnHabit =
              habit.color.toLowerCase() === palette.accent.toLowerCase()
                ? palette.accentInk
                : '#0B0C0B';

            return (
              <Animated.View
                key={habit.id}
                entering={FadeInDown.delay(idx * 35).duration(220)}
                style={[
                  styles.habitCard,
                  doneToday && { borderColor: withAlpha(habit.color, 0.5) },
                ]}
              >
                {/* Header */}
                <View style={styles.habitHead}>
                  <View
                    style={[
                      styles.habitIconBox,
                      {
                        backgroundColor: withAlpha(habit.color, 0.14),
                        borderColor: withAlpha(habit.color, 0.3),
                      },
                    ]}
                  >
                    <HabitIcon name={habit.icon} size={17} color={habit.color} />
                  </View>

                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.nameRow}>
                      <Text style={styles.habitName} numberOfLines={1}>
                        {habit.name}
                      </Text>
                      {habit.direction === 'quit' && (
                        <View
                          style={[
                            styles.modeBadge,
                            { backgroundColor: withAlpha(palette.error, 0.16) },
                          ]}
                        >
                          <Text style={[styles.modeBadgeText, { color: palette.error }]}>
                            AVOID
                          </Text>
                        </View>
                      )}
                      {habit.kind === 'measurable' && (
                        <View
                          style={[
                            styles.modeBadge,
                            { backgroundColor: withAlpha(habit.color, 0.16) },
                          ]}
                        >
                          <Text style={[styles.modeBadgeText, { color: habit.color }]}>
                            QUOTA
                          </Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaText} numberOfLines={1}>
                        {habit.category}
                      </Text>
                      <Text style={styles.metaDot}>·</Text>
                      <Text style={styles.metaText}>
                        {habit.repeatGoal === 'weekly'
                          ? `${habit.targetValue}×/wk`
                          : habit.repeatGoal === 'multiple'
                            ? `${habit.targetValue}×/day`
                            : 'Daily'}
                      </Text>
                      {habit.reminderEnabled && habit.reminderTimes.length > 0 && (
                        <>
                          <Text style={styles.metaDot}>·</Text>
                          <Bell size={10} color={habit.color} strokeWidth={2.2} />
                        </>
                      )}
                    </View>
                  </View>

                  {/* Action Control */}
                  {habit.kind === 'tick' && habit.repeatGoal !== 'multiple' ? (
                    <Pressable
                      onPress={() => void handleToggleDay(habit, todayStr)}
                      style={[
                        styles.donePill,
                        doneToday
                          ? { backgroundColor: habit.color, borderColor: habit.color }
                          : {
                              backgroundColor: palette.bgElevated,
                              borderColor: palette.borderStrong,
                            },
                      ]}
                      accessibilityLabel={`Mark ${habit.name} ${doneToday ? 'incomplete' : 'done'}`}
                    >
                      <Check
                        size={14}
                        color={doneToday ? inkOnHabit : palette.inkMuted}
                        strokeWidth={2.8}
                      />
                      <Text
                        style={[
                          styles.donePillText,
                          { color: doneToday ? inkOnHabit : palette.inkSecondary },
                        ]}
                      >
                        {doneToday ? 'Done' : 'Log'}
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={styles.counterWrap}>
                      <Pressable
                        onPress={() => void handleAdjust(habit, -stepAmt)}
                        style={styles.counterBtn}
                      >
                        <Minus size={14} color={palette.inkPrimary} strokeWidth={2.4} />
                      </Pressable>
                      <Pressable
                        onPress={() => void handleAdjust(habit, stepAmt)}
                        style={[
                          styles.counterBtn,
                          {
                            backgroundColor: withAlpha(habit.color, 0.18),
                            borderColor: withAlpha(habit.color, 0.45),
                          },
                        ]}
                      >
                        <Plus size={14} color={habit.color} strokeWidth={2.6} />
                      </Pressable>
                    </View>
                  )}

                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setMenuHabit(habit);
                    }}
                    hitSlop={8}
                    style={styles.moreBtn}
                  >
                    <MoreVertical size={16} color={palette.inkMuted} strokeWidth={2.2} />
                  </Pressable>
                </View>

                {/* Progress Bar for Quota / Multi / Weekly */}
                {(habit.kind === 'measurable' || habit.repeatGoal !== 'daily') && (
                  <Pressable
                    onPress={() => {
                      if (habit.kind === 'measurable') {
                        setValueHabit(habit);
                        setValueDate(todayStr);
                        setValueInput(todayVal > 0 ? String(todayVal) : '');
                      }
                    }}
                    style={styles.progWrap}
                  >
                    <View style={styles.progTrack}>
                      <View
                        style={[
                          styles.progFill,
                          { width: `${progressPct}%`, backgroundColor: habit.color },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.progText,
                        { color: progressPct >= 100 ? habit.color : palette.inkSecondary },
                      ]}
                    >
                      {formatHabitValue(progressCurrent, habit.unit)} /{' '}
                      {formatHabitValue(habit.targetValue, habit.unit)}
                    </Text>
                  </Pressable>
                )}

                {/* Original Gritlog 3-Metric Strip */}
                <View style={styles.statsStrip}>
                  <View style={styles.statCell}>
                    <Text style={styles.statLbl}>STREAK</Text>
                    <Text style={[styles.statVal, streak > 0 && { color: habit.color }]}>
                      {streak}
                      {habit.repeatGoal === 'weekly' ? 'w' : 'd'}
                    </Text>
                  </View>
                  <View style={styles.statDiv} />
                  <View style={styles.statCell}>
                    <Text style={styles.statLbl}>BEST</Text>
                    <Text style={styles.statVal}>
                      {best}
                      {habit.repeatGoal === 'weekly' ? 'w' : 'd'}
                    </Text>
                  </View>
                  <View style={styles.statDiv} />
                  <View style={styles.statCell}>
                    <Text style={styles.statLbl}>
                      {habit.repeatGoal === 'weekly' ? '4W RATE' : '30D RATE'}
                    </Text>
                    <Text style={styles.statVal}>{rate}%</Text>
                  </View>
                </View>

                {/* Compact Consistency Grid (tap any square to toggle/backfill) */}
                <View style={styles.hmWrap}>
                  <View style={styles.hmMonthRow}>
                    <View style={styles.hmDayCol} />
                    <View style={styles.hmMonthCells}>
                      {gridMeta.monthLabels.map((lbl, cIdx) => (
                        <View key={`m-${cIdx}`} style={styles.hmMonthSlot}>
                          {lbl ? (
                            <Text style={styles.hmMonthText} numberOfLines={1}>
                              {lbl}
                            </Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.hmRows}>
                    {gridMeta.rows.map((row, rIdx) => (
                      <View key={`r-${rIdx}`} style={styles.hmRow}>
                        <View style={styles.hmDayCol}>
                          {WEEKDAY_SHORT[rIdx] ? (
                            <Text style={styles.hmDayText}>{WEEKDAY_SHORT[rIdx]}</Text>
                          ) : null}
                        </View>
                        <View style={styles.hmCells}>
                          {row.map((cell) => {
                            const val = habitLogs[cell.dateStr] ?? 0;
                            const target =
                              habit.kind === 'tick' && habit.repeatGoal !== 'multiple'
                                ? 1
                                : Math.max(1, habit.targetValue);
                            const ratio = val > 0 ? Math.min(1, val / target) : 0;
                            const opacity =
                              ratio === 0 ? 0 : ratio < 0.35 ? 0.32 : ratio < 0.7 ? 0.62 : 1;
                            const isToday = cell.dateStr === gridMeta.todayKey;

                            return (
                              <Pressable
                                key={cell.dateStr}
                                disabled={cell.isFuture}
                                onPress={() => void handleToggleDay(habit, cell.dateStr)}
                                style={[
                                  styles.hmCell,
                                  {
                                    backgroundColor:
                                      opacity > 0
                                        ? withAlpha(habit.color, opacity)
                                        : palette.bgElevated,
                                  },
                                  cell.isFuture && { opacity: 0.25 },
                                  isToday && {
                                    borderColor: palette.inkPrimary,
                                    borderWidth: 1.2,
                                  },
                                ]}
                              />
                            );
                          })}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      {/* Single-Sheet Habit Composer */}
      <HabitWizardModal
        visible={composerOpen}
        editingHabit={editingHabit}
        defaultKind={tab === 'quota' ? 'measurable' : 'tick'}
        defaultRepeatGoal={tab === 'weekly' ? 'weekly' : 'daily'}
        onClose={() => {
          setComposerOpen(false);
          setEditingHabit(null);
        }}
        onSave={handleSaveHabit}
      />

      {/* Action Menu */}
      <Modal
        visible={Boolean(menuHabit)}
        animationType="fade"
        transparent
        onRequestClose={() => setMenuHabit(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMenuHabit(null)}>
          <Pressable style={styles.menuSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.menuHead}>
              <Text style={styles.menuTitle} numberOfLines={1}>
                {menuHabit?.name}
              </Text>
              <Pressable onPress={() => setMenuHabit(null)} style={styles.menuClose}>
                <X size={16} color={palette.inkSecondary} strokeWidth={2.4} />
              </Pressable>
            </View>

            {menuHabit && menuHabit.kind === 'measurable' && (
              <Pressable
                onPress={() => {
                  const target = menuHabit;
                  setMenuHabit(null);
                  setValueHabit(target);
                  setValueDate(todayStr);
                  const cur = logsMap[target.id]?.[todayStr] ?? 0;
                  setValueInput(cur > 0 ? String(cur) : '');
                }}
                style={styles.menuRow}
              >
                <Plus size={17} color={palette.accent} strokeWidth={2.3} />
                <Text style={styles.menuRowText}>Log Custom Amount</Text>
              </Pressable>
            )}

            {menuHabit && (
              <Pressable
                onPress={() => {
                  const target = menuHabit;
                  setMenuHabit(null);
                  setEditingHabit(target);
                  setComposerOpen(true);
                }}
                style={styles.menuRow}
              >
                <Pencil size={17} color={palette.inkPrimary} strokeWidth={2.2} />
                <Text style={styles.menuRowText}>Edit Habit &amp; Alerts</Text>
              </Pressable>
            )}

            {menuHabit && (
              <Pressable
                onPress={() => handleDeleteHabit(menuHabit)}
                style={styles.menuRow}
              >
                <Trash2 size={17} color={palette.error} strokeWidth={2.2} />
                <Text style={[styles.menuRowText, { color: palette.error }]}>
                  Delete Habit
                </Text>
              </Pressable>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Quota Numeric Input Modal */}
      <Modal
        visible={Boolean(valueHabit)}
        animationType="fade"
        transparent
        onRequestClose={() => setValueHabit(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setValueHabit(null)}>
          <Pressable style={styles.valueCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.menuHead}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.menuTitle} numberOfLines={1}>
                  {valueHabit?.name}
                </Text>
                <Text style={styles.valueSub}>{valueDate}</Text>
              </View>
              <Pressable onPress={() => setValueHabit(null)} style={styles.menuClose}>
                <X size={16} color={palette.inkSecondary} strokeWidth={2.4} />
              </Pressable>
            </View>
            <View style={styles.valueInputRow}>
              <TextInput
                value={valueInput}
                onChangeText={(v) => setValueInput(v.replace(/[^0-9.]/g, ''))}
                placeholder="0"
                placeholderTextColor={palette.inkMuted}
                keyboardType="decimal-pad"
                style={styles.valueInput}
                autoFocus
                maxLength={7}
              />
              {valueHabit?.unit ? (
                <Text style={styles.valueUnit}>{valueHabit.unit}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => void handleSaveCustomValue()}
              style={[
                styles.valueSaveBtn,
                { backgroundColor: valueHabit?.color ?? palette.accent },
              ]}
            >
              <Text
                style={[
                  styles.valueSaveText,
                  {
                    color:
                      (valueHabit?.color ?? palette.accent).toLowerCase() ===
                      palette.accent.toLowerCase()
                        ? palette.accentInk
                        : '#0B0C0B',
                  },
                ]}
              >
                Save Entry
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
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
    loaderWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topControls: {
      paddingHorizontal: spacing.lg,
      paddingTop: 12,
      paddingBottom: 10,
      gap: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    summaryMeta: {
      flex: 1,
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    newBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.accent,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radius.pill,
    },
    newBtnText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 12,
      includeFontPadding: false,
    },
    filterRow: {
      flexDirection: 'row',
      gap: 6,
    },
    filterPill: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    filterPillActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    filterText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      includeFontPadding: false,
    },
    filterTextActive: {
      color: colors.accentInk,
    },
    scroll: {
      padding: spacing.lg,
      paddingBottom: 64,
      gap: 12,
    },
    emptyCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.4,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 22,
      alignItems: 'center',
      gap: 10,
      marginTop: 8,
    },
    emptyTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 17,
    },
    emptySub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      textAlign: 'center',
      lineHeight: 18,
    },
    emptyCta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.accent,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: radius.md,
      marginTop: 2,
    },
    emptyCtaText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 13,
      includeFontPadding: false,
    },
    habitCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.4,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 11,
    },
    habitHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    habitIconBox: {
      width: 38,
      height: 38,
      borderRadius: radius.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    habitName: {
      flexShrink: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15.5,
      includeFontPadding: false,
    },
    modeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 5,
    },
    modeBadgeText: {
      fontFamily: fonts.monoBold,
      fontSize: 8.5,
      letterSpacing: 0.4,
      includeFontPadding: false,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    metaText: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      includeFontPadding: false,
    },
    metaDot: {
      color: colors.inkMuted,
      fontSize: 10,
    },
    donePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: radius.sm,
      borderWidth: 1.2,
    },
    donePillText: {
      fontFamily: fonts.displayBold,
      fontSize: 11.5,
      includeFontPadding: false,
    },
    counterWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    counterBtn: {
      width: 30,
      height: 30,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    moreBtn: {
      paddingVertical: 4,
      paddingLeft: 1,
    },
    progWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    progTrack: {
      flex: 1,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    progFill: {
      height: 6,
      borderRadius: 3,
    },
    progText: {
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      fontVariant: ['tabular-nums'],
    },
    statsStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingVertical: 8,
    },
    statCell: {
      flex: 1,
      alignItems: 'center',
      gap: 1,
    },
    statDiv: {
      width: 1,
      height: 22,
      backgroundColor: colors.borderSubtle,
    },
    statLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 8.5,
      letterSpacing: 0.6,
    },
    statVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 13.5,
      fontVariant: ['tabular-nums'],
      includeFontPadding: false,
    },
    hmWrap: {
      gap: 3.5,
    },
    hmMonthRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    hmMonthCells: {
      flex: 1,
      flexDirection: 'row',
      gap: 3,
    },
    hmMonthSlot: {
      flex: 1,
      height: 11,
      overflow: 'visible',
      justifyContent: 'center',
    },
    hmMonthText: {
      position: 'absolute',
      left: 0,
      width: 30,
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 8.5,
      includeFontPadding: false,
    },
    hmRows: {
      gap: 3,
    },
    hmRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    hmDayCol: {
      width: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    hmDayText: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 8.5,
      includeFontPadding: false,
    },
    hmCells: {
      flex: 1,
      flexDirection: 'row',
      gap: 3,
    },
    hmCell: {
      flex: 1,
      aspectRatio: 1,
      borderRadius: 3,
      borderWidth: 0.5,
      borderColor: colors.borderSubtle,
    },
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      justifyContent: 'center',
      padding: spacing.lg,
    },
    menuSheet: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.4,
      borderColor: colors.borderStrong,
      borderRadius: radius.lg,
      padding: 14,
      gap: 4,
    },
    menuHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
      marginBottom: 4,
    },
    menuTitle: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    menuClose: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: colors.bgElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderRadius: radius.sm,
    },
    menuRowText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 14,
    },
    valueCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.4,
      borderColor: colors.borderStrong,
      borderRadius: radius.lg,
      padding: 16,
      gap: 14,
    },
    valueSub: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    valueInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    valueInput: {
      flex: 1,
      minHeight: 48,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.4,
      borderColor: colors.borderStrong,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 22,
      fontVariant: ['tabular-nums'],
    },
    valueUnit: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 14,
    },
    valueSaveBtn: {
      minHeight: 46,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    valueSaveText: {
      fontFamily: fonts.displayBold,
      fontSize: 14.5,
    },
  });
