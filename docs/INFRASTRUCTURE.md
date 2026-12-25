# Gritlog — Infrastructure, Tooling & Version Control

> **Status:** Foundation Setup (v0.1.0)
> **Goal:** Keep local development dead-simple today while establishing startup-ready pipelines, release hygiene, and clean upgrade paths for Android (EAS / Play Store) and Web (Vercel).

---

## 1. Environments

| Environment | Mobile (`apps/mobile`) | Web (`apps/web`) | Cloud / DB (Future) |
| :--- | :--- | :--- | :--- |
| **Local Dev** | Expo dev server + Android Studio Emulator / Physical device | Next.js dev server (`localhost:3000`) | None yet (local-first) |
| **Preview / Staging** | EAS Build (`preview` profile -> internal APK) | Vercel Preview Deployments (per PR) | Future staging Postgres branch |
| **Production** | EAS Build (`production` profile -> AAB for Google Play) | Vercel Production (`main` branch) | Future managed Postgres + Object Storage |

---

## 2. Version Control (Git) Strategy

### Branching Model (Trunk-Based Lightweight)
- `main` — always green, releasable, protected once remote is added.
- Feature branches: `feat/<scope>-<short-desc>` (e.g., `feat/mobile-onboarding-carousel`, `feat/web-landing-motion`).
- Fixes: `fix/<scope>-<short-desc>`.
- Docs/architecture: `docs/<short-desc>`.
- Chores/infra: `chore/<short-desc>`.

### Conventional Commits
Format: `<type>(<scope>): <imperative summary>`

Examples:
- `chore(repo): initialize monorepo structure and git hygiene`
- `docs(arch): document local-first system design and universal data principles`
- `feat(mobile): add onboarding carousel step 1 identity screen`
- `feat(web): add kinetic hero preview section`

Recommended scopes: `repo`, `docs`, `arch`, `mobile`, `web`, `ci`, `design`.

### Ignored Artifacts & Secret Hygiene
- Never commit `.env`, `.env.local`, keystores (`*.jks`, `*.keystore`), service account JSONs, `node_modules`, `.next`, `.expo`, `android/` build caches, or local SQLite DB snapshots.
- Future environment variables must be documented in `.env.example` with empty placeholder values.

---

## 3. Android Build & Preview Workflow (Now & Later)

### Now (Local Preview in Android Studio)
1. Start the Android Virtual Device (AVD) in Android Studio.
2. Start the Expo server from `apps/mobile` (`pnpm start` or `npx expo start`).
3. Press `a` in the Expo terminal to install/open in the Android emulator (uses Expo Go for the initial preview, or dev client once native modules are added).

### Later (EAS Build — Startup Production Pipeline)
- Once custom native code / SQLite / MMKV / Reanimated configs require a custom dev client:
  - Configure `eas.json` with `development`, `preview` (APK for direct Android testing), and `production` (AAB for Play Store Internal/Closed/Production tracks).
  - Use EAS Update (OTA) carefully *only* for JS/UI-safe fixes; native/storage schema migrations always ship with a proper versioned binary.

---

## 4. Web Deployment Workflow (Vercel — Later)
- Connect the Git repository to Vercel.
- Set **Root Directory** to `apps/web`.
- Framework Preset: **Next.js** (auto-detected).
- Build Command: `next build` (or package manager default).
- Every PR automatically receives an isolated preview URL; merging to `main` deploys production.
- Add `vercel.json` / security headers (CSP, `X-Frame-Options`, `Referrer-Policy`) when backend APIs and auth are introduced.

---

## 5. CI/CD Pipeline (`.github/workflows/ci.yml`)
Automated checks run on every push / PR targeting `main`:
1. **Mobile Job (`apps/mobile`):** install dependencies -> TypeScript check (`tsc --noEmit`).
2. **Web Job (`apps/web`):** install dependencies -> TypeScript check (`tsc --noEmit`) -> production build (`next build`).

As the codebase grows, extend with:
- Unit tests for pure domain logic (`Vitest` / `Jest`)
- ESLint checks & Prettier format check
- Android bundle export sanity check (`npx expo export --platform android`)

---

## 6. Observability, Security & Reliability Roadmap (Future)
- **Crash Reporting:** Add Sentry (`@sentry/react-native` & `@sentry/nextjs`) with opt-out toggle and PII scrubbing.
- **Product Analytics:** Privacy-respecting, minimal event tracking (no raw food names/weights sent to third-party trackers by default).
- **Security Baseline (when Cloud is added):**
  - HTTPS/TLS everywhere, short-lived access tokens + secure-stored refresh tokens.
  - Row-Level Security (RLS) / strict tenant scoping so no user can query another user's records.
  - Signed, expiring URLs for any optional progress photos.
  - Automated rate limiting on auth & sync endpoints.
- **Backups:** Point-in-time recovery (PITR) on managed Postgres + on-device JSON export/import.
