-- ============================================================================
-- gritlog — Universal PostgreSQL Cloud Schema (1:1 mirror of SQLite v11)
-- Run in Supabase SQL Editor (or `supabase db push`).
-- All user-owned tables enforce Row Level Security (RLS) scoped to auth.uid().
-- Note: The 897 seeded exercises and 30 seeded foods remain bundled locally
-- in both apps/mobile and apps/web; only custom/modified records sync here.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Account Settings & Profile Snapshot
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  profile_json jsonb,
  theme_json jsonb,
  tracking_settings_json jsonb,
  workout_settings_json jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- 2. Custom / Modified Exercises (DB v1 + v2)
create table if not exists public.exercises (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  muscle_group text not null,
  primary_muscles_json jsonb not null default '[]'::jsonb,
  secondary_muscles_json jsonb not null default '[]'::jsonb,
  equipment text,
  level text,
  force text,
  mechanic text,
  category text,
  tracking_type text not null default 'weight_reps',
  is_pin_loaded integer not null default 0,
  machine_brand text,
  default_load_mode text not null default 'weight',
  images_json jsonb not null default '[]'::jsonb,
  instructions_json jsonb not null default '[]'::jsonb,
  form_notes text,
  source text not null default 'custom',
  version integer not null default 1,
  sync_status text not null default 'synced',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- 3. Routines & Splits (DB v3 + v4)
create table if not exists public.routines (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  description text,
  is_active integer not null default 0,
  rest_enabled integer not null default 0,
  rest_between_sets_sec integer not null default 0,
  rest_between_exercises_sec integer not null default 0,
  weekly_schedule_json jsonb not null default '{}'::jsonb,
  source text not null default 'custom',
  version integer not null default 1,
  sync_status text not null default 'synced',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.routine_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  routine_id text not null,
  title text not null,
  focus_areas text,
  sort_order integer not null default 0,
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.routine_exercises (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  routine_day_id text not null,
  exercise_id text not null,
  sort_order integer not null default 0,
  sets_json jsonb not null default '[]'::jsonb,
  notes text,
  custom_rest_sec integer,
  superset_group text,
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- 4. Periodized Programs & Phases (DB v7)
create table if not exists public.programs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  description text,
  is_active integer not null default 0,
  source text not null default 'engine',
  goal text not null default 'build_muscle',
  experience_level text not null default 'beginner',
  equipment_access text not null default 'full_gym',
  days_per_week integer not null default 4,
  start_local_date text not null,
  total_weeks integer not null default 8,
  version integer not null default 1,
  sync_status text not null default 'synced',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.program_phases (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  program_id text not null,
  routine_id text not null,
  phase_name text not null,
  phase_order integer not null default 0,
  duration_weeks integer not null default 4,
  target_rir text,
  volume_multiplier double precision not null default 1.0,
  rep_range_hint text,
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- 5. Workout Sessions & Exercise Logs (DB v1 + v3)
create table if not exists public.workout_sessions (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  routine_id text,
  routine_day_id text,
  title text not null,
  started_at_utc timestamptz not null,
  finished_at_utc timestamptz,
  duration_seconds integer not null default 0,
  local_date text not null,
  total_sets integer not null default 0,
  completed_sets integer not null default 0,
  total_volume_grams integer not null default 0,
  notes text,
  version integer not null default 1,
  sync_status text not null default 'synced',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.exercise_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  exercise_id text not null,
  session_id text,
  tracking_type text not null,
  load_mode text,
  weight_grams integer,
  pin_number double precision,
  display_unit text,
  reps integer,
  duration_seconds integer,
  distance_meters integer,
  rpe double precision,
  notes text,
  set_type text not null default 'normal',
  set_order integer not null default 1,
  completed integer not null default 1,
  performed_at_utc timestamptz not null,
  local_date text not null,
  version integer not null default 1,
  sync_status text not null default 'synced',
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- 6. Nutrition / Fuel & Macros (DB v8)
create table if not exists public.foods (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  serving_label text not null default '100g',
  calories integer not null default 0,
  protein_g double precision not null default 0,
  carbs_g double precision not null default 0,
  fat_g double precision not null default 0,
  source text not null default 'custom',
  version integer not null default 1,
  sync_status text not null default 'synced',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.meals (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  local_date text not null,
  name text not null,
  tag text,
  meal_time_hhmm text not null default '12:00',
  notes text,
  version integer not null default 1,
  sync_status text not null default 'synced',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.meal_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  meal_id text not null,
  food_id text,
  name text not null,
  serving_label text not null default '1 serving',
  servings double precision not null default 1,
  calories integer not null default 0,
  protein_g double precision not null default 0,
  carbs_g double precision not null default 0,
  fat_g double precision not null default 0,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- 7. Reminders & Hydration (DB v5)
-- Web updates `enabled`, times, and schedule; Android pulls & schedules real OS notifications.
create table if not exists public.reminders (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  template_key text not null default 'custom',
  title text not null,
  body text,
  enabled integer not null default 0,
  schedule_type text not null default 'daily_time',
  interval_minutes integer,
  start_hour integer not null default 8,
  start_minute integer not null default 0,
  end_hour integer not null default 22,
  end_minute integer not null default 0,
  days_json jsonb not null default '[0,1,2,3,4,5,6]'::jsonb,
  target_value integer,
  version integer not null default 1,
  sync_status text not null default 'synced',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.hydration_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  amount_ml integer not null,
  logged_at_utc timestamptz not null,
  local_date text not null,
  version integer not null default 1,
  sync_status text not null default 'synced',
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- 8. Body Metrics & Composition (DB v6 + v10)
create table if not exists public.body_metrics_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  local_date text not null,
  recorded_at_utc timestamptz not null,
  weight_grams integer not null,
  height_cm double precision not null,
  waist_cm double precision,
  body_fat_pct double precision,
  body_fat_type text not null default 'average',
  muscle_rate_pct double precision,
  body_water_pct double precision,
  bone_mass_grams integer,
  visceral_fat integer,
  steps integer,
  notes text,
  version integer not null default 1,
  sync_status text not null default 'synced',
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- 9. Daily Vitals (DB v9)
create table if not exists public.step_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  local_date text not null,
  steps integer not null,
  source text not null default 'manual',
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.heart_rate_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  local_date text not null,
  bpm integer not null,
  context text not null default 'resting',
  notes text,
  recorded_at_utc timestamptz not null,
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- 10. Habit Tracker (DB v11)
-- Web updates `reminder_enabled` / `reminder_times_json`; Android fires real alarms/notifications.
create table if not exists public.habits (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  kind text not null default 'tick',
  direction text not null default 'build',
  repeat_goal text not null default 'daily',
  target_value double precision not null default 1,
  unit text,
  category text not null default 'Discipline',
  icon text not null default 'check',
  color text not null default '#C8F135',
  reminder_enabled integer not null default 0,
  reminder_times_json jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  archived integer not null default 0,
  version integer not null default 1,
  sync_status text not null default 'synced',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.habit_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  habit_id text not null,
  local_date text not null,
  value double precision not null default 1,
  notes text,
  logged_at_utc timestamptz not null,
  version integer not null default 1,
  sync_status text not null default 'synced',
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ============================================================================
-- Performance Indexes
-- ============================================================================
create index if not exists idx_ws_user_date on public.workout_sessions (user_id, local_date desc);
create index if not exists idx_el_user_session on public.exercise_logs (user_id, session_id);
create index if not exists idx_el_user_exercise on public.exercise_logs (user_id, exercise_id, performed_at_utc desc);
create index if not exists idx_bm_user_date on public.body_metrics_logs (user_id, local_date desc);
create index if not exists idx_hyd_user_date on public.hydration_logs (user_id, local_date desc);
create index if not exists idx_meals_user_date on public.meals (user_id, local_date desc);
create index if not exists idx_mi_user_meal on public.meal_items (user_id, meal_id);
create index if not exists idx_steps_user_date on public.step_logs (user_id, local_date desc);
create index if not exists idx_hr_user_recorded on public.heart_rate_logs (user_id, recorded_at_utc desc);
create index if not exists idx_hl_user_habit_date on public.habit_logs (user_id, habit_id, local_date desc);

-- ============================================================================
-- Row Level Security (Strict per-user isolation)
-- ============================================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'user_settings',
    'exercises',
    'routines',
    'routine_days',
    'routine_exercises',
    'programs',
    'program_phases',
    'workout_sessions',
    'exercise_logs',
    'foods',
    'meals',
    'meal_items',
    'reminders',
    'hydration_logs',
    'body_metrics_logs',
    'step_logs',
    'heart_rate_logs',
    'habits',
    'habit_logs'
  ];
begin
  foreach tbl in array tables loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('revoke all on public.%I from anon;', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated;', tbl);
    execute format('drop policy if exists %I on public.%I;', tbl || '_owner_all', tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);',
      tbl || '_owner_all',
      tbl
    );
  end loop;
end $$;
