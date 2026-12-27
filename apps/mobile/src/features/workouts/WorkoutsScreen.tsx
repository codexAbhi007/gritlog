import * as Haptics from 'expo-haptics';
import {
  ChevronRight,
  ClipboardList,
  Clock,
  Plus,
  Search,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GritSpinner } from '../../components/Loaders';
import type { UnitSystem } from '../../domain/profile';
import {
  formatTimer,
  formatVolume,
  type WorkoutSessionDetail,
  type WorkoutSessionSummary,
} from '../../domain/routine';
import {
  getWorkoutSessionDetail,
  listWorkoutSessions,
} from '../../storage/routineRepository';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { ActiveWorkoutModal } from './ActiveWorkoutModal';
import { WorkoutDetailModal } from './WorkoutDetailModal';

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

      <WorkoutDetailModal
        detail={detail}
        units={units}
        onClose={() => setDetail(null)}
        onEdit={(d) => {
          setEditingDetail(d);
          setDetail(null);
        }}
        onDeleted={async () => {
          setDetail(null);
          await refresh();
          onDataChanged();
        }}
      />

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

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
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
  });
