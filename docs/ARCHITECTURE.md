# Gritlog — System Design & Architecture

> **Status:** Active Development (v0.9.0 / DB v11)
> **Scope:** Android-first local-first mobile app (React Native + Expo SDK 58) & companion web platform (Next.js 16 App Router, future Vercel deployment)
> **Database Schema:** Universal SQLite ↔ PostgreSQL schema & migrations (`v1`–`v11`) for exercises, routines, programs, workout sessions, nutrition, vitals, body metrics, and habits are documented in [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md).

---

## 1. Product Vision & Engineering Principles

Gritlog is built as a **local-first, zero-friction, all-in-one fitness operating system** combining strength/gym tracking, nutrition logging, body metrics, and recovery/habit progress.

### Core Engineering Tenets
1. **Local-First by Default (Zero Network Dependency):** Every read and write happens against on-device storage first. Logging a set in a basement gym with zero signal must feel instantaneous (< 16 ms frame budget, < 50 ms write latency).
2. **Optional Identity & Cloud Sync:** Account creation is **never** a gate. Users own their data on-device indefinitely. Authentication and cloud sync are opt-in add-ons for backup, multi-device access, and public/private web progress dashboards.
3. **Strict Separation of Concerns:**
   - **Presentation Layer** (React Native / Next.js UI & animations) never touches storage engines or HTTP directly.
   - **Application / Use-Case Layer** orchestrates workflows (e.g., `CompleteOnboarding`, `LogSet`, `ComputeDailyTotals`).
   - **Domain Layer** holds pure TypeScript business logic (unit conversions, 1RM formulas, TDEE/macro calculations, streak logic, validation rules) — portable between mobile and web.
   - **Persistence / Repository Layer** exposes interfaces (`ProfileRepository`, `WorkoutRepository`, etc.) backed today by local device adapters and later paired with sync + remote cloud adapters.
4. **Universal, Sync-Ready Data Principles (Schema-Agnostic):** Any future local or cloud datastore must follow the same universal modeling invariants (Section 6) so migration from local-only to cloud-synced requires zero rewrite of business logic.
5. **Startup-Grade Modularity:** Mobile (`apps/mobile`) and Web (`apps/web`) live in one Git repository for unified documentation, design tokens, and version control, while staying **independently installed and built** to prevent React / Metro / Next.js dependency conflicts.

---

## 2. High-Level System Architecture

### Phase 1 (Now): Local-First Android App + Web Preview
```mermaid
flowchart TD
    subgraph Android["Android App (apps/mobile - Expo / React Native)"]
        UI["UI & Motion Layer (Expo Router + Reanimated)"]
        State["Client State (In-memory stores / hooks)"]
        Domain["Domain Logic (Pure TS calculators & validators)"]
        Repo["Repository Interfaces (Ports)"]
        LocalStore["Local Storage Adapter (Future: SQLite + MMKV)"]
        Secure["Device Secure Store (Future: tokens/keys)"]

        UI --> State
        State --> Domain
        State --> Repo
        Repo --> LocalStore
        Repo -.-> Secure
    end

    subgraph Web["Web App (apps/web - Next.js Latest)"]
        WebUI["Marketing / Landing & Future Dashboard"]
        WebState["Client View Layer"]
        WebUI --> WebState
    end
```

### Phase 2 (Later): Optional Auth + Cloud Sync + Vercel Progress Web App
```mermaid
flowchart LR
    subgraph Mobile["Android App (Source of Truth Offline)"]
        MUI["React Native UI"]
        MLocal["Local Encrypted DB + Outbox Queue"]
        MSync["Sync Engine (Delta Push/Pull + Conflict Resolver)"]
        MUI --> MLocal
        MLocal <--> MSync
    end

    subgraph Edge["Cloud Platform (Future)"]
        API["Versioned API / BFF (HTTPS + Auth)"]
        Auth["Optional Auth (Passkey / OAuth / Email OTP)"]
        CloudDB["Cloud Relational DB (e.g., Managed Postgres)"]
        ObjStore["Object Storage (Progress Photos - Signed URLs)"]
        API --> Auth
        API --> CloudDB
        API --> ObjStore
    end

    subgraph Web["Website (Vercel - Next.js App Router)"]
        Landing["Public Product Site"]
        Dash["Authenticated Progress Dashboard"]
        Share["Opt-in Shareable Progress Links"]
    end

    MSync <-->|"Idempotent Batched Deltas (Gzip + Cursor)"| API
    Web <-->|"SSR / RSC + Authenticated API"| API
```

