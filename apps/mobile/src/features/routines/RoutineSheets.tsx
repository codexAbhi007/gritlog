import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  Check,
  HelpCircle,
  Info,
  Link2,
  RefreshCw,
  Timer,
  Trash2,
  Unlink2,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button3D } from '../../components/Button3D';
import { formatRestLabel, getSetTypeStyle, type SetType } from '../../domain/routine';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

const SET_TYPE_OPTIONS: {
  value: SetType;
  badge: string;
  title: string;
  description: string;
}[] = [
  {
    value: 'warmup',
    badge: 'W',
    title: 'Warm Up Set',
    description: 'Lighter prep sets before working weight to warm up joints and groove technique.',
  },
  {
    value: 'normal',
    badge: '1',
    title: 'Normal Set',
    description: 'Standard working set taken near target reps (typically RIR 1–2) to build strength and muscle.',
  },
  {
    value: 'failure',
    badge: 'F',
    title: 'Failure Set',
    description: 'Pushed safely to RIR 0 where you cannot complete another clean rep with good form.',
  },
  {
    value: 'drop',
    badge: 'D',
    title: 'Drop Set',
    description: 'Immediately reduce weight after reaching fatigue and continue for extra reps without resting.',
  },
];

interface SetTypeSheetProps {
  visible: boolean;
  currentType: SetType;
  canRemove: boolean;
  onSelectType: (type: SetType) => void;
  onRemoveSet: () => void;
  onClose: () => void;
}

export function SetTypeSheet({
  visible,
  currentType,
  canRemove,
  onSelectType,
  onRemoveSet,
  onClose,
}: SetTypeSheetProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [expandedInfo, setExpandedInfo] = useState<SetType | null>(null);

  useEffect(() => {
    if (!visible) setExpandedInfo(null);
  }, [visible]);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Select Set Type</Text>

          <View style={styles.list}>
            {SET_TYPE_OPTIONS.map((opt) => {
              const tStyle = getSetTypeStyle(opt.value, colors.accentVolt, colors.accentVoltSoft);
              const selected = currentType === opt.value;
              const showHelp = expandedInfo === opt.value;
              return (
                <View key={opt.value} style={styles.setOptWrap}>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      onSelectType(opt.value);
                      onClose();
                    }}
                    style={[styles.rowBtn, selected && { backgroundColor: tStyle.bg }]}
                  >
                    <View
                      style={[
                        styles.typeBadge,
                        { backgroundColor: tStyle.bg, borderColor: tStyle.border },
                      ]}
                    >
                      <Text style={[styles.typeBadgeText, { color: tStyle.text }]}>{opt.badge}</Text>
                    </View>
                    <Text style={styles.rowTitle}>{opt.title}</Text>
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        void Haptics.selectionAsync();
                        setExpandedInfo((cur) => (cur === opt.value ? null : opt.value));
                      }}
                      hitSlop={8}
                      accessibilityLabel={`Explain ${opt.title}`}
                    >
                      <HelpCircle
                        size={19}
                        color={showHelp ? colors.accentVolt : colors.inkMuted}
                        strokeWidth={2.2}
                      />
                    </Pressable>
                  </Pressable>
                  {showHelp && <Text style={styles.helpCopy}>{opt.description}</Text>}
                </View>
              );
            })}

            <Pressable
              disabled={!canRemove}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onRemoveSet();
                onClose();
              }}
              style={[styles.rowBtn, styles.removeRow, !canRemove && styles.rowDisabled]}
            >
              <View style={styles.removeIconWrap}>
                <X size={18} color={colors.error} strokeWidth={2.6} />
              </View>
              <Text style={[styles.rowTitle, { color: colors.error }]}>Remove Set</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface ExerciseOptionsSheetProps {
  visible: boolean;
  exerciseName: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isSupersetted: boolean;
  canAddSuperset: boolean;
  onViewDetails?: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onReplace: () => void;
  onToggleSuperset: () => void;
  onRemove: () => void;
  onClose: () => void;
}

