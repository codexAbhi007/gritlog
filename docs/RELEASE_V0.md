# gritlog `v0.9.0` — Official `v0` Release Guide & GitHub Release Copy

This document contains:
1. **Exact step-by-step instructions** to publish the GitHub Release, attach the Android APK, verify Vercel production, and smoke-test both platforms.
2. **Copy-paste-ready GitHub Release page markdown** (Section 2).

---

## 1. Release Checklist (Step-by-Step)

### Step A — Build a fresh standalone Android APK (includes latest sync fixes)
> **Important:** Any APK built before commit `123c300` does **not** include the latest PKCE + `Linking` deep-link race + `ON CONFLICT DO UPDATE` sync fixes. Build one fresh preview APK before attaching it to GitHub Releases.

```bash
cd apps/mobile
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://<YOUR-PROJECT-REF>.supabase.co" --visibility plaintext --environment preview
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<YOUR-PUBLISHABLE-KEY>" --visibility plaintext --environment preview
eas build -p android --profile preview
```
*(Skip `eas env:create` if those two `preview` variables are already saved in Expo dashboard → `gritlog` → Environment Variables.)*

When EAS completes, download the `.apk` file (e.g. rename it cleanly to **`gritlog-v0.9.0-android.apk`**) and optionally compute its SHA-256 checksum:
```powershell
Get-FileHash .\gritlog-v0.9.0-android.apk -Algorithm SHA256
```

### Step B — Confirm Vercel production (`https://gritlog.vercel.app`)
1. Open your Vercel project → **Deployments** and confirm the latest `main` commit built cleanly (**Ready**).
2. In **Settings → Environment Variables** (Production & Preview), verify:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APK_DOWNLOAD_URL=https://github.com/codexAbhi007/gritlog/releases/latest`
3. Visit `https://gritlog.vercel.app` and verify:
   - Minimalist landing page loads with the chamfered octagonal `G` logo + favicon.
   - Navigating to `/app` plays the smooth fade-in/fade-out `gritlog` splash loader.
   - Google sign-in succeeds and mirrors your Android data (`Push B` / active program, Activity Grid, habits, macros, theme).

### Step C — Confirm Supabase Auth URL Configuration
In **Supabase → Authentication → URL Configuration**:
- **Site URL:** `https://gritlog.vercel.app`
- **Redirect URLs:**
  - `https://gritlog.vercel.app/auth/callback`
  - `http://localhost:3000/auth/callback`
  - `gritlog://auth/callback`
  - `gritlog://**`
  - `exp://**`

*(Note: Google OAuth consent screen in Google Cloud Console should be **External**. While in Testing mode, add tester Gmail addresses under **OAuth consent screen → Test users**; submit for verification/publish when opening to the public.)*

