import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { Clock, X } from 'lucide-react-native';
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

import { Button3D } from '../../components/Button3D';
import { gritAlert } from '../../components/GritDialog';
import { MEAL_PRESETS, MEAL_TAGS } from '../../domain/nutrition';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

function formatHhMm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatTime12(d: Date): string {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ampm}`;
}

interface LogMealModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    tag: string | null;
    mealTimeHhmm: string;
    notes: string | null;
  }) => Promise<void>;
}

export function LogMealModal({ visible, onClose, onCreate }: LogMealModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [name, setName] = useState('Breakfast');
  const [tag, setTag] = useState<string>('Breakfast');
  const [timeDate, setTimeDate] = useState<Date>(() => new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName('Breakfast');
    setTag('Breakfast');
    setTimeDate(new Date());
    setShowTimePicker(false);
    setNotes('');
  }, [visible]);

  const handleTimeChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowTimePicker(false);
    if (event.type === 'dismissed' || !selected) return;
    void Haptics.selectionAsync();
    setTimeDate(selected);
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      gritAlert('Meal Name Required', 'Pick a preset or enter a meal name.');
      return;
    }
    setSaving(true);
    try {
      await onCreate({
        name: name.trim(),
        tag: tag.trim() || null,
        mealTimeHhmm: formatHhMm(timeDate),
        notes: notes.trim() || null,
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
          <View style={styles.header}>
            <Text style={styles.title}>Log Meal</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.label}>QUICK PRESETS</Text>
            <View style={styles.chipWrap}>
              {MEAL_PRESETS.map((preset) => {
                const active = name === preset;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setName(preset);
                      if (MEAL_TAGS.includes(preset as (typeof MEAL_TAGS)[number])) {
                        setTag(preset);
                      }
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1.4, gap: 5 }}>
                <Text style={styles.label}>MEAL NAME</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Breakfast"
                  placeholderTextColor={palette.inkMuted}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={styles.label}>TIME</Text>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setShowTimePicker(true);
                  }}
                  style={styles.timeBtn}
                >
                  <Clock size={13} color={palette.accent} strokeWidth={2.2} />
                  <Text style={styles.timeText}>{formatTime12(timeDate)}</Text>
                </Pressable>
              </View>
            </View>

            {showTimePicker && Platform.OS === 'android' && (
              <DateTimePicker
                value={timeDate}
                mode="time"
                display="default"
                onChange={handleTimeChange}
              />
            )}

            {showTimePicker && Platform.OS === 'ios' && (
              <View style={styles.iosPickerWrap}>
                <DateTimePicker
                  value={timeDate}
                  mode="time"
                  display="spinner"
                  themeVariant={palette.isDark ? 'dark' : 'light'}
                  onChange={handleTimeChange}
                />
                <Pressable
                  onPress={() => setShowTimePicker(false)}
                  style={styles.iosDoneBtn}
                >
                  <Text style={styles.iosDoneText}>Done</Text>
                </Pressable>
              </View>
            )}

            <Text style={styles.label}>TAG</Text>
            <View style={styles.chipWrap}>
              {MEAL_TAGS.map((t) => {
                const active = tag === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setTag(active ? '' : t);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ gap: 5 }}>
              <Text style={styles.label}>NOTES (OPTIONAL)</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="e.g. Post-leg day shake"
                placeholderTextColor={palette.inkMuted}
                style={styles.input}
              />
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Button3D
              label="Create Meal"
              loading={saving}
              onPress={() => void handleSubmit()}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.68)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: '85%',
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderTopWidth: 1.5,
      borderColor: colors.borderStrong,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 20,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      padding: spacing.lg,
      gap: 12,
    },
    label: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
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
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
    },
    chipActive: {
      backgroundColor: withAlpha(colors.accent, 0.16),
      borderColor: colors.accent,
    },
    chipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    chipTextActive: {
      color: colors.accent,
    },
    row2: {
      flexDirection: 'row',
      gap: 10,
    },
    input: {
      minHeight: 42,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 11,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
    },
    timeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 42,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 11,
    },
    timeText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 12.5,
    },
    iosPickerWrap: {
      backgroundColor: colors.bgSurface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    iosDoneBtn: {
      alignItems: 'center',
      paddingVertical: 9,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    iosDoneText: {
      color: colors.accent,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
    footer: {
      paddingHorizontal: spacing.lg,
      paddingTop: 10,
      paddingBottom: 22,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
  });