---

## 3. Repository & Boundary Strategy

```text
gritlog/
├── apps/
│   ├── mobile/          # React Native (Expo, Android-first, TypeScript)
│   └── web/             # Next.js (App Router, latest, TypeScript, Tailwind)
├── docs/                # System architecture, design system, flows, infra, ADRs
├── .github/workflows/   # CI checks (typecheck, lint, build sanity)
├── .editorconfig
├── .prettierrc.json
├── .gitignore
├── CONTRIBUTING.md
└── README.md
```

### Why Independent App Toolchains?
- React Native / Expo pins a specific React version tied to its native bridge and Hermes runtime.
- Next.js latest tracks the newest stable React and RSC APIs.
- Keeping `apps/mobile` and `apps/web` as isolated dependency trees inside one repo eliminates hoisting mismatches, Metro resolution failures, and unexpected lockfile churn.
- When shared pure TypeScript domain logic (`packages/domain`) or design tokens (`packages/tokens`) grow substantial, they can be introduced as zero-dependency workspace packages or built artifacts. See [ADR-0001](./ADR/0001-monorepo-structure.md).

---

## 4. Mobile App Internal Architecture (`apps/mobile`)

Recommended feature-first modular layout as development scales:

```text
apps/mobile/
├── app/                     # Expo Router file-based routes (thin screens only)
│   ├── _layout.tsx          # Root theme, safe area, gesture handler, fonts
│   └── index.tsx            # Entry screen (Current preview: "Hello Gritlog")
├── src/                     # Feature modules & layers (added per milestone)
│   ├── features/
│   │   ├── onboarding/      # Welcome + Step carousel + goal calculators
│   │   ├── workouts/        # Templates, active session, rest timer, PR engine
│   │   ├── nutrition/       # Food log, quick-add, custom meals, macros
│   │   ├── progress/        # Body metrics, volume trends, consistency heatmap
│   │   └── settings/        # Units, theme, export/import, future cloud sync
│   ├── components/          # Reusable UI primitives (buttons, cards, meters)
│   ├── domain/              # Pure TS business logic (no React/Expo imports)
│   ├── storage/             # Repository interfaces + local adapters (no DDL yet)
│   ├── theme/               # Color tokens, typography, motion spring presets
│   └── utils/               # Date/timezone helpers, formatters, validators
├── assets/                  # Icons, splash, fonts
├── app.json                 # Expo configuration (Android package, theme, splash)
├── package.json
└── tsconfig.json
```

### Storage Strategy (Conceptual — No Schema Yet)
- **Fast Key-Value Tier** (future: `react-native-mmkv` or AsyncStorage): Lightweight synchronous flags such as `hasCompletedOnboarding`, active theme, unit system (`metric` / `imperial`), last active tab, draft form state.
- **Structured Relational Tier** (future: `expo-sqlite` with WAL mode): Transactional local persistence for workouts, exercises, sets, meals, food entries, body measurements, and the offline sync outbox.
- **Sensitive Credential Tier** (future: `expo-secure-store`): Only populated once optional login is added (refresh tokens, device-bound sync keys).
- **Backup & Portability Guarantee:** Even *before* cloud sync exists, users will be able to export/import a single versioned JSON snapshot so no one is ever locked in.

---

## 5. Web App Internal Architecture (`apps/web`)

```text
apps/web/
├── src/
│   ├── app/                 # Next.js App Router (RSC-first)
│   │   ├── layout.tsx       # Root metadata, fonts, theme setup
│   │   ├── globals.css      # Design tokens & utility layers
│   │   └── page.tsx         # Initial landing / preview page
│   ├── components/          # Presentational & interactive client islands
│   └── lib/                 # Config, formatters, future API client
├── public/                  # Static imagery / brand marks
├── next.config.ts
├── package.json
└── tsconfig.json
```

### Web Responsibilities by Phase
- **Phase 1 (Now):** Brand home preview, design system showcase, responsive marketing/waitlist shell.
- **Phase 2 (Later):** Authenticated web dashboard mirroring synced mobile progress (weekly volume, body trend charts, nutrition adherence, workout history).
- **Phase 3 (Later):** Public read-only athlete profile / progress cards (explicitly opt-in per section; private by default).

