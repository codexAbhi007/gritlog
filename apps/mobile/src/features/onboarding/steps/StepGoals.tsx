import {
  AlertCircle,
  Dumbbell,
  Flame,
  HeartPulse,
  RefreshCw,
  Trophy,
} from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { SelectCard3D } from '../../../components/SelectCard3D';
import type { FitnessGoal, OnboardingDraft } from '../../../domain/profile';
import type { StepErrors } from '../../../domain/validation';
import { colors, fonts } from '../../../theme/tokens';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const GOAL_OPTIONS: {
  id: FitnessGoal;
  title: string;
  subtitle: string;
  badge: string;
  icon: typeof Dumbbell;
}[] = [
  {
    id: 'build_muscle',
    title: 'Build Muscle',
    subtitle: 'Lean surplus focused on hypertrophy and progressive overload.',
    badge: 'BULK',
    icon: Dumbbell,
  },
  {
    id: 'lose_fat',
    title: 'Lose Fat',
    subtitle: 'Sustainable deficit with high protein to hold onto strength.',
    badge: 'CUT',
    icon: Flame,
  },
  {
    id: 'get_stronger',
    title: 'Get Stronger',
    subtitle: 'Prioritize PRs, compound lifts, and optimal recovery fuel.',
    badge: 'STRENGTH',
    icon: Trophy,
  },
  {
    id: 'recomp',
    title: 'Maintain & Recomp',
    subtitle: 'Stay around maintenance while improving body composition.',
    badge: 'RECOMP',
    icon: RefreshCw,
  },
  {
    id: 'general',
    title: 'General Fitness',
    subtitle: 'Build durable consistency across lifting, cardio, and nutrition.',
    badge: 'HABIT',
    icon: HeartPulse,
  },
];

export function StepGoals({ draft, errors, updateDraft }: StepProps) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.stepTag}>STEP 4 OF 5 · GOAL</Text>
        <Text style={styles.title}>What are we chasing right now?</Text>
        <Text style={styles.subtitle}>
          Pick one primary mission. You can shift phases whenever your training block changes.
        </Text>
      </View>

      <View style={styles.list}>
        {GOAL_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = draft.goal === opt.id;
          return (
            <SelectCard3D
              key={opt.id}
              title={opt.title}
              subtitle={opt.subtitle}
              badge={opt.badge}
              selected={selected}
              onPress={() => updateDraft({ goal: opt.id })}
              icon={
                <Icon
                  size={20}
                  strokeWidth={2.3}
                  color={selected ? colors.accentVolt : colors.inkSecondary}
                />
              }
            />
          );
        })}
      </View>

      {errors.goal ? (
        <View style={styles.errorRow}>
          <AlertCircle size={13} color={colors.error} strokeWidth={2.4} />
          <Text style={styles.errorText}>{errors.goal}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 18,
  },
  header: {
    gap: 6,
  },
  stepTag: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.8,
  },
  subtitle: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  list: {
    gap: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  errorText: {
    color: colors.error,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
});
