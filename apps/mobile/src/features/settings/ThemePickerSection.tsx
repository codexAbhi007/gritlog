import * as Haptics from 'expo-haptics';
import { Moon, Sun, SunMoon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  ACCENT_SWATCHES,
  useTheme,
  type AppearanceMode,
} from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

const APPEARANCE_OPTIONS: { id: AppearanceMode; label: string; icon: typeof Moon }[] = [
  { id: 'system', label: 'System', icon: SunMoon },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

/**
 * Clean TickOff-inspired Theme customizer:
 * 2-row horizontal scrollable accent color circles + System/Light/Dark appearance cards.
 */
export function ThemePickerSection() {
  const { appearance, accentId, palette, setAppearance, setAccentId } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.bgSurface,
          borderColor: palette.borderSubtle,
        },
      ]}
    >
      <View style={styles.titleBar}>
        <Text style={[styles.heading, { color: palette.inkPrimary }]}>Theme</Text>
      </View>

      <View style={styles.section}>
        <Text style={[styles.subLabel, { color: palette.inkSecondary }]}>Color</Text>
        <View style={styles.swatchGrid}>
          {ACCENT_SWATCHES.map((sw) => {
            const selected = sw.id === accentId;
            return (
              <View key={sw.id} style={styles.swatchCell}>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setAccentId(sw.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={sw.name}
                  style={[
                    styles.swatchOuter,
                    selected && { borderColor: palette.inkPrimary },
                  ]}
                >
                  <View style={[styles.swatchCircle, { backgroundColor: sw.accent }]} />
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.subLabel, { color: palette.inkSecondary }]}>Appearance</Text>
        <View style={styles.appearanceRow}>
          {APPEARANCE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = appearance === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setAppearance(opt.id);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[
                  styles.modeCard,
                  {
                    backgroundColor: active ? palette.accentSoft : palette.bgElevated,
                    borderColor: active ? palette.accent : palette.borderSubtle,
                  },
                ]}
              >
                <Icon
                  size={20}
                  strokeWidth={2.2}
                  color={active ? palette.accent : palette.inkSecondary}
                />
                <Text
                  style={[
                    styles.modeLabel,
                    { color: active ? palette.inkPrimary : palette.inkSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1.5,
    borderRadius: radius.lg,
    paddingVertical: 16,
    gap: 16,
  },
  titleBar: {
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  heading: {
    fontFamily: fonts.displayBold,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  section: {
    gap: 10,
  },
  subLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12.5,
    paddingHorizontal: 16,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    rowGap: 12,
  },
  swatchCell: {
    width: '20%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchOuter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  appearanceRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
  },
  modeCard: {
    flex: 1,
    minHeight: 74,
    borderRadius: radius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  modeLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
  },
});
