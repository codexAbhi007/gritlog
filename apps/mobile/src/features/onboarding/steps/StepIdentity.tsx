import { AlertCircle } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { SelectCard3D } from '../../../components/SelectCard3D';
import { TextField } from '../../../components/TextField';
import type { Gender, OnboardingDraft } from '../../../domain/profile';
import type { StepErrors } from '../../../domain/validation';
import { fonts } from '../../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../../theme/ThemeContext';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Skip / Other' },
];

export function StepIdentity({ draft, errors, updateDraft }: StepProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.root}>
      <Text style={styles.title}>About you</Text>

      <View style={styles.fields}>
        <View style={styles.row}>
          <TextField
            label="First Name"
            value={draft.firstName}
            onChangeText={(firstName) => updateDraft({ firstName })}
            placeholder="Alex"
            autoCapitalize="words"
            maxLength={40}
            error={errors.firstName}
            containerStyle={styles.flex}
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
            containerStyle={styles.flex}
          />
        </View>

        <TextField
          label="Age"
          value={draft.age}
          onChangeText={(text) => updateDraft({ age: text.replace(/[^0-9]/g, '') })}
          placeholder="22"
          keyboardType="number-pad"
          unit="YRS"
          maxLength={3}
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
  fields: {
    gap: 18,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  genderSection: {
    gap: 10,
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
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  genderItem: {
    width: '48%',
    flexGrow: 1,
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
