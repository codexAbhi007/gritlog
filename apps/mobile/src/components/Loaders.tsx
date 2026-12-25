import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '../theme/tokens';

const BRAND_LOGO = require('../../assets/brand-logo.jpg');

/**
 * Branded Gritlog orbital spinner: official G mark framed inside a clean UI-thread rotating ring.
 */
export function GritSpinner({
  size = 84,
  color = colors.accentVolt,
}: {
  size?: number;
  color?: string;
}) {
  const rotation = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 1100, easing: Easing.linear }),
      -1,
      false,
    );
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 600, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.96, { duration: 600, easing: Easing.inOut(Easing.ease) }),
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

  const logoSize = Math.round(size * 0.62);

  return (
    <View style={[styles.spinnerWrap, { width: size, height: size }]}>
      <Animated.View style={[StyleSheet.absoluteFill, spinStyle]}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Circle
            cx={32}
            cy={32}
            r={28}
            stroke={colors.borderSubtle}
            strokeWidth={3.5}
            fill="none"
          />
          <Circle
            cx={32}
            cy={32}
            r={28}
            stroke={color}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeDasharray="52 124"
            fill="none"
          />
        </Svg>
      </Animated.View>

      <Animated.View style={coreStyle}>
        <Image
          source={BRAND_LOGO}
          style={{
            width: logoSize,
            height: logoSize,
            borderRadius: logoSize * 0.24,
          }}
          resizeMode="cover"
          accessibilityLabel="gritlog logo"
        />
      </Animated.View>
    </View>
  );
}

/**
 * Clean 4-bar kinetic loading indicator.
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
    height: 20,
  },
  bar: {
    width: 5,
    height: 18,
    borderRadius: 3,
  },
});
