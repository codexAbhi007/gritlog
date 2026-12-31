export function GritLogo({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <polygon
        points="18,4 46,4 60,18 60,46 46,60 18,60 4,46 4,18"
        fill="var(--accent-volt)"
      />
      <polygon
        points="21,10 43,10 54,21 54,43 43,54 21,54 10,43 10,21"
        fill="var(--bg-canvas)"
      />
      <path
        d="M42 23.5H27.5L21 29.5V34.5L27.5 40.5H41V33H33.5"
        stroke="var(--accent-volt)"
        strokeWidth="5.4"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
