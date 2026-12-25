import * as Haptics from 'expo-haptics';
import { Target } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SelectCard3D } from '../../../components/SelectCard3D';
import { TextField } from '../../../components/TextField';
import {
  getWeightKgFromValue,
  round1,
  type OnboardingDraft,
  type PacePreset,
} from '../../../domain/profile';
import type { StepErrors } from '../../../domain/validation';
import { colors, fonts, radius } from '../../../theme/tokens';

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
  const isMetric = draft.unitSystem === 'metric';
  const curKg = getWeightKgFromValue(draft.weight, draft.unitSystem);
  const tarKg = getWeightKgFromValue(draft.targetWeight, draft.unitSystem);
  const validPreview = !Number.isNaN(curKg) && !Number.isNaN(tarKg) && tarKg >= 30 && tarKg <= 300;
  const diffKg = validPreview ? round1(tarKg - curKg) : 0;
  const paceRate = draft.pace === 'steady' ? 0.25 : draft.pace === 'balanced' ? 0.45 : 0.7;
  const etaWeeks =
    validPreview && Math.abs(diffKg) >= 0.5 ? Math.max(2, Math.ceil(Math.abs(diffKg) / paceRate)) : 0;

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

        {validPreview && (
          <View style={styles.etaCard}>
            <Target size={16} color={colors.accentVolt} strokeWidth={2.5} />
            <Text style={styles.etaTitle}>
              {etaWeeks === 0 ? 'Maintenance' : `~${etaWeeks} weeks`}
            </Text>
            <Text style={styles.etaSub}>
              {diffKg === 0
                ? 'Hold steady'
                : `${diffKg > 0 ? '+' : ''}${isMetric ? diffKg : round1(diffKg * 2.20462)} ${isMetric ? 'kg' : 'lb'}`}
            </Text>
          </View>
        )}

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
            <Text style={styles.daysBadge}>{draft.trainingDaysPerWeek}</Text>
          </View>
          <View style={styles.daysRow}>
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const active = day === draft.trainingDaysPerWeek;
              return (
                <Pressable
                  key={day}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    updateDraft({ trainingDaysPerWeek: day });
                  }}
                  style={[styles.dayPill, active && styles.dayPillActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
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

const styles = StyleSheet.create({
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
    gap: 16,
  },
  etaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.accentVoltSoft,
    borderWidth: 1.5,
    borderColor: colors.accentVolt,
  },
  etaTitle: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  etaSub: {
    color: colors.inkPrimary,
    fontFamily: fonts.monoMedium,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  section: {
    gap: 8,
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
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  paceList: {
    gap: 8,
  },
  daysRow: {
    flexDirection: 'row',
    gap: 7,
  },
  dayPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderBottomWidth: 3.5,
    borderBottomColor: colors.surfaceLip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillActive: {
    backgroundColor: colors.accentVolt,
    borderColor: colors.accentVolt,
    borderBottomColor: colors.accentVoltLip,
  },
  dayText: {
    color: colors.inkPrimary,
    fontFamily: fonts.monoBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  dayTextActive: {
    color: colors.accentVoltInk,
  },
});
