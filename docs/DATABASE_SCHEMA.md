# Gritlog — Universal Database Schema & Migrations

> **Version:** `v11` (Exercise Catalog, Routines, Rest Timers, Workouts, Reminders, Hydration, Body Analytics & Fat Type, Periodized Programs, Fuel/Nutrition, Daily Vitals & Habit Tracker)
> **Local Engine (Android):** `expo-sqlite` (WAL mode, transactional migrations)
> **Future Cloud Engine (Vercel Web):** PostgreSQL (1:1 portable types & naming)
> **Offline Seed:** `yuhonas/free-exercise-db` catalog (897 exercises) bundled locally in `apps/mobile/assets/data/exercises.seed.json` (**zero API calls for catalog data**)
> **Exercise Photos:** Relative paths stored in `images_json` (e.g. `["3_4_Sit-Up/0.jpg", "3_4_Sit-Up/1.jpg"]`) and loaded lazily with local disk caching (`expo-file-system` → `Paths.cache/exercise_images`) from `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/<path>` via `ExerciseImage.tsx` (loading spinner, 12s timeout, error reason & Retry button; keeps ~95.7 MB of raw JPEGs out of the Android APK).

---

## 1. Universal Portability Principles (SQLite ↔ PostgreSQL)

Every table in Gritlog obeys these strict cross-engine rules so migrating to PostgreSQL for the Next.js web platform requires **zero app-layer rewrites**:

| Concept | SQLite Type (`apps/mobile`) | PostgreSQL Type (Future Web) | Rule |
| :--- | :--- | :--- | :--- |
| Primary Keys | `TEXT` | `TEXT` / `UUID` | Client-generated IDs (deterministic slugs for seeded exercises, UUID-style IDs for custom exercises & logs). |
| Booleans | `INTEGER (0 \| 1)` | `BOOLEAN` | Mapped cleanly inside repository adapters. |
| Timestamps | `TEXT` (UTC ISO-8601) | `TIMESTAMPTZ` | Stored in UTC ISO-8601; event logs also store `local_date` (`YYYY-MM-DD`). |
| Lists (muscles, instructions) | `TEXT` (JSON array) | `JSONB` | Serialized cleanly at the repository boundary. |
| Physical Units | `INTEGER` / `REAL` SI | `INTEGER` / `DOUBLE PRECISION` | Weight in **`weight_grams`** (`INTEGER`), distance in **`distance_meters`** (`INTEGER`), time in **`duration_seconds`** (`INTEGER`). |
| Pin-Loaded Stacks | `pin_number REAL` | `DOUBLE PRECISION` | Nullable; supports integer pins (`4`) and half-plate pins (`4.5`) for unlabeled gym machine stacks! |
| Soft Deletes | `deleted_at TEXT NULL` | `TIMESTAMPTZ NULL` | Tombstone deletion so future multi-device sync propagates deletes cleanly. |
| Sync Metadata | `version`, `sync_status` | `version`, `sync_status` | `'local_only' \| 'pending' \| 'synced'` ready for future outbox sync. |

---

## 2. Tracking Types (Canonical Enum — All 9)

Every exercise declares a `tracking_type` controlling which fields appear during logging and analytics:

