import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, radius, spacing, springPresets } from './src/theme/tokens';

const PREVIEW_PILLARS = [
  { label: 'STORAGE', value: 'LOCAL-FIRST', dot: colors.accentVolt },
  { label: 'PLATFORM', value: 'ANDROID', dot: colors.macroProtein },
  { label: 'ACCOUNT', value: 'OPTIONAL', dot: colors.macroCarbs },
] as const;

export default function App() {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [tapped, setTapped] = useState(false);

  const badgeAnim = useRef(new Animated.Value(0)).current;
  const titleAnim = useRef(new Animated.Value(0)).current;
  const bodyAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      badgeAnim.setValue(1);
      titleAnim.setValue(1);
      bodyAnim.setValue(1);
      cardAnim.setValue(1);
      pulseAnim.setValue(1);
      return;
    }

    Animated.stagger(55, [
      Animated.spring(badgeAnim, { toValue: 1, ...springPresets.lock }),
      Animated.spring(titleAnim, { toValue: 1, ...springPresets.drop }),
      Animated.spring(bodyAnim, { toValue: 1, ...springPresets.lock }),
      Animated.spring(cardAnim, { toValue: 1, ...springPresets.lock }),
    ]).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, badgeAnim, titleAnim, bodyAnim, cardAnim, pulseAnim]);

  const handlePressIn = () => {
    Animated.spring(pressScale, { toValue: 0.965, ...springPresets.snap }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, { toValue: 1, ...springPresets.snap }).start();
  };

  const riseStyle = (anim: Animated.Value, distance = 18) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [distance, 0],
        }),
      },
    ],
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      <View style={styles.container}>
        <Animated.View style={[styles.topBar, riseStyle(badgeAnim, 10)]}>
          <View style={styles.brandMark}>
            <View style={styles.brandSquare} />
            <Text style={styles.brandText}>gritlog</Text>
          </View>
          <View style={styles.statusPill}>
            <Animated.View style={[styles.statusDot, { opacity: pulseAnim }]} />
            <Text style={styles.statusLabel}>v0.1.0</Text>
          </View>
        </Animated.View>

        <View style={styles.hero}>
          <Animated.View style={riseStyle(badgeAnim, 12)}>
            <Text style={styles.kicker}>FOUNDATION PREVIEW</Text>
          </Animated.View>

          <Animated.View style={riseStyle(titleAnim, 22)}>
            <Text style={styles.title} accessibilityRole="header">
              Hello{'\n'}
              <Text style={styles.titleAccent}>Gritlog</Text>
            </Text>
          </Animated.View>

          <Animated.View style={riseStyle(bodyAnim, 14)}>
            <Text style={styles.subtitle}>
              Local-first gym tracking and nutrition. Zero bloat, zero forced sign-ups, built for
              fast logging on the floor.
            </Text>
          </Animated.View>

          <Animated.View style={[styles.rule, riseStyle(bodyAnim, 8)]} />

          <Animated.View style={[styles.pillarRow, riseStyle(cardAnim, 16)]}>
            {PREVIEW_PILLARS.map((item) => (
              <View key={item.label} style={styles.pillarCard}>
                <View style={[styles.pillarDot, { backgroundColor: item.dot }]} />
                <Text style={styles.pillarLabel}>{item.label}</Text>
                <Text style={styles.pillarValue}>{item.value}</Text>
              </View>
            ))}
          </Animated.View>
        </View>

        <Animated.View style={[styles.footer, riseStyle(cardAnim, 18)]}>
          <Animated.View style={{ transform: [{ scale: pressScale }] }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Test weighted spring feedback"
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              onPress={() => setTapped((prev) => !prev)}
              style={styles.ctaButton}
            >
              <Text style={styles.ctaText}>
                {tapped ? 'READY FOR ONBOARDING' : 'PREVIEW READY'}
              </Text>
              <View style={styles.ctaTag}>
                <Text style={styles.ctaTagText}>→</Text>
              </View>
            </Pressable>
          </Animated.View>

          <Text style={styles.footerNote}>
            Next milestone: welcome screen &amp; step-by-step onboarding carousel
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
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    justifyContent: 'space-between',
    backgroundColor: colors.bgCanvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandMark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandSquare: {
    width: 12,
    height: 12,
    borderRadius: 3,
    backgroundColor: colors.accentVolt,
  },
  brandText: {
    color: colors.inkPrimary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accentVolt,
  },
  statusLabel: {
    color: colors.inkSecondary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
  },
  hero: {
    gap: spacing.md,
  },
  kicker: {
    color: colors.accentVolt,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
  },
  title: {
    color: colors.inkPrimary,
    fontSize: 56,
    lineHeight: 58,
    fontWeight: '800',
    letterSpacing: -2,
  },
  titleAccent: {
    color: colors.accentVolt,
  },
  subtitle: {
    color: colors.inkSecondary,
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 320,
  },
  rule: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: spacing.xs,
  },
  pillarRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pillarCard: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 12,
    gap: 6,
  },
  pillarDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pillarLabel: {
    color: colors.inkMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  pillarValue: {
    color: colors.inkPrimary,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    gap: 12,
  },
  ctaButton: {
    minHeight: 56,
    borderRadius: radius.md,
    backgroundColor: colors.accentVolt,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ctaText: {
    color: colors.accentVoltInk,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  ctaTag: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.accentVoltInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaTagText: {
    color: colors.accentVolt,
    fontSize: 16,
    fontWeight: '700',
  },
  footerNote: {
    color: colors.inkMuted,
    fontSize: 12,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
});
