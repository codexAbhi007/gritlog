import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import {
  Dimensions,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Animated, {
  Easing,
  FadeInRight,
  FadeOutLeft,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button3D } from '../../components/Button3D';
import { CarouselDots } from '../../components/ProgressChrome';
import { isCloudConfigured } from '../../services/cloudSyncService';
import { fonts, spacing, springConfigs } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ART_SIZE = Math.min(SCREEN_WIDTH * 0.78, 320);

interface IntroSlide {
  key: string;
  image: ImageSourcePropType;
  title: string;
  subtitle: string;
}

const SLIDES: IntroSlide[] = [
  {
    key: 'workout',
    image: require('../../../assets/intro/workout.jpg'),
    title: 'Track Every Rep',
    subtitle: 'Log sets, weights and PRs in seconds.',
  },
  {
    key: 'nutrition',
    image: require('../../../assets/intro/nutrition.jpg'),
    title: 'Dial Your Fuel',
    subtitle: 'Hit calories and macros with zero clutter.',
  },
  {
    key: 'progress',
    image: require('../../../assets/intro/progress.jpg'),
    title: 'See Real Progress',
    subtitle: 'Strength trends, streaks and ranks ahead.',
  },
  {
    key: 'privacy',
    image: require('../../../assets/intro/privacy.jpg'),
    title: 'Private & Offline',
    subtitle: 'Stored on your device. No account needed.',
  },
];

interface WelcomeScreenProps {
  onGetStarted: () => void;
  onGoogleSignIn?: () => void;
  signingIn?: boolean;
  hasDraft?: boolean;
}

export function WelcomeScreen({
  onGetStarted,
  onGoogleSignIn,
  signingIn = false,
  hasDraft = false,
}: WelcomeScreenProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [index, setIndex] = useState(0);
  const floatY = useSharedValue(0);
  const isLast = index === SLIDES.length - 1;
  const slide = SLIDES[index];
  const cloudReady = isCloudConfigured();

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(4, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [floatY]);

  const artFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: withSpring(floatY.value, springConfigs.soft) }],
  }));

  const handleNext = () => {
    if (isLast) {
      onGetStarted();
      return;
    }
    setIndex((i) => i + 1);
  };

  const handleSkip = () => {
    void Haptics.selectionAsync();
    onGetStarted();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Visual Hero Area (Reference-inspired generous whitespace) */}
        <View style={styles.heroZone}>
          <Animated.View
            key={slide.key}
            entering={FadeInRight.duration(300).springify().mass(0.8).damping(20)}
            exiting={FadeOutLeft.duration(160)}
            style={styles.slideCenter}
          >
            <Animated.View style={[styles.artWrap, artFloatStyle]}>
              <Image
                source={slide.image}
                style={styles.artImage}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            </Animated.View>

            <View style={styles.copyBlock}>
              <Text style={styles.title}>{slide.title}</Text>
              <Text style={styles.subtitle}>{slide.subtitle}</Text>
            </View>
          </Animated.View>
        </View>

        {/* Bottom Chrome: dot indicator -> bold Next button -> subtle Skip */}
        <View style={styles.footer}>
          <CarouselDots currentStep={index} totalSteps={SLIDES.length} />

          <Button3D
            label={isLast ? (hasDraft ? 'Resume Setup' : 'Get Started') : 'Next'}
            onPress={handleNext}
            style={styles.nextBtn}
          />

          <Pressable
            onPress={handleSkip}
            accessibilityRole="button"
            accessibilityLabel="Skip intro"
            style={styles.skipBtn}
          >
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>

          {cloudReady && onGoogleSignIn && (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                onGoogleSignIn();
              }}
              disabled={signingIn}
              accessibilityRole="button"
              accessibilityLabel="Sign in with Google"
              style={styles.restoreBtn}
            >
              <Text style={styles.restoreText}>
                {signingIn ? 'Connecting to Google…' : 'Already on gritlog web? Sign in with Google'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    justifyContent: 'space-between',
  },
  heroZone: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  slideCenter: {
    width: '100%',
    alignItems: 'center',
    gap: 24,
  },
  artWrap: {
    width: ART_SIZE,
    height: ART_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artImage: {
    width: ART_SIZE,
    height: ART_SIZE,
  },
  copyBlock: {
    alignItems: 'center',
    gap: 10,
    maxWidth: 300,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.9,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: 16,
    paddingTop: 8,
  },
  nextBtn: {
    width: '100%',
  },
  skipBtn: {
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  skipText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyBold,
    fontSize: 15,
  },
  restoreBtn: {
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  restoreText: {
    color: colors.accent,
    fontFamily: fonts.monoBold,
    fontSize: 11.5,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
});
