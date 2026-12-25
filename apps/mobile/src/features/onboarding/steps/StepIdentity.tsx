import { AlertCircle } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { SelectCard3D } from '../../../components/SelectCard3D';
import { TextField } from '../../../components/TextField';
import type { Gender, OnboardingDraft } from '../../../domain/profile';
import type { StepErrors } from '../../../domain/validation';
import { colors, fonts } from '../../../theme/tokens';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export function StepIdentity({ draft, errors, updateDraft }: StepProps) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.stepTag}>STEP 1 OF 5 · IDENTITY</Text>
        <Text style={styles.title}>Who&apos;s stepping into the gym?</Text>
        <Text style={styles.subtitle}>
          Used to personalize your dashboard and baseline energy estimate.
        </Text>
      </View>

      <View style={styles.fields}>
        <TextField
          label="First Name"
          value={draft.firstName}
          onChangeText={(firstName) => updateDraft({ firstName })}
          placeholder="e.g. Abhirup"
          autoCapitalize="words"
          maxLength={40}
          error={errors.firstName}
        />

        <TextField
          label="Last Name"
          optional
          value={draft.lastName}
          onChangeText={(lastName) => updateDraft({ lastName })}
          placeholder="Optional"
          autoCapitalize="words"
          maxLength={40}
          error={errors.lastName}
        />

        <TextField
          label="Age"
          value={draft.age}
          onChangeText={(text) => updateDraft({ age: text.replace(/[^0-9]/g, '') })}
          placeholder="e.g. 22"
          keyboardType="number-pad"
          unit="YRS"
          maxLength={3}
          hint="Must be between 13 and 100."
          error={errors.age}
        />

        <View style={styles.genderSection}>
          <Text style={styles.label}>
            Gender <Text style={styles.star}>*</Text>
          </Text>
          <View style={styles.genderGrid}>
            {GENDER_OPTIONS.map((opt) => (
              <SelectCard3D
                key={opt.value}
                compact
                title={opt.label}
                selected={draft.gender === opt.value}
                onPress={() => updateDraft({ gender: opt.value })}
                style={styles.genderItem}
              />
            ))}
          </View>
          {errors.gender ? (
            <View style={styles.errorRow}>
              <AlertCircle size={13} color={colors.error} strokeWidth={2.4} />
              <Text style={styles.errorText}>{errors.gender}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 22,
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
  fields: {
    gap: 16,
  },
  genderSection: {
    gap: 8,
  },
  label: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  star: {
    color: colors.accentVolt,
  },
  genderGrid: {
    gap: 8,
  },
  genderItem: {
    width: '100%',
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
