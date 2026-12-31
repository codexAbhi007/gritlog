# Gritlog — Infrastructure, Tooling & Version Control

> **Status:** `v0.9.0` (`v0` Public Release) · SQLite `v11` ↔ PostgreSQL `v11`
> **Live Web:** https://gritlog.vercel.app
> **Releases:** https://github.com/codexAbhi007/gritlog/releases

---

## 1. Environments

| Environment | Mobile (`apps/mobile`) | Web (`apps/web`) | Cloud / DB (`supabase/`) |
| :--- | :--- | :--- | :--- |
| **Local Dev** | Expo SDK 58 + Android Studio Emulator (`adb reverse tcp:8081 tcp:8081` for OAuth loopback) | Next.js 16 dev server (`localhost:3000`) | Supabase Cloud (`ap-south-1`, `oowvdfwbdfvdzeeojrae`) |
| **Preview / Staging** | EAS Build (`preview` profile → internal APK) | Vercel Preview Deployments (per PR) | Same project with RLS per-user isolation |
| **Production** | GitHub Releases APK (`v0.9.0`) / Future Play Store AAB (`production` profile) | Vercel Production (`main` branch → `gritlog.vercel.app`) | Managed Supabase PostgreSQL `v11` + Google OAuth + RLS |

---

## 2. Version Control (Git) Strategy

### Branching Model (Trunk-Based Lightweight)
- `main` — always green, releasable; pushes auto-deploy Vercel production.
- Feature branches: `feat/<scope>-<short-desc>`, fixes: `fix/<scope>-<short-desc>`, docs: `docs/<short-desc>`, chores: `chore/<short-desc>`.

### Conventional Commits
Format: `<type>(<scope>): <imperative summary>`

Recommended scopes: `repo`, `docs`, `arch`, `mobile`, `web`, `sync`, `ci`, `design`.

### Ignored Artifacts & Secret Hygiene
- Never commit `.env`, `.env.local`, keystores (`*.jks`, `*.keystore`), service account JSONs, `node_modules`, `.next`, `.expo`, `android/` build caches, or local SQLite DB snapshots.
- Client apps only ever use publishable/anon keys (`EXPO_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Never expose `service_role` keys.
- Template files live at `apps/mobile/.env.example` and `apps/web/.env.example`.

---

## 3. Android Build & Release Workflow (EAS)

`apps/mobile/eas.json` defines three profiles:
- `development` — internal dev client APK
- `preview` — standalone internal APK (used for `v0.9.0` GitHub Release & smoke testing)
- `production` — Android App Bundle (AAB) for Google Play Console

```bash
cd apps/mobile
eas build -p android --profile preview
```

Ensure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are configured in the EAS `preview` / `production` environment before building.

See [`docs/RELEASE_V0.md`](./RELEASE_V0.md) for the complete release tagging & GitHub Release checklist.

---

## 4. Web Deployment Workflow (Vercel)
- Connected to `codexAbhi007/gritlog`, **Root Directory:** `apps/web`.
- Framework Preset: **Next.js 16 (Turbopack)**.
- Production Env Vars:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `NEXT_PUBLIC_APK_DOWNLOAD_URL=https://github.com/codexAbhi007/gritlog/releases/latest`
- Every push to `main` deploys production automatically to `https://gritlog.vercel.app`.

---

## 5. Cloud Auth & Database (`supabase/`)
- Schema migration: [`supabase/migrations/0001_gritlog_v11_schema.sql`](../supabase/migrations/0001_gritlog_v11_schema.sql) (19 tables, RLS enabled, `anon` revoked, `authenticated` granted, `(select auth.uid()) = user_id` policies).
- Supabase Redirect URLs allowlist:
  - `https://gritlog.vercel.app/auth/callback`
  - `http://localhost:3000/auth/callback`
  - `gritlog://auth/callback`
  - `gritlog://**`
  - `exp://**`
- Note: Supabase GoTrue rejects non-loopback raw IP addresses (`192.168.x.x`) before evaluating `exp://**`. In Expo Go dev, `cloudSyncService.ts` automatically maps LAN IPs to `exp://127.0.0.1:<port>/--/auth/callback` (use `adb reverse tcp:8081 tcp:8081` on emulators); standalone APKs use `gritlog://auth/callback`.

---

## 6. CI/CD Pipeline (`.github/workflows/ci.yml`)
Automated checks run on every push / PR targeting `main`:
1. **Mobile Job (`apps/mobile`):** install dependencies → TypeScript check (`tsc --noEmit`).
2. **Web Job (`apps/web`):** install dependencies → TypeScript check (`tsc --noEmit`) → production build (`next build`).

---

## 7. Security & Reliability Baseline
- **RLS Isolation:** All 19 Postgres tables enforce per-user ownership using `(select auth.uid()) = user_id`; verified with `0` RLS/table/grant advisor lints.
- **No Unhandled Client Failures:** Mobile wraps root in `ErrorBoundary` with backup export recovery; web surfaces every Supabase read/write error via toast and `Sync error · Retry` header indicator.
- **Backups:** On-device `v11` JSON export/import works across both Android (`snake_case`) and Web (`camelCase`) formats.
