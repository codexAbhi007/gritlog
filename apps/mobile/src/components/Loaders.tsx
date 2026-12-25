import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '../theme/tokens';

/**
 * Punchy iron-hex orbital spinner built on Reanimated UI thread + SVG.
 */
export function GritSpinner({
  size = 56,
  color = colors.accentVolt,
}: {
  size?: number;
  color?: string;
}) {
  const rotation = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 1050, easing: Easing.linear }),
      -1,
      false,
    );
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 520, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 520, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [rotation, pulse]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <View style={[styles.spinnerWrap, { width: size, height: size }]}>
      <Animated.View style={[StyleSheet.absoluteFill, spinStyle]}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Circle
            cx={32}
            cy={32}
            r={26}
            stroke={colors.borderSubtle}
            strokeWidth={5}
            fill="none"
          />
          <Circle
            cx={32}
            cy={32}
            r={26}
            stroke={color}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray="62 105"
            fill="none"
          />
        </Svg>
      </Animated.View>

      <Animated.View style={coreStyle}>
        <Svg width={size * 0.42} height={size * 0.42} viewBox="0 0 24 24">
          <Path
            d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z"
            fill={color}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Bouncing 3-bar kinetic loader (like weight plates locking in rhythm).
 */
export function PulseBars({ color = colors.accentVolt }: { color?: string }) {
  return (
    <View style={styles.barsRow}>
      <AnimatedBar delay={0} color={color} />
      <AnimatedBar delay={110} color={color} />
      <AnimatedBar delay={220} color={color} />
      <AnimatedBar delay={330} color={color} />
    </View>
  );
}

function AnimatedBar({ delay, color }: { delay: number; color: string }) {
  const scaleY = useSharedValue(0.35);

  useEffect(() => {
    scaleY.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }),
          withTiming(0.35, { duration: 380, easing: Easing.in(Easing.cubic) }),
        ),
        -1,
        false,
      ),
    );
  }, [delay, scaleY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: scaleY.value }],
  }));

  return <Animated.View style={[styles.bar, { backgroundColor: color }, animStyle]} />;
}

const styles = StyleSheet.create({
  spinnerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 24,
  },
  bar: {
    width: 6,
    height: 22,
    borderRadius: 3,
  },
});
