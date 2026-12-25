import {
  Activity,
  AlertCircle,
  Armchair,
  Bike,
  Flame,
  Footprints,
} from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { SelectCard3D } from '../../../components/SelectCard3D';
import type { ActivityLevel, OnboardingDraft } from '../../../domain/profile';
import type { StepErrors } from '../../../domain/validation';
import { fonts } from '../../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../../theme/ThemeContext';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const ACTIVITY_OPTIONS: {
  id: ActivityLevel;
  title: string;
  subtitle: string;
  icon: typeof Armchair;
}[] = [
  { id: 'sedentary', title: 'Sedentary', subtitle: 'Mostly sitting', icon: Armchair },
  { id: 'light', title: 'Lightly Active', subtitle: '1–3 workouts / wk', icon: Footprints },
  { id: 'moderate', title: 'Moderately Active', subtitle: '3–5 workouts / wk', icon: Bike },
  { id: 'very', title: 'Very Active', subtitle: '6–7 workouts / wk', icon: Activity },
  { id: 'athlete', title: 'Athlete', subtitle: 'Intense daily training', icon: Flame },
];

export function StepActivity({ draft, errors, updateDraft }: StepProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Activity level</Text>

      <View style={styles.list}>
        {ACTIVITY_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = draft.activityLevel === opt.id;
          return (
            <SelectCard3D
              key={opt.id}
              title={opt.title}
              subtitle={opt.subtitle}
              selected={selected}
              onPress={() => updateDraft({ activityLevel: opt.id })}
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

      {errors.activityLevel ? (
        <View style={styles.errorRow}>
          <AlertCircle size={13} color={colors.error} strokeWidth={2.4} />
          <Text style={styles.errorText}>{errors.activityLevel}</Text>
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
