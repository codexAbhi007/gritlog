'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * React Bits-inspired SpotlightCard:
 * Renders a quiet pointer-following radial light glaze along the card surface.
 * Uses only transform/opacity-friendly CSS custom properties and respects reduced motion.
 */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(200, 241, 53, 0.08)',
}: {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    el.style.setProperty('--spot-opacity', '1');
  };

  const handleLeave = () => {
    ref.current?.style.setProperty('--spot-opacity', '0');
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ '--spot-color': spotlightColor } as React.CSSProperties}
      className={`rb-spotlight relative overflow-hidden ${className}`.trim()}
    >
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * React Bits-inspired BlurText:
 * Animates each word smoothly from subtle blur + offset into sharp focus.
 */
export function BlurText({
  text,
  className = '',
  delayMs = 0,
  stepMs = 55,
}: {
  text: string;
  className?: string;
  delayMs?: number;
  stepMs?: number;
}) {
  const words = text.split(' ');
  return (
    <span className={className} aria-label={text}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          aria-hidden="true"
          className="rb-blur-word inline-block"
          style={{ animationDelay: `${delayMs + idx * stepMs}ms` }}
        >
          {word}
          {idx < words.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </span>
  );
}

/**
 * React Bits-inspired CountUp:
 * Smoothly animates telemetry numbers into view with tabular-nums stability.
 */
export function CountUp({
  to,
  decimals = 0,
  durationMs = 700,
  suffix = '',
  className = '',
}: {
  to: number;
  decimals?: number;
  durationMs?: number;
  suffix?: string;
  className?: string;
}) {
  const [val, setVal] = useState(to);
  const startedRef = useRef(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setVal(to);
      return;
    }

    const animate = () => {
      const start = performance.now();
      const from = startedRef.current ? val : 0;
      startedRef.current = true;
      let raf = 0;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        setVal(from + (to - from) * eased);
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    };

    const el = ref.current;
    if (!el || startedRef.current) {
      return animate();
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          animate();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, durationMs]);

  const formatted =
    decimals > 0
      ? val.toFixed(decimals)
      : Math.round(val).toLocaleString();

  return (
    <span ref={ref} className={`tabular-nums ${className}`.trim()}>
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * React Bits-inspired ShinyText:
 * Passes a subtle soft specular sheen across concise muted metadata text.
 */
export function ShinyText({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  return <span className={`rb-shiny-text ${className}`.trim()}>{text}</span>;
}
