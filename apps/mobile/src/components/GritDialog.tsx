import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useTheme, useThemedStyles, type ThemePalette } from '../theme/ThemeContext';
import { fonts, radius, spacing, springConfigs } from '../theme/tokens';

export interface GritDialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void | Promise<void>;
}

interface DialogRequest {
  title: string;
  message?: string;
  buttons: GritDialogButton[];
}

type Listener = (req: DialogRequest | null) => void;

let activeListener: Listener | null = null;

/**
 * Drop-in theme-aware replacement for React Native's white OS `Alert.alert(...)`.
 * Matches Gritlog's live Dark/Light monochrome + accent shades + Inter Regular typography.
 */
export function gritAlert(
  title: string,
  message?: string,
  buttons?: GritDialogButton[],
): void {
  const resolvedButtons: GritDialogButton[] =
    buttons && buttons.length > 0 ? buttons : [{ text: 'OK', style: 'default' }];

  if (activeListener) {
    activeListener({ title, message, buttons: resolvedButtons });
  }
}

export function GritDialogHost() {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [req, setReq] = useState<DialogRequest | null>(null);
  const scale = useSharedValue(0.92);

  useEffect(() => {
    activeListener = (next) => {
      setReq(next);
      if (next) {
        scale.value = 0.92;
        scale.value = withSpring(1, springConfigs.punch);
      }
    };
    return () => {
      activeListener = null;
    };
  }, [scale]);

  const cardAnim = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // Conditional mount guarantees Android renders this native Modal window ABOVE any open sheet/modal
  if (!req) return null;

  const dismiss = () => {
    const cancelBtn = req.buttons.find((b) => b.style === 'cancel');
    setReq(null);
    if (cancelBtn?.onPress) {
      void cancelBtn.onPress();
    }
  };

  const handlePress = (btn: GritDialogButton) => {
    void Haptics.selectionAsync();
    setReq(null);
    if (btn.onPress) {
      void btn.onPress();
    }
  };

  const isTwoButtons = req.buttons.length === 2;

  return (
    <Modal transparent animationType="none" visible onRequestClose={dismiss} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(140)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} />
        <Animated.View style={[styles.dialog, cardAnim]}>
          <View style={styles.copyWrap}>
            <Text style={styles.title}>{req.title}</Text>
            {req.message ? <Text style={styles.message}>{req.message}</Text> : null}
          </View>

          <View style={[styles.btnWrap, isTwoButtons && styles.btnRow]}>
            {req.buttons.map((btn, idx) => {
              const isDestructive = btn.style === 'destructive';
              const isCancel = btn.style === 'cancel';
              const isPrimary = !isDestructive && !isCancel;
              return (
                <Pressable
                  key={`${btn.text}-${idx}`}
                  onPress={() => handlePress(btn)}
                  style={[
                    styles.btn,
                    isTwoButtons && styles.btnHalf,
                    isCancel && styles.btnCancel,
                    isDestructive && styles.btnDestructive,
                    isPrimary && { backgroundColor: palette.accent, borderColor: palette.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.btnText,
                      isCancel && styles.btnTextCancel,
                      isDestructive && { color: palette.error },
                      isPrimary && { color: palette.accentInk },
                    ]}
                    numberOfLines={1}
                  >
                    {btn.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    dialog: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      borderRadius: radius.xl,
      padding: 20,
      gap: 18,
    },
    copyWrap: {
      gap: 7,
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18.5,
      letterSpacing: -0.3,
    },
    message: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
      lineHeight: 19.5,
    },
    btnWrap: {
      gap: 8,
    },
    btnRow: {
      flexDirection: 'row',
      gap: 10,
    },
    btn: {
      minHeight: 44,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    btnHalf: {
      flex: 1,
    },
    btnCancel: {
      backgroundColor: colors.bgElevated,
      borderColor: colors.borderSubtle,
    },
    btnDestructive: {
      backgroundColor: colors.errorSoft,
      borderColor: colors.error,
    },
    btnText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
    btnTextCancel: {
      color: colors.inkSecondary,
    },
  });
