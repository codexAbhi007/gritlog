'use client';

import { useEffect, useState } from 'react';

import { GritLogo } from './GritLogo';

/**
 * Full-screen opening/loading splash mirroring apps/mobile/App.tsx OpeningSplash:
 * - Logo fades in (480ms) & scales 0.9 -> 1 (560ms)
 * - Wordmark "gritlog" fades in & rises 8px -> 0 after 140ms delay
 * - Gentle fade-in / fade-out pulse while loading continues
 * - Smooth 300ms fade-out once ready
 */
export function GritSplashLoader({
  visible = true,
  label,
}: {
  visible?: boolean;
  label?: string;
}) {
  const [rendered, setRendered] = useState(visible);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      return;
    }
    const timer = window.setTimeout(() => setRendered(false), 320);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!rendered) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label ?? 'Loading gritlog'}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-canvas transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <div className="grit-splash-logo">
        <GritLogo
          size={72}
          backgroundColor="var(--bg-canvas)"
          borderRadiusRatio={0.24}
        />
      </div>
      <span className="grit-splash-word font-display text-[30px] leading-none font-bold tracking-[-0.04em] text-ink">
        gritlog
      </span>
      {label ? (
        <span className="grit-splash-sub font-mono text-[11px] text-ink-muted">
          {label}
        </span>
      ) : null}
    </div>
  );
}