### Step D — Publish the GitHub Release Page
1. Open: https://github.com/codexAbhi007/gritlog/releases/new
2. **Choose a tag:** select **`v0.9.0`** (already tagged and pushed to GitHub).
3. **Release title:** `gritlog v0.9.0 — Initial v0 Public Release`
4. **Describe this release:** paste the Markdown block from **Section 2** below.
5. **Attach binaries:** drag and drop **`gritlog-v0.9.0-android.apk`** (and optional SHA-256 note).
6. Check **Set as the latest release** (this powers `https://github.com/codexAbhi007/gritlog/releases/latest` on the website's **Download APK** buttons!).
7. *(Optional)* Check **Set as a pre-release** if you want to label `v0.9.0` as an early public beta before `v1.0.0`.
8. Click **Publish release**.

### Step E — Final 5-Minute Smoke Test (On Real Android Phone)
- [ ] Install `gritlog-v0.9.0-android.apk` (allow *Install unknown apps* if prompted).
- [ ] Complete onboarding (or tap **Already on gritlog web? Sign in with Google** on Welcome to restore).
- [ ] Link Google in **Settings → Cloud Sync** → verify it returns directly into the app via `gritlog://auth/callback` and shows **Connected**.
- [ ] Log a workout/water/habit on Android → refresh `https://gritlog.vercel.app/app` → confirm it appears within seconds.
- [ ] Toggle a reminder switch on `gritlog.vercel.app/app` → reopen Android app → confirm OS notification schedule updates.
- [ ] Export a `gritlog-backup-*.json` from Android and verify it imports cleanly on Web Settings (and vice versa).
- [ ] Test Health Connect permission connect + pull (on Android 14+ or with Health Connect installed).

---

## 2. Copy-Paste GitHub Release Page Description

```markdown
## gritlog `v0.9.0` — Initial `v0` Public Release

**gritlog** is an all-in-one, **local-first fitness operating system** built Android-first with Expo SDK 58 + SQLite `v11`, paired with a minimalist Next.js 16 web companion and optional Supabase PostgreSQL `v11` cloud sync.

- **Web Dashboard:** https://gritlog.vercel.app
- **Android APK:** Attach `gritlog-v0.9.0-android.apk` below (Android 8.0+ / API 26+)
- **Zero forced accounts:** Everything works 100% offline on Android. Link Google anytime in **Settings → Cloud Sync** to mirror data to the web.

---

### Highlights

#### Android App (`apps/mobile` · SQLite `v11`)
- **Offline-first tracking:** 897 searchable exercises (`yuhonas/free-exercise-db`), custom exercises, pin-loaded machine stacks, and all 9 tracking types with disk-cached Start/Peak photos.
- **Workouts & Live Mode:** Dual-mode logger (Live Workout with rest guards, PR detection, Pause/Resume, circular rest timer, `expo-keep-awake`, optional RPE, crash-safe recovery & ongoing notifications — or Log/Edit Past Workout with themed dark date/time pickers).
- **Programs & Routines:** Rule-based multi-phase periodized generator, custom program chains, 6 base templates, supersets, rest timers, auto-progression hints, and **PDF / JSON export & import**.
- **Today Command Center:** Rolling 7-day strip, `+ Quick Log` sheet, 14-week GitHub-style **Activity Grid** (clickable tooltips with 1-letter set badges), concentric **Water / Steps** arc dial (`ml`/`oz` + editable increment), active Program/Routine card, Daily Fuel bars, and active Habits card.
- **Utilities, Habit Tracker & Health Connect:** Minimalist 6-card hub — **Drink Water**, original **Habit Tracker** (`Check-in` Build/Avoid & `Quota` habits, `STREAK / BEST / 30D`, 14-week grid & Android alarm alerts), opt-in **Step Count** & **Heart Rate**, **Custom Reminders**, and **Health Connect** syncing **18** on-device metrics.
- **Analysis & Calculators:** 7 body-metric calculators, composition & volume charts, e1RM curves, interactive male/female **`Muscle Heatmap`**, `Average | Subcutaneous + Visceral` body fat logging, and branded PDF reports.
- **Personalization & Safety:** 20 live accent themes + `System`/`Light`/`Dark`, 8-step interactive Spotlight Walkthrough Tour, global `ErrorBoundary`, and full `v11` JSON backup/restore.

#### Companion Web App (`apps/web` · Next.js 16)
- **Minimalist SaaS UI:** Redesigned landing page (`/`) with product-first workspace mockup, subtle React Bits motion primitives, interactive preview tabs, matching official chamfered octagonal `G` logo & favicons, and mobile-style fade-in/fade-out splash loader.
- **Full Desktop Workspace (`/app`):** Quiet grouped sidebar across all 10 sections (`Today`, `Workouts`, `Programs`, `Routines`, `Exercises`, `Fuel & Macros`, `Habits`, `Analysis`, `Alerts & Vitals`, `Settings`) synced live with your Google account (or interactive **Demo Mode**).
- **Calm desktop rules:** No desktop live workout launch and zero desktop OS notification popups — toggling reminders/habits on web automatically updates your Android phone's real notifications on sync.

#### Cloud Sync (`Supabase` PostgreSQL `v11` + RLS)
- 19 user-scoped tables mirroring SQLite `v11` 1:1 with strict Row Level Security (`(select auth.uid()) = user_id`).
- Handles web-first logins, fresh-install Google restores on Welcome, account switching, FK-safe `ON CONFLICT DO UPDATE` pulls, single-flight concurrency, and debounced background pushes.

---

### Install (Android APK)
1. Download `gritlog-v0.9.0-android.apk` from **Assets** below.
2. Open the file on your Android phone and allow **Install unknown apps** if prompted.
3. Optional: open **Settings → Cloud Sync → Continue with Google** to mirror your history with https://gritlog.vercel.app.

### Known Notes (`v0`)
- This is an early `v0` internal/public preview APK (not yet published on Google Play Store).
- If Google Sign-In shows an access warning while the OAuth app is in Google **Testing** mode, ensure your Gmail address is added to the project's Test Users list.
- Full Health Connect sync, Android exact alarm channels, and standalone `gritlog://auth/callback` OAuth require the installed APK (Expo Go has runtime limitations).
- Post-`v0` roadmap: Google Play AAB, AI coaching agent, RPG ranks & quests, barcode scanner & recipes, Google Health API v4.

### Technical Stack
`Expo SDK 58` · `React Native 0.88` · `SQLite v11` · `Next.js 16.5.3` · `React 19.3` · `Tailwind CSS 4` · `Supabase PostgreSQL v11 (RLS)`

See full history in [CHANGELOG.md](./CHANGELOG.md) and setup docs in [docs/RELEASE_V0.md](./docs/RELEASE_V0.md).
```
