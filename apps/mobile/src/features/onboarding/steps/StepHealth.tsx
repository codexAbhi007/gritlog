import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TextField } from '../../../components/TextField';
import {
  HEALTH_LIMITATION_LABELS,
  type HealthLimitation,
  type OnboardingDraft,
} from '../../../domain/profile';
import { useTheme } from '../../../theme/ThemeContext';
import { fonts, radius } from '../../../theme/tokens';

interface StepProps {
  draft: OnboardingDraft;
  updateDraft: (patch: Partial<OnboardingDraft>) => void;
}

const JOINT_OPTIONS: HealthLimitation[] = [
  'lower_back',
  'knees',
  'shoulders',
  'wrists_elbows',
  'neck_upper_back',
  'hips_ankles',
];

const GENERAL_OPTIONS: HealthLimitation[] = [
  'high_blood_pressure',
  'asthma',
  'low_impact',
];

export function StepHealth({ draft, updateDraft }: StepProps) {
  const { palette } = useTheme();
  const selected = draft.healthLimitations ?? [];

  const toggle = (item: HealthLimitation) => {
    void Haptics.selectionAsync();
    if (item === 'none') {
      updateDraft({ healthLimitations: selected.includes('none') ? [] : ['none'] });
      return;
    }
    const withoutNone = selected.filter((x) => x !== 'none');
    const next = withoutNone.includes(item)
      ? withoutNone.filter((x) => x !== item)
      : [...withoutNone, item];
    updateDraft({ healthLimitations: next });
  };

  const renderChip = (item: HealthLimitation, full = false) => {
    const active = selected.includes(item);
    return (
      <Pressable
        key={item}
        onPress={() => toggle(item)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: active }}
        style={[
          styles.chip,
          full && styles.chipFull,
          {
            backgroundColor: active ? palette.bgElevated : palette.bgSurface,
            borderColor: active ? palette.accent : palette.borderSubtle,
          },
        ]}
      >
        <View
          style={[
            styles.radio,
            {
              borderColor: active ? palette.accent : palette.borderStrong,
              backgroundColor: active ? palette.accent : 'transparent',
            },
          ]}
        >
          {active && <Check size={12} strokeWidth={3.2} color={palette.accentInk} />}
        </View>
        <Text
          style={[
            styles.chipText,
            { color: active ? palette.accent : palette.inkPrimary },
          ]}
        >
          {HEALTH_LIMITATION_LABELS[item]}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <Text style={[styles.title, { color: palette.inkPrimary }]}>
        Any joint or health limits?
      </Text>

      {renderChip('none', true)}

      <View style={styles.group}>
        <Text style={[styles.groupLabel, { color: palette.inkSecondary }]}>
          JOINTS &amp; MOBILITY
        </Text>
        <View style={styles.grid}>
          {JOINT_OPTIONS.map((item) => renderChip(item))}
        </View>
      </View>

      <View style={styles.group}>
        <Text style={[styles.groupLabel, { color: palette.inkSecondary }]}>
          CARDIO &amp; TRAINING SAFETY
        </Text>
        <View style={styles.stack}>
          {GENERAL_OPTIONS.map((item) => renderChip(item, true))}
        </View>
      </View>

      <TextField
        label="Other Notes"
        optional
        value={draft.healthNote}
        onChangeText={(healthNote) => updateDraft({ healthNote })}
        placeholder="e.g. Left meniscus recovery"
        maxLength={100}
      />

      <Text style={[styles.disclaimer, { color: palette.inkMuted }]}>
        Used only to tailor workout suggestions later. Not medical advice.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
    paddingTop: 6,
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    letterSpacing: -0.8,
  },
  group: {
    gap: 8,
  },
  groupLabel: {
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stack: {
    gap: 8,
  },
  chip: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  chipFull: {
    width: '100%',
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    flexShrink: 1,
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
  },
  disclaimer: {
    fontFamily: fonts.bodyRegular,
    fontSize: 11.5,
    textAlign: 'center',
  },
});
