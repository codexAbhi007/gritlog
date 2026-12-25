import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { colors } from '../theme/tokens';

/**
 * Playful minimalist geometric mascot/emblem — an angled Iron-Hex plate locking a volt bar.
 * Breathes subtly like a punchy Duolingo hero badge without cartoon clutter.
 */
export function GritBrandEmblem({ size = 108 }: { size?: number }) {
  const floatY = useSharedValue(0);
  const tilt = useSharedValue(0);

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(
        withTiming(-7, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(2, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    tilt.value = withRepeat(
      withSequence(
        withTiming(-3, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
        withTiming(3, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [floatY, tilt]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }, { rotate: `${tilt.value}deg` }],
  }));

  return (
    <Animated.View style={[styles.wrap, { width: size, height: size }, animStyle]}>
      <View
        style={[
          styles.shadowPlate,
          {
            width: size * 0.92,
            height: size * 0.92,
            borderRadius: size * 0.26,
          },
        ]}
      />
      <View
        style={[
          styles.mainPlate,
          {
            width: size * 0.92,
            height: size * 0.92,
            borderRadius: size * 0.26,
          },
        ]}
      >
        <Svg width={size * 0.58} height={size * 0.58} viewBox="0 0 64 64">
          {/* Barbell core */}
          <Rect x={8} y={28} width={48} height={8} rx={4} fill={colors.accentVoltInk} />
          {/* Left plates */}
          <Rect x={10} y={18} width={10} height={28} rx={4} fill={colors.accentVoltInk} />
          <Rect x={4} y={22} width={5} height={20} rx={2.5} fill={colors.accentVoltInk} />
          {/* Right plates */}
          <Rect x={44} y={18} width={10} height={28} rx={4} fill={colors.accentVoltInk} />
          <Rect x={55} y={22} width={5} height={20} rx={2.5} fill={colors.accentVoltInk} />
          {/* Spark notch */}
          <Path d="M32 10L36 18H28L32 10Z" fill={colors.accentVoltInk} />
        </Svg>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shadowPlate: {
    position: 'absolute',
    backgroundColor: colors.accentVoltLip,
    transform: [{ translateY: 7 }],
  },
  mainPlate: {
    backgroundColor: colors.accentVolt,
    borderWidth: 2,
    borderColor: '#DCF96A',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
