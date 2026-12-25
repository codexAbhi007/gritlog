import * as Haptics from 'expo-haptics';
import { ArrowRight, Check, CheckCircle2, Layers, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button3D } from '../../components/Button3D';
import { gritAlert } from '../../components/GritDialog';
import { GritSpinner, PulseBars } from '../../components/Loaders';
import {
  EQUIPMENT_LABELS,
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  HEALTH_LIMITATION_LABELS,
  type EquipmentAccess,
  type ExperienceLevel,
  type FitnessGoal,
  type FocusArea,
  type HealthLimitation,
  type UserProfile,
} from '../../domain/profile';
import type { Routine } from '../../domain/routine';
import {
  buildProgramBlueprint,
  type ProgramBlueprint,
} from '../../domain/programEngine';
import {
  generateAndSaveProgram,
  getProgramRoutineLinkMap,
  saveCustomProgram,
} from '../../storage/programRepository';
import { listRoutines } from '../../storage/routineRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

interface ProgramBuilderModalProps {
  visible: boolean;
  initialMode?: 'engine' | 'custom';
  profile: UserProfile;
  onClose: () => void;
  onSaved: () => void;
}

const GOALS: FitnessGoal[] = ['build_muscle', 'get_stronger', 'lose_fat', 'recomp', 'general'];
const EXPERIENCES: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced'];
const EQUIPMENTS: EquipmentAccess[] = ['full_gym', 'dumbbells', 'bodyweight'];
const FOCUS_LIST: { id: FocusArea; label: string }[] = [
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'arms', label: 'Arms' },
  { id: 'legs', label: 'Legs' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'abs', label: 'Abs' },
];
const LIMITATIONS: HealthLimitation[] = [
  'none',
  'knees',
  'lower_back',
  'shoulders',
  'wrists_elbows',
  'neck_upper_back',
  'low_impact',
];

const GENERATION_STEPS = [
  'Filtering 897 offline exercises for safety & equipment',
  'Designing split architecture & weekly volume',
  'Building periodized phase routines & RIR targets',
  'Activating program & locking schedule',
];

interface DraftPhase {
  key: string;
  phaseName: string;
  routineId: string;
  durationWeeks: string;
  targetRir: string;
  repRangeHint: string;
  volumeMultiplier: number;
}

