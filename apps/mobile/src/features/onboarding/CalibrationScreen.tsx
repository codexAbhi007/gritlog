import { ArrowRight, CheckCircle2, Droplets, Flame, Sparkles, Target } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button3D } from '../../components/Button3D';
import { GritSpinner, PulseBars } from '../../components/Loaders';
import { formatWeight, GOAL_LABELS, type UserProfile } from '../../domain/profile';
import { colors, fonts, radius, spacing } from '../../theme/tokens';

interface CalibrationScreenProps {
  profile: UserProfile;
  onEnterDashboard: () => void;
}

const CALIBRATION_MESSAGES = [
  'Checking baseline body metrics…',
  'Calculating daily energy & macros…',
  'Locking your local-first workspace…',
] as const;

export function CalibrationScreen({ profile, onEnterDashboard }: CalibrationScreenProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setPhaseIndex(1), 650);
    const t2 = setTimeout(() => setPhaseIndex(2), 1300);
    const t3 = setTimeout(() => setReady(true), 2000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  if (!ready) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingWrap}>
          <GritSpinner size={88} />
          <View style={styles.loadingTextBlock}>
            <Text style={styles.loadingTitle}>Building your plan, {profile.firstName}</Text>
            <Animated.Text
              key={phaseIndex}
              entering={FadeIn.duration(220)}
              style={styles.loadingSub}
            >
              {CALIBRATION_MESSAGES[phaseIndex]}
            </Animated.Text>
          </View>
          <PulseBars />

          <View style={styles.checkList}>
            {CALIBRATION_MESSAGES.map((msg, idx) => (
              <View key={msg} style={styles.checkRow}>
                <CheckCircle2
                  size={16}
                  strokeWidth={2.4}
                  color={idx <= phaseIndex ? colors.accentVolt : colors.inkMuted}
                />
                <Text
                  style={[
                    styles.checkText,
                    idx <= phaseIndex && styles.checkTextActive,
                  ]}
                >
                  {msg.replace('…', '')}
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
      <ScrollView
        contentContainerStyle={styles.summaryScroll}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          entering={FadeInDown.springify().mass(0.8).damping(16)}
          style={styles.headerBlock}
        >
          <View style={styles.badge}>
            <Sparkles size={13} color={colors.accentVolt} strokeWidth={2.5} />
            <Text style={styles.badgeText}>PLAN CALIBRATED</Text>
          </View>
          <Text style={styles.title}>
            You&apos;re locked in,{'\n'}
            <Text style={styles.titleAccent}>{profile.firstName}.</Text>
          </Text>
          <Text style={styles.subtitle}>
            Goal: {GOAL_LABELS[profile.goal]} · {profile.trainingDaysPerWeek} days / week. Starting
            estimates below can be tuned anytime.
          </Text>
        </Animated.View>

        <Animated.View
          entering={FadeInUp.delay(100).springify().mass(0.85).damping(16)}
          style={styles.heroCard}
        >
          <View style={styles.heroTop}>
            <Flame size={18} color={colors.accentVolt} strokeWidth={2.4} />
            <Text style={styles.heroLabel}>EST. DAILY ENERGY TARGET</Text>
          </View>
          <Text style={styles.heroValue}>
            {targets.dailyCalories.toLocaleString()}{' '}
            <Text style={styles.heroUnit}>kcal</Text>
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
            <Text style={styles.metaLabel}>TARGET</Text>
            <Text style={styles.metaVal}>
              {formatWeight(profile.targetWeightKg, profile.unitSystem)}
            </Text>
            <Text style={styles.metaHint}>
              {targets.estimatedWeeksToTarget === 0
                ? 'Maintenance'
                : `~${targets.estimatedWeeksToTarget} wks`}
            </Text>
          </View>
          <View style={styles.metaCard}>
            <Droplets size={18} color={colors.hydration} strokeWidth={2.4} />
            <Text style={styles.metaLabel}>HYDRATION</Text>
            <Text style={styles.metaVal}>{(targets.hydrationMl / 1000).toFixed(1)} L</Text>
            <Text style={styles.metaHint}>Daily target</Text>
          </View>
        </Animated.View>

        {profile.milestoneNote ? (
          <Animated.View
            entering={FadeInUp.delay(240).springify().mass(0.85).damping(16)}
            style={styles.milestoneCard}
          >
            <Text style={styles.milestoneTag}>LOCKED MILESTONE</Text>
            <Text style={styles.milestoneText}>&ldquo;{profile.milestoneNote}&rdquo;</Text>
          </Animated.View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Button3D
          label="Enter Gritlog"
          onPress={onEnterDashboard}
          rightIcon={<ArrowRight size={18} strokeWidth={2.8} color={colors.accentVoltInk} />}
        />
        <Text style={styles.disclaimer}>
          Estimates use Mifflin-St Jeor baseline. Stored locally on this device.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.accentVoltSoft,
    borderWidth: 1,
    borderColor: colors.accentVolt,
  },
  badgeText: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 1,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -1.2,
  },
  titleAccent: {
    color: colors.accentVolt,
  },
  subtitle: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 14.5,
    lineHeight: 21,
  },
  heroCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderBottomWidth: 4,
    borderBottomColor: colors.surfaceLip,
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
    fontSize: 44,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  heroUnit: {
    color: colors.inkSecondary,
    fontSize: 20,
    fontFamily: fonts.monoBold,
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
    borderBottomWidth: 3.5,
    borderBottomColor: colors.surfaceLip,
    borderRadius: radius.lg,
    padding: 16,
    gap: 4,
  },
  metaLabel: {
    marginTop: 6,
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  metaVal: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  metaHint: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 11,
  },
  milestoneCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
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
