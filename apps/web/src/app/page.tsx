const PILLARS = [
  {
    index: '01',
    tag: 'STORAGE',
    title: 'Local-First Core',
    description:
      'Every set, rep, and meal writes directly to the device first. Sub-50ms responsiveness in basement gyms with zero signal.',
    accent: '#C8F135',
  },
  {
    index: '02',
    tag: 'ONBOARDING',
    title: '6-Step Calibration',
    description:
      'Welcome screen into a kinetic carousel for identity, height, weight, goals, and weekly rhythm with tactile spring motion.',
    accent: '#5CE1E6',
  },
  {
    index: '03',
    tag: 'SYNC LATER',
    title: 'Optional Web Cloud',
    description:
      'Sign-up is never forced. When ready, bind your local workspace to cloud sync and unlock private or shareable Vercel dashboards.',
    accent: '#F7B955',
  },
] as const;

const ONBOARDING_STEPS = [
  { step: '01', label: 'Identity & Personal Details' },
  { step: '02', label: 'Height, Weight & Units' },
  { step: '03', label: 'Primary Fitness Goal' },
  { step: '04', label: 'Activity & Experience' },
  { step: '05', label: 'Training Rhythm & Focus' },
  { step: '06', label: 'Target Calibration Summary' },
] as const;

const SWATCHES = [
  { name: 'Iron Canvas', hex: '#0B0C0B', text: '#F3F1EA' },
  { name: 'Cast Surface', hex: '#141614', text: '#F3F1EA' },
  { name: 'Gym Chalk', hex: '#F3F1EA', text: '#0B0C0B' },
  { name: 'Acid Volt', hex: '#C8F135', text: '#0B0C0B' },
  { name: 'Signal Burn', hex: '#FF5A36', text: '#0B0C0B' },
] as const;

export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-1 flex-col bg-canvas text-ink">
      <div className="grid-backdrop pointer-events-none fixed inset-0 opacity-60" aria-hidden="true" />

      <header className="relative z-10 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 rounded-[3px] bg-volt status-dot-swatch" aria-hidden="true" />
            <span className="font-display text-lg font-bold tracking-tight">gritlog</span>
            <span className="hidden rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-wider text-ink-secondary tabular-nums sm:inline-block">
              v0.1.0
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[11px] tracking-wider text-ink-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-volt status-pulse status-dot-swatch" aria-hidden="true" />
            <span>FOUNDATION LIVE</span>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-6 py-16 md:py-24">
        <section className="flex flex-col gap-8">
          <p className="motion-rise font-mono text-xs font-semibold tracking-[0.2em] text-volt uppercase">
            Android-First · Local-First · Next.js 16 Companion
          </p>

          <h1 className="motion-rise motion-delay-1 max-w-4xl font-display text-5xl leading-[0.98] font-bold tracking-[-0.04em] sm:text-7xl">
            Hello <span className="text-volt">Gritlog.</span>
            <br />
            Built like hardware.
          </h1>

          <p className="motion-rise motion-delay-2 max-w-2xl text-lg leading-relaxed text-ink-secondary">
            All-in-one gym tracker and nutrition log engineered for speed, offline reliability, and
            calm focus. Zero forced logins. Architecture and design system locked before writing a
            single database table.
          </p>

          <div className="motion-rise motion-delay-3 flex flex-wrap items-center gap-3 pt-2">
            <a
              href="#architecture"
              className="inline-flex min-h-12 items-center gap-3 rounded-xl bg-volt px-6 font-mono text-xs font-bold tracking-wider text-volt-ink uppercase transition-transform duration-150 active:scale-[0.97]"
            >
              Explore Blueprint
              <span aria-hidden="true">→</span>
            </a>
            <a
              href="#palette"
              className="inline-flex min-h-12 items-center rounded-xl border border-line bg-surface px-6 font-mono text-xs font-semibold tracking-wider text-ink uppercase transition-colors duration-150 hover:border-line-strong"
            >
              Chalk &amp; Iron Palette
            </a>
          </div>
        </section>

        <section id="architecture" className="grid gap-4 md:grid-cols-3">
          {PILLARS.map((pillar) => (
            <article
              key={pillar.index}
              className="card-interactive flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold tracking-widest text-ink-muted tabular-nums">
                  {pillar.index} / {pillar.tag}
                </span>
                <span
                  className="h-2.5 w-2.5 rounded-full status-dot-swatch"
                  style={{ backgroundColor: pillar.accent }}
                  aria-hidden="true"
                />
              </div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">{pillar.title}</h2>
              <p className="text-sm leading-relaxed text-ink-secondary">{pillar.description}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-5">
          <div className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-6 lg:col-span-3">
            <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4">
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Onboarding Carousel Flow
              </h2>
              <span className="font-mono text-[11px] tracking-wider text-ink-muted uppercase tabular-nums">
                6 Steps · Local Draft
              </span>
            </div>

            <ol className="grid gap-2.5 sm:grid-cols-2">
              {ONBOARDING_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex items-center gap-3 rounded-xl border border-line bg-elevated/60 px-4 py-3"
                >
                  <span className="font-mono text-xs font-bold text-volt tabular-nums">
                    {item.step}
                  </span>
                  <span className="text-sm font-medium text-ink">{item.label}</span>
                </li>
              ))}
            </ol>
          </div>

          <div
            id="palette"
            className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-6 lg:col-span-2"
          >
            <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4">
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Chalk &amp; Iron Tokens
              </h2>
              <span className="font-mono text-[11px] tracking-wider text-ink-muted uppercase">
                No AI Purple
              </span>
            </div>

            <ul className="flex flex-col gap-2">
              {SWATCHES.map((swatch) => (
                <li
                  key={swatch.hex}
                  className="flex items-center justify-between rounded-xl border border-line px-4 py-2.5 font-mono text-xs status-dot-swatch"
                  style={{ backgroundColor: swatch.hex, color: swatch.text }}
                >
                  <span className="font-semibold">{swatch.name}</span>
                  <span className="tabular-nums opacity-85">{swatch.hex}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-6 py-6 font-mono text-xs text-ink-muted sm:flex-row sm:items-center">
          <span>gritlog · docs/ARCHITECTURE.md · no schema DDL yet</span>
          <span>apps/mobile (Expo SDK 58) · apps/web (Next.js 16)</span>
        </div>
      </footer>
    </div>
  );
}