| Value | Label | Logged Inputs |
| :--- | :--- | :--- |
| `weight_reps` | Weight + Reps | Weight (or Pin #) + Reps |
| `weight_time` | Weight + Time | Weight (or Pin #) + Duration (sec) |
| `distance_time` | Distance + Time | Distance (m/km) + Duration (sec) |
| `weight_distance` | Weight + Distance | Weight (or Pin #) + Distance (m/km) |
| `weight_reps_distance` | Weight + Reps + Distance | Weight (or Pin #) + Reps + Distance (m/km) |
| `weight_only` | Weight Only | Weight (or Pin #) |
| `reps_only` | Reps Only | Reps |
| `time_only` | Time Only | Duration (sec) |
| `distance_only` | Distance Only | Distance (m/km) |

---

## 3. Pin-Loaded Machine Support (Unlabeled Weight Stacks)

Many commercial gym machines lack weight labels on the stack (just numbered holes: `Pin 1`, `Pin 2`, …, `Pin 15`, or half-plate add-ons `Pin 4.5`).

- On **`exercises`**:
  - `is_pin_loaded` (`0 | 1`): marks the exercise as a selectorized / pin-loaded gym machine (user can toggle this when adding or editing any exercise).
  - `machine_brand` (`TEXT NULL`): optional brand/station identifier (e.g., `"Life Fitness"`, `"Hammer Strength"`, `"Cable Tower 2"`).
  - `default_load_mode` (`'weight' | 'pin'`): preferred logging input mode (defaults to `'pin'` only if user toggles it; users can switch live on every set!).
- On **`exercise_logs`**:
  - `load_mode` (`'weight' | 'pin' | NULL`): records *how* this exact set was logged.
  - `weight_grams` (`INTEGER NULL`): filled when logged by weight (`kg` or `lb` converted canonically to grams!).
  - `pin_number` (`REAL NULL`): filled when logged by pin slot (e.g., `6` or `6.5`!).
  - `display_unit` (`TEXT NULL`): `'kg' | 'lb' | 'pin'` snapshot for UI fidelity.

---

## 4. Tables (Migrations `v1` → `v11`)

1. **`schema_migrations`** — Tracks applied migration versions (`version`, `name`, `applied_at`).
2. **`exercises`** — Unified catalog of **897 offline-seeded exercises** (`source = 'seed'`) plus user-created custom exercises (`source = 'custom'`), editable in-place with revision tracking (`version`, `updated_at`, `deleted_at`, `sync_status`).
   - Added in `v2` (`0002_add_exercise_images`): **`images_json TEXT NOT NULL DEFAULT '[]'`** storing relative Start/Peak photo paths from `free-exercise-db`. Existing v1 databases auto-backfill on boot.
3. **`routines`** *(added in `v3`, extended in `v4`)* — Named splits (e.g. `6 Day PPL`, `Upper Lower Split`, custom) with `is_active` toggle (single active weekly routine) and `weekly_schedule_json` mapping `mon..sun` → `routine_day_id | null`.
   - Added in `v4` (`0004_add_rest_timers_and_supersets`): **`rest_enabled INTEGER NOT NULL DEFAULT 0`**, **`rest_between_sets_sec INTEGER NOT NULL DEFAULT 0`**, **`rest_between_exercises_sec INTEGER NOT NULL DEFAULT 0`** (universal rest timer initialized OFF / 0s).
4. **`routine_days`** *(added in `v3`)* — Ordered training days within a routine (`title`, `focus_areas`, `sort_order`).
5. **`routine_exercises`** *(added in `v3`, extended in `v4`)* — Exercises assigned to a day (`exercise_id` FK referencing any seeded or custom exercise, `sort_order`, `sets_json` with planned target load/pin #, reps, optional **`targetRepsMax`** for Rep Ranges, time, distance, and `setType: warmup | normal | drop | failure`).
   - Added in `v4` (`0004_add_rest_timers_and_supersets`): **`custom_rest_sec INTEGER`** (nullable per-exercise override; `NULL` inherits the routine's universal rest default) and **`superset_group TEXT`** (shared group ID pairing adjacent exercises into a superset).
6. **`workout_sessions`** *(added in `v3`)* — Completed workout history records (`routine_id`, `routine_day_id`, `title`, `started_at_utc`, `finished_at_utc`, `duration_seconds`, `local_date`, `total_sets`, `completed_sets`, `total_volume_grams`, `notes`).
7. **`exercise_logs`** — Append-only individual logged sets linked via `exercise_id` **and `session_id`** *(added in `v3` along with `set_type`, `set_order`, `completed`)*, storing `tracking_type` snapshot, `load_mode`, `weight_grams`, `pin_number`, `reps`, `duration_seconds`, `distance_meters`, `rpe`, `notes`, `performed_at_utc`, `local_date`, `deleted_at`, `sync_status`.
8. **`reminders`** *(added in `v5` — `0005_create_reminders_and_hydration`)* — Customizable local notification reminders (`template_key`: `'water' | 'creatine' | 'protein' | 'stretch' | 'sleep' | 'custom'`, `schedule_type`: `'interval' | 'daily_time'`, `interval_minutes`, `start_hour/minute`, `end_hour/minute`, `days_json`, optional `target_value` e.g. custom daily water ml override).
9. **`hydration_logs`** *(added in `v5`)* — Daily water intake entries (`amount_ml`, `logged_at_utc`, `local_date`, `deleted_at`, `sync_status`) synced across **`Today`** and **`Utilities`**.
10. **`body_metrics_logs`** *(added in `v6` — `0006_create_body_metrics_logs`, extended in `v10` — `0010_add_body_fat_type`)* — Historical body composition & smart-scale entries (`local_date`, `weight_grams`, `height_cm`, `waist_cm`, optional `body_fat_pct`, **`body_fat_type`: `'average' | 'subcutaneous' | 'visceral'`** *(default `'average'`)*, `muscle_rate_pct`, `body_water_pct`, `bone_mass_grams`, `visceral_fat`, legacy nullable `steps`, `notes`, `deleted_at`, `sync_status`) powering **`Analysis`** and syncing latest values to **`UserProfile`**. Steps live in dedicated **`step_logs`**.
11. **`programs`** *(added in `v7` — `0007_create_programs_and_phases`)* — Multi-routine periodized training programs (`id`, `name`, `description`, `is_active`, `source`: `'engine' | 'custom'`, `goal`, `experience_level`, `equipment_access`, `days_per_week`, `start_local_date`, `total_weeks`, `version`, `sync_status`, `created_at`, `updated_at`, `deleted_at`). Only **1 program** may have `is_active = 1` at once; when active, it drives **`Today`**.
12. **`program_phases`** *(added in `v7`)* — Ordered training phases linking a `program_id` to any real editable `routine_id` (`phase_name`, `phase_order`, `duration_weeks`, `target_rir`, `volume_multiplier`, `rep_range_hint`, `deleted_at`). Works seamlessly for both rule-generated plans and custom user-built phase chains.
13. **`foods`** *(added in `v8` — `0008_create_nutrition_tables`)* — Reusable offline food library seeded with 30 common everyday/gym/Indian staples (`source = 'seed'`) plus unlimited custom user foods (`source = 'custom'`).
14. **`meals`** *(added in `v8`)* — Daily meal entries (`local_date`, `name`, `tag`, `meal_time_hhmm`, `notes`, `deleted_at`, `sync_status`).
15. **`meal_items`** *(added in `v8`)* — Foods added to meals with `servings` multiplier and macro snapshot (`calories`, `protein_g`, `carbs_g`, `fat_g`) so historical logs stay immutable.
16. **`step_logs`** *(added in `v9` — `0009_create_daily_vitals_tables`)* — Daily manual step-count entries (`id`, `local_date`, `steps`, `source`, `created_at`, `deleted_at`) powering the opt-in **Step Count** tracker in **`Utilities`**, **`Quick Log`**, and **`Today`**.
17. **`heart_rate_logs`** *(added in `v9`)* — Daily BPM entries (`id`, `local_date`, `bpm`, `context`: `'resting' | 'general' | 'post_workout'`, `notes`, `recorded_at_utc`, `deleted_at`) powering the opt-in **Heart Rate** tracker in **`Utilities`**, **`Quick Log`**, and **`Today`**.
18. **`habits`** *(added in `v11` — `0011_create_habit_tracker_tables`)* — User-created daily/multiple/weekly habits (`id`, `name`, `kind`: `'tick' | 'measurable'`, `direction`: `'build' | 'quit'`, `repeat_goal`: `'daily' | 'multiple' | 'weekly'`, `target_value`, `unit`, `category`, `icon`, `color`, `reminder_enabled`, `reminder_times_json`, `sort_order`, `archived`, `version`, `sync_status`, `created_at`, `updated_at`, `deleted_at`) supporting multiple daily reminders with optional high-priority alarm channel.
19. **`habit_logs`** *(added in `v11`)* — Daily habit completion entries (`id`, `habit_id` FK → `habits(id)`, `local_date`, `value`, `notes`, `logged_at_utc`, `version`, `sync_status`, `deleted_at`) powering streaks and per-habit contribution heatmaps inside **`Utilities → Habit Tracker`**.

Indexed columns:
- `idx_exercises_name` (`exercises(name)`)
- `idx_exercises_muscle_group` (`exercises(muscle_group)`)
- `idx_exercises_equipment` (`exercises(equipment)`)
- `idx_exercise_logs_exercise_date` (`exercise_logs(exercise_id, performed_at_utc DESC)`)
- `idx_exercise_logs_local_date` (`exercise_logs(local_date)`)
- `idx_programs_active` (`programs(is_active, deleted_at)`)
- `idx_program_phases_program` (`program_phases(program_id, phase_order)`)
- `idx_step_logs_local_date` (`step_logs(local_date DESC)`)
- `idx_heart_rate_logs_recorded` (`heart_rate_logs(recorded_at_utc DESC)`)
- `idx_habits_kind_archived` (`habits(kind, archived)`)
- `idx_habit_logs_habit_date` (`habit_logs(habit_id, local_date DESC)`)
- `idx_habit_logs_local_date` (`habit_logs(local_date)`)

---

## 5. Canonical Workout Validity & Streak Rules

A recorded session only counts toward **stats, history metrics, streaks, and future RPG XP** when:
- `deleted_at IS NULL`
- `completed_sets >= 1` (at least one exercise set checked off)
- `duration_seconds >= 60` (at least **1 minute** of training time)

Streaks count consecutive local calendar days (`local_date`) with at least one valid workout session ending today (or yesterday if today hasn't been logged yet). With zero valid sessions, the dashboard displays **`0 DAYS`** (inactive muted pill).

---

## 6. Adding Future Migrations Safely
Add a new entry to `apps/mobile/src/db/migrations.ts` with the next sequential integer `version` (`2`, `3`, ...). Migrations execute atomically inside `db.withTransactionAsync(...)` on app boot and never run twice. Never edit an already-shipped migration in place.
