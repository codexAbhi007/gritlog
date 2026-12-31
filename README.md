# gritlog

> **All-in-one, local-first fitness operating system.** Gym tracking, nutrition, macros, habits, vitals, and progress — offline-first on Android, with a minimalist synced web companion on Next.js.

**Live Web App:** https://gritlog.vercel.app · **Latest Android APK:** [GitHub Releases](https://github.com/codexAbhi007/gritlog/releases/latest) · **Release Guide:** [`docs/RELEASE_V0.md`](./docs/RELEASE_V0.md)

## Status
**v0.9.0 — Initial `v0` Public Release (`DB v11`)**
- Universal SQLite ↔ PostgreSQL schema & append-only migrations (`v1`–`v11`) documented in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- Official **gritlog** chamfered octagonal `G` logo mark across Android launcher/adaptive/monochrome icons, web SVG/ICO/Apple touch icons, and fade-in/fade-out opening splash on both platforms
- **Android-first Expo SDK 58 app** ([`apps/mobile`](./apps/mobile)) with `eas.json` (`development` / `preview` APK / `production` AAB profiles), 20 live accent themes + `System`/`Light`/`Dark`, 8-step Spotlight Walkthrough Tour, themed dark **`GritDateTimePickerModal`**, explicit close/minimize buttons on all drawers, and global `ErrorBoundary` recovery:
  - **Onboarding:** 4-slide feature intro + 7-step validated setup (side-by-side male/female `react-native-body-highlighter` Focus Areas + joint limitations), **Generate Plan vs. Make My Own Plan** choice, and **Google sign-in restore** on Welcome for returning web users
  - **`Today`:** Avatar + first name, `+ Quick Log` sheet, GitHub-style **Activity Grid** (month/weekday labels, clickable workout tooltips & 1-letter set badges), `WORKOUTS / WEIGHT / HR (or BMI)` strip, single concentric horseshoe **Water / Steps** arc dial (`ml`/`oz` + editable increment), active Program/Routine card, Fuel bars, and active Habits card
  - **`Workouts`:** History search, session breakdown, edit/delete past workouts, and **Live Workout** logger (`Last:` hints, live PR detection, `expo-keep-awake`, optional RPE, smart superset scroll, Pause/Resume + auto-resume on set check, rest guard, circular SVG rest timer, crash-safe recovery & ongoing notifications)
  - **`Programs` & `Routines`:** Periodized multi-phase generator + custom chains, 6 base templates, rest timers, supersets, rep ranges, auto-progression hints, and **PDF / JSON export & import**
  - **`More` (`⋯`):** **`Exercises`** (897 offline + custom, disk-cached Start/Peak photos, pin-loaded, 9 tracking types), **`Utilities`** (minimalist 6-card hub: **Drink Water**, **Habit Tracker** `DB v11`, opt-in **Step Count**, opt-in **Heart Rate**, **Custom Reminders**, **Health Connect** with 18 metrics), **`Calculators`** (7 formulas), **`Fuel & Macros`** (`DB v8`, 30 staples, custom CRUD, Copy Prev, 7/14D trends), **`Analysis`** (`DB v6/v10`, trends, **`Muscle Heatmap`**, branded PDF export), **`Settings`** (bento hub, **Cloud Sync** via Google OAuth, `ml`/`oz` unit, FAQ, Replay Tour), and **`Backup & Restore`** (`v11` JSON)
- **Next.js 16 Companion Web App** ([`apps/web`](./apps/web)):
  - Redesigned minimalist landing page (`/`) with product-first desktop mockup, React Bits-inspired motion primitives (`SpotlightCard`, `BlurText`, `CountUp`, `ShinyText`), interactive preview switcher, and APK download links
  - Full desktop SaaS dashboard (`/app`): quiet grouped sidebar, `56px` status header with live sync error/retry pill, full-width `TodayView` (inline 7-day strip, 4-card KPI row, active Program/Routine resolver matching mobile 1:1, Activity Grid, dial, macros, habits), plus all 10 sections synced live (no desktop live workout launch, no desktop notification spam — reminder/habit toggles update Android OS notifications on sync)
- **Optional Cloud Sync** ([`supabase/`](./supabase/README.md)): Supabase PostgreSQL `v11` (19 tables, RLS enabled, PKCE Google OAuth, FK-safe `ON CONFLICT DO UPDATE` sync, web-first merge & debounced push)

---

## Repository Structure

