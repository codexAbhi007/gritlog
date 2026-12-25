import * as Haptics from 'expo-haptics';
import {
  Activity,
  Edit3,
  Plus,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react-native';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button3D } from '../../components/Button3D';
import {
  capitalizeWords,
  formatLogSummary,
  MUSCLE_GROUP_LABELS,
  TRACKING_META_MAP,
  type Exercise,
  type ExerciseLog,
} from '../../domain/exercise';
import type { UnitSystem } from '../../domain/profile';
import { colors, fonts, radius, spacing } from '../../theme/tokens';

interface ExerciseDetailModalProps {
  exercise: Exercise | null;
  logs: ExerciseLog[];
  units: UnitSystem;
  onClose: () => void;
  onEdit: (exercise: Exercise) => void;
  onDelete: (exercise: Exercise) => void;
  onLogPress: (exercise: Exercise) => void;
  onDeleteLog: (logId: string) => void;
}

export function ExerciseDetailModal({
  exercise,
  logs,
  units,
  onClose,
  onEdit,
  onDelete,
  onLogPress,
  onDeleteLog,
}: ExerciseDetailModalProps) {
  if (!exercise) return null;

  const trackingLabel = TRACKING_META_MAP[exercise.trackingType]?.label ?? exercise.trackingType;

  const confirmDelete = () => {
    Alert.alert(
      'Delete Exercise',
      `Remove "${exercise.name}" from your library? Past logs stay safe.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete(exercise),
        },
      ],
    );
  };

  return (
    <Modal visible={Boolean(exercise)} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <View style={styles.topActions}>
              <Pressable onPress={() => onEdit(exercise)} style={styles.iconBtn}>
                <Edit3 size={16} color={colors.inkPrimary} strokeWidth={2.3} />
                <Text style={styles.iconBtnText}>Edit</Text>
              </Pressable>
              {exercise.source === 'custom' && (
                <Pressable onPress={confirmDelete} style={styles.deleteBtn}>
                  <Trash2 size={16} color={colors.error} strokeWidth={2.3} />
                </Pressable>
              )}
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Badges */}
            <View style={styles.badgeRow}>
              <Chip label={MUSCLE_GROUP_LABELS[exercise.muscleGroup]} accent />
              {exercise.level && <Chip label={capitalizeWords(exercise.level)} />}
              {exercise.force && <Chip label={capitalizeWords(exercise.force)} />}
              {exercise.mechanic && <Chip label={capitalizeWords(exercise.mechanic)} />}
              {exercise.isPinLoaded && (
                <Chip
                  label={exercise.machineBrand ? exercise.machineBrand : 'Pin-Loaded'}
                  pin
                />
              )}
            </View>

            <View style={styles.titleBlock}>
              <Text style={styles.title}>{exercise.name}</Text>
              <Text style={styles.formatText}>
                Tracking format: <Text style={styles.formatBold}>{trackingLabel}</Text>
                {exercise.isPinLoaded ? ' · Weight or Pin #' : ''}
              </Text>
            </View>

            {/* Metadata Cards */}
            <View style={styles.metaGrid}>
              <View style={styles.metaCard}>
                <Wrench size={14} color={colors.accentVolt} strokeWidth={2.4} />
                <Text style={styles.metaLabel}>EQUIPMENT</Text>
                <Text style={styles.metaVal}>
                  {exercise.equipment ? capitalizeWords(exercise.equipment) : 'Body Only'}
                </Text>
              </View>
              <View style={styles.metaCard}>
                <Activity size={14} color={colors.macroProtein} strokeWidth={2.4} />
                <Text style={styles.metaLabel}>PRIMARY</Text>
                <Text style={styles.metaVal}>
                  {exercise.primaryMuscles.length > 0
                    ? exercise.primaryMuscles.map(capitalizeWords).join(', ')
                    : MUSCLE_GROUP_LABELS[exercise.muscleGroup]}
                </Text>
              </View>
            </View>

            {exercise.secondaryMuscles.length > 0 && (
              <View style={styles.noteCard}>
                <Text style={styles.sectionTag}>SECONDARY MUSCLES</Text>
                <Text style={styles.noteText}>
                  {exercise.secondaryMuscles.map(capitalizeWords).join(' · ')}
                </Text>
              </View>
            )}

            {exercise.formNotes && (
              <View style={styles.noteCard}>
                <Text style={styles.sectionTag}>FORM NOTES / CUE</Text>
                <Text style={styles.noteText}>{exercise.formNotes}</Text>
              </View>
            )}

            {/* Recent Logs */}
            <View style={styles.section}>
              <Text style={styles.sectionTag}>RECENT LOGS ({logs.length})</Text>
              {logs.length === 0 ? (
                <View style={styles.emptyLogBox}>
                  <Text style={styles.emptyLogText}>
                    No sets logged yet. Tap Log Set below to record your first offline entry.
                  </Text>
                </View>
              ) : (
                <View style={styles.logList}>
                  {logs.map((log) => (
                    <View key={log.id} style={styles.logRow}>
                      <View style={styles.logCopy}>
                        <Text style={styles.logSummary}>{formatLogSummary(log, units)}</Text>
                        <Text style={styles.logMeta}>
                          {log.localDate}
                          {log.rpe !== null ? ` · RPE ${log.rpe}` : ''}
                          {log.notes ? ` · ${log.notes}` : ''}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => {
                          void Haptics.selectionAsync();
                          onDeleteLog(log.id);
                        }}
                        style={styles.logDel}
                        accessibilityLabel="Delete log"
                      >
                        <Trash2 size={14} color={colors.inkMuted} strokeWidth={2.2} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Execution Instructions */}
            {exercise.instructions.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTag}>EXECUTION INSTRUCTIONS</Text>
                <View style={styles.instrList}>
                  {exercise.instructions.map((step, i) => (
                    <View key={i} style={styles.instrRow}>
                      <View style={styles.stepNum}>
                        <Text style={styles.stepNumText}>{i + 1}</Text>
                      </View>
                      <Text style={styles.instrText}>{step}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Button3D
              label="Log Set"
              onPress={() => onLogPress(exercise)}
              leftIcon={<Plus size={18} strokeWidth={2.8} color={colors.accentVoltInk} />}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Chip({
  label,
  accent = false,
  pin = false,
}: {
  label: string;
  accent?: boolean;
  pin?: boolean;
}) {
  return (
    <View
      style={[
        styles.chip,
        accent && styles.chipAccent,
        pin && styles.chipPin,
      ]}
    >
      {pin && <SlidersHorizontal size={11} color={colors.macroCarbs} strokeWidth={2.6} />}
      <Text
        style={[
          styles.chipText,
          accent && { color: colors.accentVolt },
          pin && { color: colors.macroCarbs },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '90%',
    backgroundColor: colors.bgCanvas,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: colors.borderStrong,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  iconBtnText: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.errorSoft,
    borderWidth: 1,
    borderColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingBottom: 28,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chipAccent: {
    backgroundColor: colors.accentVoltSoft,
    borderColor: colors.accentVolt,
  },
  chipPin: {
    borderColor: colors.macroCarbs,
    backgroundColor: 'rgba(247, 185, 85, 0.1)',
  },
  chipText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
  },
  titleBlock: {
    gap: 5,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.8,
  },
  formatText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13.5,
  },
  formatBold: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  metaCard: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 12,
    gap: 4,
  },
  metaLabel: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.7,
    marginTop: 2,
  },
  metaVal: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
  },
  noteCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 14,
    gap: 5,
  },
  section: {
    gap: 10,
  },
  sectionTag: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 1,
  },
  noteText: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  emptyLogBox: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 14,
  },
  emptyLogText: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  logList: {
    gap: 8,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
  },
  logCopy: {
    flex: 1,
    gap: 2,
  },
  logSummary: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  logMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 11,
  },
  logDel: {
    padding: 6,
  },
  instrList: {
    gap: 10,
  },
  instrRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 11,
  },
  instrText: {
    flex: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13.5,
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
});
