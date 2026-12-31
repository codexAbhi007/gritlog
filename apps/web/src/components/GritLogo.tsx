/**
 * Official gritlog chamfered octagonal "G" weight-plate mark.
 * Exact 1:1 vector match with apps/mobile/src/components/GritLogo.tsx.
 * Dynamically adapts foreground fill to the user's selected theme accent.
 */
export function GritLogo({
  size = 30,
  color,
  backgroundColor,
  borderRadiusRatio = 0.26,
  className = '',
}: {
  size?: number;
  color?: string;
  backgroundColor?: string;
  borderRadiusRatio?: number;
  className?: string;
}) {
  const fg = color ?? 'var(--accent-volt)';
  const bg = backgroundColor ?? 'var(--grit-logo-bg)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      role="img"
      aria-label="gritlog logo"
      className={`shrink-0 ${className}`.trim()}
    >
      <rect
        x={0}
        y={0}
        width={100}
        height={100}
        rx={Math.round(100 * borderRadiusRatio)}
        fill={bg}
      />
      <g>
        {/* Solid chamfered octagonal body */}
        <path
          d="M35 16 H65 L84 35 V65 L65 84 H35 L16 65 V35 Z"
          fill={fg}
        />
        {/* Inner octagonal cutout */}
        <path
          d="M42 33 H58 L67 42 V58 L58 67 H42 L33 58 V42 Z"
          fill={bg}
        />
        {/* Lower inner horizontal crossbar of G (extending into angled tip) */}
        <path d="M46 50 H84 V61 H46 L55 50 Z" fill={fg} />
        <path d="M46 50 H58 L46 62 Z" fill={bg} />
        {/* Horizontal opening slot right above crossbar */}
        <rect x={55} y={44} width={32} height={6} fill={bg} />
        {/* Signature diagonal slice separating the upper-right chamfer wedge */}
        <line
          x1={56}
          y1={46}
          x2={80}
          y2={22}
          stroke={bg}
          strokeWidth={5.5}
          strokeLinecap="butt"
        />
      </g>
    </svg>
  );
}
