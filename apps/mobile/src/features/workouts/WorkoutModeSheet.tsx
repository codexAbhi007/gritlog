import * as Haptics from 'expo-haptics';
import { Clock, Flame, X } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

interface WorkoutModeSheetProps {
  visible: boolean;
  subtitle?: string;
  onChooseZen: () => void;
  onChooseManual: () => void;
  onClose: () => void;
}

export function WorkoutModeSheet({
  visible,
  subtitle,
  onChooseZen,
  onChooseManual,
  onClose,
}: WorkoutModeSheetProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.title}>Start or Log Workout</Text>
              {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <X size={16} color={palette.inkSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onClose();
              onChooseZen();
            }}
            style={styles.optionPrimary}
          >
            <View style={styles.iconBoxPrimary}>
              <Flame size={20} color={palette.accentInk} strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.optionTitle}>Live Zen Mode</Text>
              <Text style={styles.optionDesc}>
                Distraction-free focus. One exercise at a time, live timer, auto rest &amp; pause anytime.
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              onClose();
              onChooseManual();
            }}
            style={styles.optionSecondary}
          >
            <View style={styles.iconBoxSecondary}>
              <Clock size={20} color={palette.accent} strokeWidth={2.3} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.optionTitle}>Log Past Workout</Text>
              <Text style={styles.optionDesc}>
                No live timer. Enter date, start &amp; end time — duration calculates automatically.
              </Text>
            </View>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.7)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
      paddingHorizontal: spacing.lg,
      paddingTop: 12,
      paddingBottom: 34,
      gap: 12,
    },
    handle: {
      alignSelf: 'center',
      width: 42,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderStrong,
      marginBottom: 4,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingBottom: 4,
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 21,
      letterSpacing: -0.4,
    },
    sub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionPrimary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      borderRadius: radius.lg,
      padding: 16,
    },
    optionSecondary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
    },
    iconBoxPrimary: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBoxSecondary: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    optionDesc: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 17,
    },
  });
