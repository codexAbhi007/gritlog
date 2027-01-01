# gritlog `v0.9.0` — Official `v0` Release, APK Build & Update Playbook

This document contains:
1. **Production vs. Dev Database Separation** (zero collision guarantee).
2. **Production `v0` APK Build Process** (`production-apk` profile with persistent EAS keystore).
3. **GitHub Release Checklist** & copy-paste Release Notes (Section 4).
4. **How In-Place Updates & Patches Work** (so users keep 100% of their data from `v0 → v1 → v2`!).

---

## 1. Separate Production & Dev Databases (Never Collide)

| Environment | Supabase Project | Mobile Build / Local Dev | Web Env |
| --- | --- | --- | --- |
| **Production** | `gritlog` (`oowvdfwbdfvdzeeojrae`, `ap-south-1`) | EAS `production-apk` & `production` | Vercel **Production** |
| **Development / Preview** | `gritlog-dev` (separate project, same `0001_gritlog_v11_schema.sql`) | Local Expo Go, EAS `development` & `preview`, `apps/mobile/.env` | Local `apps/web/.env.local` & Vercel **Preview** |

> **Why separate projects?**
> Free Supabase accounts support **2 active projects**. Having both `gritlog` (PROD) and `gritlog-dev` (DEV) guarantees test workouts, schema experiments, or database resets during development **can never touch real user data**.

### Setup Checklist
1. Create a second Supabase project named **`gritlog-dev`** in `ap-south-1` and apply `supabase/migrations/0001_gritlog_v11_schema.sql`.
2. In **`gritlog-dev` → Authentication → Providers → Google**, configure Google OAuth with the `gritlog-dev` callback URL added to Google Cloud Console, and add redirect URLs (`http://localhost:3000/auth/callback`, `exp://**`, `gritlog://auth/callback`).
3. Put **`gritlog-dev`** keys in local `.env` / `.env.local` and EAS `development` / `preview` environments (plus Vercel **Preview**).
4. Keep **`gritlog` (PROD)** keys **only** in EAS `production` environment and Vercel **Production**.
5. **Before v0 launch:** reset test rows in `gritlog` (PROD) so production launches completely clean (schema & RLS stay intact!).

---

## 2. Build the Production `v0` Android APK

`apps/mobile/eas.json` separates **`production-apk`** (direct `.apk` for GitHub Releases) from **`production`** (`.aab` for future Google Play Store) — both share the **same `production` environment & keystore**.

```bash
cd apps/mobile

# 1. Store PRODUCTION Supabase keys in EAS (run once; skip if already added in Expo dashboard)
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://oowvdfwbdfvdzeeojrae.supabase.co" --visibility plaintext --environment production
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<PROD-ANON-KEY>" --visibility plaintext --environment production

# 2. Build signed production APK
eas build -p android --profile production-apk
```

When EAS finishes:
1. Download the `.apk` and rename it to **`gritlog-v0.9.0-android.apk`**.
2. Compute its SHA-256 checksum (optional, great trust signal on GitHub Releases):
   ```powershell
   Get-FileHash .\gritlog-v0.9.0-android.apk -Algorithm SHA256
   ```
3. **CRITICAL:** Back up / never delete the EAS Android Keystore for `@codexabhi/gritlog` (`eas credentials -p android`). That single keystore guarantees future APKs install **on top of `v0` without uninstalling**!

---

## 3. Publish the GitHub Release (`v0.9.0`)

1. Ensure `main` is pushed and Vercel (`https://gritlog.vercel.app`) shows **Ready**.
2. In Vercel **Settings → Environment Variables → Production**, confirm:
   - `NEXT_PUBLIC_SUPABASE_URL` (PROD)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (PROD)
   - `NEXT_PUBLIC_APK_DOWNLOAD_URL=https://github.com/codexAbhi007/gritlog/releases/latest`
3. Open: https://github.com/codexAbhi007/gritlog/releases/new
4. **Choose a tag:** `v0.9.0`
5. **Release title:** `gritlog v0.9.0 — Initial v0 Public Release`
6. **Description:** paste **Section 4** below.
7. **Attach binary:** upload **`gritlog-v0.9.0-android.apk`**.
8. Check **Set as the latest release** (this automatically updates every **Download APK** button on `gritlog.vercel.app`!).
9. Click **Publish release**.

