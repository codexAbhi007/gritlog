import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { colors, fonts, radius, springConfigs } from '../theme/tokens';

interface SelectCard3DProps {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  icon?: ReactNode;
  badge?: string;
  compact?: boolean;
  style?: ViewStyle;
}

const DEPTH = 4;

export function SelectCard3D({
  title,
  subtitle,
  selected,
  onPress,
  icon,
  badge,
  compact = false,
  style,
}: SelectCard3DProps) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: withSpring(pressed.value * (DEPTH - 1), springConfigs.snap) },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPressIn={() => {
        pressed.value = 1;
        void Haptics.selectionAsync();
      }}
      onPressOut={() => {
        pressed.value = 0;
      }}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={[styles.wrapper, style]}
    >
      <View
        style={[
          styles.lip,
          {
            backgroundColor: selected ? colors.accentVoltLip : colors.surfaceLip,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.face,
          compact && styles.faceCompact,
          selected ? styles.faceSelected : styles.faceDefault,
          animatedStyle,
        ]}
      >
        {icon && (
          <View
            style={[
              styles.iconBox,
              compact && styles.iconBoxCompact,
              selected && styles.iconBoxSelected,
            ]}
          >
            {icon}
          </View>
        )}

        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, selected && styles.titleSelected]}>{title}</Text>
            {badge && (
              <View style={[styles.badge, selected && styles.badgeSelected]}>
                <Text style={[styles.badgeText, selected && styles.badgeTextSelected]}>{badge}</Text>
              </View>
            )}
          </View>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        <View style={[styles.checkCircle, selected && styles.checkCircleSelected]}>
          {selected && <Check size={14} strokeWidth={3.2} color={colors.accentVoltInk} />}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    paddingBottom: DEPTH,
  },
  lip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: DEPTH,
    bottom: 0,
    borderRadius: radius.md,
  },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  faceCompact: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
  },
  faceDefault: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderSubtle,
  },
  faceSelected: {
    backgroundColor: colors.bgElevated,
    borderColor: colors.accentVolt,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxCompact: {
    width: 34,
    height: 34,
  },
  iconBoxSelected: {
    backgroundColor: colors.accentVoltSoft,
    borderColor: colors.accentVolt,
  },
  copy: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 15,
  },
  titleSelected: {
    color: colors.accentVolt,
  },
  subtitle: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  badgeSelected: {
    borderColor: colors.accentVolt,
    backgroundColor: colors.accentVoltSoft,
  },
  badgeText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  badgeTextSelected: {
    color: colors.accentVolt,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleSelected: {
    backgroundColor: colors.accentVolt,
    borderColor: colors.accentVolt,
  },
});
