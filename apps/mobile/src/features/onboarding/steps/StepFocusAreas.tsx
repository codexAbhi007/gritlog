import * as Haptics from 'expo-haptics';
import { AlertCircle, Check } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter';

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
  'shoulders',
  'arms',
  'abs',
  'glutes',
  'legs',
];

const AREA_TO_SLUGS: Record<Exclude<FocusArea, 'full_body'>, Slug[]> = {
  chest: ['chest'],
  back: ['upper-back', 'lower-back', 'trapezius'],
  shoulders: ['deltoids'],
  arms: ['biceps', 'triceps', 'forearm'],
  abs: ['abs', 'obliques'],
  glutes: ['gluteal'],
  legs: ['quadriceps', 'hamstring', 'calves', 'adductors', 'tibialis'],
};

const ALL_FOCUS_SLUGS: Slug[] = Array.from(
  new Set(Object.values(AREA_TO_SLUGS).flat()),
);

function slugToFocusArea(slug: Slug | undefined): FocusArea | null {
  if (!slug) return null;
  for (const [area, slugs] of Object.entries(AREA_TO_SLUGS) as [
    Exclude<FocusArea, 'full_body'>,
    Slug[],
  ][]) {
    if (slugs.includes(slug)) return area;
  }
  return null;
}

export function StepFocusAreas({ draft, errors, updateDraft }: StepProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const selected = draft.focusAreas;
  const bodyGender: 'male' | 'female' = draft.gender === 'female' ? 'female' : 'male';

  const toggleArea = (area: FocusArea) => {
    void Haptics.selectionAsync();

    if (area === 'full_body') {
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

  const handleBodyPress = (part: ExtendedBodyPart) => {
    const area = slugToFocusArea(part.slug);
    if (area) toggleArea(area);
  };

  const bodyData = useMemo<ExtendedBodyPart[]>(() => {
    const slugSet = new Set<Slug>();
    if (selected.includes('full_body')) {
      for (const s of ALL_FOCUS_SLUGS) slugSet.add(s);
    } else {
      for (const area of selected) {
        if (area === 'full_body') continue;
        for (const s of AREA_TO_SLUGS[area]) slugSet.add(s);
      }
    }
    return Array.from(slugSet).map((slug) => ({
      slug,
      intensity: 1,
      color: colors.accent,
    }));
  }, [selected, colors.accent]);

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Choose your focus areas</Text>

      {/* Side-by-side Front & Back interactive anatomy diagrams */}
      <View style={styles.bodyCard}>
        <View style={styles.bodyPair}>
          <View style={styles.bodyCol}>
            <Body
              data={bodyData}
              side="front"
              gender={bodyGender}
              scale={0.72}
              colors={[colors.accent]}
              defaultFill={colors.bgElevated}
              defaultStroke={colors.borderStrong}
              defaultStrokeWidth={0.8}
              border={colors.borderStrong}
              onBodyPartPress={handleBodyPress}
            />
            <Text style={styles.sideLabel}>FRONT</Text>
          </View>
          <View style={styles.bodyCol}>
            <Body
              data={bodyData}
              side="back"
              gender={bodyGender}
              scale={0.72}
              colors={[colors.accent]}
              defaultFill={colors.bgElevated}
              defaultStroke={colors.borderStrong}
              defaultStrokeWidth={0.8}
              border={colors.borderStrong}
              onBodyPartPress={handleBodyPress}
            />
            <Text style={styles.sideLabel}>BACK</Text>
          </View>
        </View>
      </View>

      {/* Multi-select checkbox grid below diagrams */}
      <View style={styles.grid}>
        {FOCUS_ORDER.map((area) => {
          const isSelected = selected.includes(area);
          const isFull = area === 'full_body';
          return (
            <Pressable
              key={area}
              onPress={() => toggleArea(area)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              style={[
                styles.chip,
                isFull && styles.chipFull,
                isSelected && styles.chipSelected,
              ]}
            >
              <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                {isSelected && <Check size={12} strokeWidth={3} color={colors.accentInk} />}
              </View>
              <Text style={[styles.label, isSelected && styles.labelSelected]}>
                {FOCUS_AREA_LABELS[area]}
              </Text>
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

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      gap: 14,
      paddingTop: 4,
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 26,
      lineHeight: 32,
      letterSpacing: -0.6,
      includeFontPadding: false,
    },
    bodyCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      paddingVertical: 14,
      paddingHorizontal: 8,
    },
    bodyPair: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-evenly',
    },
    bodyCol: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
    },
    sideLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 1.1,
      includeFontPadding: false,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chip: {
      width: '48.6%',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 48,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 13,
      paddingVertical: 10,
    },
    chipFull: {
      width: '100%',
    },
    chipSelected: {
      backgroundColor: colors.bgElevated,
      borderColor: colors.accent,
    },
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxSelected: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    label: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 14,
      lineHeight: 18,
      includeFontPadding: false,
    },
    labelSelected: {
      color: colors.accent,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    errorText: {
      color: colors.error,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
  });
