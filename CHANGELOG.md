# Changelog

All notable changes to **gritlog** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [0.9.0] — 2026-12-31 (Initial `v0` Public Release)

First complete end-to-end release combining the **Android-first local-first app** (`apps/mobile`), **minimalist SaaS companion web app** (`apps/web`), and **optional Supabase PostgreSQL `v11` Cloud Sync** with Google OAuth and Row Level Security.

### Added — Mobile (`apps/mobile` · Expo SDK 58 · SQLite `v11`)
- **Brand, Theme & Navigation:** Official chamfered octagonal `G` logo mark, launcher/adaptive/monochrome icons, fade-in opening splash, 8-step interactive Spotlight Walkthrough Tour, 20 live accent swatches + `System`/`Light`/`Dark` mode, **Contact Us** (`gritlog.org@gmail.com` opening Gmail directly), `android.versionCode: 1` for in-place APK upgrades, global `ErrorBoundary` with backup recovery, and explicit close/minimize controls on every sheet and modal.
- **Onboarding & Planning:** 4-slide feature intro + 7-step validated onboarding carousel with side-by-side male/female `react-native-body-highlighter` Focus Areas, health/joint limitation filters, and **Generate Plan vs. Make My Own Plan** choice (plus optional Google sign-in restore for returning web users).
- **Today Dashboard:** First-name greeting + avatar, `+ Quick Log` sheet (Water, Meal, Body Metrics, opt-in Steps & HR), 14-week GitHub-style **Activity Grid** (month/weekday labels + clickable workout tooltips opening shared `WorkoutDetailModal` with 1-letter set badges), `WORKOUTS / WEIGHT / HR (or BMI)` strip, single concentric horseshoe **Water / Steps** arc dial with editable increment & `ml`/`oz` unit, active Program/Routine card, Fuel bars, and active Habits card.
- **Workouts & Live Mode:** Full workout history with search, detail view, edit/delete past workouts, inline delete-set buttons, themed dark **`GritDateTimePickerModal`**, and Live Workout logger (`Last:` hints, real-time PR detection, `expo-keep-awake`, optional RPE, smart superset scroll, auto-rest, Pause/Resume + auto-resume on set check, rest guard, circular SVG rest timer, simplified `Workout in Progress` Today card while live, `End Session?` confirm alert when under 1 set / 1 min, crash-safe recovery, and ongoing notifications).
- **Programs & Routines (`DB v3, v4, v7`):** Rule-based periodized multi-phase generator, custom program builder, 6 base routine templates, rest timers, supersets, rep ranges, set types, **PDF / JSON export & import**, and auto-progression hints.
- **Exercise Catalog (`DB v1, v2`):** 897 offline exercises (`yuhonas/free-exercise-db`) + custom exercise CRUD, pin-loaded stack support, 9 canonical tracking types, and disk-cached Start/Peak imagery with loading/error/retry states.
- **Fuel & Macros (`DB v8`):** 30 seeded everyday & Indian staples, custom food CRUD, recent foods, inline serving edits, Copy Prev day, and 7/14-day calorie trends.
- **Utilities, Daily Vitals & Health Connect (`DB v5, v9, v11`):** Minimalist 6-card hub with **Drink Water** (`ml`/`oz`), original **Habit Tracker** (`Check-in` Build/Avoid & `Quota` habits, `All | Daily | Weekly | Quotas` filters, `STREAK / BEST / 30D` strip, 14-week grid, Android alarm alerts), opt-in **Step Count**, opt-in **Heart Rate**, **Custom Reminders**, and **Health Connect** syncing 18 on-device metrics + Latest Snapshot.
- **Analysis & Calculators (`DB v6, v10`):** 7 offline body-metric calculators, composition trends, upgraded Volume bar chart (Y-axis ticks, dashed gridlines, value tags, centered X labels & tap-to-inspect readout, balanced 2×2 KPIs), interactive male/female **`Muscle Heatmap`** paired with an interactive **`Muscle Radar`** chart, `Average | Subcutaneous + Visceral` body fat logging, and branded PDF report export.
- **Cloud Sync & Backup:** Optional Google OAuth link (**Settings → Cloud Sync**) syncing all 19 `v11` tables + settings with Supabase PostgreSQL, pulling web-updated reminder & habit alert toggles straight to Android OS notifications; full `v11` JSON backup export/import and reset.

