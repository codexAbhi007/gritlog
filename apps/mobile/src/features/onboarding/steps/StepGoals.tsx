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
import { fonts } from '../../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../../theme/ThemeContext';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const GOAL_OPTIONS: {
  id: FitnessGoal;
  title: string;
  subtitle: string;
  icon: typeof Dumbbell;
}[] = [
  { id: 'build_muscle', title: 'Build Muscle', subtitle: 'Lean size & mass', icon: Dumbbell },
  { id: 'lose_fat', title: 'Lose Fat', subtitle: 'Cut & stay strong', icon: Flame },
  { id: 'get_stronger', title: 'Get Stronger', subtitle: 'Lift heavier PRs', icon: Trophy },
  { id: 'recomp', title: 'Recomp', subtitle: 'Maintain & lean out', icon: RefreshCw },
  { id: 'general', title: 'Stay Fit', subtitle: 'Consistency & energy', icon: HeartPulse },
];

export function StepGoals({ draft, errors, updateDraft }: StepProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Your main goal</Text>

      <View style={styles.list}>
        {GOAL_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = draft.goal === opt.id;
          return (
            <SelectCard3D
              key={opt.id}
              title={opt.title}
              subtitle={opt.subtitle}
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

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  root: {
    gap: 20,
    paddingTop: 6,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: -0.9,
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
