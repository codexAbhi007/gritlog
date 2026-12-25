import * as Haptics from 'expo-haptics';
import { AlertCircle } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TextField } from '../../../components/TextField';
import {
  convertDraftUnits,
  type OnboardingDraft,
  type UnitSystem,
  type WeekStart,
} from '../../../domain/profile';
import type { StepErrors } from '../../../domain/validation';
import { fonts, radius } from '../../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../../theme/ThemeContext';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
  setDraft: (next: OnboardingDraft) => void;
}

const cleanDecimal = (v: string) => {
  const filtered = v.replace(/[^0-9.]/g, '');
  const parts = filtered.split('.');
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : filtered;
};

export function StepBody({ draft, errors, updateDraft, setDraft }: StepProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isMetric = draft.unitSystem === 'metric';

  const handleUnitChange = (unit: UnitSystem) => {
    if (draft.unitSystem === unit) return;
    void Haptics.selectionAsync();
    setDraft(convertDraftUnits(draft, unit));
  };

  const handleWeekStart = (weekStartsOn: WeekStart) => {
    if (draft.weekStartsOn === weekStartsOn) return;
    void Haptics.selectionAsync();
    updateDraft({ weekStartsOn });
  };

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Your body</Text>

      <View style={styles.segmented}>
        {(
          [
            { id: 'metric', title: 'KG · CM' },
            { id: 'imperial', title: 'LB · FT' },
          ] as const
        ).map((opt) => {
          const active = draft.unitSystem === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => handleUnitChange(opt.id)}
              style={[styles.segBtn, active && styles.segBtnActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segTitle, active && styles.segTitleActive]}>{opt.title}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.fields}>
        <TextField
          label="Weight"
          value={draft.weight}
          onChangeText={(text) => updateDraft({ weight: cleanDecimal(text) })}
          placeholder={isMetric ? '74.5' : '164'}
          keyboardType="decimal-pad"
          unit={isMetric ? 'KG' : 'LB'}
          maxLength={6}
          error={errors.weight}
        />

        {isMetric ? (
          <TextField
            label="Height"
            value={draft.heightCm}
            onChangeText={(text) => updateDraft({ heightCm: text.replace(/[^0-9]/g, '') })}
            placeholder="176"
            keyboardType="number-pad"
            unit="CM"
            maxLength={3}
            error={errors.height}
          />
        ) : (
          <View style={styles.heightImpWrap}>
            <View style={styles.heightImpRow}>
              <TextField
                label="Height (ft)"
                value={draft.heightFt}
                onChangeText={(text) => updateDraft({ heightFt: text.replace(/[^0-9]/g, '') })}
                placeholder="5"
                keyboardType="number-pad"
                unit="FT"
                maxLength={1}
                containerStyle={styles.half}
              />
              <TextField
                label="Inches"
                optional
                value={draft.heightIn}
                onChangeText={(text) => updateDraft({ heightIn: text.replace(/[^0-9]/g, '') })}
                placeholder="9"
                keyboardType="number-pad"
                unit="IN"
                maxLength={2}
                containerStyle={styles.half}
              />
            </View>
            {errors.height ? (
              <View style={styles.errorRow}>
                <AlertCircle size={13} color={colors.error} strokeWidth={2.4} />
                <Text style={styles.errorText}>{errors.height}</Text>
              </View>
            ) : null}
          </View>
        )}

        <TextField
          label="Waist"
          optional
          value={draft.waist}
          onChangeText={(text) => updateDraft({ waist: cleanDecimal(text) })}
          placeholder={isMetric ? '82' : '32'}
          keyboardType="decimal-pad"
          unit={isMetric ? 'CM' : 'IN'}
          maxLength={5}
          error={errors.waist}
        />

        <View style={styles.weekWrap}>
          <Text style={styles.label}>Week starts on</Text>
          <View style={styles.segmented}>
            {(
              [
                { id: 'monday', title: 'MONDAY' },
                { id: 'sunday', title: 'SUNDAY' },
              ] as const
            ).map((opt) => {
              const active = draft.weekStartsOn === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => handleWeekStart(opt.id)}
                  style={[styles.segBtn, active && styles.segBtnActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.segTitle, active && styles.segTitleActive]}>
                    {opt.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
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
  weekWrap: {
    gap: 8,
  },
  label: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: {
    backgroundColor: colors.accentVolt,
  },
  segTitle: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 12,
    letterSpacing: 0.7,
  },
  segTitleActive: {
    color: colors.accentVoltInk,
  },
  fields: {
    gap: 16,
  },
  heightImpWrap: {
    gap: 6,
  },
  heightImpRow: {
    flexDirection: 'row',
    gap: 12,
  },
  half: {
    flex: 1,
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
