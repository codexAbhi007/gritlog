import * as Haptics from 'expo-haptics';
import { Calendar, Gauge, Target } from 'lucide-react-native';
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

const PACE_OPTIONS: { id: PacePreset; title: string; subtitle: string; badge: string }[] = [
  {
    id: 'steady',
    title: 'Steady',
    subtitle: 'Easier adherence, smallest daily shift.',
    badge: '0.25 KG/WK',
  },
  {
    id: 'balanced',
    title: 'Balanced',
    subtitle: 'Recommended sweet spot for most lifters.',
    badge: '0.45 KG/WK',
  },
  {
    id: 'focused',
    title: 'Focused',
    subtitle: 'Faster progress with tighter consistency.',
    badge: '0.7 KG/WK',
  },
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
      <View style={styles.header}>
        <Text style={styles.stepTag}>STEP 5 OF 5 · MILESTONES</Text>
        <Text style={styles.title}>Set your finish line.</Text>
        <Text style={styles.subtitle}>
          Give yourself a clear target weight, weekly rhythm, and one milestone to chase.
        </Text>
      </View>

      <View style={styles.fields}>
        <TextField
          label="Target Weight"
          value={draft.targetWeight}
          onChangeText={(text) => updateDraft({ targetWeight: cleanDecimal(text) })}
          placeholder={draft.weight ? draft.weight : isMetric ? 'e.g. 72' : 'e.g. 158'}
          keyboardType="decimal-pad"
          unit={isMetric ? 'KG' : 'LB'}
          maxLength={6}
          error={errors.targetWeight}
          hint={
            draft.goal === 'lose_fat'
              ? 'Should be lower than your current weight.'
              : draft.goal === 'build_muscle'
                ? 'Should be higher than your current weight.'
                : 'Can match your current weight for maintenance/recomp.'
          }
        />

        {validPreview && (
          <View style={styles.etaCard}>
            <Target size={18} color={colors.accentVolt} strokeWidth={2.5} />
            <View style={styles.etaCopy}>
              <Text style={styles.etaTitle}>
                {etaWeeks === 0
                  ? 'Maintenance Target Locked'
                  : `Estimated Milestone: ~${etaWeeks} weeks`}
              </Text>
              <Text style={styles.etaSub}>
                {diffKg === 0
                  ? 'Holding steady at your current weight.'
                  : `${diffKg > 0 ? '+' : ''}${isMetric ? diffKg : round1(diffKg * 2.20462)} ${isMetric ? 'kg' : 'lb'} at a ${draft.pace} pace.`}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionLabelRow}>
            <Gauge size={14} color={colors.inkSecondary} strokeWidth={2.3} />
            <Text style={styles.label}>Weekly Pace</Text>
          </View>
          <View style={styles.paceList}>
            {PACE_OPTIONS.map((opt) => (
              <SelectCard3D
                key={opt.id}
                compact
                title={opt.title}
                subtitle={opt.subtitle}
                badge={opt.badge}
                selected={draft.pace === opt.id}
                onPress={() => updateDraft({ pace: opt.id })}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionLabelRow}>
            <Calendar size={14} color={colors.inkSecondary} strokeWidth={2.3} />
            <Text style={styles.label}>Training Days / Week</Text>
            <Text style={styles.daysBadge}>{draft.trainingDaysPerWeek} DAYS</Text>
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
          label="Personal Milestone"
          optional
          value={draft.milestoneNote}
          onChangeText={(milestoneNote) => updateDraft({ milestoneNote })}
          placeholder="e.g. Bench 100kg · 10 pull-ups · First 5K"
          maxLength={60}
        />
      </View>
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
  fields: {
    gap: 16,
  },
  etaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.accentVoltSoft,
    borderWidth: 1.5,
    borderColor: colors.accentVolt,
  },
  etaCopy: {
    flex: 1,
    gap: 2,
  },
  etaTitle: {
    color: colors.accentVolt,
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
  },
  etaSub: {
    color: colors.inkPrimary,
    fontFamily: fonts.monoMedium,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  section: {
    gap: 8,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  label: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    flex: 1,
  },
  daysBadge: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.7,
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
    minHeight: 46,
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
