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
import { colors, fonts, radius } from '../../../theme/tokens';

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
      <View style={styles.header}>
        <Text style={styles.stepTag}>STEP 2 OF 5 · BODY &amp; UNITS</Text>
        <Text style={styles.title}>Lock in your current stats.</Text>
        <Text style={styles.subtitle}>
          Switch units anytime — Gritlog stores canonical SI values cleanly under the hood.
        </Text>
      </View>

      <View style={styles.segmentWrap}>
        <Text style={styles.label}>
          Unit System <Text style={styles.star}>*</Text>
        </Text>
        <View style={styles.segmented}>
          {(
            [
              { id: 'metric', title: 'METRIC', sub: 'kg · cm' },
              { id: 'imperial', title: 'IMPERIAL', sub: 'lb · ft/in' },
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
                <Text style={[styles.segSub, active && styles.segSubActive]}>{opt.sub}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.fields}>
        <TextField
          label="Current Weight"
          value={draft.weight}
          onChangeText={(text) => updateDraft({ weight: cleanDecimal(text) })}
          placeholder={isMetric ? 'e.g. 74.5' : 'e.g. 164'}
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
            placeholder="e.g. 176"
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
          label="Waist Circumference"
          optional
          value={draft.waist}
          onChangeText={(text) => updateDraft({ waist: cleanDecimal(text) })}
          placeholder={isMetric ? 'e.g. 82' : 'e.g. 32'}
          keyboardType="decimal-pad"
          unit={isMetric ? 'CM' : 'IN'}
          maxLength={5}
          hint="Helpful later for tracking recomposition beyond scale weight."
          error={errors.waist}
        />

        <View style={styles.segmentWrap}>
          <Text style={styles.label}>
            Week Starts On <Text style={styles.star}>*</Text>
          </Text>
          <View style={styles.segmented}>
            {(
              [
                { id: 'monday', title: 'MONDAY', sub: 'ISO standard' },
                { id: 'sunday', title: 'SUNDAY', sub: 'Classic calendar' },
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
                  <Text style={[styles.segSub, active && styles.segSubActive]}>{opt.sub}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 20,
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
  segmentWrap: {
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
    minHeight: 50,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  segBtnActive: {
    backgroundColor: colors.accentVolt,
    borderBottomWidth: 3,
    borderBottomColor: colors.accentVoltLip,
  },
  segTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.monoBold,
    fontSize: 12,
    letterSpacing: 0.7,
  },
  segTitleActive: {
    color: colors.accentVoltInk,
  },
  segSub: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
  },
  segSubActive: {
    color: colors.accentVoltInk,
    opacity: 0.78,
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
