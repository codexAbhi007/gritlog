import * as Haptics from 'expo-haptics';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeInLeft,
  FadeInRight,
  FadeOutLeft,
  FadeOutRight,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button3D } from '../../components/Button3D';
import { CarouselDots, StepProgressBar } from '../../components/ProgressChrome';
import type { OnboardingDraft } from '../../domain/profile';
import { validateStep, type StepErrors } from '../../domain/validation';
import { saveDraft } from '../../storage/localProfileStore';
import { fonts, radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { StepActivity } from './steps/StepActivity';
import { StepBody } from './steps/StepBody';
import { StepFocusAreas } from './steps/StepFocusAreas';
import { StepGoals } from './steps/StepGoals';
import { StepHealth } from './steps/StepHealth';
import { StepIdentity } from './steps/StepIdentity';
import { StepTargets } from './steps/StepTargets';

const TOTAL_STEPS = 7;

interface OnboardingCarouselProps {
  initialDraft: OnboardingDraft;
  onExitToWelcome: () => void;
  onCompleteDraft: (finalDraft: OnboardingDraft) => void;
}

export function OnboardingCarousel({
  initialDraft,
  onExitToWelcome,
  onCompleteDraft,
}: OnboardingCarouselProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [draft, setDraft] = useState<OnboardingDraft>(initialDraft);
  const [errors, setErrors] = useState<StepErrors>({});
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const shakeX = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  useEffect(() => {
    void saveDraft(draft);
  }, [draft]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step > 0) {
        goBack();
        return true;
      }
      onExitToWelcome();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const updateDraft = (patch: Partial<OnboardingDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    // Clear field-level error immediately as user fixes input
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch)) {
        delete next[key as keyof StepErrors];
        if (key === 'heightCm' || key === 'heightFt' || key === 'heightIn') {
          delete next.height;
        }
      }
      return next;
    });
  };

  const triggerShake = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    shakeX.value = withSequence(
      withTiming(-8, { duration: 45 }),
      withTiming(8, { duration: 45 }),
      withTiming(-5, { duration: 45 }),
      withTiming(5, { duration: 45 }),
      withTiming(0, { duration: 45 }),
    );
  };

  const goBack = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setErrors({});
    if (step === 0) {
      onExitToWelcome();
      return;
    }
    setDirection('back');
    setStep((s) => s - 1);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const handleContinue = () => {
    const stepErrors = validateStep(step, draft);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      triggerShake();
      return;
    }

    setErrors({});
    if (step < TOTAL_STEPS - 1) {
      setDirection('forward');
      setStep((s) => s + 1);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    } else {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onCompleteDraft(draft);
    }
  };

  const isLastStep = step === TOTAL_STEPS - 1;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.backBtn}
          >
            <ArrowLeft size={20} strokeWidth={2.6} color={colors.inkPrimary} />
          </Pressable>

          <StepProgressBar currentStep={step} totalSteps={TOTAL_STEPS} />

          <Text style={styles.counterText}>
            {step + 1}/{TOTAL_STEPS}
          </Text>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            key={`step-${step}`}
            entering={
              direction === 'forward'
                ? FadeInRight.duration(260).springify().mass(0.75).damping(22)
                : FadeInLeft.duration(260).springify().mass(0.75).damping(22)
            }
            exiting={
              direction === 'forward' ? FadeOutLeft.duration(140) : FadeOutRight.duration(140)
            }
          >
            <Animated.View style={shakeStyle}>
              {step === 0 && (
                <StepIdentity draft={draft} errors={errors} updateDraft={updateDraft} />
              )}
              {step === 1 && (
                <StepBody
                  draft={draft}
                  errors={errors}
                  updateDraft={updateDraft}
                  setDraft={(next) => {
                    setDraft(next);
                    setErrors({});
                  }}
                />
              )}
              {step === 2 && (
                <StepActivity draft={draft} errors={errors} updateDraft={updateDraft} />
              )}
              {step === 3 && (
                <StepGoals draft={draft} errors={errors} updateDraft={updateDraft} />
              )}
              {step === 4 && (
                <StepFocusAreas draft={draft} errors={errors} updateDraft={updateDraft} />
              )}
              {step === 5 && (
                <StepHealth draft={draft} updateDraft={updateDraft} />
              )}
              {step === 6 && (
                <StepTargets draft={draft} errors={errors} updateDraft={updateDraft} />
              )}
            </Animated.View>
          </Animated.View>
        </ScrollView>

        <View style={styles.footer}>
          <CarouselDots currentStep={step} totalSteps={TOTAL_STEPS} />
          <Button3D
            label={isLastStep ? 'Finish & Calibrate' : 'Continue'}
            onPress={handleContinue}
            rightIcon={
              isLastStep ? (
                <Check size={18} strokeWidth={3} color={colors.accentVoltInk} />
              ) : (
                <ArrowRight size={18} strokeWidth={2.8} color={colors.accentVoltInk} />
              )
            }
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    minWidth: 28,
    textAlign: 'right',
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.bgCanvas,
  },
});
