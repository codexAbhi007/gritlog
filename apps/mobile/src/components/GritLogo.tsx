import Svg, { Path, Rect } from 'react-native-svg';

import { useTheme } from '../theme/ThemeContext';

/**
 * Official Gritlog Dumbbell-G vector mark.
 * Bold chamfered octagonal "G" whose inner crossbar forms a hex-plate dumbbell.
 * Vector-rendered so its fill dynamically matches the active user theme accent.
 */
export function GritLogo({
  size = 30,
  color,
  backgroundColor,
  borderRadiusRatio = 0.24,
}: {
  size?: number;
  color?: string;
  backgroundColor?: string;
  borderRadiusRatio?: number;
}) {
  const { palette } = useTheme();
  const fg = color ?? palette.accent;
  const bg = backgroundColor ?? (palette.isDark ? '#0B0C0B' : '#111311');

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      accessibilityLabel="gritlog logo"
    >
      <Rect
        x={0}
        y={0}
        width={100}
        height={100}
        rx={Math.round(100 * borderRadiusRatio)}
        fill={bg}
      />

      {/* Bold chamfered octagonal "G" body (open upper-right jaw) */}
      <Path
        d="M36 17 H64 L74 27 L64 37 L59 32 H41 L32 41 V59 L41 68 H59 L68 59 V47.5 H83 V64 L64 83 H36 L17 64 V36 Z"
        fill={fg}
      />

      {/* Inner Dumbbell Crossbar: left chamfered hex plate */}
      <Path
        d="M42.5 43.5 H51 L54.5 47 V56 L51 59.5 H42.5 L39 56 V47 Z"
        fill={fg}
      />

      {/* Dumbbell bar connecting left hex plate to right upright wall */}
      <Rect x={53} y={48.5} width={17} height={6} fill={fg} />

      {/* Right hex plate cap rising above the crossbar */}
      <Path
        d="M71 42.5 H78 L83 47.5 V60 H68 V45.5 Z"
        fill={fg}
      />
    </Svg>
  );
}
