import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeContext';
import { colors, fonts, radius, springConfigs } from '../theme/tokens';

export type Button3DVariant = 'primary' | 'secondary' | 'burn' | 'ghost';

interface Button3DProps {
  label: string;
  onPress: () => void;
  variant?: Button3DVariant;
  disabled?: boolean;
  loading?: boolean;
  rightIcon?: ReactNode;
  leftIcon?: ReactNode;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

const DEPTH = 5;

const VARIANT_STYLES: Record<
  Button3DVariant,
  { face: string; lip: string; border: string; text: string }
> = {
  primary: {
    face: colors.accentVolt,
    lip: colors.accentVoltLip,
    border: colors.accentVolt,
    text: colors.accentVoltInk,
  },
  secondary: {
    face: colors.bgElevated,
    lip: colors.surfaceLip,
    border: colors.borderStrong,
    text: colors.inkPrimary,
  },
  burn: {
    face: colors.signalBurn,
    lip: colors.signalBurnLip,
    border: colors.signalBurn,
    text: colors.accentVoltInk,
  },
  ghost: {
    face: 'transparent',
    lip: 'transparent',
    border: 'transparent',
    text: colors.inkSecondary,
  },
};

export function Button3D({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  rightIcon,
  leftIcon,
  style,
  accessibilityLabel,
}: Button3DProps) {
  const { palette: theme } = useTheme();
  const pressed = useSharedValue(0);
  const dynamicVariantStyles: Record<
    Button3DVariant,
    { face: string; lip: string; border: string; text: string }
  > = {
    primary: {
      face: theme.accent,
      lip: theme.accentLip,
      border: theme.accent,
      text: theme.accentInk,
    },
    secondary: {
      face: theme.bgElevated,
      lip: theme.isDark ? colors.surfaceLip : theme.borderStrong,
      border: theme.borderStrong,
      text: theme.inkPrimary,
    },
    burn: VARIANT_STYLES.burn,
    ghost: {
      face: 'transparent',
      lip: 'transparent',
      border: 'transparent',
      text: theme.inkSecondary,
    },
  };
  const palette = dynamicVariantStyles[variant];
  const isGhost = variant === 'ghost';
  const isDisabled = disabled || loading;

  const faceAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: withSpring(pressed.value * (isGhost ? 1 : DEPTH - 1), springConfigs.snap),
      },
    ],
  }));

  const handlePressIn = () => {
    if (isDisabled) return;
    pressed.value = 1;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handlePressOut = () => {
    pressed.value = 0;
  };

  const handlePress = () => {
    if (isDisabled) return;
    void Haptics.impactAsync(
      variant === 'primary' || variant === 'burn'
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light,
    );
    onPress();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      disabled={isDisabled}
      style={[
        styles.wrapper,
        !isGhost && { paddingBottom: DEPTH },
        isDisabled && styles.disabledWrapper,
        style,
      ]}
    >
      {!isGhost && (
        <View
          style={[
            styles.lipBase,
            {
              backgroundColor: isDisabled ? theme.borderSubtle : palette.lip,
            },
          ]}
        />
      )}

      <Animated.View
        style={[
          styles.face,
          {
            backgroundColor: isDisabled && !isGhost ? theme.bgElevated : palette.face,
            borderColor: isDisabled && !isGhost ? theme.borderSubtle : palette.border,
            borderWidth: isGhost ? 0 : 1.5,
          },
          faceAnimatedStyle,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'primary' || variant === 'burn' ? palette.text : theme.accent}
          />
        ) : (
          <View style={styles.contentRow}>
            {leftIcon}
            <Text
              style={[
                styles.label,
                {
                  color: isDisabled && !isGhost ? theme.inkMuted : palette.text,
                },
              ]}
            >
              {label}
            </Text>
            {rightIcon}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    width: '100%',
  },
  disabledWrapper: {
    opacity: 0.72,
  },
  lipBase: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: DEPTH,
    bottom: 0,
    borderRadius: radius.md,
  },
  face: {
    minHeight: 54,
    borderRadius: radius.md,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  label: {
    fontFamily: fonts.displayBold,
    fontSize: 15,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