---

## 6. Universal Data Model Principles (Schema Blueprint — No DDL Yet)

When we formally design the database schema in a dedicated milestone, **every entity** across both local device storage and future cloud Postgres will obey these universal rules:

| Principle | Rule | Why It Matters |
| :--- | :--- | :--- |
| **Client-Generated Globally Unique IDs** | Use **UUIDv7** (time-sortable) or **ULID** generated on-device. | Allows offline creation with zero server coordination and prevents PK collisions during sync. |
| **Canonical Base Units (SI)** | Store physical values in a single canonical unit (mass in `grams` or `kg` scaled integer, energy in `kcal`, volume in `ml`, length in `mm` or `cm`). Convert only at the UI boundary. | Prevents rounding drift when a user toggles between `kg/cm` and `lb/ft`. |
| **Dual Time Representation** | Store event timestamps in **UTC ISO-8601** (or epoch ms) **plus** the user's **local calendar date** (`YYYY-MM-DD`) and **IANA timezone** where relevant. | Keeps gym sessions & "today's calories" accurate across travel and daylight savings. |
| **Soft Deletes (Tombstones)** | Records are marked with `deleted_at` instead of hard-deleted while sync is enabled. | Ensures offline deletions propagate cleanly to other devices instead of resurrecting. |
| **Audit & Revision Metadata** | Track `created_at`, `updated_at`, `version` (monotonic counter), `device_id`, and `schema_version` on mutable records. | Enables optimistic concurrency, debugging, migrations, and deterministic merge logic. |
| **Append-Only Event / Outbox Thinking** | Treat logged facts (completed sets, meal entries, weigh-ins) as immutable events or versioned snapshots; queue mutations in a local outbox conceptually. | Makes sync retries idempotent and keeps analytics reproducible. |
| **Reference vs. Instance Separation** | Separate *catalog definitions* (e.g., exercise definitions, food catalog items) from *user-logged snapshots* (snapshot the name/macros at log time). | Editing a custom food or exercise template later won't silently rewrite last month's log history. |
| **Data Ownership & Portability** | Every user-owned entity is logically scoped to a local workspace ID initially, which maps cleanly to a cloud account ID upon optional sign-in. | Merging local guest data into a newly created account becomes a clean ownership binding, not a destructive import. |
| **Forward-Compatible JSON Metadata** | Reserve optional extensible metadata/attributes slots only for sparse feature-specific fields, never as a dump for core queryable metrics. | Balances rapid product iteration with strong indexing and query performance. |

### Conceptual Domain Boundaries (Entity Groups Only — No Tables/Columns)
1. **Identity & Preferences:** Local profile, biological/display attributes, unit preferences, theme, onboarding status, future cloud link state.
2. **Goals & Targets:** Primary training goal, target weight/timeline, activity level, derived calorie & macro targets, weekly workout frequency.
3. **Training Catalog:** Exercise definitions, muscle group tags, equipment tags, custom user exercises.
4. **Training Execution:** Workout templates/routines, active/completed workout sessions, exercise blocks, individual sets (load, reps, RPE/RIR, type, rest duration), derived personal records (PRs).
5. **Nutrition:** Food items (local/custom/cached catalog), saved meals/recipes, daily meal log entries, hydration logs, quick-add calorie/macro entries.
6. **Biometrics & Habits:** Body weight logs, measurements, optional private progress photo references, sleep/readiness check-ins, build/quit/measurable habits with streaks & per-habit heatmaps, alarm notifications.
7. **Sync & System (Future):** Device registry, outbox mutation queue, sync cursor checkpoints, migration ledger.
8. **Gamification / RPG & Rank Engine (Future — Post-v0):** Experience points (XP) ledger, rank tiers & divisions, streak counters & freeze tokens, daily/weekly quests, PR milestones, muscle-group mastery scores, and achievement badges.

---

## 6.5 Gamified RPG & Rank System Architecture (Future Milestone)

Gritlog will turn consistent real-world training and nutrition habits into a grounded, rewarding progression loop — inspired by Duolingo's tactile feedback and RPG stat progression, **without** sacrificing minimalist clarity or scientific accuracy.

