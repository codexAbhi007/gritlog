import * as Haptics from 'expo-haptics';
import {
  ArrowUpRight,
  Calendar,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import { gritAlert } from '../../components/GritDialog';
import {
  EQUIPMENT_LABELS,
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  type UserProfile,
} from '../../domain/profile';
import {
  getActiveProgramPosition,
  type Program,
} from '../../domain/programEngine';
import {
  getProgressionSuggestions,
  listPrograms,
  setActiveProgram,
  softDeleteProgram,
  type ProgressionSuggestion,
} from '../../storage/programRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { ProgramBuilderModal } from './ProgramBuilderModal';
import { ProgramPhaseChart } from './ProgramCharts';

interface ProgramsScreenProps {
  profile: UserProfile;
  refreshToken?: number;
  onDataChanged: () => void;
}

export function ProgramsScreen({
  profile,
  refreshToken = 0,
  onDataChanged,
}: ProgramsScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [programs, setPrograms] = useState<Program[]>([]);
  const [suggestions, setSuggestions] = useState<ProgressionSuggestion[]>([]);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<'engine' | 'custom'>('engine');

  const load = useCallback(async () => {
    const list = await listPrograms();
    setPrograms(list);

    const active = list.find((p) => p.isActive);
    if (active && active.phases.length > 0) {
      const pos = getActiveProgramPosition(active);
      if (pos.currentPhase?.routine) {
        const nextHints = await getProgressionSuggestions(
          pos.currentPhase.routine,
          profile.unitSystem,
        );
        setSuggestions(nextHints.slice(0, 6));
        return;
      }
    }
    setSuggestions([]);
  }, [profile.unitSystem]);

  useEffect(() => {
    void load();
  }, [load, refreshToken]);

  const activeProg = programs.find((p) => p.isActive) ?? null;
  const activePos = activeProg ? getActiveProgramPosition(activeProg) : null;

  const handleToggleActive = async (prog: Program, nextVal: boolean) => {
    void Haptics.selectionAsync();
    await setActiveProgram(prog.id, nextVal);
    await load();
    onDataChanged();
  };

  const handleDelete = (prog: Program) => {
    gritAlert(
      'Delete Program?',
      `Remove "${prog.name}"? Your underlying routines and workout history stay saved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await softDeleteProgram(prog.id);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await load();
            onDataChanged();
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Action Strip */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setBuilderMode('engine');
              setBuilderOpen(true);
            }}
            style={styles.topActionPrimary}
          >
            <Sparkles size={14} color={palette.accentInk} strokeWidth={2.4} />
            <Text style={styles.topActionPrimaryText}>Generate</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setBuilderMode('custom');
              setBuilderOpen(true);
            }}
            style={styles.topActionSecondary}
          >
            <Plus size={14} color={palette.inkPrimary} strokeWidth={2.4} />
            <Text style={styles.topActionSecondaryText}>Custom</Text>
          </Pressable>
        </View>

        {/* Active Program Hero */}
        {activeProg && activePos ? (
          <Animated.View entering={FadeInDown.duration(260)} style={styles.heroCard}>
            <View style={styles.heroHead}>
              <View style={styles.activeBadge}>
                <View style={styles.activeDot} />
                <Text style={styles.activeBadgeText}>
                  {activePos.isCompleted ? 'COMPLETED' : 'ACTIVE PROGRAM'}
                </Text>
              </View>
              <Text style={styles.weekCounter}>
                Wk {activePos.currentWeek}/{activePos.totalWeeks}
              </Text>
            </View>

            <View style={{ gap: 3 }}>
              <Text style={styles.heroTitle}>{activeProg.name}</Text>
              {activePos.currentPhase && (
                <Text style={styles.heroSub}>
                  Phase {activePos.phaseIndex + 1}: {activePos.currentPhase.phaseName} ·{' '}
                  {activePos.currentPhase.repRangeHint} · {activePos.currentPhase.targetRir}
                </Text>
              )}
            </View>

            {/* Thin Progress Rail */}
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.max(4, activePos.progressPct)}%` },
                ]}
              />
            </View>

            {/* Animated Phase Volume Graph */}
            <ProgramPhaseChart
              phases={activeProg.phases}
              currentWeek={activePos.currentWeek}
              isActive
            />
          </Animated.View>
        ) : (
          <View style={styles.emptyCard}>
            <Layers size={28} color={palette.accent} strokeWidth={2} />
            <Text style={styles.emptyTitle}>
              {programs.length === 0 ? 'No Programs Yet' : 'No Active Program'}
            </Text>
            <Text style={styles.emptySub}>
              Generate an evidence-based multi-phase program tailored to your goal, experience, and joint safety — or chain your existing routines into phases.
            </Text>
            <Button3D
              label="Generate Smart Program"
              onPress={() => {
                setBuilderMode('engine');
                setBuilderOpen(true);
              }}
              leftIcon={
                <Sparkles size={15} color={palette.accentInk} strokeWidth={2.4} />
              }
            />
          </View>
        )}

        {/* Rule-Based Auto-Progression Suggestions */}
        {suggestions.length > 0 && (
          <Animated.View entering={FadeInDown.delay(70).duration(260)} style={styles.card}>
            <View style={styles.cardHead}>
              <ArrowUpRight size={15} color={palette.accent} strokeWidth={2.4} />
              <Text style={styles.cardTitle}>Auto-Progression Ready</Text>
            </View>
            <Text style={styles.cardSub}>
              You hit the top of your rep range on these lifts — consider progressing load next session.
            </Text>
            <View style={styles.suggList}>
              {suggestions.map((s) => (
                <View key={s.exerciseId} style={styles.suggRow}>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={styles.suggName} numberOfLines={1}>
                      {s.exerciseName}
                    </Text>
                    <Text style={styles.suggMeta}>
                      Last: {s.lastLoadDisplay} · {s.reason}
                    </Text>
                  </View>
                  <View style={styles.suggBadge}>
                    <Text style={styles.suggBadgeText}>{s.suggestionText}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>
        )}

        {/* All Saved Programs */}
        {programs.length > 0 && (
          <View style={{ gap: 10 }}>
            <Text style={styles.listHeading}>All Programs ({programs.length})</Text>
            {programs.map((prog) => {
              const totalWeeks = prog.phases.reduce(
                (a, p) => a + Math.max(1, p.durationWeeks),
                0,
              );
              return (
                <View key={prog.id} style={styles.progCard}>
                  <View style={styles.progHead}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.progTitle} numberOfLines={1}>
                        {prog.name}
                      </Text>
                      <Text style={styles.progMeta}>
                        {GOAL_LABELS[prog.goal]} · {EXPERIENCE_LABELS[prog.experienceLevel].split(' ')[0]} ·{' '}
                        {prog.daysPerWeek}d/wk · {totalWeeks} wks
                      </Text>
                    </View>
                    <Switch
                      value={prog.isActive}
                      onValueChange={(v) => void handleToggleActive(prog, v)}
                      trackColor={{
                        false: palette.bgElevated,
                        true: withAlpha(palette.accent, 0.45),
                      }}
                      thumbColor={prog.isActive ? palette.accent : palette.inkMuted}
                    />
                  </View>

                  <View style={styles.phaseChips}>
                    {prog.phases.map((ph, idx) => (
                      <View key={ph.id || `${prog.id}-${idx}`} style={styles.phaseChip}>
                        <Calendar size={10} color={palette.inkMuted} />
                        <Text style={styles.phaseChipText} numberOfLines={1}>
                          {ph.phaseName} ({ph.durationWeeks}w) · {ph.routineName}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.progFoot}>
                    <Text style={styles.progSource}>
                      {prog.source === 'engine' ? 'ENGINE' : 'CUSTOM'} ·{' '}
                      {EQUIPMENT_LABELS[prog.equipmentAccess]}
                    </Text>
                    <Pressable
                      onPress={() => handleDelete(prog)}
                      hitSlop={8}
                      style={styles.delBtn}
                    >
                      <Trash2 size={14} color={palette.inkMuted} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ProgramBuilderModal
        visible={builderOpen}
        initialMode={builderMode}
        profile={profile}
        onClose={() => setBuilderOpen(false)}
        onSaved={() => {
          void load();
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
    scroll: {
      padding: spacing.lg,
      paddingBottom: 40,
      gap: 14,
    },
    actionRow: {
      flexDirection: 'row',
      gap: 8,
    },
    topActionPrimary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 11,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
    },
    topActionPrimaryText: {
      color: colors.accentInk,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    topActionSecondary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 11,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    topActionSecondaryText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    heroCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      borderRadius: radius.lg,
      padding: 16,
      gap: 12,
    },
    heroHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    activeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(colors.accent, 0.14),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.4),
    },
    activeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.accent,
    },
    activeBadgeText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.7,
    },
    weekCounter: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
      fontVariant: ['tabular-nums'],
    },
    heroTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 21,
      letterSpacing: -0.4,
    },
    heroSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    progressTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.bgElevated,
      overflow: 'hidden',
    },
    progressFill: {
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.accent,
    },
    emptyCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 20,
      gap: 10,
      alignItems: 'center',
    },
    emptyTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18,
    },
    emptySub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
      textAlign: 'center',
      marginBottom: 4,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 15,
      gap: 9,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    cardTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 14,
    },
    cardSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
    },
    suggList: {
      gap: 7,
      marginTop: 2,
    },
    suggRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 10,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    suggName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    suggMeta: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    suggBadge: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(colors.accent, 0.16),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.4),
    },
    suggBadgeText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 11,
    },
    listHeading: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      letterSpacing: 0.6,
      marginTop: 4,
    },
    progCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 10,
    },
    progHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    progTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    progMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
    },
    phaseChips: {
      gap: 5,
    },
    phaseChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    phaseChipText: {
      flex: 1,
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    progFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    progSource: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 0.5,
    },
    delBtn: {
      padding: 4,
    },
  });
