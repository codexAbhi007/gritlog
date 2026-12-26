import * as Haptics from 'expo-haptics';
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  Footprints,
  Minus,
  Plus,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import {
  formatWaterGoal,
  formatWaterTotal,
  mlToOz,
  ozToMl,
  type WaterUnit,
} from '../../storage/vitalsStore';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface TodayArcGaugesProps {
  waterEnabled: boolean;
  waterMl: number;
  waterGoalMl: number;
  waterUnit: WaterUnit;
  waterStepMl: number;
  stepsEnabled: boolean;
  todaySteps: number;
  stepGoal: number;
  stepIncrement: number;
  onAdjustWater: (deltaMl: number) => void;
  onAdjustSteps: (deltaSteps: number) => void;
  onChangeWaterStepMl: (nextMl: number) => void;
  onChangeStepIncrement: (nextSteps: number) => void;
}

// 220° concentric horseshoe arc so the center symbol shares the exact same geometric center (CX, CY)
const SVG_W = 148;
const SVG_H = 104;
const CX = SVG_W / 2;
const CY = 58;
const MAIN_R = 46;
const STROKE_W = 9;
const BADGE_SIZE = 54;
const START_DEG = 160;
const END_DEG = 20;
const SWEEP_DEG = 220;
const MAIN_ARC_LEN = (SWEEP_DEG / 360) * 2 * Math.PI * MAIN_R;

const toRad = (deg: number) => (deg * Math.PI) / 180;
const startX = CX + MAIN_R * Math.cos(toRad(START_DEG));
const startY = CY + MAIN_R * Math.sin(toRad(START_DEG));
const endX = CX + MAIN_R * Math.cos(toRad(END_DEG));
const endY = CY + MAIN_R * Math.sin(toRad(END_DEG));
const ARC_PATH = `M ${startX.toFixed(2)} ${startY.toFixed(2)} A ${MAIN_R} ${MAIN_R} 0 1 1 ${endX.toFixed(2)} ${endY.toFixed(2)}`;

