import Svg, { Circle, G, Path } from 'react-native-svg';

import type { FocusArea } from '../domain/profile';
import { colors } from '../theme/tokens';

/**
 * Clean, anatomically proportioned SVG muscle thumbnails in Chalk & Iron colors.
 * Base silhouette in muted slate-chalk with target muscles highlighted in Acid Volt (#C8F135).
 */
export function MuscleIcon({
  area,
  size = 44,
  active = false,
}: {
  area: FocusArea;
  size?: number;
  active?: boolean;
}) {
  const base = active ? '#D5D9D1' : '#A9AEA5';
  const shade = active ? '#2A2F2A' : '#232623';
  const hi = colors.accentVolt;

  switch (area) {
    case 'full_body':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Head */}
          <Circle cx={32} cy={9} r={4.6} fill={active ? hi : base} />
          {/* Neck */}
          <Path d="M29.5 13.5h5v3.5h-5z" fill={base} />
          {/* Torso + Shoulders */}
          <Path
            d="M21 17.5C24 16 28 15.8 32 15.8S40 16 43 17.5c1.8.9 2.7 3 2.5 5.2l-1 11.5c-.2 1.8-1 2.8-2.3 3l-2.4-.5-1.2-10-1.1 9.5H26.5l-1.1-9.5-1.2 10-2.4.5c-1.3-.2-2.1-1.2-2.3-3l-1-11.5c-.2-2.2.7-4.3 2.5-5.2Z"
            fill={active ? hi : base}
          />
          {/* Left & Right Forearms */}
          <Path
            d="M19 23l-2.6 13.5c-.2 1.4.6 2.3 1.7 2.4 1.1.1 2-.6 2.3-2l2.1-12zM45 23l2.6 13.5c.2 1.4-.6 2.3-1.7 2.4-1.1.1-2-.6-2.3-2l-2.1-12z"
            fill={base}
          />
          {/* Pelvis & Legs */}
          <Path
            d="M25.8 36.2h12.4l1.2 6.8-1.6 15.5c-.1 1.4-1.1 2.3-2.3 2.3s-2.2-.9-2.4-2.3L32 45.2l-1.1 13.3c-.2 1.4-1.2 2.3-2.4 2.3s-2.2-.9-2.3-2.3L24.6 43l1.2-6.8Z"
            fill={active ? hi : base}
          />
          {/* Subtle midline */}
          <Path d="M32 20v14" stroke={shade} strokeWidth={1.1} strokeLinecap="round" opacity={0.45} />
        </Svg>
      );

    case 'chest':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Upper torso silhouette */}
          <Path
            d="M10 26C11 16 17 12 24.5 11.5L28 8h8l3.5 3.5C47 12 53 16 54 26l-2.5 13c-.8 2.2-3 3.4-5.2 3L43 32l-1.5 23h-19L21 32l-3.3 10c-2.2.4-4.4-.8-5.2-3L10 26Z"
            fill={base}
          />
          {/* Pectorals (highlighted) */}
          <Path
            d="M19.2 21.5c0-3.2 4.3-4.8 11.4-4.6v11.8c-4.5 1.7-9.8.6-11.2-2.6-.3-1.5-.2-3-.2-4.6Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.3}
          />
          <Path
            d="M44.8 21.5c0-3.2-4.3-4.8-11.4-4.6v11.8c4.5 1.7 9.8.6 11.2-2.6.3-1.5.2-3 .2-4.6Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.3}
          />
          {/* Subtle ab contour */}
          <Path d="M27 36h10M27 42h10M32 33v18" stroke={shade} strokeWidth={1.4} strokeLinecap="round" opacity={0.5} />
        </Svg>
      );

    case 'back':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Back torso silhouette */}
          <Path
            d="M9.5 27C10.5 16 17 11.5 25 10.5L28 7h8l3 3.5C47 11.5 53.5 16 54.5 27l-2.5 13c-.8 2.2-3 3.2-5 2.8L43.5 32 41 56H23l-2.5-24-3.5 10.8c-2 .4-4.2-.6-5-2.8L9.5 27Z"
            fill={base}
          />
          {/* Upper traps / rhomboids */}
          <Path
            d="M25.5 12h13l2.2 6.5-8.7 8.5-8.7-8.5L25.5 12Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.1}
          />
          {/* Left & Right Lats (V-taper) */}
          <Path
            d="M17.5 20.5c3-1.4 6.2-.5 8.8 2.5L30.5 34l-3 15-4.5-6.5-5.5-22Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.1}
          />
          <Path
            d="M46.5 20.5c-3-1.4-6.2-.5-8.8 2.5L33.5 34l3 15 4.5-6.5 5.5-22Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.1}
          />
          {/* Spine line */}
          <Path d="M32 14v37" stroke={shade} strokeWidth={1.5} strokeLinecap="round" opacity={0.65} />
        </Svg>
      );

    case 'arms':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Torso */}
          <Path
            d="M21 15l7-4h8l7 4 3 34H18l3-34Z"
            fill={base}
          />
          {/* Left & Right Arms (highlighted biceps/triceps) */}
          <G>
            <Path
              d="M20.5 16c-4.8-.5-8.6 2.8-9.3 8.2l-1.5 13c-.3 3.2 1.2 5.4 3.6 5.6 2.5.2 4.4-1.6 5-4.8l2.5-11.5L20.5 16Z"
              fill={hi}
              stroke={shade}
              strokeWidth={1.2}
            />
            <Path
              d="M43.5 16c4.8-.5 8.6 2.8 9.3 8.2l1.5 13c.3 3.2-1.2 5.4-3.6 5.6-2.5.2-4.4-1.6-5-4.8l-2.5-11.5L43.5 16Z"
              fill={hi}
              stroke={shade}
              strokeWidth={1.2}
            />
            {/* Forearms slightly toned */}
            <Path d="M12.5 35.5c-.5 5.8.2 10.6 1.8 14.2M51.5 35.5c.5 5.8-.2 10.6-1.8 14.2" stroke={hi} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
          </G>
          {/* Chest detail */}
          <Path d="M24 23h16M32 23v18" stroke={shade} strokeWidth={1.4} strokeLinecap="round" opacity={0.45} />
        </Svg>
      );

    case 'shoulders':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Torso & upper arms base */}
          <Path
            d="M11 29c0-9 5.2-15.5 13.5-16.5L28 9h8l3.5 3.5C47.8 13.5 53 20 53 29l-2 15c-1.8 1.4-4 1.6-5.5.4L43 32l-1.5 23h-19L21 32l-2.5 12.4c-1.5 1.2-3.7 1-5.5-.4L11 29Z"
            fill={base}
          />
          {/* Left Deltoid Cap */}
          <Path
            d="M23.5 13.5c-6.8.6-11.6 5.2-12.1 13.5-.1 2.2 1.2 4 3.4 4.2 3.4.3 6.2-2.2 7.4-6.4 1.1-4 1.5-8.4 1.3-11.3Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.2}
          />
          {/* Right Deltoid Cap */}
          <Path
            d="M40.5 13.5c6.8.6 11.6 5.2 12.1 13.5.1 2.2-1.2 4-3.4 4.2-3.4.3-6.2-2.2-7.4-6.4-1.1-4-1.5-8.4-1.3-11.3Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.2}
          />
          {/* Subtle upper pec line */}
          <Path d="M23 26c3.5 2 14.5 2 18 0" stroke={shade} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.45} />
        </Svg>
      );

    case 'abs':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Mid-torso silhouette */}
          <Path
            d="M15 11h34l-3 18-1.5 23h-25L18 29 15 11Z"
            fill={base}
          />
          {/* 6-pack + lower abs segments (highlighted) */}
          <Path
            d="M24.2 19.5c0-1.5 1.2-2.5 2.7-2.5h3.7v7.2h-3.7c-1.5 0-2.7-1.1-2.7-2.6v-2.1ZM33.4 17h3.7c1.5 0 2.7 1 2.7 2.5v2.1c0 1.5-1.2 2.6-2.7 2.6h-3.7V17ZM24.2 27.2c0-1.4 1.2-2.2 2.7-2.2h3.7v7h-3.7c-1.5 0-2.7-1-2.7-2.4v-2.4ZM33.4 25h3.7c1.5 0 2.7.8 2.7 2.2v2.4c0 1.4-1.2 2.4-2.7 2.4h-3.7v-7ZM24.2 35.2c0-1.3 1.2-2.1 2.7-2.1h3.7v6.8h-3.2c-1.8 0-3.2-1.2-3.2-2.8v-1.9ZM33.4 33.1h3.7c1.5 0 2.7.8 2.7 2.1v1.9c0 1.6-1.4 2.8-3.2 2.8h-3.2v-6.8ZM26 42.2h12c-.5 4.2-3.1 7.2-6 7.2s-5.5-3-6-7.2Z"
            fill={hi}
            stroke={shade}
            strokeWidth={0.9}
          />
        </Svg>
      );

    case 'legs':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Waist / shorts rim */}
          <Path d="M18 9h28l1.5 9.5h-31L18 9Z" fill={base} />
          {/* Left thigh (quads highlighted) */}
          <Path
            d="M16.5 18.5h13.5l1.2 14.5-3.4 22.5c-.4 2.4-2 3.8-3.9 3.8s-3.5-1.5-3.9-4L17 34l-.5-15.5Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.3}
          />
          {/* Right thigh (quads highlighted) */}
          <Path
            d="M47.5 18.5H34L32.8 33l3.4 22.5c.4 2.4 2 3.8 3.9 3.8s3.5-1.5 3.9-4L47 34l.5-15.5Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.3}
          />
          {/* Subtle quad / knee contours */}
          <Path
            d="M23 23v14M41 23v14M19.8 41.5c2 1.2 5.4 1.2 7.2 0M37 41.5c1.8 1.2 5.2 1.2 7.2 0"
            stroke={shade}
            strokeWidth={1.3}
            strokeLinecap="round"
            fill="none"
            opacity={0.55}
          />
        </Svg>
      );

    case 'glutes':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Lower back / waist */}
          <Path d="M19 9h26l2 13H17l2-13Z" fill={base} />
          {/* Thighs base */}
          <Path
            d="M16 33h15l-1 22c-.2 2.2-1.8 3.6-3.7 3.6s-3.5-1.4-3.8-3.6L16 33ZM48 33H33l1 22c.2 2.2 1.8 3.6 3.7 3.6s3.5-1.4 3.8-3.6L48 33Z"
            fill={base}
          />
          {/* Glutes (bold curved bilateral highlight) */}
          <Path
            d="M16.5 22.5C17 17.5 23 16 31.6 18.2v15.6c-4 3.2-11.2 3-14.2-.8-1.5-2.6-1.4-7-.9-10.5Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.3}
          />
          <Path
            d="M47.5 22.5c-.5-5-6.5-6.5-15.1-4.3v15.6c4 3.2 11.2 3 14.2-.8 1.5-2.6 1.4-7 .9-10.5Z"
            fill={hi}
            stroke={shade}
            strokeWidth={1.3}
          />
        </Svg>
      );
  }
}
