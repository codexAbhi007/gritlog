# gritlog

> **All-in-one, local-first fitness operating system.** Gym tracking, nutrition, macros, and progress — engineered to feel razor-sharp, offline-first, and effortlessly fast on Android, with an optional companion web platform on Next.js.

## Status
**v0.2.0 — Local-First Mobile Foundation + Offline 897-Exercise DB**
- Complete system design, UX flows, design system, ADRs, and universal SQLite ↔ Postgres schema docs in [`docs/`](./docs/)
- Official **gritlog** geometric brand mark & custom 3D intro/anatomy assets
- Android-first Expo SDK 58 app in [`apps/mobile`](./apps/mobile):
  - Branded boot loader + 4-slide minimalist 3D feature intro carousel (`Next` / `Skip`)
  - 6-step validated onboarding carousel (Identity → Body & Units → Activity → Goals → Focus Areas with studio 3D anatomy renders → Target & Milestones)
  - Universal `expo-sqlite` DB (`v2` migrations) seeded offline with **897 exercises**, pin-loaded machine support, all 9 tracking types, Start/Peak photos, search/filter library, and custom Add/Edit CRUD inside the **`Exercises`** tab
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
- [x] Universal SQLite ↔ Postgres schema & append-only migrations (`v1`, `v2`) in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [x] Mobile: Offline **897-exercise** `Exercises` tab (search, muscle/pin filters, Start/Peak images, Add/Edit/Delete custom exercises, pin-loaded config, all 9 tracking types)
- [ ] Mobile: Dedicated Workout Logger (templates, active session, rest timer, PR engine, Weight/Pin set logging)
- [ ] Mobile: Nutrition & hydration logger (meals, macros, quick-add)
- [ ] Mobile: RPG & Rank engine (`IRON → BRONZE → SILVER → GOLD → OBSIDIAN → TITAN`)
- [ ] Mobile: JSON export/import backup
- [ ] Optional auth + cloud sync engine + Vercel web progress dashboard
