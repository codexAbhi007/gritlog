import * as Haptics from 'expo-haptics';
import {
  ChevronRight,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { gritAlert } from '../../components/GritDialog';

import { Button3D } from '../../components/Button3D';
import { GritSpinner } from '../../components/Loaders';
import { formatDuration, gramsToDisplayWeight } from '../../domain/exercise';
import type { UnitSystem } from '../../domain/profile';
import {
  formatTimer,
  formatVolume,
  getSetTypeStyle,
  type WorkoutSessionDetail,
  type WorkoutSessionSummary,
} from '../../domain/routine';
import {
  getWorkoutSessionDetail,
  listWorkoutSessions,
  softDeleteWorkoutSession,
} from '../../storage/routineRepository';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { ActiveWorkoutModal } from './ActiveWorkoutModal';

interface WorkoutsScreenProps {
  units: UnitSystem;
  refreshToken: number;
  onStartEmptyWorkout: () => void;
  onDataChanged: () => void;
}

export function WorkoutsScreen({
  units,
  refreshToken,
  onStartEmptyWorkout,
  onDataChanged,
}: WorkoutsScreenProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<WorkoutSessionSummary[]>([]);
  const [detail, setDetail] = useState<WorkoutSessionDetail | null>(null);
  const [editingDetail, setEditingDetail] = useState<WorkoutSessionDetail | null>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await listWorkoutSessions(search);
      setSessions(list);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (loading) {
      void refresh();
      return;
    }
    const t = setTimeout(() => {
      void refresh();
    }, 90);
    return () => clearTimeout(t);
  }, [refresh, refreshToken, loading]);

  const openSession = async (id: string) => {
    void Haptics.selectionAsync();
    const d = await getWorkoutSessionDetail(id);
    setDetail(d);
  };

  const confirmDelete = (s: WorkoutSessionSummary) => {
    gritAlert('Delete Workout', `Remove "${s.title}" from history?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteWorkoutSession(s.id);
          setDetail(null);
          await refresh();
          onDataChanged();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Workouts</Text>
        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onStartEmptyWorkout();
          }}
          style={styles.addBtn}
        >
          <Plus size={15} color={colors.accentVoltInk} strokeWidth={3} />
          <Text style={styles.addText}>Log</Text>
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Search size={16} color={colors.inkMuted} strokeWidth={2.3} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search workouts…"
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

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          loading ? (
            <View style={styles.loaderWrap}>
              <GritSpinner size={56} />
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconBox}>
                <ClipboardList size={26} color={colors.accentVolt} strokeWidth={2.2} />
              </View>
              <Text style={styles.emptyTitle}>No Workouts Found</Text>
              <Text style={styles.emptySub}>
                Start a session from Today or Routines, or log a freestyle workout.
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => void openSession(item.id)} style={styles.card}>
            <View style={styles.cardCopy}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>{item.localDate}</Text>
                <Clock size={11} color={colors.inkMuted} />
                <Text style={styles.metaText}>{formatTimer(item.durationSeconds)}</Text>
                <Text style={styles.metaText}>
                  {item.completedSets} sets · {formatVolume(item.totalVolumeGrams, units)}
                </Text>
              </View>
            </View>
            <ChevronRight size={16} color={colors.inkMuted} />
          </Pressable>
        )}
      />

      {/* Session Detail Modal */}
      <Modal visible={Boolean(detail)} animationType="slide" transparent onRequestClose={() => setDetail(null)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.sheetTitle} numberOfLines={1}>
                  {detail?.title}
                </Text>
                <Text style={styles.sheetSub}>
                  {detail?.localDate} · {detail ? formatTimer(detail.durationSeconds) : ''} ·{' '}
                  {detail ? formatVolume(detail.totalVolumeGrams, units) : ''}
                </Text>
              </View>
              {detail && (
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setEditingDetail(detail);
                    setDetail(null);
                  }}
                  style={styles.editBtn}
                  accessibilityLabel="Edit workout"
                >
                  <Pencil size={15} color={colors.inkPrimary} strokeWidth={2.2} />
                </Pressable>
              )}
              {detail && (
                <Pressable onPress={() => confirmDelete(detail)} style={styles.delBtn}>
                  <Trash2 size={16} color={colors.error} />
                </Pressable>
              )}
              <Pressable onPress={() => setDetail(null)} style={styles.closeBtn}>
                <X size={18} color={colors.inkSecondary} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.detailScroll}>
              {detail &&
                groupLogsByExercise(detail).map((group) => (
                  <View key={group.name} style={styles.groupCard}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    {group.sets.map((s, idx) => {
                      const tStyle = getSetTypeStyle(
                        s.setType,
                        colors.accentVolt,
                        colors.accentVoltSoft,
                      );
                      return (
                        <View key={s.id} style={styles.detailSetRow}>
                          <Text style={styles.detailSetIdx}>{idx + 1}</Text>
                          <Text style={styles.detailSetVal}>
                            {formatSessionLog(s, units)}
                          </Text>
                          <View
                            style={[
                              styles.detailSetBadge,
                              { backgroundColor: tStyle.bg, borderColor: tStyle.border },
                            ]}
                          >
                            <Text style={[styles.detailSetType, { color: tStyle.text }]}>
                              {tStyle.label}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ActiveWorkoutModal
        visible={Boolean(editingDetail)}
        routine={null}
        day={null}
        editingSession={editingDetail}
        units={units}
        onClose={() => setEditingDetail(null)}
        onFinished={() => {
          setEditingDetail(null);
          void refresh();
          onDataChanged();
        }}
      />
    </View>
  );
}

function groupLogsByExercise(detail: WorkoutSessionDetail) {
  const map = new Map<string, { name: string; sets: WorkoutSessionDetail['logs'] }>();
  for (const log of detail.logs) {
    const cur = map.get(log.exerciseId) ?? { name: log.exerciseName, sets: [] };
    cur.sets.push(log);
    map.set(log.exerciseId, cur);
  }
  return Array.from(map.values());
}

function formatSessionLog(log: WorkoutSessionDetail['logs'][number], units: UnitSystem): string {
  const parts: string[] = [];
  if (log.loadMode === 'pin' && log.pinNumber !== null) {
    parts.push(`Pin ${log.pinNumber}`);
  } else if (log.weightGrams !== null) {
    parts.push(
      `${gramsToDisplayWeight(log.weightGrams, units)} ${units === 'imperial' ? 'lb' : 'kg'}`,
    );
  }
  if (log.reps !== null) parts.push(`${log.reps} reps`);
  if (log.distanceMeters !== null) parts.push(`${log.distanceMeters} m`);
  if (log.durationSeconds !== null) parts.push(formatDuration(log.durationSeconds));
  const base = parts.join(' × ') || 'Completed';
  return log.rpe !== null && log.rpe !== undefined ? `${base} · RPE ${log.rpe}` : base;
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 12,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: -0.9,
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
    minHeight: 46,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyMedium,
    fontSize: 14.5,
    paddingVertical: 8,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 118,
    gap: 9,
  },
  loaderWrap: {
    paddingVertical: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    marginTop: 12,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: radius.md,
    backgroundColor: colors.accentVoltSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 20,
  },
  emptySub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 14,
    gap: 10,
  },
  cardCopy: {
    flex: 1,
    gap: 5,
  },
  cardTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 15.5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '82%',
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
    gap: 8,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  sheetTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 20,
  },
  sheetSub: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 11,
  },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delBtn: {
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
  detailScroll: {
    padding: spacing.lg,
    gap: 10,
    paddingBottom: 32,
  },
  groupCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 14,
    gap: 8,
  },
  groupName: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 15,
  },
  detailSetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 3,
  },
  detailSetIdx: {
    width: 20,
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 12,
  },
  detailSetVal: {
    flex: 1,
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  detailSetBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  detailSetType: {
    fontFamily: fonts.monoBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
});
