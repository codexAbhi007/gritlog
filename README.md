# gritlog

> **All-in-one, local-first fitness operating system.** Gym tracking, nutrition, macros, and progress — engineered to feel razor-sharp, offline-first, and effortlessly fast on Android, with an optional companion web platform on Next.js.

## Status
**v0.9.0 — Local-First Mobile App (`DB v11`): Habit Tracker, Programs, Live Workouts, Fuel & Macros, Vitals, Health Connect & APK Ready**
- Universal SQLite ↔ PostgreSQL schema & append-only migrations (`v1`–`v11`) documented in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- Official **gritlog** chamfered octagonal scratched-`G` vector & raster launcher icons (`icon.png`, adaptive foreground/background/monochrome, splash, favicon), fade-in opening splash, **Spotlight Walkthrough Tour** (8 animated steps, auto-plays once & replayable from Settings → About), 20 live accent swatches + `System`/`Light`/`Dark` theme, `Inter` typography (with Android font-padding centering), themed dark **`GritDateTimePickerModal`** (aligned 7-column calendar + 12h clock picker across all screens), and global `ErrorBoundary` safe recovery with backup export
- Android-first Expo SDK 58 app in [`apps/mobile`](./apps/mobile) with `eas.json` (`development` / `preview` APK / `production` AAB profiles) and consistent explicit close/minimize buttons on all drawers:
  - 4-slide minimalist 3D feature intro (`Next` / `Skip`) + 7-step validated onboarding carousel (interactive side-by-side front/back male/female **`react-native-body-highlighter`** Focus Areas + Health & Joint Limitations) + **Generate Plan vs. Make My Own Plan** choice (opt-in starter program)
  - **`Today`** live dashboard with avatar, first name only, **`+ Quick Log`** sheet (Water, Meal, Body Metrics with `Average | Sub + Visc` toggle, plus opt-in Step Count & Heart Rate), **Activity Grid** heatmap (GitHub-style month & weekday labels, interactive accent-titled tooltips opening the shared `WorkoutDetailModal` with 1-letter set badges), **`WORKOUTS` / `WEIGHT` / `HR` (or `BMI`)** accent-titled metric row, **single concentric horseshoe arc dial** for Water & Steps with custom editable step amount + **`ml`/`oz` unit**, consistent Routine/Program training card, and live Fuel & Macros bars
  - **`Workouts`** history tab with search, session detail breakdown, **edit & delete past workouts**, themed dark date/time pickers, and **Live Workout** logger (previous-session `Last:` hints, real-time weight/e1RM/pin **PR detection & celebration**, wired `WorkoutSettings` runtime preferences: keep-awake, auto-rest, default rest, optional RPE column, smart superset scroll, inline timer, live PR haptics, in-place Pause/Resume with auto-resume on set check, rest guard on uncompleted sets, circular SVG between-exercise rest timer with slide animations, fixed bottom action bar, and crash-safe recovery + ongoing notifications)
  - **`Programs`** periodized rule-based generator + custom program builder with single-active takeover on `Today`, search bar, `+` drawer, **`Import Program`**, card **`Export PDF / JSON`** sheet, and `?` Program Help
  - **`Routines`** manager (Active toggle, 6 base templates picker, Rest Timers, Supersets, Rep Ranges, `Select Set Type` & `⋮` sheets, **`Import Routine`**, **`Export PDF / JSON`**, Gym Guide)
  - **`More` (`⋯`)** sheet: **`Exercises`** (897 offline + custom, disk-cached Start/Peak photos with loading/error/retry, pin-loaded, 9 tracking types), **`Utilities`** (minimalist 6-card hub: **Drink Water**, **Habit Tracker** `DB v11` with `All | Daily | Weekly | Quotas` filters, single-sheet composer for `Check-in` (`Build Routine / Avoid Habit`) & `Quota` habits, 3-stat strip + 14-week grid & scheduled alarm alerts, **Step Count** ON/OFF, **Heart Rate** ON/OFF, **Custom Reminders**, and **Health Connect** with 18 on-device fitness/body-comp/vitals/recovery/nutrition metrics & Latest Snapshot), **`Calculators`** (7 body metric calculators + `?` guides), **`Fuel & Macros`** (DB `v8` food library, recent foods, custom food edit/delete, meal & serving editing, Copy Prev day, 7/14D trends), **`Analysis`** (trends + interactive **`Muscle Heatmap`** + branded PDF export), **`Profile & Settings`** (original bento hub, `ml`/`oz` water unit, searchable FAQ & Replay App Tour), and **`Backup & Restore`** (`v11` JSON export/import incl. habits, theme, `trackingSettings`, and `workoutSettings` & full Reset)
