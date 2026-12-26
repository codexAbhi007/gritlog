import {
  Inter_400Regular,
  useFonts,
} from '@expo-google-fonts/inter';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary } from './src/components/ErrorBoundary';
import { GritDialogHost } from './src/components/GritDialog';
import { GritLogo } from './src/components/GritLogo';
import {
  buildUserProfile,
  INITIAL_DRAFT,
  type OnboardingDraft,
  type UserProfile,
} from './src/domain/profile';
import { MainShell } from './src/features/dashboard/MainShell';
import { CalibrationScreen } from './src/features/onboarding/CalibrationScreen';
import { OnboardingCarousel } from './src/features/onboarding/OnboardingCarousel';
import { WelcomeScreen } from './src/features/welcome/WelcomeScreen';
import { configureNotificationHandler } from './src/services/notificationService';
import {
  clearAllLocalData,
  loadDraft,
  loadProfile,
  saveProfile,
} from './src/storage/localProfileStore';

configureNotificationHandler();
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { colors, fonts } from './src/theme/tokens';

type AppRoute = 'boot' | 'welcome' | 'onboarding' | 'calibration' | 'dashboard';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppContent />
        <GritDialogHost />
      </ThemeProvider>
    </ErrorBoundary>
  );
}

function AppContent() {
  const { palette, resetTheme } = useTheme();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
  });

  const [route, setRoute] = useState<AppRoute>('boot');
  const [draft, setDraft] = useState<OnboardingDraft>(INITIAL_DRAFT);
  const [hasDraft, setHasDraft] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    if (!fontsLoaded) return;
    let active = true;

    async function hydrate() {
      const [savedProfile, savedDraft] = await Promise.all([loadProfile(), loadDraft()]);
      // Let the minimalist logo + wordmark opening fade-in breathe smoothly
      await new Promise((resolve) => setTimeout(resolve, 1150));
      if (!active) return;

      if (savedProfile) {
        setProfile(savedProfile);
        setRoute('dashboard');
        setSplashDone(true);
        return;
      }

      if (savedDraft) {
        setDraft({ ...INITIAL_DRAFT, ...savedDraft });
        const touched = Boolean(savedDraft.firstName || savedDraft.age || savedDraft.weight);
        setHasDraft(touched);
      }

      setRoute('welcome');
      setSplashDone(true);
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, [fontsLoaded]);

  const handleCompleteDraft = (finalDraft: OnboardingDraft) => {
    const built = buildUserProfile(finalDraft);
    setDraft(finalDraft);
    setProfile(built);
    setRoute('calibration');
  };

  const handleEnterDashboard = async () => {
    if (!profile) return;
    await saveProfile(profile);
    setHasDraft(false);
    setRoute('dashboard');
  };

  const handleResetOnboarding = async () => {
    await clearAllLocalData();
    resetTheme();
    setProfile(null);
    setDraft(INITIAL_DRAFT);
    setHasDraft(false);
    setRoute('welcome');
  };

  return (
    <SafeAreaProvider>
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      <View style={[styles.appRoot, { backgroundColor: palette.bgCanvas }]}>
        {route === 'welcome' ? (
          <WelcomeScreen onGetStarted={() => setRoute('onboarding')} hasDraft={hasDraft} />
        ) : route === 'onboarding' ? (
          <OnboardingCarousel
            initialDraft={draft}
            onExitToWelcome={() => setRoute('welcome')}
            onCompleteDraft={handleCompleteDraft}
          />
        ) : route === 'calibration' && profile ? (
          <CalibrationScreen
            profile={profile}
            onEnterDashboard={() => void handleEnterDashboard()}
          />
        ) : profile && route === 'dashboard' ? (
          <MainShell
            profile={profile}
            onProfileUpdated={(next) => setProfile(next)}
            onResetOnboarding={() => void handleResetOnboarding()}
          />
        ) : route !== 'boot' ? (
          <WelcomeScreen onGetStarted={() => setRoute('onboarding')} />
        ) : null}

        {(route === 'boot' || !fontsLoaded || !splashDone) && (
          <OpeningSplash
            fontsReady={fontsLoaded}
            accent={palette.accent}
            bgCanvas={palette.bgCanvas}
            inkPrimary={palette.inkPrimary}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}

function OpeningSplash({
  fontsReady,
  accent,
  bgCanvas,
  inkPrimary,
}: {
  fontsReady: boolean;
  accent: string;
  bgCanvas: string;
  inkPrimary: string;
}) {
  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.9);
  const wordOpacity = useSharedValue(0);
  const wordTranslateY = useSharedValue(8);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) });
    logoScale.value = withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) });
    wordOpacity.value = withDelay(
      140,
      withTiming(1, { duration: 440, easing: Easing.out(Easing.cubic) }),
    );
    wordTranslateY.value = withDelay(
      140,
      withTiming(0, { duration: 440, easing: Easing.out(Easing.cubic) }),
    );
  }, [logoOpacity, logoScale, wordOpacity, wordTranslateY]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const wordStyle = useAnimatedStyle(() => ({
    opacity: wordOpacity.value,
    transform: [{ translateY: wordTranslateY.value }],
  }));

  return (
    <Animated.View
      exiting={FadeOut.duration(300)}
      style={[styles.bootContainer, { backgroundColor: bgCanvas }]}
      pointerEvents="none"
    >
      <Animated.View style={logoStyle}>
        <GritLogo
          size={72}
          color={accent}
          backgroundColor={bgCanvas}
          borderRadiusRatio={0.24}
        />
      </Animated.View>
      {fontsReady && (
        <Animated.Text
          style={[styles.bootWordmark, { color: inkPrimary }, wordStyle]}
        >
          gritlog
        </Animated.Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
  },
  bootContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bgCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  bootWordmark: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: -1,
  },
});
