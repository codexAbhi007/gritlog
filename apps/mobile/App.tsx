import {
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
  useFonts,
} from '@expo-google-fonts/space-grotesk';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GritSpinner, PulseBars } from './src/components/Loaders';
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
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

function AppContent() {
  const { palette } = useTheme();
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });

  const [route, setRoute] = useState<AppRoute>('boot');
  const [draft, setDraft] = useState<OnboardingDraft>(INITIAL_DRAFT);
  const [hasDraft, setHasDraft] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!fontsLoaded) return;
    let active = true;

    async function hydrate() {
      const [savedProfile, savedDraft] = await Promise.all([loadProfile(), loadDraft()]);
      // Brief intentional brand loader moment so boot never flashes jarringly
      await new Promise((resolve) => setTimeout(resolve, 650));
      if (!active) return;

      if (savedProfile) {
        setProfile(savedProfile);
        setRoute('dashboard');
        return;
      }

      if (savedDraft) {
        setDraft({ ...INITIAL_DRAFT, ...savedDraft });
        const touched = Boolean(savedDraft.firstName || savedDraft.age || savedDraft.weight);
        setHasDraft(touched);
      }

      setRoute('welcome');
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
    setProfile(null);
    setDraft(INITIAL_DRAFT);
    setHasDraft(false);
    setRoute('welcome');
  };

  return (
    <SafeAreaProvider>
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      {route === 'boot' || !fontsLoaded ? (
        <View style={[styles.bootContainer, { backgroundColor: palette.bgCanvas }]}>
          <GritSpinner size={96} color={palette.accent} />
          <View style={styles.bootBrand}>
            <Text style={[styles.bootWordmark, { color: palette.inkPrimary }]}>gritlog</Text>
            <PulseBars color={palette.accent} />
          </View>
        </View>
      ) : route === 'welcome' ? (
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
      ) : profile ? (
        <MainShell
          profile={profile}
          onProfileUpdated={(next) => setProfile(next)}
          onResetOnboarding={() => void handleResetOnboarding()}
        />
      ) : (
        <WelcomeScreen onGetStarted={() => setRoute('onboarding')} />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootContainer: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  bootBrand: {
    alignItems: 'center',
    gap: 14,
  },
  bootWordmark: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 28,
    letterSpacing: -1,
  },
});
