import * as Haptics from 'expo-haptics';
import { Check, ChevronDown, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button3D } from '../../components/Button3D';
import { TextField } from '../../components/TextField';
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  TRACKING_META_MAP,
  TRACKING_TYPES,
  type Exercise,
  type ExerciseInput,
  type ExerciseMuscleGroup,
  type LoadMode,
  type TrackingType,
} from '../../domain/exercise';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';

interface ExerciseFormModalProps {
  visible: boolean;
  editingExercise: Exercise | null;
  onClose: () => void;
  onSave: (input: ExerciseInput, editingId?: string) => Promise<void>;
}

export function ExerciseFormModal({
  visible,
  editingExercise,
  onClose,
  onSave,
}: ExerciseFormModalProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<ExerciseMuscleGroup>('chest');
  const [trackingType, setTrackingType] = useState<TrackingType>('weight_reps');
  const [equipment, setEquipment] = useState('');
  const [isPinLoaded, setIsPinLoaded] = useState(false);
  const [machineBrand, setMachineBrand] = useState('');
  const [defaultLoadMode, setDefaultLoadMode] = useState<LoadMode>('pin');
  const [formNotes, setFormNotes] = useState('');
  const [nameError, setNameError] = useState('');
  const [saving, setSaving] = useState(false);

  const [pickerOpen, setPickerOpen] = useState<'muscle' | 'tracking' | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (editingExercise) {
      setName(editingExercise.name);
      setMuscleGroup(editingExercise.muscleGroup);
      setTrackingType(editingExercise.trackingType);
      setEquipment(editingExercise.equipment ?? '');
      setIsPinLoaded(editingExercise.isPinLoaded);
      setMachineBrand(editingExercise.machineBrand ?? '');
      setDefaultLoadMode(editingExercise.defaultLoadMode);
      setFormNotes(editingExercise.formNotes ?? '');
    } else {
      setName('');
      setMuscleGroup('chest');
      setTrackingType('weight_reps');
      setEquipment('');
      setIsPinLoaded(false);
      setMachineBrand('');
      setDefaultLoadMode('pin');
      setFormNotes('');
    }
    setNameError('');
    setPickerOpen(null);
  }, [visible, editingExercise]);

  const handleSubmit = async () => {
    if (!name.trim() || name.trim().length < 2) {
      setNameError('Enter an exercise name (at least 2 characters).');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          muscleGroup,
          trackingType,
          equipment: equipment.trim() || null,
          isPinLoaded,
          machineBrand: isPinLoaded ? machineBrand.trim() || null : null,
          defaultLoadMode: isPinLoaded ? defaultLoadMode : 'weight',
          formNotes: formNotes.trim() || null,
        },
        editingExercise?.id,
      );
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
            <View style={styles.headerCopy}>
              <Text style={styles.title}>
                {editingExercise ? 'Edit Exercise' : 'Add Custom Exercise'}
              </Text>
              <Text style={styles.subtitle}>
                {editingExercise
                  ? 'Update details, tracking type, or pin-loaded settings.'
                  : 'Stored offline in your local database.'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <TextField
              label="Exercise Name"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (nameError) setNameError('');
              }}
              placeholder="e.g. Incline Dumbbell Press"
              error={nameError}
              maxLength={80}
            />

            {/* Muscle Group Dropdown */}
            <View style={styles.fieldWrap}>
              <Text style={styles.label}>
                Muscle Group / Category <Text style={styles.star}>*</Text>
              </Text>
              <Pressable
                onPress={() => setPickerOpen(pickerOpen === 'muscle' ? null : 'muscle')}
                style={[styles.selectBox, pickerOpen === 'muscle' && styles.selectBoxActive]}
              >
                <Text style={styles.selectValue}>{MUSCLE_GROUP_LABELS[muscleGroup]}</Text>
                <ChevronDown size={18} color={colors.inkSecondary} />
              </Pressable>
              {pickerOpen === 'muscle' && (
                <View style={styles.dropdownList}>
                  {MUSCLE_GROUPS.map((m) => {
                    const active = m.value === muscleGroup;
                    return (
                      <Pressable
                        key={m.value}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setMuscleGroup(m.value);
                          setPickerOpen(null);
                        }}
                        style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                      >
                        <Text style={[styles.dropdownText, active && styles.dropdownTextActive]}>
                          {m.label}
                        </Text>
                        {active && <Check size={15} color={colors.accentVolt} strokeWidth={3} />}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Tracking Type Dropdown (All 9 exact types) */}
            <View style={styles.fieldWrap}>
              <Text style={styles.label}>
                Tracking Type <Text style={styles.star}>*</Text>
              </Text>
              <Pressable
                onPress={() => setPickerOpen(pickerOpen === 'tracking' ? null : 'tracking')}
                style={[styles.selectBox, pickerOpen === 'tracking' && styles.selectBoxActive]}
              >
                <Text style={styles.selectValue}>{TRACKING_META_MAP[trackingType].label}</Text>
                <ChevronDown size={18} color={colors.inkSecondary} />
              </Pressable>
              {pickerOpen === 'tracking' && (
                <View style={styles.dropdownList}>
                  {TRACKING_TYPES.map((t) => {
                    const active = t.value === trackingType;
                    return (
                      <Pressable
                        key={t.value}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setTrackingType(t.value);
                          setPickerOpen(null);
                        }}
                        style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                      >
                        <Text style={[styles.dropdownText, active && styles.dropdownTextActive]}>
                          {t.label}
                        </Text>
                        {active && <Check size={15} color={colors.accentVolt} strokeWidth={3} />}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <TextField
              label="Equipment"
              optional
              value={equipment}
              onChangeText={setEquipment}
              placeholder="e.g. dumbbell, barbell, cable"
              maxLength={40}
            />

            {/* Pin-Loaded Machine Optional Toggle */}
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                setIsPinLoaded((prev) => !prev);
              }}
              style={[styles.toggleRow, isPinLoaded && styles.toggleRowActive]}
            >
              <View style={[styles.radio, isPinLoaded && styles.radioActive]}>
                {isPinLoaded && <Check size={12} color={colors.accentVoltInk} strokeWidth={3.2} />}
              </View>
              <View style={styles.toggleCopy}>
                <Text style={[styles.toggleTitle, isPinLoaded && { color: colors.accentVolt }]}>
                  Pin-loaded gym machine?
                </Text>
                <Text style={styles.toggleSub}>
                  Log by Pin # or weight when stacks have no labels.
                </Text>
              </View>
            </Pressable>

            {isPinLoaded && (
              <View style={styles.pinExtras}>
                <View style={styles.fieldWrap}>
                  <Text style={styles.label}>Default logging mode</Text>
                  <View style={styles.modeRow}>
                    {(
                      [
                        { id: 'pin', label: 'PIN #' },
                        { id: 'weight', label: 'WEIGHT' },
                      ] as const
                    ).map((opt) => {
                      const active = defaultLoadMode === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setDefaultLoadMode(opt.id);
                          }}
                          style={[styles.modePill, active && styles.modePillActive]}
                        >
                          <Text style={[styles.modeText, active && styles.modeTextActive]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <TextField
                  label="Machine Brand / Station"
                  optional
                  value={machineBrand}
                  onChangeText={setMachineBrand}
                  placeholder="e.g. Life Fitness, Hammer Strength"
                  maxLength={50}
                />
              </View>
            )}

            <TextField
              label="Form Notes / Cue"
              optional
              value={formNotes}
              onChangeText={setFormNotes}
              placeholder="e.g. Seat height 4, elbows tucked"
              maxLength={140}
            />
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <View style={styles.saveWrap}>
              <Button3D
                label={editingExercise ? 'Save Changes' : 'Save Exercise'}
                onPress={() => void handleSubmit()}
                loading={saving}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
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
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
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
    flexGrow: 0,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: 16,
  },
  fieldWrap: {
    gap: 7,
  },
  label: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  star: {
    color: colors.accentVolt,
  },
  selectBox: {
    minHeight: 52,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectBoxActive: {
    borderColor: colors.accentVolt,
    backgroundColor: colors.bgElevated,
  },
  selectValue: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
  },
  dropdownList: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  dropdownItemActive: {
    backgroundColor: colors.accentVoltSoft,
  },
  dropdownText: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyMedium,
    fontSize: 14.5,
  },
  dropdownTextActive: {
    color: colors.accentVolt,
    fontFamily: fonts.bodyBold,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
  },
  toggleRowActive: {
    borderColor: colors.accentVolt,
    backgroundColor: colors.bgElevated,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    backgroundColor: colors.accentVolt,
    borderColor: colors.accentVolt,
  },
  toggleCopy: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  toggleSub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
  },
  pinExtras: {
    gap: 14,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modePill: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillActive: {
    backgroundColor: colors.accentVolt,
    borderColor: colors.accentVolt,
  },
  modeText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 11.5,
    letterSpacing: 0.7,
  },
  modeTextActive: {
    color: colors.accentVoltInk,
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
