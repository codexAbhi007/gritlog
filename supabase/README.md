# Gritlog Cloud Sync Setup (Supabase + Google OAuth)

Gritlog uses **Supabase (PostgreSQL + Google OAuth + Row Level Security)** as its optional cloud layer, mirroring SQLite schema **`v11`** 1:1.

Core mobile usage stays **100% offline-first** without an account. Linking Google in **Settings → Cloud Sync** unlocks automatic cross-device sync and the companion web SaaS dashboard (`apps/web`).

## 1. Create Supabase Project & Apply Schema
1. Create a free project at https://supabase.com.
2. Open **SQL Editor → New Query** and run [`migrations/0001_gritlog_v11_schema.sql`](./migrations/0001_gritlog_v11_schema.sql).
   - Creates all **19 user-scoped tables** (`user_settings` + 18 synced `v11` tables).
   - Enables **Row Level Security (RLS)** so every user can only access rows matching `auth.uid()`.

## 2. Enable Google OAuth
1. In **Google Cloud Console → APIs & Services → Credentials**, create an **OAuth 2.0 Client ID (Web application)**:
   - Authorized redirect URI: `https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback`
2. In **Supabase → Authentication → Providers → Google**, enable Google and paste your **Client ID** and **Client Secret**.
3. In **Supabase → Authentication → URL Configuration → Redirect URLs**, keep **Site URL** as `https://gritlog.vercel.app` and add:
   - `https://gritlog.vercel.app/auth/callback`
   - `http://localhost:3000/auth/callback`
   - `gritlog://auth/callback`
   - `gritlog://**`
   - `exp://**`

> **Expo Go note:** Supabase GoTrue rejects non-loopback raw IP hosts (`192.168.x.x`) before checking `exp://**`, so `apps/mobile` automatically rewrites Expo Go LAN hosts to `exp://127.0.0.1:<port>/--/auth/callback` (run `adb reverse tcp:8081 tcp:8081` on emulators). Standalone/EAS preview APKs use `gritlog://auth/callback` natively.

## 3. Configure Environment Variables
- **Web (`apps/web/.env.local`)** — copy from `apps/web/.env.example`:
  ```env
  NEXT_PUBLIC_SUPABASE_URL=https://<YOUR-PROJECT-REF>.supabase.co
  NEXT_PUBLIC_SUPABASE_ANON_KEY=<YOUR-ANON-KEY>
  NEXT_PUBLIC_APK_DOWNLOAD_URL=https://github.com/codexAbhi007/gritlog/releases/latest
  ```
- **Mobile (`apps/mobile/.env`)** — copy from `apps/mobile/.env.example`:
  ```env
  EXPO_PUBLIC_SUPABASE_URL=https://<YOUR-PROJECT-REF>.supabase.co
  EXPO_PUBLIC_SUPABASE_ANON_KEY=<YOUR-ANON-KEY>
  ```

> **Note:** Until `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, `apps/web` runs cleanly with a full interactive **Demo Workspace** (real 897 exercises, sample workouts, habits, nutrition & analytics) so you can preview every screen immediately.