export function TodayArcGauges({
  waterEnabled,
  waterMl,
  waterGoalMl,
  waterUnit,
  waterStepMl,
  stepsEnabled,
  todaySteps,
  stepGoal,
  stepIncrement,
  onAdjustWater,
  onAdjustSteps,
  onChangeWaterStepMl,
  onChangeStepIncrement,
}: TodayArcGaugesProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const showBoth = waterEnabled && stepsEnabled;
  const [mode, setMode] = useState<'steps' | 'water'>(stepsEnabled ? 'steps' : 'water');

  const [waterInput, setWaterInput] = useState(() =>
    String(waterUnit === 'oz' ? Math.max(1, mlToOz(waterStepMl)) : waterStepMl),
  );
  const [stepInput, setStepInput] = useState(() => String(stepIncrement));

  useEffect(() => {
    setWaterInput(String(waterUnit === 'oz' ? Math.max(1, mlToOz(waterStepMl)) : waterStepMl));
  }, [waterUnit, waterStepMl]);

  useEffect(() => {
    setStepInput(String(stepIncrement));
  }, [stepIncrement]);

  useEffect(() => {
    if (stepsEnabled && !waterEnabled) setMode('steps');
    else if (waterEnabled && !stepsEnabled) setMode('water');
  }, [stepsEnabled, waterEnabled]);

  const activeMode: 'steps' | 'water' = showBoth
    ? mode
    : stepsEnabled
      ? 'steps'
      : 'water';
  const isSteps = activeMode === 'steps';

  const safeWaterGoal = Math.max(250, waterGoalMl);
  const safeStepGoal = Math.max(500, stepGoal);
  const currentVal = isSteps ? todaySteps : waterMl;
  const rawPct = isSteps ? todaySteps / safeStepGoal : waterMl / safeWaterGoal;
  const clampedPct = Math.max(0, Math.min(1, rawPct));
  const pctInt = Math.round(rawPct * 100);

  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(clampedPct, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [clampedPct, activeMode, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: MAIN_ARC_LEN * (1 - progress.value),
  }));

  const IconCenter = isSteps ? Footprints : Droplets;
  const canSubtract = currentVal > 0;

  const flipMode = () => {
    void Haptics.selectionAsync();
    setMode((prev) => (prev === 'steps' ? 'water' : 'steps'));
  };

  const getEffectiveWaterMl = (): number => {
    const num = parseInt(waterInput, 10);
    if (!Number.isFinite(num) || num <= 0) return waterStepMl;
    return waterUnit === 'oz' ? ozToMl(num) : num;
  };

  const getEffectiveSteps = (): number => {
    const num = parseInt(stepInput, 10);
    if (!Number.isFinite(num) || num <= 0) return stepIncrement;
    return num;
  };

  const commitWaterStep = () => {
    const num = parseInt(waterInput, 10);
    if (!Number.isFinite(num) || num <= 0) {
      setWaterInput(String(waterUnit === 'oz' ? Math.max(1, mlToOz(waterStepMl)) : waterStepMl));
      return;
    }
    const nextMl = waterUnit === 'oz' ? Math.max(10, ozToMl(num)) : Math.max(10, num);
    onChangeWaterStepMl(nextMl);
  };

  const commitStepIncrement = () => {
    const num = parseInt(stepInput, 10);
    if (!Number.isFinite(num) || num < 10) {
      setStepInput(String(stepIncrement));
      return;
    }
    onChangeStepIncrement(num);
  };

  return (
    <View style={styles.card}>
      {/* Top Left / Right Arrows (only when both Water & Step Count are enabled) */}
      {showBoth && (
        <View style={styles.navRow}>
          <Pressable
            onPress={flipMode}
            style={({ pressed }) => [styles.arrowBtn, pressed && styles.ctrlBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Previous metric"
            hitSlop={10}
          >
            <ChevronLeft size={16} color={palette.inkSecondary} strokeWidth={2.4} />
          </Pressable>

          <View style={styles.navCenter}>
            <Text style={styles.navLabel}>{isSteps ? 'STEPS' : 'WATER'}</Text>
            <View style={styles.dotsRow}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: isSteps ? palette.accent : palette.borderStrong },
                ]}
              />
              <View
                style={[
                  styles.dot,
                  { backgroundColor: !isSteps ? palette.accent : palette.borderStrong },
                ]}
              />
            </View>
          </View>

          <Pressable
            onPress={flipMode}
            style={({ pressed }) => [styles.arrowBtn, pressed && styles.ctrlBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Next metric"
            hitSlop={10}
          >
            <ChevronRight size={16} color={palette.inkSecondary} strokeWidth={2.4} />
          </Pressable>
        </View>
      )}

      {/* Single Concentric Arch Row: [ - ]   (arch + centered symbol)   [ + ] */}
      <View style={styles.dialRow}>
        <Pressable
          disabled={!canSubtract}
          onPress={() => {
            if (isSteps) onAdjustSteps(-getEffectiveSteps());
            else onAdjustWater(-getEffectiveWaterMl());
          }}
          style={({ pressed }) => [
            styles.ctrlBtn,
            styles.minusBtn,
            !canSubtract && styles.ctrlBtnDisabled,
            pressed && canSubtract && styles.ctrlBtnPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={isSteps ? 'Subtract steps' : 'Subtract water'}
          hitSlop={8}
        >
          <Minus size={20} color={palette.inkPrimary} strokeWidth={2.4} />
        </Pressable>

        <View style={styles.archBox}>
          <Svg width={SVG_W} height={SVG_H} viewBox={`0 0 ${SVG_W} ${SVG_H}`}>
            <Path
              d={ARC_PATH}
              stroke={palette.bgElevated}
              strokeWidth={STROKE_W}
              strokeLinecap="round"
              fill="none"
            />
            <AnimatedPath
              d={ARC_PATH}
              stroke={palette.accent}
              strokeWidth={STROKE_W}
              strokeLinecap="round"
              strokeDasharray={`${MAIN_ARC_LEN} ${MAIN_ARC_LEN}`}
              animatedProps={animatedProps}
              fill="none"
            />
          </Svg>
          <View
            style={[
              styles.centerBadge,
              {
                left: CX - BADGE_SIZE / 2,
                top: CY - BADGE_SIZE / 2,
                width: BADGE_SIZE,
                height: BADGE_SIZE,
                borderRadius: BADGE_SIZE / 2,
                backgroundColor: withAlpha(palette.accent, 0.14),
              },
            ]}
          >
            <IconCenter size={23} color={palette.accent} strokeWidth={2.2} />
          </View>
        </View>

        <Pressable
          onPress={() => {
            if (isSteps) onAdjustSteps(getEffectiveSteps());
            else onAdjustWater(getEffectiveWaterMl());
          }}
          style={({ pressed }) => [
            styles.ctrlBtn,
            { backgroundColor: palette.accent, borderColor: palette.accent },
            pressed && styles.ctrlBtnPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={isSteps ? 'Add steps' : 'Add water'}
          hitSlop={8}
        >
          <Plus size={20} color={palette.accentInk} strokeWidth={2.6} />
        </Pressable>
      </View>

      {/* Center Amount + Percentage */}
      <View style={styles.readout}>
        <Text style={styles.amount}>
          {isSteps ? todaySteps.toLocaleString() : formatWaterTotal(waterMl, waterUnit)}
        </Text>
        <Text style={styles.meta}>
          {pctInt}% ·{' '}
          {isSteps
            ? `of ${safeStepGoal.toLocaleString()}`
            : `of ${formatWaterGoal(safeWaterGoal, waterUnit)}`}
        </Text>
      </View>

      {/* Editable Increment / Decrement Step Amount Box */}
      <View style={styles.stepRow}>
        <View style={styles.stepInputWrap}>
          <TextInput
            value={isSteps ? stepInput : waterInput}
            onChangeText={(v) => {
              const clean = v.replace(/[^0-9]/g, '');
              if (isSteps) setStepInput(clean);
              else setWaterInput(clean);
            }}
            onBlur={() => {
              if (isSteps) commitStepIncrement();
              else commitWaterStep();
            }}
            onSubmitEditing={() => {
              if (isSteps) commitStepIncrement();
              else commitWaterStep();
            }}
            keyboardType="number-pad"
            maxLength={5}
            style={styles.stepInput}
            accessibilityLabel={
              isSteps ? 'Step increment amount' : `Water step amount in ${waterUnit}`
            }
          />
          <Text style={styles.stepUnit}>{isSteps ? 'steps' : waterUnit}</Text>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 14,
      gap: 2,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 2,
    },
    arrowBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navCenter: {
      alignItems: 'center',
      gap: 4,
    },
    navLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 1,
      includeFontPadding: false,
    },
    dotsRow: {
      flexDirection: 'row',
      gap: 5,
    },
    dot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
    },
    dialRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
    },
    archBox: {
      width: SVG_W,
      height: SVG_H,
    },
    centerBadge: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    ctrlBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    minusBtn: {
      backgroundColor: colors.bgElevated,
      borderColor: colors.borderStrong,
    },
    ctrlBtnDisabled: {
      opacity: 0.35,
    },
    ctrlBtnPressed: {
      opacity: 0.78,
      transform: [{ scale: 0.94 }],
    },
    readout: {
      alignItems: 'center',
      gap: 2,
      marginTop: -6,
    },
    amount: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 28,
      letterSpacing: -0.6,
      fontVariant: ['tabular-nums'],
      lineHeight: 33,
      includeFontPadding: false,
    },
    meta: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
      fontVariant: ['tabular-nums'],
      lineHeight: 16,
      includeFontPadding: false,
    },
    stepRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginTop: 10,
    },
    stepLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.8,
    },
    stepInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.pill,
      paddingHorizontal: 12,
      minHeight: 34,
      gap: 5,
    },
    stepInput: {
      minWidth: 38,
      textAlign: 'center',
      textAlignVertical: 'center',
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 13,
      fontVariant: ['tabular-nums'],
      paddingVertical: 0,
      includeFontPadding: false,
    },
    stepUnit: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
      includeFontPadding: false,
    },
  });
