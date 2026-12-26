# gritlog

> **All-in-one, local-first fitness operating system.** Gym tracking, nutrition, macros, and progress — engineered to feel razor-sharp, offline-first, and effortlessly fast on Android, with an optional companion web platform on Next.js.

## Status
**v0.8.0 — Local-First Mobile App (`DB v8`): Programs, Live Workouts, Fuel & Macros, Analysis & APK Ready**
- Universal SQLite ↔ PostgreSQL schema & append-only migrations (`v1`–`v8`) documented in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- Official **gritlog** chamfered octagonal scratched-`G` vector & raster launcher icons (`icon.png`, adaptive foreground/background/monochrome, splash, favicon), 20 live accent swatches + `System`/`Light`/`Dark` theme, `Inter` typography, and global `ErrorBoundary` safe recovery with backup export
- Android-first Expo SDK 58 app in [`apps/mobile`](./apps/mobile) with `eas.json` (`development` / `preview` APK / `production` AAB profiles):
  - Branded boot loader + 4-slide minimalist 3D feature intro (`Next` / `Skip`) + 7-step validated onboarding carousel (Focus Areas + Health & Joint Limitations + opt-in starter program)
  - **`Today`** live dashboard with time-of-day greeting, avatar, Consistency heatmap (interactive tooltips), real streak counter, active Program/Routine card, and live Fuel & Macros progress bars
  - **`Workouts`** history tab with search, session detail breakdown, **edit & delete past workouts**, native date/time pickers, and **Live Workout** logger (previous-session `Last:` hints, real-time weight/e1RM/pin **PR detection & celebration**, wired `WorkoutSettings` runtime preferences: keep-awake, auto-rest, default rest, optional RPE column, smart superset scroll, inline timer, live PR haptics)
  - **`Programs`** periodized rule-based generator + custom program builder with single-active takeover on `Today`, search bar, `+` drawer, and `?` Program Help
  - **`Routines`** manager (Active toggle, 6 base templates picker, Universal/Custom Rest Timers, Supersets, Rep Ranges, `Select Set Type` & `⋮` sheets, Gym Guide)
  - **`More` (`⋯`)** sheet: **`Exercises`** (897 offline + custom, Start/Peak photos, pin-loaded, 9 tracking types), **`Utilities`** (Drink Water & custom notifications), **`Calculators`** (7 body metric calculators + `?` guides), **`Fuel & Macros`** (DB `v8` food library, recent foods, custom food edit/delete, meal & serving editing, Copy Prev day, hydration sync, 7/14D trends), **`Analysis`** (trends + PDF export), **`Profile & Settings`** (original bento hub + searchable FAQ), and **`Backup & Restore`** (`v8` JSON export/import)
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
- [x] Universal SQLite ↔ Postgres schema & append-only migrations (`v1`–`v8`) in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [x] Mobile: Offline **897-exercise** `Exercises` tab (search, muscle/pin filters, Start/Peak images, Add/Edit/Delete custom exercises, pin-loaded config, all 9 tracking types)
- [x] Mobile: **Routines & Splits Manager** (Active toggle, 6 base templates picker, Universal/Custom Rest Timers, Supersets, Rep Ranges, `Select Set Type` & `⋮` sheets, Gym Guide)
- [x] Mobile: **Dual-Mode Workout Logger & Live Workout** — live focused workout (previous-session `Last:` hints, real-time PR detection, wired `WorkoutSettings` runtime toggles including `expo-keep-awake` & optional RPE, auto rest countdown, smart superset scroll, pause-to-browse) or **Log/Edit Past Workout** (native date/time pickers, auto-calculated duration)
- [x] Mobile: **Body Metrics Calculators** (`BMI & Gauge`, `Body Fat %`, `BMR & Burn`, `Ideal Weight`, `Lean Mass & FFMI`, `1-Rep Max`, `Target Heart Rate`) with offline SVG charts, `?` formula guides & interpretations
- [x] Mobile: **Analysis (Statistical Engine)** — Composition trends, Training Volume bars, Muscle Distribution, e1RM Strength Curves, Body Metrics logging synced to profile (`DB v6`), and **Branded HTML/PDF Report Export**
- [x] Mobile: **Periodized Programs Engine (`DB v7`)** — Automated expert rule-based multi-phase program generator (goal, experience, equipment, gender, focus areas & joint-safety filters across 897 offline exercises + fallback custom creation), **Custom Program builder** chaining existing `Routines`, animated post-onboarding generator, **Auto-Progression** overload suggestions (`+2.5 kg` / `+5 lb` / `+1 pin`), and single-active program takeover on **`Today`**
- [x] Mobile: **Utilities & Customizable Reminders** (`Drink Water` template synced to profile hydration goal + SQLite water logging + custom daily/interval phone notifications via `expo-notifications`, DB `v5`)
- [x] Mobile: **Fuel & Macros Nutrition Logger (`DB v8`)** — 30 seeded staples + custom food CRUD, recent foods, meal presets/tags/notes, inline serving edits, Copy Prev day, hydration sync, 7/14D calorie trends, and live `Today` dashboard bars
- [x] Mobile: Edit Profile, Avatar Upload from storage, **JSON Export / Import Backup (`v8`)**, global `ErrorBoundary` recovery, `eas.json` APK build profiles & raster brand icons
- [ ] Post-`v0`: Optional auth + cloud sync engine + Vercel web progress dashboard, AI coaching agent, RPG ranks & quests, Health Connect / wearables, barcode scanner & recipes
