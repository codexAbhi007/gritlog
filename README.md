# gritlog

> **All-in-one, local-first fitness operating system.** Gym tracking, nutrition, macros, and progress — engineered to feel razor-sharp, offline-first, and effortlessly fast on Android, with an optional companion web platform on Next.js.

## Status
**v0.3.0 — Local-First Mobile App: Routines, Active Workouts & 897-Exercise DB**
- Universal SQLite ↔ PostgreSQL schema & append-only migrations (`v1`–`v3`) documented in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- Official **gritlog** geometric brand mark, persistent top header + settings modal, and custom 3D intro/anatomy assets
- Android-first Expo SDK 58 app in [`apps/mobile`](./apps/mobile):
  - Branded boot loader + 4-slide minimalist 3D feature intro (`Next` / `Skip`) + 6-step validated onboarding carousel (with studio 3D Focus Areas)
  - **`Today`** live dashboard pulling today's scheduled session from the active routine, weekly/all-time stats, fuel macros & hydration
  - **`Routines`** manager with Active toggle switch, compact 7-day strip, base templates (**6 Day PPL**, **Upper Lower Split**), day/set builder supporting all 897 + custom exercises, and weekly assignment
  - **`Workouts`** history tab with search, session detail breakdown, and live **Active Workout Logger** (elapsed timer, planned sets pre-filled, **Weight / Pin #** toggle, tactile set check-offs, atomic SQLite saves)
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
- [x] Universal SQLite ↔ Postgres schema & append-only migrations (`v1`, `v2`, `v3`) in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [x] Mobile: Offline **897-exercise** `Exercises` tab (search, muscle/pin filters, Start/Peak images, Add/Edit/Delete custom exercises, pin-loaded config, all 9 tracking types)
- [x] Mobile: **Routines & Splits Manager** (Active toggle, base PPL / Upper-Lower templates, day/exercise/set builder, weekly schedule)
- [x] Mobile: **Active Workout Logger & Workouts History** (live timer, pre-filled sets, Weight/Pin # switch, SQLite session history, live `Today` dashboard card)
- [ ] Mobile: Nutrition & hydration logger (meals, macros, quick-add)
- [ ] Mobile: RPG & Rank engine (`IRON → BRONZE → SILVER → GOLD → OBSIDIAN → TITAN`)
- [ ] Mobile: JSON export/import backup
- [ ] Optional auth + cloud sync engine + Vercel web progress dashboard
