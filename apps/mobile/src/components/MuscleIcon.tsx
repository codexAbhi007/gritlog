import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import type { FocusArea } from '../domain/profile';
import { radius } from '../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../theme/ThemeContext';

const MUSCLE_IMAGES: Partial<Record<FocusArea, ImageSourcePropType>> = {
  full_body: require('../../assets/muscles/full_body.jpg'),
  chest: require('../../assets/muscles/chest.jpg'),
  back: require('../../assets/muscles/back.jpg'),
  arms: require('../../assets/muscles/arms.jpg'),
  shoulders: require('../../assets/muscles/shoulders.jpg'),
  abs: require('../../assets/muscles/abs.jpg'),
  legs: require('../../assets/muscles/legs.jpg'),
};

/**
 * Studio-rendered 3D anatomical muscle thumbnails on #141614 surface with #C8F135 highlights.
 */
export function MuscleIcon({
  area,
  size = 50,
  active = false,
}: {
  area: FocusArea;
  size?: number;
  active?: boolean;
}) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const source = MUSCLE_IMAGES[area];
  if (!source) return null;

  return (
    <View
      style={[
        styles.frame,
        { width: size, height: size },
        active && styles.frameActive,
      ]}
    >
      <Image
        source={source}
        style={styles.img}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  frame: {
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  frameActive: {
    borderColor: colors.accentVolt,
  },
  img: {
    width: '100%',
    height: '100%',
  },
});
