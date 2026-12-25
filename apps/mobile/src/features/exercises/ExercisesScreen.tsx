import * as Haptics from 'expo-haptics';
import {
  ChevronRight,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GritSpinner } from '../../components/Loaders';
import {
  capitalizeWords,
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  TRACKING_META_MAP,
  type Exercise,
  type ExerciseInput,
  type ExerciseLog,
  type ExerciseMuscleGroup,
} from '../../domain/exercise';
import type { UnitSystem } from '../../domain/profile';
import {
  countExercises,
  createExercise,
  deleteExerciseLog,
  getRecentLogsForExercise,
  logExerciseSet,
  queryExercises,
  softDeleteExercise,
  updateExercise,
  type LogSetInput,
} from '../../storage/exerciseRepository';
import { colors, fonts, radius, spacing } from '../../theme/tokens';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ExerciseFormModal } from './ExerciseFormModal';
import { LogSetModal } from './LogSetModal';

interface ExercisesScreenProps {
  units: UnitSystem;
}

export function ExercisesScreen({ units }: ExercisesScreenProps) {
  const [initializing, setInitializing] = useState(true);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [totalCount, setTotalCount] = useState(0);

  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<ExerciseMuscleGroup | 'all'>('all');
  const [pinOnly, setPinOnly] = useState(false);
  const [customOnly, setCustomOnly] = useState(false);

  const [selected, setSelected] = useState<Exercise | null>(null);
  const [selectedLogs, setSelectedLogs] = useState<ExerciseLog[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [logTarget, setLogTarget] = useState<Exercise | null>(null);

  const refreshList = useCallback(async () => {
    const [list, cnt] = await Promise.all([
      queryExercises({
        search,
        muscleGroup: muscleFilter,
        pinLoadedOnly: pinOnly,
        customOnly,
        limit: 200,
      }),
      countExercises({
        search,
        muscleGroup: muscleFilter,
        pinLoadedOnly: pinOnly,
        customOnly,
      }),
    ]);
    setExercises(list);
    setTotalCount(cnt);
  }, [search, muscleFilter, pinOnly, customOnly]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        await refreshList();
      } finally {
        if (active) setInitializing(false);
      }
    }, initializing ? 0 : 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [refreshList, initializing]);

  const openDetail = async (ex: Exercise) => {
    void Haptics.selectionAsync();
    setSelected(ex);
    const logs = await getRecentLogsForExercise(ex.id);
    setSelectedLogs(logs);
  };

  const handleSaveExercise = async (input: ExerciseInput, editingId?: string) => {
    if (editingId) {
      const updated = await updateExercise(editingId, input);
      setSelected(updated);
    } else {
      const created = await createExercise(input);
      setSelected(created);
      setSelectedLogs([]);
    }
    await refreshList();
  };

  const handleDeleteExercise = async (ex: Exercise) => {
    await softDeleteExercise(ex.id);
    setSelected(null);
    await refreshList();
  };

  const handleSaveLog = async (input: LogSetInput) => {
    await logExerciseSet(input);
    if (selected && selected.id === input.exerciseId) {
      const logs = await getRecentLogsForExercise(selected.id);
      setSelectedLogs(logs);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    await deleteExerciseLog(logId);
    if (selected) {
      const logs = await getRecentLogsForExercise(selected.id);
      setSelectedLogs(logs);
    }
  };

  if (initializing) {
    return (
      <View style={styles.loaderWrap}>
        <GritSpinner size={84} />
        <Text style={styles.loaderTitle}>Preparing offline library</Text>
        <Text style={styles.loaderSub}>Seeding 897 exercises into local SQLite…</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Exercises</Text>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{totalCount}</Text>
          </View>
        </View>
        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setEditing(null);
            setFormOpen(true);
          }}
          style={styles.addBtn}
          accessibilityRole="button"
          accessibilityLabel="Add custom exercise"
        >
          <Plus size={16} color={colors.accentVoltInk} strokeWidth={3} />
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Search size={17} color={colors.inkMuted} strokeWidth={2.3} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search exercises…"
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.accentVolt}
          style={styles.searchInput}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <X size={16} color={colors.inkSecondary} />
          </Pressable>
        )}
      </View>

      {/* Filter Chips */}
      <View style={styles.chipsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <FilterChip
            label="All"
            active={muscleFilter === 'all' && !pinOnly && !customOnly}
            onPress={() => {
              setMuscleFilter('all');
              setPinOnly(false);
              setCustomOnly(false);
            }}
          />
          <FilterChip
            label="Pin-Loaded"
            active={pinOnly}
            onPress={() => setPinOnly((v) => !v)}
            highlight="amber"
          />
          <FilterChip
            label="Custom"
            active={customOnly}
            onPress={() => setCustomOnly((v) => !v)}
          />
          {MUSCLE_GROUPS.map((m) => (
            <FilterChip
              key={m.value}
              label={m.label}
              active={muscleFilter === m.value}
              onPress={() =>
                setMuscleFilter((cur) => (cur === m.value ? 'all' : m.value))
              }
            />
          ))}
        </ScrollView>
      </View>

      {/* Exercise List */}
      <FlatList
        data={exercises}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={16}
        maxToRenderPerBatch={18}
        windowSize={9}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No exercises match</Text>
            <Text style={styles.emptySub}>Try another search or add a custom exercise.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => void openDetail(item)}
            style={styles.card}
          >
            <View style={styles.cardCopy}>
              <View style={styles.cardNameRow}>
                <Text style={styles.cardName} numberOfLines={1}>
                  {item.name}
                </Text>
                {item.source === 'custom' && (
                  <View style={styles.customDot}>
                    <Text style={styles.customDotText}>CUSTOM</Text>
                  </View>
                )}
              </View>
              <View style={styles.cardMetaRow}>
                <Text style={styles.cardMeta}>
                  {MUSCLE_GROUP_LABELS[item.muscleGroup]}
                  {item.equipment ? ` · ${capitalizeWords(item.equipment)}` : ''}
                </Text>
                {item.isPinLoaded && (
                  <View style={styles.pinTag}>
                    <SlidersHorizontal size={9} color={colors.macroCarbs} strokeWidth={2.6} />
                    <Text style={styles.pinTagText}>PIN</Text>
                  </View>
                )}
              </View>
            </View>
            <View style={styles.cardRight}>
              <Text style={styles.trackMini}>
                {TRACKING_META_MAP[item.trackingType]?.label.replace('Weight', 'Wt').replace('Distance', 'Dist')}
              </Text>
              <ChevronRight size={16} color={colors.inkMuted} strokeWidth={2.3} />
            </View>
          </Pressable>
        )}
      />

      <ExerciseDetailModal
        exercise={selected}
        logs={selectedLogs}
        units={units}
        onClose={() => setSelected(null)}
        onEdit={(ex) => {
          setEditing(ex);
          setFormOpen(true);
        }}
        onDelete={(ex) => void handleDeleteExercise(ex)}
        onLogPress={(ex) => setLogTarget(ex)}
        onDeleteLog={(id) => void handleDeleteLog(id)}
      />

      <ExerciseFormModal
        visible={formOpen}
        editingExercise={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSave={handleSaveExercise}
      />

      <LogSetModal
        visible={Boolean(logTarget)}
        exercise={logTarget}
        units={units}
        onClose={() => setLogTarget(null)}
        onSaveLog={handleSaveLog}
      />
    </View>
  );
}