### Final 5-Minute Smoke Test (Real Android Phone)
- [ ] Install `gritlog-v0.9.0-android.apk` cleanly.
- [ ] Onboarding works offline (or **Already on gritlog web? Sign in with Google** restores).
- [ ] **Settings → Cloud Sync → Continue with Google** returns via `gritlog://auth/callback` and shows **Connected**.
- [ ] Log workout / water / habit on Android → refresh `https://gritlog.vercel.app/app` → confirms sync.
- [ ] Toggle reminder switch on web → reopen Android → confirms OS schedule updates.
- [ ] Tap **Settings → Contact Us** (`gritlog.org@gmail.com`) → opens Gmail compose directly.
- [ ] Test **Health Connect** connect + pull and **Export / Import JSON** round-trip.

---

## 4. Copy-Paste GitHub Release Page Description

```markdown
## gritlog `v0.9.0` — Initial `v0` Public Release

**gritlog** is an all-in-one, **local-first fitness operating system** built Android-first with Expo SDK 58 + SQLite `v11`, paired with a minimalist Next.js 16 web companion and optional Supabase PostgreSQL `v11` cloud sync.

- **Web Dashboard:** https://gritlog.vercel.app
- **Android APK:** Download `gritlog-v0.9.0-android.apk` from **Assets** below (Android 8.0+ / API 26+)
- **Zero forced accounts:** Everything works 100% offline on Android. Link Google anytime in **Settings → Cloud Sync** to mirror data to the web.
- **Feedback & Support:** `gritlog.org@gmail.com` (also linked directly inside **Settings → Contact Us**)

---

### Highlights

#### Android App (`apps/mobile` · SQLite `v11` · `versionCode: 1`)
- **Offline-first tracking:** 897 searchable exercises (`yuhonas/free-exercise-db`), custom exercises, pin-loaded machine stacks, and all 9 tracking types with disk-cached Start/Peak photos.
- **Workouts & Live Mode:** Dual-mode logger (Live Workout with rest guards, PR detection, inline delete-set, Pause/Resume, circular rest timer, `expo-keep-awake`, optional RPE, crash-safe recovery, simplified `Workout in Progress` Today card & `End Session?` confirm alert — or Log/Edit Past Workout with themed dark date/time pickers).
- **Programs & Routines:** Multi-phase periodized generator, custom program chains, 6 base templates, supersets, rest timers, auto-progression hints, and **PDF / JSON export & import**.
- **Today Command Center:** Rolling 7-day strip, `+ Quick Log` sheet, 14-week GitHub-style **Activity Grid** (clickable tooltips with 1-letter set badges), concentric **Water / Steps** arc dial (`ml`/`oz` + editable increment), active Program/Routine card, Daily Fuel bars, and active Habits card.
- **Utilities, Habit Tracker & Health Connect:** Minimalist 6-card hub — **Drink Water**, original **Habit Tracker** (`Check-in` Build/Avoid & `Quota` habits, `STREAK / BEST / 30D`, 14-week grid & Android alarms), opt-in **Step Count** & **Heart Rate**, **Custom Reminders**, and **Health Connect** syncing **18** on-device metrics.
- **Analysis & Calculators:** 7 body-metric calculators, composition trends, upgraded **Volume bar chart** (Y/X axes, gridlines, value tags & tap-to-inspect), interactive male/female **`Muscle Heatmap`** + **`Muscle Radar`** chart, `Average | Subcutaneous + Visceral` body fat logging, and branded PDF reports.
- **Personalization & Safety:** 20 live accent themes + `System`/`Light`/`Dark`, 8-step Spotlight Walkthrough Tour, **Contact Us** (`gritlog.org@gmail.com` → Gmail), global `ErrorBoundary`, and full `v11` JSON backup/restore.

#### Companion Web App (`apps/web` · Next.js 16)
- **Minimalist SaaS UI:** Redesigned landing page (`/`) with product-first workspace mockup, **auto-advancing live-UI feature showcase carousel** (zero stock photos), React Bits motion primitives, matching chamfered octagonal `G` logo & favicons, `1200×630` Open Graph social banner, and fade splash loader.
- **Full Desktop Workspace (`/app`):** Quiet grouped sidebar across all 10 sections synced live with Google (or **Demo Mode**). No desktop live timer and zero desktop notification popups — toggling alerts on web updates Android OS notifications on sync.

#### Cloud Sync (`Supabase` PostgreSQL `v11` + RLS)
- 19 user-scoped tables mirroring SQLite `v11` 1:1 with strict Row Level Security (`(select auth.uid()) = user_id`).
- Supports web-first logins, fresh-install Google restores on Welcome, account switching, FK-safe `ON CONFLICT DO UPDATE` pulls, single-flight concurrency, and debounced background pushes.

---

### Install & Future Updates
1. Download `gritlog-v0.9.0-android.apk` from **Assets** below and open it on your Android phone (allow **Install unknown apps** if prompted).
2. **Updating later (`v0 → v1`):** Do **not** uninstall the old app! Download and install the newer APK from GitHub Releases directly over your existing app — Android verifies the matching package ID & signature, keeps **100% of your local SQLite data**, and runs additive schema migrations automatically.

### Technical Stack
`Expo SDK 58` · `React Native 0.88` · `SQLite v11` · `Next.js 16.5.3` · `React 19.3` · `Tailwind CSS 4` · `Supabase PostgreSQL v11 (RLS)`

See full history in [CHANGELOG.md](./CHANGELOG.md).
```