export function ProgramBuilderModal({
  visible,
  initialMode = 'engine',
  profile,
  onClose,
  onSaved,
}: ProgramBuilderModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [mode, setMode] = useState<'engine' | 'custom'>(initialMode);
  const [routines, setRoutines] = useState<Routine[]>([]);

  // Engine inputs
  const [goal, setGoal] = useState<FitnessGoal>(profile.goal);
  const [experience, setExperience] = useState<ExperienceLevel>(
    profile.experienceLevel ?? 'beginner',
  );
  const [equipment, setEquipment] = useState<EquipmentAccess>(
    profile.equipmentAccess ?? 'full_gym',
  );
  const [daysPerWeek, setDaysPerWeek] = useState<number>(
    Math.max(3, Math.min(6, profile.trainingDaysPerWeek || 4)),
  );
  const [focusAreas, setFocusAreas] = useState<FocusArea[]>(profile.focusAreas ?? []);
  const [limitations, setLimitations] = useState<HealthLimitation[]>(
    profile.healthLimitations && profile.healthLimitations.length > 0
      ? profile.healthLimitations
      : ['none'],
  );
  const [setActive, setSetActive] = useState(true);

  // Generation animation & completion summary state
  const [generating, setGenerating] = useState(false);
  const [genStageIndex, setGenStageIndex] = useState(0);
  const [genStageText, setGenStageText] = useState('');
  const [genSummary, setGenSummary] = useState<{
    blueprint: ProgramBlueprint;
    isActive: boolean;
    equipment: EquipmentAccess;
    experience: ExperienceLevel;
    filteredCount: number;
  } | null>(null);

  // Custom program builder state
  const [customName, setCustomName] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customPhases, setCustomPhases] = useState<DraftPhase[]>([]);
  const [savingCustom, setSavingCustom] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setMode(initialMode);
    setGoal(profile.goal);
    setExperience(profile.experienceLevel ?? 'beginner');
    setEquipment(profile.equipmentAccess ?? 'full_gym');
    setDaysPerWeek(Math.max(3, Math.min(6, profile.trainingDaysPerWeek || 4)));
    setFocusAreas(profile.focusAreas ?? []);
    setLimitations(
      profile.healthLimitations && profile.healthLimitations.length > 0
        ? profile.healthLimitations
        : ['none'],
    );
    setSetActive(true);
    setGenerating(false);
    setGenStageIndex(0);
    setGenSummary(null);

    void Promise.all([listRoutines(), getProgramRoutineLinkMap()]).then(([list, links]) => {
      // Only expose base & custom routines in the custom program picker (hide engine-generated phase routines)
      const pickable = list.filter((r) => {
        const link = links[r.id];
        return !link || link.programSource === 'custom';
      });
      setRoutines(pickable);
      if (pickable.length > 0 && customPhases.length === 0) {
        setCustomPhases([
          {
            key: `ph-${Date.now()}-1`,
            phaseName: 'Phase 1 · Build',
            routineId: pickable[0].id,
            durationWeeks: '4',
            targetRir: '2 RIR',
            repRangeHint: '8–12 reps',
            volumeMultiplier: 1.0,
          },
        ]);
      }
    });
  }, [visible, initialMode]);

  const toggleFocus = (f: FocusArea) => {
    void Haptics.selectionAsync();
    setFocusAreas((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f],
    );
  };

  const toggleLimitation = (l: HealthLimitation) => {
    void Haptics.selectionAsync();
    if (l === 'none') {
      setLimitations(['none']);
      return;
    }
    setLimitations((prev) => {
      const cleaned = prev.filter((x) => x !== 'none');
      const next = cleaned.includes(l)
        ? cleaned.filter((x) => x !== l)
        : [...cleaned, l];
      return next.length === 0 ? ['none'] : next;
    });
  };

  const handleGenerate = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setGenerating(true);
    setGenSummary(null);
    setGenStageIndex(0);
    setGenStageText(GENERATION_STEPS[0]);

    const activeLimits = limitations.filter((l) => l !== 'none');
    const bp = buildProgramBlueprint({
      goal,
      experience,
      equipment,
      daysPerWeek,
      gender: profile.gender,
      focusAreas,
      healthLimitations: activeLimits,
    });

    try {
      await generateAndSaveProgram(
        {
          goal,
          experience,
          equipment,
          daysPerWeek,
          gender: profile.gender,
          focusAreas,
          healthLimitations: activeLimits,
        },
        {
          activate: setActive,
          onStage: (msg) => {
            setGenStageText(msg);
            if (msg.toLowerCase().includes('split')) setGenStageIndex(1);
            else if (msg.toLowerCase().includes('phase')) setGenStageIndex(2);
            else if (msg.toLowerCase().includes('activat')) setGenStageIndex(3);
          },
        },
      );

      // Deliberate beat so user sees all steps turn complete before summary appears
      await new Promise((r) => setTimeout(r, 700));
      setGenStageIndex(4);
      await new Promise((r) => setTimeout(r, 350));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      setGenerating(false);
      setGenSummary({
        blueprint: bp,
        isActive: setActive,
        equipment,
        experience,
        filteredCount: activeLimits.length,
      });
    } catch (err) {
      setGenerating(false);
      gritAlert(
        'Generation Failed',
        err instanceof Error ? err.message : 'Could not generate program.',
      );
    }
  };

  const addCustomPhase = () => {
    if (routines.length === 0) {
      gritAlert(
        'No Routines Yet',
        'Create at least one routine in the Routines tab first, or use Smart Generate to build routines automatically.',
      );
      return;
    }
    void Haptics.selectionAsync();
    const idx = customPhases.length + 1;
    setCustomPhases((prev) => [
      ...prev,
      {
        key: `ph-${Date.now()}-${idx}`,
        phaseName: `Phase ${idx}`,
        routineId: routines[Math.min(idx - 1, routines.length - 1)].id,
        durationWeeks: '4',
        targetRir: '1–2 RIR',
        repRangeHint: '8–12 reps',
        volumeMultiplier: idx % 3 === 0 ? 0.6 : 1.0,
      },
    ]);
  };

  const updatePhase = (key: string, patch: Partial<DraftPhase>) => {
    setCustomPhases((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  };

  const removePhase = (key: string) => {
    void Haptics.selectionAsync();
    setCustomPhases((prev) => prev.filter((p) => p.key !== key));
  };

  const handleSaveCustom = async () => {
    if (!customName.trim()) {
      gritAlert('Program Name Required', 'Give your custom program a clear name.');
      return;
    }
    if (customPhases.length === 0) {
      gritAlert('Add a Phase', 'Add at least one phase linked to an existing routine.');
      return;
    }
    setSavingCustom(true);
    try {
      await saveCustomProgram({
        name: customName.trim(),
        description: customDesc.trim(),
        goal,
        experienceLevel: experience,
        equipmentAccess: equipment,
        daysPerWeek,
        isActive: setActive,
        phases: customPhases.map((p, idx) => ({
          phaseName: p.phaseName.trim() || `Phase ${idx + 1}`,
          routineId: p.routineId,
          durationWeeks: Math.max(1, parseInt(p.durationWeeks, 10) || 4),
          targetRir: p.targetRir.trim() || '1–2 RIR',
          repRangeHint: p.repRangeHint.trim() || '8–12 reps',
          volumeMultiplier: p.volumeMultiplier || 1.0,
        })),
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      onClose();
    } catch (err) {
      gritAlert(
        'Save Failed',
        err instanceof Error ? err.message : 'Could not save custom program.',
      );
    } finally {
      setSavingCustom(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {generating
              ? 'Building Program'
              : genSummary
                ? 'Program Ready'
                : 'New Program'}
          </Text>
          {!generating && (
            <Pressable
              onPress={() => {
                setGenSummary(null);
                onClose();
              }}
              style={styles.closeBtn}
            >
              <X size={18} color={palette.inkSecondary} strokeWidth={2.5} />
            </Pressable>
          )}
        </View>

        {genSummary ? (
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={styles.summaryScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.summaryBadge}>
                <CheckCircle2 size={14} color={palette.accent} strokeWidth={2.4} />
                <Text style={styles.summaryBadgeText}>
                  {genSummary.isActive ? 'ACTIVE ON TODAY' : 'SAVED TO PROGRAMS'}
                </Text>
              </View>

              <View style={{ gap: 4 }}>
                <Text style={styles.summaryTitle}>{genSummary.blueprint.programName}</Text>
                <Text style={styles.summarySub}>
                  {EXPERIENCE_LABELS[genSummary.experience].split(' ')[0]} ·{' '}
                  {EQUIPMENT_LABELS[genSummary.equipment]} ·{' '}
                  {genSummary.blueprint.dayTemplates.length} days/wk ·{' '}
                  {genSummary.blueprint.phases.reduce((a, p) => a + p.durationWeeks, 0)} weeks total
                </Text>
              </View>

              {/* Phase Breakdown */}
              <View style={styles.summaryCard}>
                <Text style={styles.summarySectionLbl}>PHASES CREATED</Text>
                {genSummary.blueprint.phases.map((ph, idx) => (
                  <View key={ph.phaseName} style={styles.summaryPhaseRow}>
                    <View style={styles.summaryPhaseDot} />
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text style={styles.summaryPhaseName}>
                        Phase {idx + 1}: {ph.phaseName}
                      </Text>
                      <Text style={styles.summaryPhaseMeta}>
                        {ph.durationWeeks} wk{ph.durationWeeks > 1 ? 's' : ''} · {ph.repMin}–{ph.repMax} reps · {ph.targetRir}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Clear explanation of what happened & how it works */}
              <View style={styles.summaryCard}>
                <Text style={styles.summarySectionLbl}>WHAT HAPPENED</Text>
                <Text style={styles.summaryBody}>
                  1. Filtered 897 offline exercises for{' '}
                  {EQUIPMENT_LABELS[genSummary.equipment].toLowerCase()}
                  {genSummary.filteredCount > 0
                    ? ` and excluded ${genSummary.filteredCount} joint-safety contraindication filter${genSummary.filteredCount > 1 ? 's' : ''}`
                    : ''}
                  .
                </Text>
                <Text style={styles.summaryBody}>
                  2. Built {genSummary.blueprint.phases.length} linked phase routines under the{' '}
                  {genSummary.blueprint.splitName} split. These are managed inside Programs so they stay in sync.
                </Text>
                <Text style={styles.summaryBody}>
                  3. {genSummary.isActive
                    ? 'Activated this program — your Today screen now shows the active phase workout automatically.'
                    : 'Saved without replacing your current active routine or program. Toggle it on anytime in Programs.'}
                </Text>
              </View>
            </ScrollView>

            <View style={styles.footer}>
              <Button3D
                label="Done · Go to Programs"
                onPress={() => {
                  setGenSummary(null);
                  onClose();
                }}
                rightIcon={<ArrowRight size={16} color={palette.accentInk} strokeWidth={2.6} />}
              />
            </View>
          </View>
        ) : generating ? (
          <View style={styles.genWrap}>
            <GritSpinner size={92} color={palette.accent} />
            <View style={{ alignItems: 'center', gap: 6 }}>
              <Text style={styles.genTitle}>Assembling your periodized plan</Text>
              <Animated.Text key={genStageText} entering={FadeIn.duration(220)} style={styles.genSub}>
                {genStageText}
              </Animated.Text>
            </View>
            <PulseBars color={palette.accent} />

            <View style={styles.genChecks}>
              {GENERATION_STEPS.map((label, idx) => {
                const done = idx < genStageIndex;
                const active = idx === genStageIndex;
                return (
                  <View key={label} style={styles.genCheckRow}>
                    <CheckCircle2
                      size={16}
                      strokeWidth={2.2}
                      color={
                        done || active ? palette.accent : palette.inkMuted
                      }
                    />
                    <Text
                      style={[
                        styles.genCheckText,
                        (done || active) && { color: palette.inkPrimary },
                      ]}
                    >
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {/* Mode Segmented Toggle */}
            <View style={styles.segWrap}>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setMode('engine');
                }}
                style={[styles.segBtn, mode === 'engine' && styles.segBtnActive]}
              >
                <SlidersHorizontal
                  size={14}
                  color={mode === 'engine' ? palette.accentInk : palette.inkSecondary}
                />
                <Text style={[styles.segText, mode === 'engine' && styles.segTextActive]}>
                  Smart Generate
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setMode('custom');
                }}
                style={[styles.segBtn, mode === 'custom' && styles.segBtnActive]}
              >
                <Layers
                  size={14}
                  color={mode === 'custom' ? palette.accentInk : palette.inkSecondary}
                />
                <Text style={[styles.segText, mode === 'custom' && styles.segTextActive]}>
                  Custom Program
                </Text>
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.scroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {mode === 'engine' ? (
                <>
                  <Section title="Primary Goal">
                    <View style={styles.chipWrap}>
                      {GOALS.map((g) => (
                        <Chip
                          key={g}
                          label={GOAL_LABELS[g]}
                          active={goal === g}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setGoal(g);
                          }}
                        />
                      ))}
                    </View>
                  </Section>

                  <Section title="Training Experience">
                    <View style={styles.colList}>
                      {EXPERIENCES.map((exp) => (
                        <Pressable
                          key={exp}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setExperience(exp);
                          }}
                          style={[
                            styles.radioRow,
                            experience === exp && styles.radioRowActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.radioText,
                              experience === exp && { color: palette.accent },
                            ]}
                          >
                            {EXPERIENCE_LABELS[exp]}
                          </Text>
                          {experience === exp && (
                            <Check size={15} color={palette.accent} strokeWidth={2.6} />
                          )}
                        </Pressable>
                      ))}
                    </View>
                  </Section>

                  <Section title="Equipment Access">
                    <View style={styles.chipWrap}>
                      {EQUIPMENTS.map((eq) => (
                        <Chip
                          key={eq}
                          label={EQUIPMENT_LABELS[eq]}
                          active={equipment === eq}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setEquipment(eq);
                          }}
                        />
                      ))}
                    </View>
                  </Section>

                  <Section title={`Training Days / Week (${daysPerWeek})`}>
                    <View style={styles.daysTrack}>
                      {[3, 4, 5, 6].map((d) => {
                        const active = daysPerWeek === d;
                        return (
                          <Pressable
                            key={d}
                            onPress={() => {
                              void Haptics.selectionAsync();
                              setDaysPerWeek(d);
                            }}
                            style={[styles.dayBtn, active && styles.dayBtnActive]}
                          >
                            <Text style={[styles.dayText, active && styles.dayTextActive]}>
                              {d} days
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </Section>

                  <Section title="Focus Areas (+1 set volume boost)">
                    <View style={styles.chipWrap}>
                      {FOCUS_LIST.map((f) => (
                        <Chip
                          key={f.id}
                          label={f.label}
                          active={focusAreas.includes(f.id)}
                          onPress={() => toggleFocus(f.id)}
                        />
                      ))}
                    </View>
                  </Section>

                  <Section title="Health & Joint Safety Filters">
                    <View style={styles.chipWrap}>
                      {LIMITATIONS.map((lim) => (
                        <Chip
                          key={lim}
                          label={HEALTH_LIMITATION_LABELS[lim]}
                          active={limitations.includes(lim)}
                          onPress={() => toggleLimitation(lim)}
                        />
                      ))}
                    </View>
                  </Section>

                  <View style={styles.activeRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.switchTitle}>Set as Active Program</Text>
                      <Text style={styles.switchSub}>
                        Drives Today&apos;s scheduled workout automatically.
                      </Text>
                    </View>
                    <Switch
                      value={setActive}
                      onValueChange={setSetActive}
                      trackColor={{
                        false: palette.bgElevated,
                        true: withAlpha(palette.accent, 0.45),
                      }}
                      thumbColor={setActive ? palette.accent : palette.inkMuted}
                    />
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.card}>
                    <Text style={styles.fieldLbl}>Program Name</Text>
                    <TextInput
                      style={styles.input}
                      value={customName}
                      onChangeText={setCustomName}
                      placeholder="e.g. Summer Hypertrophy Block"
                      placeholderTextColor={palette.inkMuted}
                    />
                    <Text style={styles.fieldLbl}>Notes (Optional)</Text>
                    <TextInput
                      style={styles.input}
                      value={customDesc}
                      onChangeText={setCustomDesc}
                      placeholder="e.g. 4 wks volume → 4 wks strength → 1 wk deload"
                      placeholderTextColor={palette.inkMuted}
                    />
                  </View>

                  <View style={styles.phasesHead}>
                    <Text style={styles.sectionTitle}>Phases (Plug in your Routines)</Text>
                    <Pressable onPress={addCustomPhase} style={styles.addPhaseBtn}>
                      <Plus size={14} color={palette.accent} strokeWidth={2.4} />
                      <Text style={styles.addPhaseText}>Add Phase</Text>
                    </Pressable>
                  </View>

                  {routines.length === 0 ? (
                    <View style={styles.emptyRoutines}>
                      <Text style={styles.emptyText}>
                        No routines available yet. Build routines in the Routines tab first or switch to Smart Generate.
                      </Text>
                    </View>
                  ) : (
                    customPhases.map((ph, idx) => (
                      <View key={ph.key} style={styles.phaseCard}>
                        <View style={styles.phaseCardHead}>
                          <Text style={styles.phaseTag}>PHASE {idx + 1}</Text>
                          {customPhases.length > 1 && (
                            <Pressable onPress={() => removePhase(ph.key)}>
                              <Trash2 size={15} color={palette.error} />
                            </Pressable>
                          )}
                        </View>

                        <TextInput
                          style={styles.input}
                          value={ph.phaseName}
                          onChangeText={(v) => updatePhase(ph.key, { phaseName: v })}
                          placeholder="Phase name"
                          placeholderTextColor={palette.inkMuted}
                        />

                        <Text style={styles.fieldLbl}>Assigned Routine</Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ gap: 6 }}
                        >
                          {routines.map((rt) => (
                            <Chip
                              key={rt.id}
                              label={rt.name}
                              active={ph.routineId === rt.id}
                              onPress={() => {
                                void Haptics.selectionAsync();
                                updatePhase(ph.key, { routineId: rt.id });
                              }}
                            />
                          ))}
                        </ScrollView>

                        <View style={styles.row3}>
                          <View style={{ flex: 1, gap: 4 }}>
                            <Text style={styles.fieldLbl}>Weeks</Text>
                            <TextInput
                              style={styles.input}
                              value={ph.durationWeeks}
                              keyboardType="number-pad"
                              onChangeText={(v) =>
                                updatePhase(ph.key, {
                                  durationWeeks: v.replace(/[^0-9]/g, ''),
                                })
                              }
                            />
                          </View>
                          <View style={{ flex: 1, gap: 4 }}>
                            <Text style={styles.fieldLbl}>Target RIR</Text>
                            <TextInput
                              style={styles.input}
                              value={ph.targetRir}
                              onChangeText={(v) => updatePhase(ph.key, { targetRir: v })}
                              placeholder="2 RIR"
                              placeholderTextColor={palette.inkMuted}
                            />
                          </View>
                          <View style={{ flex: 1, gap: 4 }}>
                            <Text style={styles.fieldLbl}>Rep Range</Text>
                            <TextInput
                              style={styles.input}
                              value={ph.repRangeHint}
                              onChangeText={(v) => updatePhase(ph.key, { repRangeHint: v })}
                              placeholder="8–12"
                              placeholderTextColor={palette.inkMuted}
                            />
                          </View>
                        </View>

                        <Text style={styles.fieldLbl}>
                          Relative Volume ({Math.round(ph.volumeMultiplier * 100)}%)
                        </Text>
                        <View style={styles.chipWrap}>
                          {[0.55, 0.85, 1.0, 1.15].map((mult) => (
                            <Chip
                              key={mult}
                              label={
                                mult === 0.55
                                  ? 'Deload (55%)'
                                  : `${Math.round(mult * 100)}%`
                              }
                              active={Math.abs(ph.volumeMultiplier - mult) < 0.01}
                              onPress={() =>
                                updatePhase(ph.key, { volumeMultiplier: mult })
                              }
                            />
                          ))}
                        </View>
                      </View>
                    ))
                  )}

                  <View style={styles.activeRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.switchTitle}>Set as Active Program</Text>
                      <Text style={styles.switchSub}>
                        Replaces any currently active program on Today.
                      </Text>
                    </View>
                    <Switch
                      value={setActive}
                      onValueChange={setSetActive}
                      trackColor={{
                        false: palette.bgElevated,
                        true: withAlpha(palette.accent, 0.45),
                      }}
                      thumbColor={setActive ? palette.accent : palette.inkMuted}
                    />
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.footer}>
              {mode === 'engine' ? (
                <Button3D
                  label="Generate Periodized Program"
                  onPress={() => void handleGenerate()}
                  leftIcon={
                    <SlidersHorizontal size={16} color={palette.accentInk} strokeWidth={2.4} />
                  }
                />
              ) : (
                <Button3D
                  label="Save Custom Program"
                  loading={savingCustom}
                  onPress={() => void handleSaveCustom()}
                  leftIcon={
                    <Check size={16} color={palette.accentInk} strokeWidth={2.6} />
                  }
                />
              )}
            </View>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    headerTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 20,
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
    segWrap: {
      flexDirection: 'row',
      marginHorizontal: spacing.lg,
      marginTop: 12,
      padding: 4,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      gap: 4,
    },
    segBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: radius.pill,
    },
    segBtnActive: {
      backgroundColor: colors.accent,
    },
    segText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    segTextActive: {
      color: colors.accentInk,
    },
    scroll: {
      padding: spacing.lg,
      paddingBottom: 32,
      gap: 16,
    },
    section: {
      gap: 8,
    },
    sectionTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 13,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    chipActive: {
      backgroundColor: withAlpha(colors.accent, 0.16),
      borderColor: colors.accent,
    },
    chipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    chipTextActive: {
      color: colors.accent,
    },
    colList: {
      gap: 7,
    },
    radioRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    radioRowActive: {
      borderColor: colors.accent,
      backgroundColor: withAlpha(colors.accent, 0.1),
    },
    radioText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
    },
    daysTrack: {
      flexDirection: 'row',
      gap: 7,
    },
    dayBtn: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    dayBtnActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    dayText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
    },
    dayTextActive: {
      color: colors.accentInk,
    },
    activeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    switchTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    switchSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 8,
    },
    fieldLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    input: {
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 11,
      paddingVertical: 9,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
    },
    phasesHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    addPhaseBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(colors.accent, 0.14),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.4),
    },
    addPhaseText: {
      color: colors.accent,
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
    },
    emptyRoutines: {
      padding: 18,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    emptyText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
    },
    phaseCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 9,
    },
    phaseCardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    phaseTag: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      letterSpacing: 0.7,
    },
    row3: {
      flexDirection: 'row',
      gap: 8,
    },
    footer: {
      paddingHorizontal: spacing.lg,
      paddingTop: 10,
      paddingBottom: 14,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    genWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      gap: 22,
    },
    genTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 20,
      textAlign: 'center',
    },
    genSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
      textAlign: 'center',
    },
    genChecks: {
      width: '100%',
      maxWidth: 320,
      gap: 10,
    },
    genCheckRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    genCheckText: {
      flex: 1,
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    summaryScroll: {
      padding: spacing.lg,
      paddingBottom: 32,
      gap: 14,
    },
    summaryBadge: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(colors.accent, 0.14),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.4),
    },
    summaryBadgeText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
    },
    summaryTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 24,
      letterSpacing: -0.5,
    },
    summarySub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
    },
    summaryCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 15,
      gap: 10,
    },
    summarySectionLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
    },
    summaryPhaseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 2,
    },
    summaryPhaseDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    summaryPhaseName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    summaryPhaseMeta: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    summaryBody: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
    },
  });
