import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { radius, springConfigs } from '../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../theme/ThemeContext';

/**
 * Top Duolingo-style chunky rounded progress rail with bright highlight stripe.
 */
export function StepProgressBar({
  currentStep,
  totalSteps,
}: {
  currentStep: number;
  totalSteps: number;
}) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const progress = useSharedValue((currentStep + 1) / totalSteps);

  useEffect(() => {
    progress.value = withSpring((currentStep + 1) / totalSteps, springConfigs.punch);
  }, [currentStep, totalSteps, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(100, Math.max(8, progress.value * 100))}%`,
  }));

  return (
    <View style={styles.track} accessibilityRole="progressbar">
      <Animated.View style={[styles.fill, fillStyle]}>
        <View style={styles.glossStripe} />
      </Animated.View>
    </View>
  );
}

/**
 * Sleek bottom `. . .` dot/pill carousel indicator.
 */
export function CarouselDots({
  currentStep,
  totalSteps,
}: {
  currentStep: number;
  totalSteps: number;
}) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.dotsRow} accessibilityLabel={`Step ${currentStep + 1} of ${totalSteps}`}>
      {Array.from({ length: totalSteps }).map((_, idx) => (
        <Dot key={idx} active={idx === currentStep} completed={idx < currentStep} />
      ))}
    </View>
  );
}

function Dot({ active, completed }: { active: boolean; completed: boolean }) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const width = useSharedValue(active ? 26 : 8);
  const opacity = useSharedValue(active ? 1 : completed ? 0.85 : 0.35);

  useEffect(() => {
    width.value = withSpring(active ? 26 : 8, springConfigs.punch);
    opacity.value = withTiming(active ? 1 : completed ? 0.85 : 0.35, { duration: 180 });
  }, [active, completed, width, opacity]);

  const dotStyle = useAnimatedStyle(() => ({
    width: width.value,
    opacity: opacity.value,
    backgroundColor: active || completed ? colors.accentVolt : colors.inkSecondary,
  }));

  return <Animated.View style={[styles.dot, dotStyle]} />;
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  track: {
    flex: 1,
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.accentVolt,
    justifyContent: 'flex-start',
    paddingTop: 2,
    paddingHorizontal: 6,
  },
  glossStripe: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.38)',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
});
