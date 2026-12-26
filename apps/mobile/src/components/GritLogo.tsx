import Svg, { Line, Path, Rect } from 'react-native-svg';

import { useTheme } from '../theme/ThemeContext';

/**
 * Minimalist Gritlog "G" mark.
 * Built from two balanced rounded geometric primitives (open ring + crossbar)
 * so it stays razor-sharp at 24px and adapts dynamically to all 20 theme accents.
 */
export function GritLogo({
  size = 28,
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

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      accessibilityLabel="gritlog logo"
    >
      {backgroundColor ? (
        <Rect
          x={0}
          y={0}
          width={100}
          height={100}
          rx={Math.round(100 * borderRadiusRatio)}
          fill={backgroundColor}
        />
      ) : null}

      {/* Open rounded ring (320° sweep, ending cleanly at 3 o'clock) */}
      <Path
        d="M 73.6 31.5 A 30 30 0 1 0 80 50"
        fill="none"
        stroke={fg}
        strokeWidth={14}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Horizontal inward bar merging seamlessly into the ring end */}
      <Line
        x1={50}
        y1={50}
        x2={80}
        y2={50}
        stroke={fg}
        strokeWidth={14}
        strokeLinecap="round"
      />
    </Svg>
  );
}
