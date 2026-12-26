import Svg, { G, Line, Path, Rect } from 'react-native-svg';

import { useTheme } from '../theme/ThemeContext';

/**
 * Official Gritlog chamfered octagonal "G" weight-plate mark.
 * Vector-rendered so its fill dynamically matches the active user theme accent & background.
 */
export function GritLogo({
  size = 30,
  color,
  backgroundColor,
  borderRadiusRatio = 0.26,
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
      <G>
        {/* Solid chamfered octagonal body */}
        <Path
          d="M35 16 H65 L84 35 V65 L65 84 H35 L16 65 V35 Z"
          fill={fg}
        />
        {/* Inner octagonal cutout */}
        <Path
          d="M42 33 H58 L67 42 V58 L58 67 H42 L33 58 V42 Z"
          fill={bg}
        />
        {/* Lower inner horizontal crossbar of G (extending into angled tip) */}
        <Path d="M46 50 H84 V61 H46 L55 50 Z" fill={fg} />
        <Path d="M46 50 H58 L46 62 Z" fill={bg} />
        {/* Horizontal opening slot right above crossbar */}
        <Rect x={55} y={44} width={32} height={6} fill={bg} />
        {/* Signature diagonal slice separating the upper-right chamfer wedge */}
        <Line
          x1={56}
          y1={46}
          x2={80}
          y2={22}
          stroke={bg}
          strokeWidth={5.5}
          strokeLinecap="butt"
        />
      </G>
    </Svg>
  );
}
