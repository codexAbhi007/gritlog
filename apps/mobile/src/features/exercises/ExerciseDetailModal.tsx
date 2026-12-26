import {
  Activity,
  Dumbbell,
  Edit3,
  ImageOff,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { gritAlert } from '../../components/GritDialog';

import {
  capitalizeWords,
  getExerciseImageUrl,
  MUSCLE_GROUP_LABELS,
  TRACKING_META_MAP,
  type Exercise,
} from '../../domain/exercise';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';

interface ExerciseDetailModalProps {
  exercise: Exercise | null;
  onClose: () => void;
  onEdit?: (exercise: Exercise) => void;
  onDelete?: (exercise: Exercise) => void;
}

export function ExerciseDetailModal({
  exercise,
  onClose,
  onEdit,
  onDelete,
}: ExerciseDetailModalProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (!exercise) return null;

  const trackingLabel = TRACKING_META_MAP[exercise.trackingType]?.label ?? exercise.trackingType;

  const confirmDelete = () => {
    if (!onDelete) return;
    gritAlert(
      'Delete Exercise',
      `Remove "${exercise.name}" from your library?`,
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
              {onEdit && (
                <Pressable onPress={() => onEdit(exercise)} style={styles.iconBtn}>
                  <Edit3 size={16} color={colors.inkPrimary} strokeWidth={2.3} />
                  <Text style={styles.iconBtnText}>Edit</Text>
                </Pressable>
              )}
              {onDelete && exercise.source === 'custom' && (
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

            {/* Start / Peak Motion Images */}
            {exercise.images.length > 0 ? (
              <View style={styles.imagePair}>
                {exercise.images.slice(0, 2).map((relPath, idx) => (
                  <ExercisePhotoCard
                    key={`${exercise.id}-${relPath}`}
                    uri={getExerciseImageUrl(relPath)}
                    caption={idx === 0 ? '1. Start Position' : '2. Peak Contraction'}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.noImageCard}>
                <Dumbbell size={22} color={colors.inkMuted} strokeWidth={2.2} />
                <Text style={styles.noImageText}>Custom exercise · No reference photos</Text>
              </View>
            )}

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
        </View>
      </View>
    </Modal>
  );
}

function ExercisePhotoCard({ uri, caption }: { uri: string; caption: string }) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  return (
    <View style={styles.photoCard}>
      {failed ? (
        <View style={styles.photoFallback}>
          <ImageOff size={20} color={colors.inkMuted} strokeWidth={2} />
          <Text style={styles.photoFallbackText}>Offline</Text>
        </View>
      ) : (
        <Image
          source={{ uri, cache: 'force-cache' }}
          style={styles.photo}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      )}
      <View style={styles.photoCaption}>
        <Text style={styles.photoCaptionText}>{caption}</Text>
      </View>
    </View>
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
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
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

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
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
    paddingBottom: 36,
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
  imagePair: {
    flexDirection: 'row',
    gap: 10,
  },
  photoCard: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.bgElevated,
  },
  photoFallback: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  photoFallbackText: {
    color: colors.inkMuted,
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
  },
  photoCaption: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  photoCaptionText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 10,
  },
  noImageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingVertical: 18,
  },
  noImageText: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyMedium,
    fontSize: 12.5,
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
});
