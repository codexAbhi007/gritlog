import { ArrowRight, CheckCircle2, Droplets, Flame, Layers, SlidersHorizontal, Target, Wrench } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button3D } from '../../components/Button3D';
import { GritSpinner, PulseBars } from '../../components/Loaders';
import {
  EXPERIENCE_LABELS,
  formatWeight,
  GOAL_LABELS,
  type UserProfile,
} from '../../domain/profile';
import { buildProgramBlueprint } from '../../domain/programEngine';
import {
  generateAndSaveProgram,
  setActiveProgram,
} from '../../storage/programRepository';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';

interface CalibrationScreenProps {
  profile: UserProfile;
  onEnterDashboard: () => void;
}

const CALIBRATION_STEPS = [
  'Calculating daily energy & macros',
  'Filtering 897 offline exercises for safety & equipment',
  'Designing split architecture & weekly volume',
  'Building periodized phase routines & RIR targets',
  'Saving your starter program locally',
] as const;

export function CalibrationScreen({ profile, onEnterDashboard }: CalibrationScreenProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [planStep, setPlanStep] = useState<'choice' | 'generating' | 'ready'>('choice');
  const [choseOwnPlan, setChoseOwnPlan] = useState(false);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [stageMessage, setStageMessage] = useState<string>(CALIBRATION_STEPS[0]);
  const [generatedProgramId, setGeneratedProgramId] = useState<string | null>(null);
  const [activateProgram, setActivateProgram] = useState(false);
  const [entering, setEntering] = useState(false);
  const hasRunRef = useRef(false);

  const displayFirstName = (profile.firstName || 'Athlete').trim().split(/\s+/)[0] || 'Athlete';

  const blueprint = buildProgramBlueprint({
    goal: profile.goal,
    experience: profile.experienceLevel ?? 'beginner',
    equipment: profile.equipmentAccess ?? 'full_gym',
    daysPerWeek: profile.trainingDaysPerWeek,
    gender: profile.gender,
    focusAreas: profile.focusAreas ?? [],
    healthLimitations: (profile.healthLimitations ?? []).filter((l) => l !== 'none'),
  });

  const startAutoGeneration = async () => {
    if (hasRunRef.current) return;
    hasRunRef.current = true;
    setChoseOwnPlan(false);
    setPlanStep('generating');
    setPhaseIndex(1);
    setStageMessage(CALIBRATION_STEPS[1]);

    try {
      const createdId = await generateAndSaveProgram(
        {
          goal: profile.goal,
          experience: profile.experienceLevel ?? 'beginner',
          equipment: profile.equipmentAccess ?? 'full_gym',
          daysPerWeek: profile.trainingDaysPerWeek,
          gender: profile.gender,
          focusAreas: profile.focusAreas ?? [],
          healthLimitations: (profile.healthLimitations ?? []).filter((l) => l !== 'none'),
        },
        {
          activate: false,
          onStage: (msg) => {
            setStageMessage(msg);
            if (msg.toLowerCase().includes('split')) setPhaseIndex(2);
            else if (msg.toLowerCase().includes('phase')) setPhaseIndex(3);
            else if (msg.toLowerCase().includes('activat')) setPhaseIndex(4);
          },
        },
      );
      setGeneratedProgramId(createdId);
    } catch {
      // Non-fatal: dashboard still loads even if program seed is skipped
    }

    await new Promise((r) => setTimeout(r, 500));
    setPhaseIndex(2);
    setStageMessage(CALIBRATION_STEPS[2]);
    await new Promise((r) => setTimeout(r, 420));
    setPhaseIndex(3);
    setStageMessage(CALIBRATION_STEPS[3]);
    await new Promise((r) => setTimeout(r, 420));
    setPhaseIndex(4);
    setStageMessage(CALIBRATION_STEPS[4]);
    await new Promise((r) => setTimeout(r, 380));
    setPlanStep('ready');
  };

  if (planStep === 'choice') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.choiceScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.headerBlock}>
            <View style={styles.badge}>
              <View style={styles.badgeDot} />
              <Text style={styles.badgeText}>SETUP COMPLETE</Text>
            </View>
            <Text style={styles.title}>
              How would you like to start,{'\n'}
              <Text style={styles.titleAccent}>{displayFirstName}?</Text>
            </Text>
            <Text style={styles.subtitle}>
              Choose a tailored starter program or build everything your own way.
            </Text>
          </View>

          <View style={styles.choiceList}>
            <Pressable
              onPress={() => void startAutoGeneration()}
              style={[styles.choiceCard, styles.choiceCardPrimary]}
            >
              <View style={[styles.choiceIcon, { backgroundColor: colors.accentSoft }]}>
                <SlidersHorizontal size={20} color={colors.accent} strokeWidth={2.3} />
              </View>
              <View style={styles.choiceCopy}>
                <Text style={styles.choiceTitle}>Generate Plan for Me</Text>
                <Text style={styles.choiceSub}>
                  Builds a multi-phase program from your goal, schedule, focus areas &amp; joint notes.
                </Text>
              </View>
              <ArrowRight size={18} color={colors.accent} strokeWidth={2.4} />
            </Pressable>

            <Pressable
              onPress={() => {
                setChoseOwnPlan(true);
                setPlanStep('ready');
              }}
              style={styles.choiceCard}
            >
              <View style={styles.choiceIcon}>
                <Wrench size={20} color={colors.inkPrimary} strokeWidth={2.2} />
              </View>
              <View style={styles.choiceCopy}>
                <Text style={styles.choiceTitle}>Make My Own Plan</Text>
                <Text style={styles.choiceSub}>
                  Start clean with your calorie &amp; macro targets, then build custom routines or programs.
                </Text>
              </View>
              <ArrowRight size={18} color={colors.inkSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (planStep === 'generating') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingWrap}>
          <GritSpinner size={96} color={colors.accent} />
          <View style={styles.loadingTextBlock}>
            <Text style={styles.loadingTitle}>Building your program</Text>
            <Animated.Text
              key={stageMessage}
              entering={FadeIn.duration(220)}
              style={styles.loadingSub}
            >
              {stageMessage}
            </Animated.Text>
          </View>
          <PulseBars color={colors.accent} />

          <View style={styles.checkList}>
            {CALIBRATION_STEPS.map((msg, idx) => (
              <View key={msg} style={styles.checkRow}>
                <CheckCircle2
                  size={16}
                  strokeWidth={2.4}
                  color={idx <= phaseIndex ? colors.accent : colors.inkMuted}
                />
                <Text style={[styles.checkText, idx <= phaseIndex && styles.checkTextActive]}>
                  {msg}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const { targets } = profile;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.summaryScroll} showsVerticalScrollIndicator={false}>
        <Animated.View
          entering={FadeInDown.springify().mass(0.8).damping(16)}
          style={styles.headerBlock}
        >
          <View style={styles.badge}>
            <View style={styles.badgeDot} />
            <Text style={styles.badgeText}>PLAN READY</Text>
          </View>
          <Text style={styles.title}>
            You&apos;re locked in,{'\n'}
            <Text style={styles.titleAccent}>{displayFirstName}.</Text>
          </Text>
          <Text style={styles.subtitle}>
            {GOAL_LABELS[profile.goal]} · {profile.trainingDaysPerWeek} days / week
          </Text>
        </Animated.View>

        <Animated.View
          entering={FadeInUp.delay(100).springify().mass(0.85).damping(16)}
          style={styles.heroCard}
        >
          <View style={styles.heroTop}>
            <Flame size={17} color={colors.accentVolt} strokeWidth={2.4} />
            <Text style={styles.heroLabel}>EST. DAILY TARGET</Text>
          </View>
          <Text style={styles.heroValue}>
            {targets.dailyCalories.toLocaleString()} <Text style={styles.heroUnit}>kcal</Text>
          </Text>
          <View style={styles.macroGrid}>
            <View style={styles.macroBox}>
              <View style={[styles.macroBar, { backgroundColor: colors.macroProtein }]} />
              <Text style={styles.macroNum}>{targets.proteinGrams}g</Text>
              <Text style={styles.macroLbl}>PROTEIN</Text>
            </View>
            <View style={styles.macroBox}>
              <View style={[styles.macroBar, { backgroundColor: colors.macroCarbs }]} />
              <Text style={styles.macroNum}>{targets.carbsGrams}g</Text>
              <Text style={styles.macroLbl}>CARBS</Text>
            </View>
            <View style={styles.macroBox}>
              <View style={[styles.macroBar, { backgroundColor: colors.macroFat }]} />
              <Text style={styles.macroNum}>{targets.fatGrams}g</Text>
              <Text style={styles.macroLbl}>FAT</Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View
          entering={FadeInUp.delay(180).springify().mass(0.85).damping(16)}
          style={styles.metaRow}
        >
          <View style={styles.metaCard}>
            <Target size={18} color={colors.accentVolt} strokeWidth={2.4} />
            <Text style={styles.metaLabel}>TARGET WEIGHT</Text>
            <Text style={styles.metaVal}>
              {formatWeight(profile.targetWeightKg, profile.unitSystem)}
            </Text>
          </View>
          <View style={styles.metaCard}>
            <Droplets size={18} color={colors.hydration} strokeWidth={2.4} />
            <Text style={styles.metaLabel}>HYDRATION</Text>
            <Text style={styles.metaVal}>{(targets.hydrationMl / 1000).toFixed(1)} L</Text>
          </View>
        </Animated.View>

        {!choseOwnPlan && (
        <Animated.View
          entering={FadeInUp.delay(220).springify().mass(0.85).damping(16)}
          style={styles.milestoneCard}
        >
          <View style={styles.heroTop}>
            <Layers size={15} color={colors.accent} strokeWidth={2.3} />
            <Text style={styles.milestoneTag}>
              {activateProgram ? 'PROGRAM WILL BE ACTIVE' : 'STARTER PROGRAM READY'}
            </Text>
          </View>
          <Text style={styles.milestoneText}>{blueprint.programName}</Text>
          <Text style={styles.programMeta}>
            {EXPERIENCE_LABELS[profile.experienceLevel ?? 'beginner'].split(' ')[0]} ·{' '}
            {blueprint.phases.reduce((a, p) => a + p.durationWeeks, 0)} weeks ·{' '}
            {blueprint.phases.length} phases
          </Text>
          <View style={styles.phasePreviewRow}>
            {blueprint.phases.map((ph) => (
              <View
                key={ph.phaseName}
                style={[
                  styles.phasePreviewPill,
                  {
                    backgroundColor: withAlpha(colors.accent, 0.12),
                    borderColor: withAlpha(colors.accent, 0.35),
                  },
                ]}
              >
                <Text style={styles.phasePreviewText}>
                  {ph.phaseName} · {ph.durationWeeks}w
                </Text>
              </View>
            ))}
          </View>

          {generatedProgramId && (
            <View style={styles.activateRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.activateTitle}>Set as active program?</Text>
                <Text style={styles.activateSub}>
                  Turn on to show this program&apos;s workouts on Today.
                </Text>
              </View>
              <Switch
                value={activateProgram}
                onValueChange={setActivateProgram}
                trackColor={{
                  false: colors.bgElevated,
                  true: withAlpha(colors.accent, 0.45),
                }}
                thumbColor={activateProgram ? colors.accent : colors.inkMuted}
              />
            </View>
          )}
        </Animated.View>
        )}

        {profile.milestoneNote ? (
          <Animated.View
            entering={FadeInUp.delay(240).springify().mass(0.85).damping(16)}
            style={styles.milestoneCard}
          >
            <Text style={styles.milestoneTag}>MILESTONE</Text>
            <Text style={styles.milestoneText}>{profile.milestoneNote}</Text>
          </Animated.View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Button3D
          label="Enter Gritlog"
          loading={entering}
          onPress={async () => {
            setEntering(true);
            try {
              if (generatedProgramId && activateProgram) {
                await setActiveProgram(generatedProgramId, true);
              }
            } finally {
              setEntering(false);
              onEnterDashboard();
            }
          }}
          rightIcon={<ArrowRight size={18} strokeWidth={2.8} color={colors.accentVoltInk} />}
        />
        <Text style={styles.disclaimer}>
          Mifflin-St Jeor baseline · Stored locally on this device
        </Text>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: 24,
  },
  loadingTextBlock: {
    alignItems: 'center',
    gap: 6,
  },
  loadingTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  loadingSub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
  checkList: {
    width: '100%',
    maxWidth: 300,
    gap: 10,
    marginTop: 8,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkText: {
    color: colors.inkMuted,
    fontFamily: fonts.monoMedium,
    fontSize: 12,
  },
  checkTextActive: {
    color: colors.inkPrimary,
  },
  choiceScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    gap: 24,
  },
  choiceList: {
    gap: 12,
  },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 18,
  },
  choiceCardPrimary: {
    borderColor: withAlpha(colors.accent, 0.65),
  },
  choiceIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceCopy: {
    flex: 1,
    gap: 4,
  },
  choiceTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 16.5,
    lineHeight: 22,
    includeFontPadding: false,
  },
  choiceSub: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    includeFontPadding: false,
  },
  summaryScroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    gap: 16,
  },
  headerBlock: {
    gap: 10,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.accentVoltSoft,
    borderWidth: 1,
    borderColor: colors.accentVolt,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accentVolt,
  },
  badgeText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 1,
    includeFontPadding: false,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 42,
    letterSpacing: -0.9,
    includeFontPadding: false,
  },
  titleAccent: {
    color: colors.accentVolt,
    includeFontPadding: false,
  },
  subtitle: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyMedium,
    fontSize: 14.5,
    lineHeight: 20,
    includeFontPadding: false,
  },
  heroCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 20,
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroLabel: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 1,
  },
  heroValue: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 42,
    lineHeight: 50,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  heroUnit: {
    color: colors.inkSecondary,
    fontSize: 19,
    lineHeight: 24,
    fontFamily: fonts.monoBold,
    includeFontPadding: false,
  },
  macroGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  macroBox: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.sm,
    padding: 12,
    gap: 5,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  macroBar: {
    height: 4,
    width: 28,
    borderRadius: 2,
  },
  macroNum: {
    color: colors.inkPrimary,
    fontFamily: fonts.monoBold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  macroLbl: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.7,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metaCard: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 18,
    gap: 6,
  },
  metaLabel: {
    marginTop: 4,
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  metaVal: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 23,
    lineHeight: 29,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  milestoneCard: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    padding: 16,
    gap: 4,
  },
  milestoneTag: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 1,
  },
  milestoneText: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
  },
  programMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 11.5,
  },
  phasePreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  phasePreviewPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phasePreviewText: {
    color: colors.accent,
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
    lineHeight: 14,
    includeFontPadding: false,
  },
  activateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  activateTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyMedium,
    fontSize: 13.5,
  },
  activateSub: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyRegular,
    fontSize: 11.5,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  disclaimer: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyRegular,
    fontSize: 11.5,
    textAlign: 'center',
  },
});