```text
gritlog/
├── apps/
│   ├── mobile/          # React Native + Expo SDK 58 (Android-first, SQLite v11)
│   └── web/             # Next.js 16 App Router (Tailwind CSS 4, gritlog.vercel.app)
├── supabase/            # Postgres v11 schema migration (RLS) & setup README
├── docs/
│   ├── ARCHITECTURE.md  # System design, local-first layers, universal data principles
│   ├── DATABASE_SCHEMA.md # SQLite ↔ Postgres v11 schema & migrations
│   ├── DESIGN_SYSTEM.md # Chalk & Iron color tokens, typography, motion physics
│   ├── USER_FLOWS.md    # Welcome, onboarding, daily loops & sync flows
│   ├── INFRASTRUCTURE.md# Git workflow, EAS Android, Vercel web, Supabase & CI/CD
│   ├── RELEASE_V0.md    # Complete v0.9.0 release checklist & GitHub Release body
│   └── ADR/             # Architecture Decision Records
├── .github/workflows/   # Automated CI checks
├── CHANGELOG.md         # Version history (v0.9.0)
├── CONTRIBUTING.md      # Branching & conventional commits guide
└── package.json         # Root workspace scripts (v0.9.0)
```

---

## Quick Start

### 1. Preview the Mobile App (`apps/mobile` — Android Studio / Expo)
```bash
pnpm --dir apps/mobile start
# With an Android Studio Emulator running, press `a` in the Expo CLI
```

### 2. Preview the Website (`apps/web` — Next.js)
```bash
pnpm --dir apps/web dev
# Open http://localhost:3000 in your browser
```

### 3. Typecheck & Build
```bash
pnpm run typecheck
pnpm run build:web
```

---

## Documentation Index
- [Release Guide & GitHub Release Body (`v0.9.0`)](./docs/RELEASE_V0.md)
- [Changelog](./CHANGELOG.md)
- [System Design & Architecture](./docs/ARCHITECTURE.md)
- [Universal Database Schema (`v1`–`v11`)](./docs/DATABASE_SCHEMA.md)
- [User Flows & Onboarding Carousel](./docs/USER_FLOWS.md)
- [Design System & Motion Spec](./docs/DESIGN_SYSTEM.md)
- [Infrastructure & Deployment](./docs/INFRASTRUCTURE.md)
- [Cloud Sync Setup (Supabase + Google OAuth)](./supabase/README.md)
- [Architecture Decision Records](./docs/ADR/)
- [Contributing & Git Conventions](./CONTRIBUTING.md)

---

## Roadmap
- [x] Foundation docs, design system, ADRs, Git setup, separate Expo & Next.js scaffolds
- [x] Mobile: Branded logo/loaders + minimalist 3D feature intro + 7-step validated onboarding carousel (with Focus Areas & Google restore)
- [x] Universal SQLite ↔ Postgres schema & append-only migrations (`v1`–`v11`) in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [x] Mobile: Interactive **Focus Areas** front/back `react-native-body-highlighter` (male/female live highlighting) & **Generate vs. Make My Own Plan** choice
- [x] Mobile: Offline **897-exercise** `Exercises` tab (search, muscle/pin filters, disk-cached Start/Peak images, custom CRUD, 9 tracking types)
- [x] Mobile: **Routines & Splits Manager** (Active toggle, 6 templates, Rest Timers, Supersets, Rep Ranges, **PDF/JSON Export & Import**)
- [x] Mobile: **Dual-Mode Workout Logger & Live Workout** (PR detection, `WorkoutSettings`, Pause/Resume, rest guard, crash-safe recovery, notifications)
- [x] Mobile: **Body Metrics Calculators** (7 formulas with offline SVG charts & `?` guides)
- [x] Mobile: **Analysis Engine** (Composition trends, Volume bars, **`Muscle Heatmap`**, e1RM curves, `Average | Sub+Visc` fat, branded PDF report)
- [x] Mobile: **Periodized Programs Engine (`DB v7`)** (rule-based multi-phase generator, custom chains, auto-progression, PDF/JSON export & import)
- [x] Mobile: **Utilities Hub, Habit Tracker, Daily Vitals & Health Connect (`DB v5`, `v9`, `v11`)** (6-card hub, 18 Health Connect metrics, alarm alerts)
- [x] Mobile: **Fuel & Macros Nutrition Logger (`DB v8`)** (30 staples, custom CRUD, Copy Prev, 7/14D trends)
- [x] Mobile: **Spotlight Walkthrough Tour**, Profile & Avatar, dark **`GritDateTimePickerModal`**, JSON Backup/Restore (`v11`), `ErrorBoundary`, `eas.json` APK build
- [x] Mobile + Web: **Cloud Sync & Minimalist SaaS Companion (`Supabase` Postgres `v11` + Google OAuth + RLS)** — full desktop layout, React Bits motion, matching official logo/favicon/splash loader, Expo Go loopback OAuth fix, strict bidirectional sync
- [x] `v0.9.0` Release finalization (`CHANGELOG.md`, `docs/RELEASE_V0.md`, consistent versions across workspace, `v0.9.0` tag)
- [ ] Post-`v0`: Google Play AAB, AI coaching agent, RPG ranks & quests, Google Health API v4, barcode scanner & recipes
