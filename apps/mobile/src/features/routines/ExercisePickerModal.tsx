import * as Haptics from 'expo-haptics';
import { Dumbbell, Plus, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  capitalizeWords,
  getExerciseImageUrl,
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  type Exercise,
  type ExerciseMuscleGroup,
} from '../../domain/exercise';
import { queryExercises } from '../../storage/exerciseRepository';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';

interface ExercisePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
}

export function ExercisePickerModal({ visible, onClose, onSelect }: ExercisePickerModalProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<ExerciseMuscleGroup | 'all'>('all');
  const [customOnly, setCustomOnly] = useState(false);
  const [pinOnly, setPinOnly] = useState(false);
  const [items, setItems] = useState<Exercise[]>([]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const t = setTimeout(async () => {
      const list = await queryExercises({
        search,
        muscleGroup: muscle,
        customOnly,
        pinLoadedOnly: pinOnly,
        limit: 120,
      });
      if (active) setItems(list);
    }, 90);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [visible, search, muscle, customOnly, pinOnly]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Pick Exercise</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <Search size={16} color={colors.inkMuted} strokeWidth={2.3} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search all 897 + custom exercises…"
              placeholderTextColor={colors.inkMuted}
              selectionColor={colors.accentVolt}
              style={styles.searchInput}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <X size={15} color={colors.inkSecondary} />
              </Pressable>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
            style={styles.chipsBar}
          >
            <Chip
              label="All"
              active={muscle === 'all' && !customOnly && !pinOnly}
              onPress={() => {
                setMuscle('all');
                setCustomOnly(false);
                setPinOnly(false);
              }}
            />
            <Chip label="Custom" active={customOnly} onPress={() => setCustomOnly((v) => !v)} />
            <Chip
              label="Pin-Loaded"
              active={pinOnly}
              onPress={() => setPinOnly((v) => !v)}
              amber
            />
            {MUSCLE_GROUPS.map((m) => (
              <Chip
                key={m.value}
                label={m.label}
                active={muscle === m.value}
                onPress={() => setMuscle((cur) => (cur === m.value ? 'all' : m.value))}
              />
            ))}
          </ScrollView>

          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onSelect(item);
                  onClose();
                }}
                style={styles.row}
              >
                <PickerThumb relPath={item.images[0] ?? null} />
                <View style={styles.rowCopy}>
                  <View style={styles.nameLine}>
                    <Text style={styles.rowName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {item.source === 'custom' && (
                      <Text style={styles.customTag}>CUSTOM</Text>
                    )}
                  </View>
                  <View style={styles.metaLine}>
                    <Text style={styles.rowMeta} numberOfLines={1}>
                      {MUSCLE_GROUP_LABELS[item.muscleGroup]}
                      {item.equipment ? ` · ${capitalizeWords(item.equipment)}` : ''}
                    </Text>
                    {item.isPinLoaded && (
                      <SlidersHorizontal size={10} color={colors.macroCarbs} strokeWidth={2.5} />
                    )}
                  </View>
                </View>
                <View style={styles.addCircle}>
                  <Plus size={15} color={colors.accentVolt} strokeWidth={2.8} />
                </View>
              </Pressable>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

function PickerThumb({ relPath }: { relPath: string | null }) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [failed, setFailed] = useState(false);
  if (!relPath || failed) {
    return (
      <View style={styles.thumbFallback}>
        <Dumbbell size={15} color={colors.inkMuted} strokeWidth={2.2} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri: getExerciseImageUrl(relPath), cache: 'force-cache' }}
      style={styles.thumb}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}

function Chip({
  label,
  active,
  onPress,
  amber = false,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  amber?: boolean;
}) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const accent = amber ? colors.macroCarbs : colors.accentVolt;
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={[styles.chip, active && { backgroundColor: accent, borderColor: accent }]}
    >
      <Text style={[styles.chipText, active && { color: colors.accentVoltInk }]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '86%',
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
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
    letterSpacing: -0.5,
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
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: spacing.lg,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingHorizontal: 13,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyMedium,
    fontSize: 14.5,
    paddingVertical: 8,
  },
  chipsBar: {
    maxHeight: 48,
    marginTop: 10,
  },
  chipsScroll: {
    paddingHorizontal: spacing.lg,
    gap: 7,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  chipText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 11.5,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 9,
    gap: 10,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
  },
  thumbFallback: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowName: {
    flexShrink: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  customTag: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 8.5,
    letterSpacing: 0.4,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 11.5,
  },
  addCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentVoltSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