### Core RPG Mechanics (Conceptual — No DB Schema Yet)
- **Single Source of Truth (Event-Derived XP):** XP is never mutated arbitrarily by UI buttons; it is calculated deterministically from verified logged domain events (`WorkoutCompleted`, `SetPRHit`, `ProteinTargetMet`, `DailyWeighIn`, `StreakExtended`).
- **Rank Ladder (Seasonal & Lifetime):**
  1. `IRON` (I–III) — Onboarding & building the habit
  2. `BRONZE` (I–III) — Consistent weekly cadence
  3. `SILVER` (I–III) — Solid training & nutrition adherence
  4. `GOLD` (I–III) — Sustained multi-month discipline
  5. `OBSIDIAN` (I–III) — High-consistency athlete
  6. `TITAN` — Peak mastery tier
- **Anti-Cheese / Healthy Guardrails:**
  - Daily XP soft-caps prevent dangerous over-training or crash-dieting solely to farm points.
  - Rest days **preserve** streaks when scheduled in the user's training rhythm (honoring recovery science).
  - Nutrition rewards reward *consistency and hitting protein/calorie ranges*, never extreme deficits.
- **Attribute / Muscle Mastery Radar (Local Calculation):** Derive balanced attributes (Strength, Consistency, Nutrition, Recovery, Conditioning) purely from existing workout & nutrition logs.
- **Local-First & Optional Social:**
  - Full RPG progression runs **100% offline** locally.
  - Optional weekly leaderboards / party challenges only activate if the user opts into cloud sync & public profile (see [ADR-0003](./ADR/0003-optional-auth-and-cloud-sync.md)).
- **v0 Placeholder:** The v0 dashboard displays a subtle `IRON I` rank teaser card so the UX slot is established cleanly without premature complexity.

---

## 7. Optional Auth & Conflict-Resolution Strategy (Future)

When cloud sync is introduced:
- **Guest -> Account Upgrade Flow:** Existing local workspace records are assigned the new authenticated owner scope and pushed in idempotent batches (`client_mutation_id`).
- **Sync Transport:** Delta-based push/pull using opaque server monotonic cursors (no fragile client-clock-only comparisons).
- **Conflict Resolution Policy:**
  - *Preferences & Profile:* Field-level Last-Write-Wins (LWW) using server-stamped revision + client hybrid logical timestamp.
  - *Append-only logs (sets, meals, weigh-ins):* Union by globally unique ID; edits merge per record; deletes win via tombstone if newer.
  - *Active draft workouts:* Prompt or keep device-scoped copy to avoid silently dropping a lifter's logged sets.
- **Privacy Controls:** Cloud sync and web visibility are **two separate opt-ins**:
  1. `cloud_backup_enabled` (private encrypted sync across user's own devices).
  2. `public_profile_enabled` (explicitly choose what appears on a public web link).

---

## 8. Non-Functional Requirements (Startup Quality Bar)

| Dimension | Target |
| :--- | :--- |
| **Cold Start (Android)** | < 1.5 s to interactive home on mid-range hardware (Release build) |
| **Write Latency (Local Log)** | < 50 ms perceived (optimistic UI + non-blocking disk commit) |
| **Frame Rate** | Steady 60 fps (120 fps capable) via UI-thread Reanimated worklets |
| **Offline Capability** | 100% of core gym & nutrition features work in airplane mode |
| **Accessibility** | WCAG AA+ contrast (`>= 4.5:1` body), `48x48dp` min touch targets on Android, reduced-motion respect, dynamic font scaling |
| **Web Performance** | Lighthouse 95+ Performance/Accessibility; zero layout shift (CLS < 0.05) |
| **Crash / Error Safety** | Typed error boundaries, strict TypeScript (`strict: true`), graceful local recovery |
| **Data Loss Prevention** | Atomic local writes (future SQLite WAL), manual JSON export/import, backup before migrations |

---

## 9. Related Documentation
- [USER_FLOWS.md](./USER_FLOWS.md) — Welcome screen, onboarding carousel (Steps 1–N), core loops, and future auth upgrade flow.
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Color palette, typography, spacing, and punchy motion language.
- [INFRASTRUCTURE.md](./INFRASTRUCTURE.md) — Git strategy, CI/CD, Expo/EAS (Android), Vercel (Web), security & observability.
- [ADR/](./ADR/) — Architecture Decision Records explaining key trade-offs.
