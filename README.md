# gritlog

> **All-in-one, local-first fitness operating system.** Gym tracking, nutrition, macros, and progress — engineered to feel razor-sharp, offline-first, and effortlessly fast on Android, with an optional companion web platform on Next.js.

## Status
**v0.7.0 — Local-First Mobile App: Periodized Programs Engine (`DB v7`), Auto-Progression, Analysis & Zen Mode**
- Universal SQLite ↔ PostgreSQL schema & append-only migrations (`v1`–`v7`) documented in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- Official **gritlog** geometric dynamic-theme SVG brand mark, persistent top header + settings modal, 20 live accent swatches + `System`/`Light`/`Dark` theme, and custom 3D intro/anatomy assets
- Android-first Expo SDK 58 app in [`apps/mobile`](./apps/mobile):
  - Branded boot loader + 4-slide minimalist 3D feature intro (`Next` / `Skip`) + 7-step validated onboarding carousel (with studio 3D Focus Areas + Health & Joint Limitations)
  - **`Today`** live dashboard pulling today's scheduled session from the active routine, real streak counter (`0 DAYS` until a valid >= 1 set & >= 60s session exists), weekly/all-time stats, fuel macros & hydration
  - **`Routines`** manager with Active toggle switch, built-in **Gym & Routine Guide** (`ⓘ`), compact 7-day strip, **6 base routine templates** toggle picker, **Universal Rest Timer** (OFF / 0s default, Between Sets & Between Exercises), per-exercise **Custom Rest** & **Note** pills, **`REPS` ↔ `REP RANGE`** toggle, **`Select Set Type` sheet** (with `?` tooltips & Remove Set), **`⋮` Exercise Options** (Move Up/Down, Replace, Superset pairing, Remove), KG/PIN toggle, smart forward cascade auto-fill, and weekly assignment
  - **`Workouts`** history tab with search, session detail breakdown, and live **Active Workout Logger** (elapsed timer, planned sets/notes/supersets/rest hints pre-filled, **Weight / Pin #** toggle, tactile set check-offs, atomic SQLite saves)
  - **`Exercises`** offline library (897 seeded + custom Add/Edit, Start/Peak photos, pin-loaded config, all 9 tracking types)
  - **`More` (`⋯`)** sheet for Fuel, Stats, Profile/Settings, and roadmap slots
- Next.js 16 web preview in [`apps/web`](./apps/web)

---

## Repository Structure

```text
gritlog/
├── apps/
│   ├── mobile/          # React Native + Expo (Android-first, TypeScript)
│   └── web/             # Next.js latest (App Router, TypeScript, Tailwind)
├── docs/
│   ├── ARCHITECTURE.md  # System design, local-first layers, universal data principles
│   ├── DESIGN_SYSTEM.md # Chalk & Iron color tokens, typography, motion physics
│   ├── USER_FLOWS.md    # Welcome screen, onboarding carousel (Steps 1–6), daily loops
│   ├── INFRASTRUCTURE.md# Git workflow, EAS Android, Vercel web, CI/CD
│   └── ADR/             # Architecture Decision Records
├── .github/workflows/   # Automated CI checks
├── CONTRIBUTING.md      # Branching & conventional commits guide
└── package.json         # Root convenience scripts
```

---

## Quick Start

### 1. Preview the Mobile App (`apps/mobile` — Android Studio / Expo)
```bash
pnpm --dir apps/mobile start
# With an Android Studio Emulator running, press `a` in the Expo CLI
```
(Or `cd apps/mobile && npm start`.)

### 2. Preview the Website (`apps/web` — Next.js)
```bash
pnpm --dir apps/web dev
# Open http://localhost:3000 in your browser
```

---

## Documentation Index
- [System Design & Architecture](./docs/ARCHITECTURE.md)
- [User Flows & Onboarding Carousel](./docs/USER_FLOWS.md)
- [Design System & Motion Spec](./docs/DESIGN_SYSTEM.md)
- [Infrastructure & Deployment](./docs/INFRASTRUCTURE.md)
- [Architecture Decision Records](./docs/ADR/)
- [Contributing & Git Conventions](./CONTRIBUTING.md)

---

## Roadmap
- [x] Foundation docs, design system, ADRs, Git setup, separate Expo & Next.js scaffolds
- [x] Mobile: Branded logo/loaders + minimalist 3D feature intro + 6-step validated onboarding carousel (with Focus Areas)
- [x] Universal SQLite ↔ Postgres schema & append-only migrations (`v1`–`v7`) in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [x] Mobile: Offline **897-exercise** `Exercises` tab (search, muscle/pin filters, Start/Peak images, Add/Edit/Delete custom exercises, pin-loaded config, all 9 tracking types)
- [x] Mobile: **Routines & Splits Manager** (Active toggle, 6 base templates picker, Universal/Custom Rest Timers, Supersets, Rep Ranges, `Select Set Type` & `⋮` sheets, Gym Guide)
- [x] Mobile: **Dual-Mode Workout Logger & Zen Focus Mode ("Discipline Mode")** — choose **Live Zen Mode** (one exercise at a time, spring progress bar, auto rest countdown, celebration payoff, Pause-to-browse floating resume bar) or **Log Past Workout** (date, location, start/end time with auto-calculated duration)
- [x] Mobile: **Body Metrics Calculators** (`BMI & Gauge`, `Body Fat %`, `BMR & Burn`, `Ideal Weight`, `Lean Mass & FFMI`, `1-Rep Max`, `Target Heart Rate`) with offline SVG charts, `?` formula guides & interpretations
- [x] Mobile: **Analysis (Statistical Engine)** — Composition trends, Training Volume bars, Muscle Distribution, e1RM Strength Curves, Body Metrics logging synced to profile (`DB v6`), and **Branded HTML/PDF Report Export**
- [x] Mobile: **Periodized Programs Engine (`DB v7`)** — Automated expert rule-based multi-phase program generator (goal, experience, equipment, gender, focus areas & joint-safety filters across 897 offline exercises + fallback custom creation), **Custom Program builder** chaining existing `Routines`, animated post-onboarding generator, **`Phase Volume Curve`** graph, **Auto-Progression** overload suggestions (`+2.5 kg` / `+5 lb` / `+1 pin`), and single-active program takeover on **`Today`**
- [x] Mobile: **Utilities & Customizable Reminders** (`Drink Water` template synced to profile hydration goal + SQLite water logging + custom daily/interval phone notifications via `expo-notifications`, DB `v5`)
- [ ] Mobile: Nutrition & hydration logger (meals, macros, quick-add)
- [ ] Mobile: RPG & Rank engine (`IRON → BRONZE → SILVER → GOLD → OBSIDIAN → TITAN`)
- [x] Mobile: Edit Profile, Avatar Upload from storage & **JSON Export / Import Backup** (`expo-image-picker`, `expo-document-picker`, `expo-file-system`, `expo-sharing`)
- [ ] Optional auth + cloud sync engine + Vercel web progress dashboard
