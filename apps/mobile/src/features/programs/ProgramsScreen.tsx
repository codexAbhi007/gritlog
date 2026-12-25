import * as Haptics from 'expo-haptics';
import {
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
  listPrograms,
  setActiveProgram,
  softDeleteProgram,
} from '../../storage/programRepository';
import { listRoutines } from '../../storage/routineRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { ProgramBuilderModal } from './ProgramBuilderModal';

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
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<'engine' | 'custom'>('engine');

  const load = useCallback(async () => {
    const list = await listPrograms();
    setPrograms(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshToken]);

  const handleToggleActive = async (prog: Program, nextVal: boolean) => {
    if (nextVal) {
      const routines = await listRoutines();
      const activeStandalone = routines.find((r) => r.isActive);
      if (activeStandalone) {
        gritAlert(
          'Replace Active Routine?',
          `"${activeStandalone.name}" is currently active on Today. Turn it off and activate "${prog.name}" instead?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Activate Program',
              onPress: async () => {
                void Haptics.selectionAsync();
                await setActiveProgram(prog.id, true);
                await load();
                onDataChanged();
              },
            },
          ],
        );
        return;
      }
    }

    void Haptics.selectionAsync();
    await setActiveProgram(prog.id, nextVal);
    await load();
    onDataChanged();
  };

  const handleDelete = (prog: Program) => {
    gritAlert(
      'Delete Program?',
      `Remove "${prog.name}"? Your workout history stays saved.`,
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
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Programs</Text>
      </View>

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

        {/* All Programs List */}
        {programs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Layers size={28} color={palette.accent} strokeWidth={2} />
            <Text style={styles.emptyTitle}>No Programs Yet</Text>
            <Text style={styles.emptySub}>
              Generate a multi-phase program tailored to your goal, experience, and joint safety — or chain your existing routines into phases.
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
        ) : (
          <View style={{ gap: 10 }}>
            <Text style={styles.listHeading}>All Programs ({programs.length})</Text>
            {programs.map((prog, idx) => {
              const totalWeeks = prog.phases.reduce(
                (a, p) => a + Math.max(1, p.durationWeeks),
                0,
              );
              const pos = prog.isActive ? getActiveProgramPosition(prog) : null;

              return (
                <Animated.View
                  key={prog.id}
                  entering={FadeInDown.delay(idx * 40).duration(240)}
                  style={[styles.progCard, prog.isActive && styles.progCardActive]}
                >
                  <View style={styles.progHead}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={styles.titleRow}>
                        <Text style={styles.progTitle} numberOfLines={1}>
                          {prog.name}
                        </Text>
                        {prog.isActive && (
                          <View style={styles.activeBadge}>
                            <Text style={styles.activeBadgeText}>ACTIVE</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.progMeta}>
                        {GOAL_LABELS[prog.goal]} · {EXPERIENCE_LABELS[prog.experienceLevel].split(' ')[0]} ·{' '}
                        {prog.daysPerWeek}d/wk · {totalWeeks} wks
                      </Text>
                      {pos && pos.currentPhase && (
                        <Text style={styles.activePhaseNote}>
                          Week {pos.currentWeek}/{pos.totalWeeks} · Phase {pos.phaseIndex + 1}: {pos.currentPhase.phaseName}
                        </Text>
                      )}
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
                    {prog.phases.map((ph, pIdx) => (
                      <View key={ph.id || `${prog.id}-${pIdx}`} style={styles.phaseChip}>
                        <Calendar size={10} color={palette.inkMuted} />
                        <Text style={styles.phaseChipText} numberOfLines={1}>
                          {ph.phaseName} ({ph.durationWeeks}w) · {ph.repRangeHint} · {ph.targetRir}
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
                </Animated.View>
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
    pageHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 6,
    },
    pageTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 28,
      letterSpacing: -0.6,
    },
    scroll: {
      paddingHorizontal: spacing.lg,
      paddingTop: 10,
      paddingBottom: 120,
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
    listHeading: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      letterSpacing: 0.6,
      marginTop: 2,
    },
    progCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 10,
    },
    progCardActive: {
      borderColor: withAlpha(colors.accent, 0.55),
    },
    progHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    progTitle: {
      flexShrink: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    activeBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(colors.accent, 0.16),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.45),
    },
    activeBadgeText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 8.5,
      letterSpacing: 0.6,
    },
    progMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
    },
    activePhaseNote: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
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
      paddingTop: 6,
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
