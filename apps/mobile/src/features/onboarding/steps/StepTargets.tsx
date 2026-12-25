import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SelectCard3D } from '../../../components/SelectCard3D';
import { TextField } from '../../../components/TextField';
import type { OnboardingDraft, PacePreset } from '../../../domain/profile';
import type { StepErrors } from '../../../domain/validation';
import { fonts, radius } from '../../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../../theme/ThemeContext';

interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const PACE_OPTIONS: { id: PacePreset; title: string; badge: string }[] = [
  { id: 'steady', title: 'Steady', badge: '0.25 KG/WK' },
  { id: 'balanced', title: 'Balanced', badge: '0.45 KG/WK' },
  { id: 'focused', title: 'Focused', badge: '0.7 KG/WK' },
];

const cleanDecimal = (v: string) => {
  const filtered = v.replace(/[^0-9.]/g, '');
  const parts = filtered.split('.');
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : filtered;
};

export function StepTargets({ draft, errors, updateDraft }: StepProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isMetric = draft.unitSystem === 'metric';

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Your target</Text>

      <View style={styles.fields}>
        <TextField
          label="Target Weight"
          value={draft.targetWeight}
          onChangeText={(text) => updateDraft({ targetWeight: cleanDecimal(text) })}
          placeholder={draft.weight ? draft.weight : isMetric ? '72' : '158'}
          keyboardType="decimal-pad"
          unit={isMetric ? 'KG' : 'LB'}
          maxLength={6}
          error={errors.targetWeight}
        />

        <View style={styles.section}>
          <Text style={styles.label}>Pace</Text>
          <View style={styles.paceList}>
            {PACE_OPTIONS.map((opt) => (
              <SelectCard3D
                key={opt.id}
                compact
                title={opt.title}
                badge={opt.badge}
                selected={draft.pace === opt.id}
                onPress={() => updateDraft({ pace: opt.id })}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Days / week</Text>
            <Text style={styles.daysBadge}>{draft.trainingDaysPerWeek} days</Text>
          </View>
          <View style={styles.daysTrack}>
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const active = day === draft.trainingDaysPerWeek;
              return (
                <Pressable
                  key={day}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    updateDraft({ trainingDaysPerWeek: day });
                  }}
                  style={[styles.dayCircle, active && styles.dayCircleActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${day} days per week`}
                >
                  <Text style={[styles.dayText, active && styles.dayTextActive]}>{day}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <TextField
          label="Milestone"
          optional
          value={draft.milestoneNote}
          onChangeText={(milestoneNote) => updateDraft({ milestoneNote })}
          placeholder="e.g. Bench 100kg"
          maxLength={60}
        />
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
  section: {
    gap: 10,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  daysBadge: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  paceList: {
    gap: 8,
  },
  daysTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bgSurface,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    padding: 5,
  },
  dayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleActive: {
    backgroundColor: colors.accentVolt,
  },
  dayText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  dayTextActive: {
    color: colors.accentVoltInk,
  },
});