export function ExerciseOptionsSheet({
  visible,
  exerciseName,
  canMoveUp,
  canMoveDown,
  isSupersetted,
  canAddSuperset,
  onViewDetails,
  onMoveUp,
  onMoveDown,
  onReplace,
  onToggleSuperset,
  onRemove,
  onClose,
}: ExerciseOptionsSheetProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.sheetSubTitle} numberOfLines={1}>
            {exerciseName}
          </Text>

          <View style={styles.list}>
            {onViewDetails && (
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  onClose();
                  onViewDetails();
                }}
                style={styles.rowBtn}
              >
                <Info size={18} color={colors.accent} strokeWidth={2.3} />
                <Text style={styles.rowTitle}>Exercise Details</Text>
              </Pressable>
            )}

            <Pressable
              disabled={!canMoveUp}
              onPress={() => {
                onMoveUp();
                onClose();
              }}
              style={[styles.rowBtn, !canMoveUp && styles.rowDisabled]}
            >
              <ArrowUp size={18} color={colors.inkPrimary} strokeWidth={2.3} />
              <Text style={styles.rowTitle}>Move Up</Text>
            </Pressable>

            <Pressable
              disabled={!canMoveDown}
              onPress={() => {
                onMoveDown();
                onClose();
              }}
              style={[styles.rowBtn, !canMoveDown && styles.rowDisabled]}
            >
              <ArrowDown size={18} color={colors.inkPrimary} strokeWidth={2.3} />
              <Text style={styles.rowTitle}>Move Down</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onReplace();
              }}
              style={styles.rowBtn}
            >
              <RefreshCw size={18} color={colors.inkPrimary} strokeWidth={2.3} />
              <Text style={styles.rowTitle}>Replace Exercise</Text>
            </Pressable>

            <Pressable
              disabled={!isSupersetted && !canAddSuperset}
              onPress={() => {
                onToggleSuperset();
                onClose();
              }}
              style={[
                styles.rowBtn,
                !isSupersetted && !canAddSuperset && styles.rowDisabled,
              ]}
            >
              {isSupersetted ? (
                <Unlink2 size={18} color={colors.accentVolt} strokeWidth={2.3} />
              ) : (
                <Link2 size={18} color={colors.accentVolt} strokeWidth={2.3} />
              )}
              <Text style={styles.rowTitle}>
                {isSupersetted ? 'Remove from Superset' : 'Add to Superset'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onRemove();
                onClose();
              }}
              style={[styles.rowBtn, styles.removeRow]}
            >
              <Trash2 size={18} color={colors.error} strokeWidth={2.3} />
              <Text style={[styles.rowTitle, { color: colors.error }]}>Remove Exercise</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const REST_PRESETS = [0, 30, 45, 60, 90, 120, 180];

interface CustomRestSheetProps {
  visible: boolean;
  exerciseName: string;
  universalDefaultSec: number;
  customRestSec: number | null;
  onSave: (value: number | null) => void;
  onClose: () => void;
}

