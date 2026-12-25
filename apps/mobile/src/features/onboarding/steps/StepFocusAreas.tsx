import * as Haptics from 'expo-haptics';
import { AlertCircle, Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MuscleIcon } from '../../../components/MuscleIcon';
import {
  FOCUS_AREA_LABELS,
  type FocusArea,
  type OnboardingDraft,
} from '../../../domain/profile';
import type { StepErrors } from '../../../domain/validation';
import { fonts, radius } from '../../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../../theme/ThemeContext';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const FOCUS_ORDER: FocusArea[] = [
  'full_body',
  'chest',
  'back',
  'arms',
  'shoulders',
  'abs',
  'legs',
];

export function StepFocusAreas({ draft, errors, updateDraft }: StepProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const selected = draft.focusAreas;

  const toggleArea = (area: FocusArea) => {
    void Haptics.selectionAsync();

    if (area === 'full_body') {
      // Selecting Full Body acts as a clean master toggle
      const next: FocusArea[] = selected.includes('full_body') ? [] : ['full_body'];
      updateDraft({ focusAreas: next });
      return;
    }

    const withoutFull = selected.filter((item) => item !== 'full_body');
    const next = withoutFull.includes(area)
      ? withoutFull.filter((item) => item !== area)
      : [...withoutFull, area];

    updateDraft({ focusAreas: next });
  };

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Choose your focus areas</Text>

      <View style={styles.list}>
        {FOCUS_ORDER.map((area) => {
          const isSelected = selected.includes(area);
          return (
            <Pressable
              key={area}
              onPress={() => toggleArea(area)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              style={[styles.row, isSelected && styles.rowSelected]}
            >
              <View style={[styles.radio, isSelected && styles.radioSelected]}>
                {isSelected && <Check size={13} strokeWidth={3.2} color={colors.accentVoltInk} />}
              </View>

              <Text style={[styles.label, isSelected && styles.labelSelected]}>
                {FOCUS_AREA_LABELS[area]}
              </Text>

              <View style={styles.artWrap}>
                <MuscleIcon area={area} size={50} active={isSelected} />
              </View>
            </Pressable>
          );
        })}
      </View>

      {errors.focusAreas ? (
        <View style={styles.errorRow}>
          <AlertCircle size={13} color={colors.error} strokeWidth={2.4} />
          <Text style={styles.errorText}>{errors.focusAreas}</Text>
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  root: {
    gap: 18,
    paddingTop: 6,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 28,
    letterSpacing: -0.8,
  },
  list: {
    gap: 9,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingLeft: 16,
    paddingRight: 8,
    gap: 14,
  },
  rowSelected: {
    backgroundColor: colors.bgElevated,
    borderColor: colors.accentVolt,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    backgroundColor: colors.accentVolt,
    borderColor: colors.accentVolt,
  },
  label: {
    flex: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 15.5,
  },
  labelSelected: {
    color: colors.accentVolt,
  },
  artWrap: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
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
