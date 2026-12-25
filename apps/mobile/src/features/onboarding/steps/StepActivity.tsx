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
import { colors, fonts } from '../../../theme/tokens';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const ACTIVITY_OPTIONS: {
  id: ActivityLevel;
  title: string;
  subtitle: string;
  badge: string;
  icon: typeof Armchair;
}[] = [
  {
    id: 'sedentary',
    title: 'Sedentary',
    subtitle: 'Desk-heavy days with minimal walking or workouts.',
    badge: '1.2×',
    icon: Armchair,
  },
  {
    id: 'light',
    title: 'Lightly Active',
    subtitle: 'Light movement or training 1–3 days per week.',
    badge: '1.38×',
    icon: Footprints,
  },
  {
    id: 'moderate',
    title: 'Moderately Active',
    subtitle: 'Consistent training 3–5 days per week + daily steps.',
    badge: '1.55×',
    icon: Bike,
  },
  {
    id: 'very',
    title: 'Very Active',
    subtitle: 'Hard gym sessions or sports 6–7 days per week.',
    badge: '1.73×',
    icon: Activity,
  },
  {
    id: 'athlete',
    title: 'Athlete / Physical Job',
    subtitle: 'Two-a-days, intense conditioning, or heavy labor.',
    badge: '1.9×',
    icon: Flame,
  },
];

export function StepActivity({ draft, errors, updateDraft }: StepProps) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.stepTag}>STEP 3 OF 5 · ACTIVITY</Text>
        <Text style={styles.title}>How active is your typical week?</Text>
        <Text style={styles.subtitle}>
          Be honest — this dials in your daily calorie estimate so your targets actually fit life.
        </Text>
      </View>

      <View style={styles.list}>
        {ACTIVITY_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = draft.activityLevel === opt.id;
          return (
            <SelectCard3D
              key={opt.id}
              title={opt.title}
              subtitle={opt.subtitle}
              badge={opt.badge}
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