- Next.js 16 full SaaS web app in [`apps/web`](./apps/web): modern minimalist landing/showcase/APK-download page (`/`), Google OAuth callback (`/auth/callback`), and full **Cloud Dashboard** (`/app`: Today, Workouts — manual log only / no live timer, Programs, Routines, 897 Exercises, Fuel & Macros, Habits, Analysis + Calculators, Alerts & Vitals synced to Android phone notifications with zero desktop popups, and Settings with 20 swatches + Backup/Restore + Demo Workspace fallback)
- Optional **Cloud Sync** (`Supabase` PostgreSQL `v11` + Google OAuth + RLS) in [`supabase/`](./supabase/README.md) & Mobile **Settings → Cloud Sync**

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
- [x] Universal SQLite ↔ Postgres schema & append-only migrations (`v1`–`v11`) in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [x] Mobile: Interactive **Focus Areas** front/back `react-native-body-highlighter` (male/female live highlighting) & **Generate vs. Make My Own Plan** post-onboarding choice
- [x] Mobile: Offline **897-exercise** `Exercises` tab (search, centered muscle/pin filters, disk-cached Start/Peak images with spinner/error/retry, Add/Edit/Delete custom exercises, pin-loaded config, all 9 tracking types)
- [x] Mobile: **Routines & Splits Manager** (Active toggle, 6 base templates picker, Rest Timers, Supersets, Rep Ranges, `Select Set Type` & `⋮` sheets, **PDF/JSON Export & Import**, Gym Guide)
- [x] Mobile: **Dual-Mode Workout Logger & Live Workout** — live focused workout (previous-session `Last:` hints, real-time PR detection, wired `WorkoutSettings` incl. `expo-keep-awake` & optional RPE, in-place Pause/Resume + auto-resume on set check, rest guard on uncompleted sets, circular SVG between-exercise rest timer with slide transitions, explicit minimize chevron, crash-safe recovery & ongoing notifications) or **Log/Edit Past Workout** (themed dark date/time pickers, auto-calculated duration)
- [x] Mobile: **Body Metrics Calculators** (`BMI & Gauge`, `Body Fat %`, `BMR & Burn`, `Ideal Weight`, `Lean Mass & FFMI`, `1-Rep Max`, `Target Heart Rate`) with offline SVG charts, `?` formula guides & interpretations
- [x] Mobile: **Analysis (Statistical Engine)** — Composition trends, Training Volume bars, interactive **`Muscle Heatmap`** (`react-native-body-highlighter`), e1RM Strength Curves, Body Metrics logging (`Average | Subcutaneous + Visceral`, `DB v10`) synced to profile, and **Branded PDF Report Export**
- [x] Mobile: **Periodized Programs Engine (`DB v7`)** — Automated expert rule-based multi-phase program generator (goal, experience, equipment, gender, focus areas & joint-safety filters across 897 offline exercises + fallback custom creation), **Custom Program builder** chaining existing `Routines`, animated post-onboarding generator, **Auto-Progression** overload suggestions (`+2.5 kg` / `+5 lb` / `+1 pin`), **PDF/JSON Export & Import**, and single-active program takeover on **`Today`**
- [x] Mobile: **Segregated `Utilities` Hub, Habit Tracker, Daily Vitals & Health Connect (`DB v5`, `v9` & `v11`)** — Minimalist 6-card hub (**Drink Water** with `ml`/`oz` unit, **Habit Tracker** with `All | Daily | Weekly | Quotas`, single-sheet `Check-in`/`Quota` composer, `STREAK / BEST / 30D` stats, 14-week grid & alarm alerts, opt-in **Step Count**, opt-in **Heart Rate**, **Custom Reminders**, and **Health Connect** syncing **18** on-device fitness/body-comp/vitals/recovery/nutrition metrics + Latest Snapshot), synced with **`Today`** arc dial, active **Habits** card & **`+ Quick Log`** sheet
- [x] Mobile: **Fuel & Macros Nutrition Logger (`DB v8`)** — 30 seeded staples + custom food CRUD, recent foods, quick presets, inline serving edits, Copy Prev day, 7/14D calorie trends, and live `Today` dashboard bars
- [x] Mobile: **Spotlight Walkthrough Tour**, Edit Profile, Avatar Upload from storage (with `Open Settings` fallbacks), themed dark **`GritDateTimePickerModal`**, **JSON Export / Import Backup (`v11`, incl. habits & settings)**, full Reset (incl. habits, theme, settings, tour & notifications), global `ErrorBoundary` recovery, `eas.json` APK build profiles & raster brand icons
- [x] Mobile + Web: **Optional Cloud Sync & Full SaaS Companion (`Supabase` Postgres `v11` + Google OAuth + RLS)** — Mobile **Settings → Cloud Sync** (Google link, bidirectional 18-table sync, pulls web reminder/habit alert toggles straight to Android OS), minimalist landing page (`/`, showcase, APK download), and full web workspace (`/app`: all modules synced, no desktop live workout launch, no desktop notification spam, Demo Workspace mode before env setup)
- [ ] Post-`v0`: AI coaching agent, RPG ranks & quests, Google Health API v4, barcode scanner & recipes