function FilterChip({
  label,
  active,
  onPress,
  highlight,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  highlight?: 'amber';
}) {
  const accentColor = highlight === 'amber' ? colors.macroCarbs : colors.accentVolt;
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={[
        styles.chip,
        active && { backgroundColor: accentColor, borderColor: accentColor },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          active && { color: colors.accentVoltInk },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  loaderWrap: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: spacing.xl,
  },
  loaderTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 20,
  },
  loaderSub: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 12,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: -0.9,
  },
  countPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  countText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentVolt,
    borderBottomWidth: 3.5,
    borderBottomColor: colors.accentVoltLip,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  addText: {
    color: colors.accentVoltInk,
    fontFamily: fonts.displayBold,
    fontSize: 13.5,
    letterSpacing: 0.3,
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
    paddingHorizontal: 14,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    paddingVertical: 10,
  },
  chipsWrap: {
    paddingTop: 12,
    paddingBottom: 8,
  },
  chipsScroll: {
    paddingHorizontal: spacing.lg,
    gap: 7,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  chipText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: 4,
    paddingBottom: 118,
    gap: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  cardCopy: {
    flex: 1,
    gap: 4,
  },
  cardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardName: {
    flexShrink: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 14.5,
  },
  customDot: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.accentVoltSoft,
  },
  customDotText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 8.5,
    letterSpacing: 0.5,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
  },
  pinTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(247, 185, 85, 0.12)',
  },
  pinTagText: {
    color: colors.macroCarbs,
    fontFamily: fonts.monoBold,
    fontSize: 8.5,
    letterSpacing: 0.4,
  },
  cardRight: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 4,
  },
  trackMini: {
    color: colors.inkMuted,
    fontFamily: fonts.monoMedium,
    fontSize: 10,
  },
  emptyBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 18,
  },
  emptySub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
  },
});