---

## 5. How Future Updates & Patches Work (Zero Data Loss)

Android treats a new APK as an **in-place upgrade** (preserving all SQLite databases, AsyncStorage, cached photos, and login sessions) when **all 3 rules hold**:

1. **Exact same `android.package`:** `com.gritlog.app` (never change this).
2. **Exact same signing keystore:** Always build production releases with EAS (`--profile production-apk` or `--profile production`). **Never mix a local debug APK with an EAS APK** (different signatures force an uninstall → data loss!).
3. **Strictly higher `android.versionCode` + semantic `version`:**
   - `v0.9.0` → `version: "0.9.0"`, `versionCode: 1`
   - `v0.9.1` (patch) → `version: "0.9.1"`, `versionCode: 2`
   - `v1.0.0` (major) → `version: "1.0.0"`, `versionCode: 3`
   *(Update `root/package.json`, `apps/web/package.json`, `apps/mobile/package.json`, and `apps/mobile/app.json` together.)*

### Safe Database Evolution Rule (`v11 → v12+`)
- Every SQLite migration (`apps/mobile/src/db/`) and Postgres migration (`supabase/migrations/`) must be **strictly additive**:
  - `CREATE TABLE IF NOT EXISTS ...`
  - `ALTER TABLE ... ADD COLUMN ... DEFAULT ...`
  - Never `DROP TABLE` or wipe user tables on upgrade.
- Always back up existing data automatically or remind users they can export `gritlog-backup-*.json` anytime.

### 3-Tier Update & Patch Strategy (Recommended Roadmap)
1. **Tier 1 — Instant JS/UI Patches (`EAS Update` OTA):**
   - For bug fixes, typography, charts, and copy changes that don't add native Android modules: run `eas update --branch production` — users receive the patch automatically on next app open in seconds, with zero APK redownload!
   - *(Requires one-time `eas update:configure` + `runtimeVersion` before enabling.)*
2. **Tier 2 — Full APK Releases (Native / SDK / Permission Updates):**
   - Bump `version` + `versionCode`, build with `eas build -p android --profile production-apk`, publish a new GitHub Release marked **Latest** (`releases/latest`).
   - Installing the downloaded APK **right on top of `v0`** automatically upgrades in-place with zero data loss!
3. **Tier 3 — In-App Update Prompt (Zero Friction for GitHub Users):**
   - On app open (optional, non-blocking), fetch `https://api.github.com/repos/codexAbhi007/gritlog/releases/latest`.
   - Compare `tag_name` against current `Constants.expoConfig.version`.
   - If newer, show a subtle banner in **Today** / **Settings**: *"Update v1.0.0 available · Download"* → opens the exact `.apk` asset URL (or triggers native download + Android package installer intent) so users never have to hunt on GitHub manually!
   - *(Important: never auto-bypass Android's install confirmation dialog — Android OS handles the safe in-place upgrade prompt.)*
