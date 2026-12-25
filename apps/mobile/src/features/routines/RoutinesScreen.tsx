import * as Haptics from 'expo-haptics';
import {
  Calendar,
  Edit3,
  Layers,
  Play,
  Plus,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import { GritSpinner } from '../../components/Loaders';
import type { UnitSystem, WeekStart } from '../../domain/profile';
import {
  countRoutineDaySets,
  getWeekdayOrder,
  WEEKDAY_LABELS,
  type Routine,
  type RoutineDay,
} from '../../domain/routine';
import {
  listRoutines,
  loadBaseRoutines,
  saveRoutine,
  setActiveRoutine,
  softDeleteRoutine,
  type SaveRoutineInput,
} from '../../storage/routineRepository';
import { colors, fonts, radius, spacing } from '../../theme/tokens';
import { RoutineEditorModal } from './RoutineEditorModal';

interface RoutinesScreenProps {
  units: UnitSystem;
  weekStartsOn: WeekStart;
  onStartDay: (routine: Routine, day: RoutineDay) => void;
  onDataChanged: () => void;
}

export function RoutinesScreen({
  units,
  weekStartsOn,
  onStartDay,
  onDataChanged,
}: RoutinesScreenProps) {
  const [loading, setLoading] = useState(true);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Routine | null>(null);
  const [seedingTemplates, setSeedingTemplates] = useState(false);

  const weekOrder = getWeekdayOrder(weekStartsOn);

  const refresh = useCallback(async () => {
    const list = await listRoutines();
    setRoutines(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleToggleActive = async (routine: Routine, next: boolean) => {
    void Haptics.selectionAsync();
    await setActiveRoutine(routine.id, next);
    await refresh();
    onDataChanged();
  };

  const handleLoadTemplates = async () => {
    setSeedingTemplates(true);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await loadBaseRoutines();
      await refresh();
      onDataChanged();
    } finally {
      setSeedingTemplates(false);
    }
  };

  const handleSave = async (input: SaveRoutineInput) => {
    await saveRoutine(input);
    await refresh();
    onDataChanged();
  };

  const confirmDelete = (routine: Routine) => {
    Alert.alert('Delete Routine', `Remove "${routine.name}"? Past workouts stay safe.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteRoutine(routine.id);
          await refresh();
          onDataChanged();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loaderWrap}>
        <GritSpinner size={72} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Routines</Text>
        <View style={styles.headActions}>
          <Pressable
            onPress={() => void handleLoadTemplates()}
            disabled={seedingTemplates}
            style={styles.tplBtn}
          >
            <Layers size={14} color={colors.inkPrimary} strokeWidth={2.3} />
            <Text style={styles.tplText}>Templates</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setEditing(null);
              setEditorOpen(true);
            }}
            style={styles.newBtn}
          >
            <Plus size={15} color={colors.accentVoltInk} strokeWidth={3} />
            <Text style={styles.newText}>New</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {routines.length === 0 ? (
          <View style={styles.emptyCard}>
            <Calendar size={28} color={colors.accentVolt} strokeWidth={2.2} />
            <Text style={styles.emptyTitle}>No routines yet</Text>
            <Text style={styles.emptySub}>
              Load 6 Day PPL &amp; Upper/Lower templates, or build your own split.
            </Text>
            <View style={styles.emptyBtns}>
              <Button3D
                label="Load Base Routines"
                onPress={() => void handleLoadTemplates()}
                loading={seedingTemplates}
              />
              <Button3D
                label="Create Custom Routine"
                variant="secondary"
                onPress={() => {
                  setEditing(null);
                  setEditorOpen(true);
                }}
              />
            </View>
          </View>
        ) : (
          routines.map((routine, idx) => (
            <Animated.View
              key={routine.id}
              entering={FadeInDown.delay(idx * 50).duration(280)}
              style={[styles.card, routine.isActive && styles.cardActive]}
            >
              {/* Card Top: Name + Active Toggle */}
              <View style={styles.cardTop}>
                <View style={styles.cardTitleCol}>
                  <View style={styles.nameRow}>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {routine.name}
                    </Text>
                    {routine.isActive && (
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>ACTIVE</Text>
                      </View>
                    )}
                  </View>
                  {routine.description ? (
                    <Text style={styles.cardDesc} numberOfLines={1}>
                      {routine.description}
                    </Text>
                  ) : null}
                </View>

                <Switch
                  value={routine.isActive}
                  onValueChange={(next) => void handleToggleActive(routine, next)}
                  trackColor={{ false: colors.borderStrong, true: colors.accentVolt }}
                  thumbColor={colors.inkPrimary}
                  accessibilityLabel={`Set ${routine.name} as active`}
                />
              </View>

              {/* Sleek Compact 7-Day Strip */}
              <View style={styles.strip}>
                {weekOrder.map((wk) => {
                  const dayId = routine.weeklySchedule[wk] ?? null;
                  const assignedDay = dayId
                    ? routine.days.find((d) => d.id === dayId) ?? null
                    : null;
                  return (
                    <View
                      key={wk}
                      style={[styles.stripCell, assignedDay && styles.stripCellActive]}
                    >
                      <Text
                        style={[
                          styles.stripWk,
                          assignedDay && { color: colors.accentVolt },
                        ]}
                      >
                        {WEEKDAY_LABELS[wk].short.slice(0, 2)}
                      </Text>
                      <Text
                        style={[
                          styles.stripVal,
                          assignedDay && { color: colors.inkPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {assignedDay ? assignedDay.title.replace(/\s.*/, '') : '—'}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {/* Days List */}
              <View style={styles.daysList}>
                {routine.days.map((day, dIdx) => (
                  <View key={day.id} style={styles.dayRow}>
                    <View style={styles.dayInfo}>
                      <Text style={styles.dayTitle}>
                        {dIdx + 1}. {day.title}
                      </Text>
                      <Text style={styles.dayMeta}>
                        {day.exercises.length} ex · {countRoutineDaySets(day)} sets
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        onStartDay(routine, day);
                      }}
                      style={styles.startBtn}
                    >
                      <Play
                        size={11}
                        color={colors.accentVoltInk}
                        fill={colors.accentVoltInk}
                        strokeWidth={2.5}
                      />
                      <Text style={styles.startText}>Start</Text>
                    </Pressable>
                  </View>
                ))}
              </View>

              {/* Footer Actions */}
              <View style={styles.cardFooter}>
                <Pressable
                  onPress={() => {
                    setEditing(routine);
                    setEditorOpen(true);
                  }}
                  style={styles.footBtn}
                >
                  <Edit3 size={14} color={colors.inkSecondary} strokeWidth={2.3} />
                  <Text style={styles.footText}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => confirmDelete(routine)} style={styles.footBtn}>
                  <Trash2 size={14} color={colors.error} strokeWidth={2.3} />
                  <Text style={[styles.footText, { color: colors.error }]}>Delete</Text>
                </Pressable>
              </View>
            </Animated.View>
          ))
        )}
      </ScrollView>

      <RoutineEditorModal
        visible={editorOpen}
        editingRoutine={editing}
        units={units}
        weekStartsOn={weekStartsOn}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSave={handleSave}
      />
    </View>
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
  headActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tplBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  tplText: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accentVolt,
    borderBottomWidth: 3.5,
    borderBottomColor: colors.accentVoltLip,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  newText: {
    color: colors.accentVoltInk,
    fontFamily: fonts.displayBold,
    fontSize: 13,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: 4,
    paddingBottom: 118,
    gap: 14,
  },
  emptyCard: {
    marginTop: 18,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
  },
  emptySub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtns: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  card: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 16,
    gap: 14,
  },
  cardActive: {
    borderColor: colors.accentVolt,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleCol: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardName: {
    flexShrink: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 20,
    letterSpacing: -0.4,
  },
  activeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accentVoltSoft,
    borderWidth: 1,
    borderColor: colors.accentVolt,
  },
  activeBadgeText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  cardDesc: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12.5,
  },
  strip: {
    flexDirection: 'row',
    gap: 5,
  },
  stripCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 2,
  },
  stripCellActive: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.accentVoltSoft,
  },
  stripWk: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 9,
  },
  stripVal: {
    color: colors.inkMuted,
    fontFamily: fonts.monoMedium,
    fontSize: 8.5,
  },
  daysList: {
    gap: 7,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bgElevated,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dayInfo: {
    flex: 1,
    gap: 1,
  },
  dayTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
  },
  dayMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentVolt,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
  },
  startText: {
    color: colors.accentVoltInk,
    fontFamily: fonts.displayBold,
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 16,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  footBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  footText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
});
