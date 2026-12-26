# gritlog

> **All-in-one, local-first fitness operating system.** Gym tracking, nutrition, macros, and progress — engineered to feel razor-sharp, offline-first, and effortlessly fast on Android, with an optional companion web platform on Next.js.

## Status
**v0.8.0 — Local-First Mobile App (`DB v9`): Programs, Live Workouts, Fuel & Macros, Vitals, Quick Log & APK Ready**
- Universal SQLite ↔ PostgreSQL schema & append-only migrations (`v1`–`v9`) documented in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- Official **gritlog** chamfered octagonal scratched-`G` vector & raster launcher icons (`icon.png`, adaptive foreground/background/monochrome, splash, favicon), fade-in opening splash, 20 live accent swatches + `System`/`Light`/`Dark` theme, `Inter` typography (with Android font-padding centering), and global `ErrorBoundary` safe recovery with backup export
- Android-first Expo SDK 58 app in [`apps/mobile`](./apps/mobile) with `eas.json` (`development` / `preview` APK / `production` AAB profiles) and consistent explicit close/minimize buttons on all drawers:
  - 4-slide minimalist 3D feature intro (`Next` / `Skip`) + 7-step validated onboarding carousel (interactive side-by-side front/back male/female **`react-native-body-highlighter`** Focus Areas + Health & Joint Limitations) + **Generate Plan vs. Make My Own Plan** choice (opt-in starter program)
  - **`Today`** live dashboard with avatar, first name only, **`+ Quick Log`** sheet (Water, Meal, Body Metrics, plus opt-in Step Count & Heart Rate), Consistency heatmap (interactive tooltips), real streak counter, active Program/Routine card, live Fuel & Macros bars, and optional Steps / Heart Rate cards
  - **`Workouts`** history tab with search, session detail breakdown, **edit & delete past workouts**, native date/time pickers, and **Live Workout** logger (previous-session `Last:` hints, real-time weight/e1RM/pin **PR detection & celebration**, wired `WorkoutSettings` runtime preferences: keep-awake, auto-rest, default rest, optional RPE column, smart superset scroll, inline timer, live PR haptics, in-place Pause/Resume with auto-resume on set check, rest guard on uncompleted sets, circular SVG between-exercise rest timer with slide animations, fixed bottom action bar, and crash-safe recovery + ongoing notifications)
  - **`Programs`** periodized rule-based generator + custom program builder with single-active takeover on `Today`, search bar, `+` drawer, and `?` Program Help
  - **`Routines`** manager (Active toggle, 6 base templates picker, Universal/Custom Rest Timers, Supersets, Rep Ranges, `Select Set Type` & `⋮` sheets, Gym Guide)
  - **`More` (`⋯`)** sheet: **`Exercises`** (897 offline + custom, disk-cached Start/Peak photos with loading/error/retry, pin-loaded, 9 tracking types), **`Utilities`** (minimalist 4-card hub: **Drink Water**, **Step Count** ON/OFF, **Heart Rate** ON/OFF, **Custom Reminders** + live permission strip), **`Calculators`** (7 body metric calculators + `?` guides), **`Fuel & Macros`** (DB `v8` food library, recent foods, custom food edit/delete, meal & serving editing, Copy Prev day, hydration sync, 7/14D trends), **`Analysis`** (trends + PDF export), **`Profile & Settings`** (original bento hub + searchable FAQ), and **`Backup & Restore`** (`v9` JSON export/import & full Reset including theme/settings/vitals)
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
- [x] Universal SQLite ↔ Postgres schema & append-only migrations (`v1`–`v9`) in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [x] Mobile: Interactive **Focus Areas** front/back `react-native-body-highlighter` (male/female live highlighting) & **Generate vs. Make My Own Plan** post-onboarding choice
- [x] Mobile: Offline **897-exercise** `Exercises` tab (search, centered muscle/pin filters, disk-cached Start/Peak images with spinner/error/retry, Add/Edit/Delete custom exercises, pin-loaded config, all 9 tracking types)
- [x] Mobile: **Routines & Splits Manager** (Active toggle, 6 base templates picker, Universal/Custom Rest Timers, Supersets, Rep Ranges, `Select Set Type` & `⋮` sheets, Gym Guide)
- [x] Mobile: **Dual-Mode Workout Logger & Live Workout** — live focused workout (previous-session `Last:` hints, real-time PR detection, wired `WorkoutSettings` incl. `expo-keep-awake` & optional RPE, in-place Pause/Resume + auto-resume on set check, rest guard on uncompleted sets, circular SVG between-exercise rest timer with slide transitions, explicit minimize chevron, crash-safe recovery & ongoing notifications) or **Log/Edit Past Workout** (native date/time pickers, auto-calculated duration)
- [x] Mobile: **Body Metrics Calculators** (`BMI & Gauge`, `Body Fat %`, `BMR & Burn`, `Ideal Weight`, `Lean Mass & FFMI`, `1-Rep Max`, `Target Heart Rate`) with offline SVG charts, `?` formula guides & interpretations
- [x] Mobile: **Analysis (Statistical Engine)** — Composition trends, Training Volume bars, Muscle Distribution, e1RM Strength Curves, Body Metrics logging synced to profile (`DB v6`), and **Branded HTML/PDF Report Export**
- [x] Mobile: **Periodized Programs Engine (`DB v7`)** — Automated expert rule-based multi-phase program generator (goal, experience, equipment, gender, focus areas & joint-safety filters across 897 offline exercises + fallback custom creation), **Custom Program builder** chaining existing `Routines`, animated post-onboarding generator, **Auto-Progression** overload suggestions (`+2.5 kg` / `+5 lb` / `+1 pin`), and single-active program takeover on **`Today`**
- [x] Mobile: **Segregated `Utilities` Hub & Daily Vitals (`DB v5` & `v9`)** — Minimalist 4-card hub (**Drink Water**, opt-in **Step Count**, opt-in **Heart Rate**, **Custom Reminders**), `SCHEDULE_EXACT_ALARM` + `RECEIVE_BOOT_COMPLETED` + live permission strip, synced with **`Today`** cards and **`+ Quick Log`** sheet
- [x] Mobile: **Fuel & Macros Nutrition Logger (`DB v8`)** — 30 seeded staples + custom food CRUD, recent foods, quick presets, inline serving edits, Copy Prev day, hydration sync, 7/14D calorie trends, and live `Today` dashboard bars
- [x] Mobile: Edit Profile, Avatar Upload from storage (with `Open Settings` fallbacks), **JSON Export / Import Backup (`v9`)**, full Reset (incl. theme, settings & notifications), global `ErrorBoundary` recovery, `eas.json` APK build profiles & raster brand icons
- [ ] Post-`v0`: Optional auth + cloud sync engine + Vercel web progress dashboard, AI coaching agent, RPG ranks & quests, Health Connect / wearables, barcode scanner & recipes
