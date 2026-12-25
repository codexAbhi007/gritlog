import { ArrowRight, Lock, ShieldCheck, Zap } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GritBrandEmblem } from '../../components/BrandMark';
import { Button3D } from '../../components/Button3D';
import { colors, fonts, radius, spacing } from '../../theme/tokens';

interface WelcomeScreenProps {
  onGetStarted: () => void;
  hasDraft?: boolean;
}

const HIGHLIGHTS = [
  { icon: Zap, label: 'FAST LOGGING', color: colors.accentVolt },
  { icon: Lock, label: 'LOCAL-FIRST', color: colors.macroProtein },
  { icon: ShieldCheck, label: 'NO SIGN-UP', color: colors.macroCarbs },
] as const;

export function WelcomeScreen({ onGetStarted, hasDraft = false }: WelcomeScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Animated.View entering={FadeInDown.duration(420)} style={styles.topRow}>
          <View style={styles.wordmarkRow}>
            <View style={styles.dotSquare} />
            <Text style={styles.wordmark}>gritlog</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>v0.1 · ANDROID</Text>
          </View>
        </Animated.View>

        <View style={styles.center}>
          <Animated.View entering={FadeInDown.delay(90).springify().mass(0.8).damping(14)}>
            <GritBrandEmblem size={118} />
          </Animated.View>

          <Animated.View
            entering={FadeInUp.delay(180).springify().mass(0.8).damping(16)}
            style={styles.copyBlock}
          >
            <Text style={styles.kicker}>GYM · NUTRITION · PROGRESS</Text>
            <Text style={styles.headline}>
              Train hard.{'\n'}
              <Text style={styles.headlineAccent}>Log in seconds.</Text>
            </Text>
            <Text style={styles.subtitle}>
              Your lightweight, offline-first fitness tracker built to feel punchy on the gym floor.
              Set up in under 60 seconds — zero account required.
            </Text>
          </Animated.View>

          <Animated.View
            entering={FadeInUp.delay(260).springify().mass(0.85).damping(16)}
            style={styles.badgeRow}
          >
            {HIGHLIGHTS.map(({ icon: Icon, label, color }) => (
              <View key={label} style={styles.chip}>
                <Icon size={13} color={color} strokeWidth={2.5} />
                <Text style={styles.chipText}>{label}</Text>
              </View>
            ))}
          </Animated.View>
        </View>

        <Animated.View
          entering={FadeInUp.delay(340).springify().mass(0.85).damping(16)}
          style={styles.footer}
        >
          <Button3D
            label={hasDraft ? 'Resume Setup' : 'Get Started'}
            onPress={onGetStarted}
            rightIcon={<ArrowRight size={18} strokeWidth={2.8} color={colors.accentVoltInk} />}
          />
          <Text style={styles.footerHint}>
            Everything stays privately on your device. Cloud sync is optional later.
          </Text>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dotSquare: {
    width: 12,
    height: 12,
    borderRadius: 3,
    backgroundColor: colors.accentVolt,
  },
  wordmark: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 20,
    letterSpacing: -0.6,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface,
  },
  pillText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  center: {
    alignItems: 'center',
    gap: spacing.xl,
  },
  copyBlock: {
    alignItems: 'center',
    gap: 12,
    maxWidth: 340,
  },
  kicker: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 1.8,
  },
  headline: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 40,
    lineHeight: 44,
    textAlign: 'center',
    letterSpacing: -1.4,
  },
  headlineAccent: {
    color: colors.accentVolt,
  },
  subtitle: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chipText: {
    color: colors.inkPrimary,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  footer: {
    gap: 12,
  },
  footerHint: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
    textAlign: 'center',
  },
});
