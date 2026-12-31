import * as Haptics from 'expo-haptics';
import {
  AlarmClock,
  Bell,
  Clock,
  ExternalLink,
  Plus,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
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
import { GritDateTimePickerModal } from '../../components/GritDateTimePickerModal';
import { gritAlert } from '../../components/GritDialog';
import { createClientId } from '../../domain/exercise';
import {
  formatHabitTime12h,
  formatReminderDaysLabel,
  HABIT_CATEGORIES,
  HABIT_COLORS,
  HABIT_ICON_KEYS,
  HABIT_UNIT_PRESETS,
  type Habit,
  type HabitDirection,
  type HabitIconKey,
  type HabitKind,
  type HabitReminderTime,
  type HabitRepeatGoal,
} from '../../domain/habits';
import { DAY_SHORT_LABELS } from '../../domain/reminders';
import {
  openExactAlarmSettings,
  requestNotificationPermissions,
} from '../../services/notificationService';
import type { SaveHabitInput } from '../../storage/habitRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { HabitIcon } from './HabitIcon';

interface HabitWizardModalProps {
  visible: boolean;
  editingHabit: Habit | null;
  defaultKind?: HabitKind;
  defaultRepeatGoal?: HabitRepeatGoal;
  onClose: () => void;
  onSave: (input: SaveHabitInput) => Promise<void>;
}

/**
 * Single-sheet Gritlog Habit Composer — designed natively around Gritlog's
 * monochrome surfaces + active accent, focused on discipline, recovery, sleep,
 * and lifestyle habits (without duplicating dedicated Water, Steps, Workouts, or Fuel trackers).
 */
export function HabitWizardModal({
  visible,
  editingHabit,
  defaultKind = 'tick',
  defaultRepeatGoal = 'daily',
  onClose,
  onSave,
}: HabitWizardModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<HabitKind>('tick');
  const [direction, setDirection] = useState<HabitDirection>('build');
  const [repeatGoal, setRepeatGoal] = useState<HabitRepeatGoal>('daily');
  const [targetStr, setTargetStr] = useState('1');
  const [unit, setUnit] = useState('min');
  const [category, setCategory] = useState<string>('Discipline');
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [addingCustomCat, setAddingCustomCat] = useState(false);
  const [customCatInput, setCustomCatInput] = useState('');

  const [icon, setIcon] = useState<HabitIconKey>('check');
  const [color, setColor] = useState<string>(palette.accent);

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTimes, setReminderTimes] = useState<HabitReminderTime[]>([]);
  const [draftHour, setDraftHour] = useState(9);
  const [draftMinute, setDraftMinute] = useState(0);
  const [draftDays, setDraftDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [timePickerOpen, setTimePickerOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAddingCustomCat(false);
    setCustomCatInput('');

    if (editingHabit) {
      setName(editingHabit.name);
      setKind(editingHabit.kind);
      setDirection(editingHabit.direction);
      setRepeatGoal(editingHabit.repeatGoal);
      setTargetStr(String(editingHabit.targetValue));
      setUnit(editingHabit.unit ?? 'min');
      setCategory(editingHabit.category);
      if (!(HABIT_CATEGORIES as readonly string[]).includes(editingHabit.category)) {
        setCustomCategories([editingHabit.category]);
      } else {
        setCustomCategories([]);
      }
      setIcon(
        HABIT_ICON_KEYS.includes(editingHabit.icon) ? editingHabit.icon : 'check',
      );
      setColor(editingHabit.color);
      setReminderEnabled(editingHabit.reminderEnabled);
      setReminderTimes(editingHabit.reminderTimes);
      setDraftHour(9);
      setDraftMinute(0);
      setDraftDays([0, 1, 2, 3, 4, 5, 6]);
    } else {
      setName('');
      setKind(defaultKind);
      setDirection('build');
      setRepeatGoal(defaultKind === 'measurable' ? 'daily' : defaultRepeatGoal);
      setTargetStr(
        defaultKind === 'measurable'
          ? '20'
          : defaultRepeatGoal === 'weekly'
            ? '3'
            : defaultRepeatGoal === 'multiple'
              ? '2'
              : '1',
      );
      setUnit('min');
      setCategory('Discipline');
      setCustomCategories([]);
      setIcon(defaultKind === 'measurable' ? 'target' : 'check');
      setColor(palette.accent);
      setReminderEnabled(false);
      setReminderTimes([]);
      setDraftHour(9);
      setDraftMinute(0);
      setDraftDays([0, 1, 2, 3, 4, 5, 6]);
    }
  }, [visible, editingHabit, defaultKind, defaultRepeatGoal, palette.accent]);

  const allCategories = [...HABIT_CATEGORIES, ...customCategories];
  const hasAnyAlarm = reminderTimes.some((t) => t.alarm);

  const timeDateFromHM = (hour: number, minute: number) => {
    const d = new Date();
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  const handleToggleMasterReminder = async (next: boolean) => {
    void Haptics.selectionAsync();
    if (next) {
      const perm = await requestNotificationPermissions();
      if (!perm.granted) {
        gritAlert(
          'Notifications Disabled',
          'Enable notifications in Android Settings to schedule habit alerts.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => void Linking.openSettings() },
          ],
        );
        return;
      }
    }
    setReminderEnabled(next);
  };

  const handleAddTime = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (
      reminderTimes.some((t) => t.hour === draftHour && t.minute === draftMinute)
    ) {
      gritAlert('Duplicate Time', 'That alert time is already scheduled.');
      return;
    }
    const perm = await requestNotificationPermissions();
    if (!perm.granted) {
      gritAlert(
        'Notifications Disabled',
        'Enable notifications in Android Settings so alerts fire on time.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ],
      );
      return;
    }
    setReminderEnabled(true);
    setReminderTimes((prev) => [
      ...prev,
      {
        id: createClientId('ht'),
        hour: draftHour,
        minute: draftMinute,
        days: draftDays.length > 0 ? draftDays : [0, 1, 2, 3, 4, 5, 6],
        alarm: false,
      },
    ]);
  };

  const handleToggleDraftDay = (dayIdx: number) => {
    void Haptics.selectionAsync();
    setDraftDays((prev) => {
      if (prev.includes(dayIdx)) {
        return prev.length > 1 ? prev.filter((d) => d !== dayIdx) : prev;
      }
      return [...prev, dayIdx].sort((a, b) => a - b);
    });
  };

  const handleAddCustomCategory = () => {
    const clean = customCatInput.trim();
    if (!clean) {
      setAddingCustomCat(false);
      return;
    }
    if (!allCategories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setCustomCategories((prev) => [...prev, clean]);
    }
    setCategory(clean);
    setCustomCatInput('');
    setAddingCustomCat(false);
    void Haptics.selectionAsync();
  };

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      gritAlert('Name Required', 'Enter a short name for this habit.');
      return;
    }

    let finalEnabled = reminderEnabled && reminderTimes.length > 0;
    if (finalEnabled) {
      const perm = await requestNotificationPermissions();
      if (!perm.granted) {
        finalEnabled = false;
        gritAlert(
          'Saved Without Alerts',
          'Notifications are disabled on this device. Enable them anytime in Android Settings.',
        );
      }
    }

    const parsedTarget =
      kind === 'tick' && repeatGoal === 'daily'
        ? 1
        : Math.max(1, parseFloat(targetStr) || 1);

    setSaving(true);
    try {
      await onSave({
        id: editingHabit?.id,
        name: cleanName,
        kind,
        direction: kind === 'tick' ? direction : 'build',
        repeatGoal: kind === 'measurable' ? 'daily' : repeatGoal,
        targetValue: parsedTarget,
        unit: kind === 'measurable' ? unit.trim() || null : null,
        category: category || 'Discipline',
        icon,
        color,
        reminderEnabled: finalEnabled,
        reminderTimes,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>
              {editingHabit ? 'Edit Habit' : 'New Habit'}
            </Text>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close habit composer"
            >
              <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Name + Inline Icon Badge */}
            <View style={styles.nameCard}>
              <View
                style={[
                  styles.inlineIconBox,
                  {
                    backgroundColor: withAlpha(color, 0.16),
                    borderColor: withAlpha(color, 0.45),
                  },
                ]}
              >
                <HabitIcon name={icon} size={20} color={color} strokeWidth={2.3} />
              </View>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={
                  direction === 'quit'
                    ? 'e.g. No Late-Night Scrolling'
                    : 'e.g. Read 20 Pages'
                }
                placeholderTextColor={palette.inkMuted}
                selectionColor={palette.accent}
                style={styles.nameInput}
                maxLength={40}
              />
            </View>

            {/* Mode Segmented Toggle: Check-in vs Quota */}
            <View style={styles.block}>
              <Text style={styles.label}>TRACKING MODE</Text>
              <View style={styles.segRow}>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setKind('tick');
                  }}
                  style={[styles.segBtn, kind === 'tick' && styles.segBtnActive]}
                >
                  <Text style={[styles.segText, kind === 'tick' && styles.segTextActive]}>
                    Check-in
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setKind('measurable');
                    setRepeatGoal('daily');
                    if (targetStr === '1') setTargetStr('20');
                  }}
                  style={[styles.segBtn, kind === 'measurable' && styles.segBtnActive]}
                >
                  <Text
                    style={[
                      styles.segText,
                      kind === 'measurable' && styles.segTextActive,
                    ]}
                  >
                    Quota
                  </Text>
                </Pressable>
              </View>

              {kind === 'tick' ? (
                <View style={styles.subToggleRow}>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setDirection('build');
                    }}
                    style={[
                      styles.dirPill,
                      direction === 'build' && {
                        borderColor: palette.accent,
                        backgroundColor: withAlpha(palette.accent, 0.14),
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dirPillText,
                        direction === 'build' && { color: palette.accent },
                      ]}
                    >
                      Build Routine
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setDirection('quit');
                    }}
                    style={[
                      styles.dirPill,
                      direction === 'quit' && {
                        borderColor: palette.error,
                        backgroundColor: withAlpha(palette.error, 0.14),
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dirPillText,
                        direction === 'quit' && { color: palette.error },
                      ]}
                    >
                      Avoid Habit
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.quotaBox}>
                  <View style={styles.row2}>
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={styles.subLabel}>DAILY TARGET</Text>
                      <TextInput
                        value={targetStr}
                        onChangeText={(v) => setTargetStr(v.replace(/[^0-9.]/g, ''))}
                        keyboardType="decimal-pad"
                        placeholder="20"
                        placeholderTextColor={palette.inkMuted}
                        style={styles.input}
                        maxLength={6}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={styles.subLabel}>UNIT</Text>
                      <TextInput
                        value={unit}
                        onChangeText={setUnit}
                        placeholder="min"
                        placeholderTextColor={palette.inkMuted}
                        style={styles.input}
                        maxLength={14}
                      />
                    </View>
                  </View>
                  <View style={styles.chipWrap}>
                    {HABIT_UNIT_PRESETS.map((u) => {
                      const active = unit.trim().toLowerCase() === u;
                      return (
                        <Pressable
                          key={u}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setUnit(u);
                          }}
                          style={[
                            styles.chip,
                            active && {
                              borderColor: palette.accent,
                              backgroundColor: withAlpha(palette.accent, 0.15),
                            },
                          ]}
                        >
                          <Text style={[styles.chipText, active && { color: palette.accent }]}>
                            {u}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            {/* Cadence (for Check-in habits) */}
            {kind === 'tick' && (
              <View style={styles.block}>
                <Text style={styles.label}>CADENCE</Text>
                <View style={styles.segRow}>
                  {(
                    [
                      { key: 'daily', label: 'Daily' },
                      { key: 'multiple', label: 'Multi / Day' },
                      { key: 'weekly', label: 'Weekly' },
                    ] as { key: HabitRepeatGoal; label: string }[]
                  ).map((opt) => {
                    const active = repeatGoal === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setRepeatGoal(opt.key);
                          if (opt.key === 'daily') setTargetStr('1');
                          else if (targetStr === '1') setTargetStr('3');
                        }}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text style={[styles.segText, active && styles.segTextActive]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {repeatGoal !== 'daily' && (
                  <View style={styles.targetRow}>
                    <Text style={styles.targetLabel}>
                      {repeatGoal === 'multiple' ? 'Check-ins per day' : 'Days per week'}
                    </Text>
                    <TextInput
                      value={targetStr}
                      onChangeText={(v) => setTargetStr(v.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      style={styles.targetInput}
                      maxLength={2}
                    />
                  </View>
                )}
              </View>
            )}

            {/* Icon & Accent Color */}
            <View style={styles.block}>
              <Text style={styles.label}>ICON &amp; COLOR</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.iconStrip}
              >
                {HABIT_ICON_KEYS.map((key) => {
                  const active = icon === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setIcon(key);
                      }}
                      style={[
                        styles.iconTile,
                        active && {
                          backgroundColor: withAlpha(color, 0.2),
                          borderColor: color,
                        },
                      ]}
                    >
                      <HabitIcon
                        name={key}
                        size={18}
                        color={active ? color : palette.inkSecondary}
                        strokeWidth={2.1}
                      />
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.colorRow}>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setColor(palette.accent);
                  }}
                  style={[
                    styles.colorOuter,
                    color.toLowerCase() === palette.accent.toLowerCase() && {
                      borderColor: palette.inkPrimary,
                      borderWidth: 2,
                    },
                  ]}
                  accessibilityLabel="Theme accent"
                >
                  <View style={[styles.colorDot, { backgroundColor: palette.accent }]} />
                </Pressable>
                {HABIT_COLORS.filter(
                  (s) => s.hex.toLowerCase() !== palette.accent.toLowerCase(),
                )
                  .slice(0, 7)
                  .map((swatch) => {
                    const active = color.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <Pressable
                        key={swatch.id}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setColor(swatch.hex);
                        }}
                        style={[
                          styles.colorOuter,
                          active && { borderColor: palette.inkPrimary, borderWidth: 2 },
                        ]}
                        accessibilityLabel={swatch.label}
                      >
                        <View style={[styles.colorDot, { backgroundColor: swatch.hex }]} />
                      </Pressable>
                    );
                  })}
              </View>
            </View>

            {/* Category */}
            <View style={styles.block}>
              <Text style={styles.label}>FOCUS AREA</Text>
              <View style={styles.chipWrap}>
                {allCategories.map((cat) => {
                  const active = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setCategory(cat);
                      }}
                      style={[
                        styles.chip,
                        active && {
                          borderColor: palette.accent,
                          backgroundColor: withAlpha(palette.accent, 0.16),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && { color: palette.inkPrimary },
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
                {!addingCustomCat && (
                  <Pressable
                    onPress={() => setAddingCustomCat(true)}
                    style={[
                      styles.chip,
                      styles.addCatChip,
                      { borderColor: withAlpha(palette.accent, 0.55) },
                    ]}
                  >
                    <Plus size={12} color={palette.accent} strokeWidth={2.6} />
                    <Text style={[styles.chipText, { color: palette.accent }]}>Custom</Text>
                  </Pressable>
                )}
              </View>
              {addingCustomCat && (
                <View style={styles.customCatRow}>
                  <TextInput
                    value={customCatInput}
                    onChangeText={setCustomCatInput}
                    placeholder="Custom focus area"
                    placeholderTextColor={palette.inkMuted}
                    style={[styles.input, { flex: 1 }]}
                    maxLength={18}
                    autoFocus
                  />
                  <Pressable
                    onPress={handleAddCustomCategory}
                    style={[styles.addCatBtn, { backgroundColor: palette.accent }]}
                  >
                    <Text style={[styles.addCatBtnText, { color: palette.accentInk }]}>
                      Add
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>

            {/* Scheduled Alerts */}
            <View style={styles.alertCard}>
              <View style={styles.alertHead}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Bell size={15} color={palette.accent} strokeWidth={2.2} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={styles.alertTitle}>Scheduled Alerts</Text>
                    <Text style={styles.alertSub}>
                      Add daily check-in times. Toggle Alarm for high-priority alerts.
                    </Text>
                  </View>
                </View>
                <Switch
                  value={reminderEnabled}
                  onValueChange={(next) => void handleToggleMasterReminder(next)}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                  thumbColor={palette.inkPrimary}
                />
              </View>

              <View style={styles.addSlotRow}>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setTimePickerOpen(true);
                  }}
                  style={styles.timeBtn}
                >
                  <Clock size={15} color={palette.accent} strokeWidth={2.2} />
                  <Text style={styles.timeBtnVal}>
                    {formatHabitTime12h(draftHour, draftMinute)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleAddTime()}
                  style={[styles.addSlotBtn, { backgroundColor: palette.accent }]}
                >
                  <Plus size={15} color={palette.accentInk} strokeWidth={2.7} />
                  <Text style={[styles.addSlotText, { color: palette.accentInk }]}>
                    Add Time
                  </Text>
                </Pressable>
              </View>

              <View style={styles.daysRow}>
                {DAY_SHORT_LABELS.map((lbl, idx) => {
                  const active = draftDays.includes(idx);
                  return (
                    <Pressable
                      key={`${lbl}-${idx}`}
                      onPress={() => handleToggleDraftDay(idx)}
                      style={[
                        styles.dayCircle,
                        active && {
                          backgroundColor: palette.accent,
                          borderColor: palette.accent,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          active && { color: palette.accentInk },
                        ]}
                      >
                        {lbl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {reminderTimes.map((slot) => (
                <View key={slot.id} style={styles.slotCard}>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={styles.slotTime}>
                      {formatHabitTime12h(slot.hour, slot.minute)}
                    </Text>
                    <Text style={styles.slotDays}>
                      {formatReminderDaysLabel(slot.days)}
                    </Text>
                  </View>
                  <View style={styles.alarmWrap}>
                    <AlarmClock
                      size={13}
                      color={slot.alarm ? palette.accent : palette.inkMuted}
                      strokeWidth={2.2}
                    />
                    <Text style={[styles.alarmLabel, slot.alarm && { color: palette.accent }]}>
                      Alarm
                    </Text>
                    <Switch
                      value={slot.alarm}
                      onValueChange={(v) =>
                        setReminderTimes((prev) =>
                          prev.map((t) => (t.id === slot.id ? { ...t, alarm: v } : t)),
                        )
                      }
                      trackColor={{ false: palette.borderStrong, true: palette.accent }}
                      thumbColor={palette.inkPrimary}
                    />
                  </View>
                  <Pressable
                    onPress={() =>
                      setReminderTimes((prev) => prev.filter((t) => t.id !== slot.id))
                    }
                    hitSlop={8}
                    accessibilityLabel="Remove alert time"
                  >
                    <X size={16} color={palette.inkMuted} strokeWidth={2.4} />
                  </Pressable>
                </View>
              ))}

              {Platform.OS === 'android' && hasAnyAlarm && (
                <Pressable
                  onPress={() => void openExactAlarmSettings()}
                  style={styles.alarmPermRow}
                >
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={styles.alarmPermTitle}>Alarms &amp; reminders access</Text>
                    <Text style={styles.alarmPermSub}>
                      Allow exact alarms in Android Settings for precise timing.
                    </Text>
                  </View>
                  <ExternalLink size={14} color={palette.inkSecondary} strokeWidth={2.2} />
                </Pressable>
              )}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Button3D
              label={editingHabit ? 'Save Changes' : 'Create Habit'}
              loading={saving}
              onPress={() => void handleSave()}
            />
          </View>
        </View>

        <GritDateTimePickerModal
          visible={timePickerOpen}
          mode="time"
          title="Alert Time"
          value={timeDateFromHM(draftHour, draftMinute)}
          onConfirm={(picked) => {
            setTimePickerOpen(false);
            setDraftHour(picked.getHours());
            setDraftMinute(picked.getMinutes());
          }}
          onCancel={() => setTimePickerOpen(false)}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.74)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: '90%',
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
    },
    sheetHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    sheetTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 20,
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
      gap: 16,
      paddingBottom: 26,
    },
    nameCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.4,
      borderColor: colors.borderStrong,
      borderRadius: radius.lg,
      padding: 10,
    },
    inlineIconBox: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      borderWidth: 1.2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nameInput: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16.5,
      paddingVertical: 8,
    },
    block: {
      gap: 9,
    },
    label: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.8,
    },
    subLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.6,
    },
    segRow: {
      flexDirection: 'row',
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 3,
      gap: 3,
    },
    segBtn: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: radius.sm,
      alignItems: 'center',
    },
    segBtnActive: {
      backgroundColor: colors.accent,
    },
    segText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyBold,
      fontSize: 12.5,
      includeFontPadding: false,
    },
    segTextActive: {
      color: colors.accentInk,
    },
    subToggleRow: {
      flexDirection: 'row',
      gap: 8,
    },
    dirPill: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    dirPillText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 12.5,
      includeFontPadding: false,
    },
    quotaBox: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 12,
      gap: 10,
    },
    row2: {
      flexDirection: 'row',
      gap: 10,
    },
    input: {
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 14,
    },
    targetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 13,
      paddingVertical: 9,
    },
    targetLabel: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 13.5,
    },
    targetInput: {
      width: 64,
      minHeight: 36,
      textAlign: 'center',
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderColor: colors.borderStrong,
      borderRadius: radius.sm,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 14.5,
    },
    iconStrip: {
      gap: 7,
      paddingVertical: 2,
    },
    iconTile: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    colorRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 2,
    },
    colorOuter: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    colorDot: {
      width: 22,
      height: 22,
      borderRadius: 11,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    chip: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.1,
      borderColor: colors.borderSubtle,
    },
    addCatChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    chipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
      includeFontPadding: false,
    },
    customCatRow: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    addCatBtn: {
      minHeight: 42,
      paddingHorizontal: 15,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addCatBtnText: {
      fontFamily: fonts.displayBold,
      fontSize: 13,
    },
    alertCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.3,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 12,
    },
    alertHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    alertTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 14.5,
    },
    alertSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
      lineHeight: 15,
    },
    addSlotRow: {
      flexDirection: 'row',
      gap: 9,
    },
    timeBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      minHeight: 42,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderColor: colors.borderStrong,
    },
    timeBtnVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 14,
      fontVariant: ['tabular-nums'],
    },
    addSlotBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingHorizontal: 14,
      minHeight: 42,
      borderRadius: radius.sm,
    },
    addSlotText: {
      fontFamily: fonts.displayBold,
      fontSize: 13,
      includeFontPadding: false,
    },
    daysRow: {
      flexDirection: 'row',
      gap: 5,
    },
    dayCircle: {
      flex: 1,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      includeFontPadding: false,
    },
    slotCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    slotTime: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 14,
      fontVariant: ['tabular-nums'],
    },
    slotDays: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11,
    },
    alarmWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    alarmLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    alarmPermRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.md,
      padding: 11,
    },
    alarmPermTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 12.5,
    },
    alarmPermSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 11,
      lineHeight: 15,
    },
    footer: {
      paddingHorizontal: spacing.lg,
      paddingVertical: 14,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      backgroundColor: colors.bgCanvas,
    },
  });