export function CustomRestSheet({
  visible,
  exerciseName,
  universalDefaultSec,
  customRestSec,
  onSave,
  onClose,
}: CustomRestSheetProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [customInput, setCustomInput] = useState('');

  useEffect(() => {
    if (!visible) return;
    setCustomInput(customRestSec !== null && customRestSec > 0 ? String(customRestSec) : '');
  }, [visible, customRestSec]);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.restHeader}>
            <Timer size={18} color={colors.accentVolt} strokeWidth={2.4} />
            <Text style={styles.sheetTitle}>Exercise Rest Timer</Text>
          </View>
          <Text style={styles.sheetHint} numberOfLines={1}>
            {exerciseName} · Default: {formatRestLabel(universalDefaultSec)}
          </Text>

          {/* Use Default button */}
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              onSave(null);
              onClose();
            }}
            style={[styles.defaultBtn, customRestSec === null && styles.presetActive]}
          >
            <Text
              style={[
                styles.presetText,
                customRestSec === null && { color: colors.accentVoltInk },
              ]}
            >
              Use Default ({formatRestLabel(universalDefaultSec)})
            </Text>
          </Pressable>

          {/* Preset grid */}
          <View style={styles.presetGrid}>
            {REST_PRESETS.map((sec) => {
              const active = customRestSec === sec;
              return (
                <Pressable
                  key={sec}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onSave(sec);
                    onClose();
                  }}
                  style={[styles.presetChip, active && styles.presetActive]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      active && { color: colors.accentVoltInk },
                    ]}
                  >
                    {sec === 0 ? 'OFF (0s)' : formatRestLabel(sec)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Custom seconds input */}
          <View style={styles.customRestRow}>
            <TextInput
              value={customInput}
              onChangeText={(v) => setCustomInput(v.replace(/[^0-9]/g, ''))}
              placeholder="Custom sec (e.g. 75)"
              placeholderTextColor={colors.inkMuted}
              keyboardType="number-pad"
              style={styles.customInput}
              maxLength={4}
            />
            <Pressable
              onPress={() => {
                const parsed = parseInt(customInput, 10);
                onSave(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
                onClose();
              }}
              style={styles.applyBtn}
            >
              <Text style={styles.applyText}>Set</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface ExerciseNoteSheetProps {
  visible: boolean;
  exerciseName: string;
  initialNote: string;
  onSave: (note: string) => void;
  onClose: () => void;
}

export function ExerciseNoteSheet({
  visible,
  exerciseName,
  initialNote,
  onSave,
  onClose,
}: ExerciseNoteSheetProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    if (visible) setNote(initialNote);
  }, [visible, initialNote]);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Exercise Note</Text>
          <Text style={styles.sheetHint} numberOfLines={1}>
            {exerciseName}
          </Text>

          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Seat height, grip width, pause tempo, cues..."
            placeholderTextColor={colors.inkMuted}
            multiline
            numberOfLines={3}
            style={styles.noteInput}
            maxLength={240}
            textAlignVertical="top"
          />

          <View style={styles.noteActions}>
            {note.length > 0 && (
              <Pressable
                onPress={() => {
                  onSave('');
                  onClose();
                }}
                style={styles.clearBtn}
              >
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            )}
            <View style={{ flex: 1 }}>
              <Button3D
                label="Save Note"
                onPress={() => {
                  onSave(note.trim());
                  onClose();
                }}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface ScheduleDaySheetProps {
  visible: boolean;
  weekdayFull: string;
  selectedDayId: string | null;
  days: { id: string; title: string; focusAreas: string }[];
  onSelect: (dayId: string | null) => void;
  onClose: () => void;
}

export function ScheduleDaySheet({
  visible,
  weekdayFull,
  selectedDayId,
  days,
  onSelect,
  onClose,
}: ScheduleDaySheetProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Assign {weekdayFull}</Text>

          <View style={styles.list}>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                onSelect(null);
                onClose();
              }}
              style={[styles.rowBtn, !selectedDayId && { backgroundColor: colors.bgElevated }]}
            >
              <Text
                style={[
                  styles.rowTitle,
                  !selectedDayId && { color: colors.inkPrimary, fontFamily: fonts.bodyBold },
                ]}
              >
                Rest Day
              </Text>
              {!selectedDayId && (
                <Check size={18} color={colors.inkSecondary} strokeWidth={2.6} />
              )}
            </Pressable>

            {days.map((d) => {
              const active = selectedDayId === d.id;
              return (
                <Pressable
                  key={d.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onSelect(d.id);
                    onClose();
                  }}
                  style={[styles.rowBtn, active && { backgroundColor: colors.accentVoltSoft }]}
                >
                  <View style={styles.schedOptionTextWrap}>
                    <Text
                      style={[
                        styles.schedOptionTitle,
                        active && { color: colors.accentVolt, fontFamily: fonts.bodyBold },
                      ]}
                      numberOfLines={1}
                    >
                      {d.title}
                    </Text>
                  </View>
                  {active && <Check size={18} color={colors.accentVolt} strokeWidth={2.6} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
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
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
      paddingHorizontal: spacing.lg,
      paddingTop: 12,
      paddingBottom: 28,
      gap: 12,
    },
    handle: {
      alignSelf: 'center',
      width: 42,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderStrong,
      marginBottom: 4,
    },
    sheetTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 19,
      letterSpacing: -0.3,
    },
    sheetSubTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 17,
      paddingBottom: 2,
    },
    sheetHint: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      marginTop: -6,
    },
    list: {
      gap: 4,
    },
    setOptWrap: {
      gap: 4,
    },
    rowBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 13,
      paddingHorizontal: 10,
      borderRadius: radius.md,
    },
    removeRow: {
      marginTop: 4,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      borderRadius: 0,
      paddingTop: 15,
    },
    rowDisabled: {
      opacity: 0.4,
    },
    typeBadge: {
      width: 28,
      height: 28,
      borderRadius: 8,
      borderWidth: 1.4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    typeBadgeText: {
      fontFamily: fonts.monoBold,
      fontSize: 13,
    },
    removeIconWrap: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowTitle: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 15.5,
    },
    helpCopy: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
      paddingHorizontal: 12,
      paddingBottom: 8,
      marginTop: -2,
    },
    restHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    defaultBtn: {
      paddingVertical: 11,
      paddingHorizontal: 14,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    presetGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    presetChip: {
      minWidth: '22%',
      flexGrow: 1,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    presetActive: {
      backgroundColor: colors.accentVolt,
      borderColor: colors.accentVolt,
    },
    presetText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 12,
    },
    customRestRow: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'center',
    },
    customInput: {
      flex: 1,
      minHeight: 46,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 14,
    },
    applyBtn: {
      minHeight: 46,
      paddingHorizontal: 22,
      borderRadius: radius.md,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.5,
      borderColor: colors.accentVolt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    applyText: {
      color: colors.accentVolt,
      fontFamily: fonts.displayBold,
      fontSize: 14,
    },
    noteInput: {
      minHeight: 92,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 14,
      lineHeight: 20,
    },
    noteActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    clearBtn: {
      paddingHorizontal: 14,
      paddingVertical: 14,
    },
    clearText: {
      color: colors.error,
      fontFamily: fonts.bodyBold,
      fontSize: 14,
    },
    schedOptionTextWrap: {
      flex: 1,
    },
    schedOptionTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 15.5,
    },
  });