### Added — Web SaaS Companion (`apps/web` · Next.js 16 · `gritlog.vercel.app`)
- **Minimalist Landing Page (`/`):** Quiet editorial hero (`BlurText`, `ShinyText`, `dot-field`), single primary CTA + Demo & APK links, product-first desktop workspace mockup (`CountUp`, `SpotlightCard`), 6-cell hairline feature index, **rAF-synced auto-advancing feature showcase carousel** with live coded UI mockups (zero stock photos), and minimal Android/Cloud/Web sync bar.
- **Full Desktop Dashboard (`/app`):** Quiet grouped sidebar (`Overview`, `Training`, `Tracking`, `System`), `56px` status header with live sync state & error retry, full-width `TodayView` (inline 7-day strip, 4-card KPI strip, active Program/Routine split resolver matching mobile 1:1, Activity Grid, Last 7 Days bar chart, Water/Steps dial, Macros, Habits), plus `Workouts` (manual past logging only — no live timer), `Programs`, `Routines`, `Exercises` (897), `Fuel & Macros`, `Habits`, `Analysis`, `Alerts & Vitals` (zero desktop notifications; switches control Android), and `Settings` (20 themes, units, Google sync, full Android `snake_case` + Web `camelCase` JSON backup import/export).
- **Branding & Loading:** Exact 1:1 official `GritLogo` vector matching mobile, rounded-square multi-size `favicon.ico`, vector `icon.svg`, `apple-icon.png`, `1200×630` Open Graph & Twitter preview banner (`/brand/og.png`), full metadata tags, **Contact Us** card (`gritlog.org@gmail.com` → Gmail compose), and fade-in/fade-out `GritSplashLoader` matching mobile's `OpeningSplash`.

### Fixed — Sync, OAuth & Stability
- Fixed Expo Go Google OAuth falling back to Site URL by mapping non-loopback LAN IPs (`192.168.x.x`) to `exp://127.0.0.1:<port>/--/auth/callback` (Supabase GoTrue `IsRedirectURLValid()` loopback requirement), while standalone/preview APKs use `gritlog://auth/callback`.
- Switched mobile Supabase client to `flowType: 'pkce'`, raced `WebBrowser.openAuthSessionAsync` with `Linking` deep-link events + cold-start handler in `MainShell`, and deduplicated callback URLs.
- Fixed SQLite `PRAGMA foreign_keys = ON` update failures by replacing `INSERT OR REPLACE` with `INSERT ... ON CONFLICT(id) DO UPDATE SET ...`.
- Added `cloudSyncMeta.ts` (`settingsUpdatedAt`, `lastUserId`), single-flight sync mutex, and 2s debounced background push so web-first logins, fresh-install restores, and account switches never overwrite newer edits or lose data.
- Fixed web silent sync failures by checking `{ error }` on all 19 queries & writes, moving async Supabase mutations outside React 19 `setWorkspace` updaters, replacing partial-upsert deletes with `.update()`, removing fake demo fallback on real cloud accounts, and adding 10s throttled tab-focus refresh.
- Fixed `TodayView` showing `No Active Split` when a Program owned the active routine; aligned `waterEnabled` with mobile.

### Schema & Infrastructure
- Applied `supabase/migrations/0001_gritlog_v11_schema.sql` to production Supabase (`ap-south-1`, 19 tables, RLS enabled, `anon` revoked, `authenticated` granted, `(select auth.uid()) = user_id` policies, 0 RLS/table security advisor issues).
- Configured EAS build environments (`development`, `preview`, `production-apk`, `production`) so dev/preview APKs stay isolated from production database credentials.
- Aligned monorepo versions (`root`, `apps/mobile`, `apps/web`, `app.json`) to `0.9.0` (`android.versionCode: 1`).
- Added `apps/web/.env.example` & `apps/mobile/.env.example` and ensured `.env` / `.env.local` remain gitignored.
