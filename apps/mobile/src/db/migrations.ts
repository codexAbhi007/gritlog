export interface Migration {
  version: number;
  name: string;
  sql: string;
}

/**
 * Append-only universal migrations (SQLite syntax mirroring PostgreSQL types 1:1).
 * NEVER edit a shipped migration in place — always append a new sequential version.
 */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: '0001_create_exercises_and_logs',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS exercises (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        muscle_group TEXT NOT NULL,
        primary_muscles_json TEXT NOT NULL DEFAULT '[]',
        secondary_muscles_json TEXT NOT NULL DEFAULT '[]',
        equipment TEXT,
        level TEXT,
        force TEXT,
        mechanic TEXT,
        category TEXT,
        tracking_type TEXT NOT NULL DEFAULT 'weight_reps',
        is_pin_loaded INTEGER NOT NULL DEFAULT 0,
        machine_brand TEXT,
        default_load_mode TEXT NOT NULL DEFAULT 'weight',
        instructions_json TEXT NOT NULL DEFAULT '[]',
        form_notes TEXT,
        source TEXT NOT NULL DEFAULT 'custom',
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_exercises_name
        ON exercises (name COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_exercises_muscle_group
        ON exercises (muscle_group);
      CREATE INDEX IF NOT EXISTS idx_exercises_equipment
        ON exercises (equipment);
      CREATE INDEX IF NOT EXISTS idx_exercises_pin_loaded
        ON exercises (is_pin_loaded);

      CREATE TABLE IF NOT EXISTS exercise_logs (
        id TEXT PRIMARY KEY NOT NULL,
        exercise_id TEXT NOT NULL,
        tracking_type TEXT NOT NULL,
        load_mode TEXT,
        weight_grams INTEGER,
        pin_number REAL,
        display_unit TEXT,
        reps INTEGER,
        duration_seconds INTEGER,
        distance_meters INTEGER,
        rpe REAL,
        notes TEXT,
        performed_at_utc TEXT NOT NULL,
        local_date TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        deleted_at TEXT,
        FOREIGN KEY (exercise_id) REFERENCES exercises (id)
      );

      CREATE INDEX IF NOT EXISTS idx_exercise_logs_exercise_date
        ON exercise_logs (exercise_id, performed_at_utc DESC);
      CREATE INDEX IF NOT EXISTS idx_exercise_logs_local_date
        ON exercise_logs (local_date);
    `,
  },
  {
    version: 2,
    name: '0002_add_exercise_images',
    sql: `
      ALTER TABLE exercises
      ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]';
    `,
  },
  {
    version: 3,
    name: '0003_create_routines_and_workouts',
    sql: `
      CREATE TABLE IF NOT EXISTS routines (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        is_active INTEGER NOT NULL DEFAULT 0,
        weekly_schedule_json TEXT NOT NULL DEFAULT '{}',
        source TEXT NOT NULL DEFAULT 'custom',
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_routines_active
        ON routines (is_active);

      CREATE TABLE IF NOT EXISTS routine_days (
        id TEXT PRIMARY KEY NOT NULL,
        routine_id TEXT NOT NULL,
        title TEXT NOT NULL,
        focus_areas TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        deleted_at TEXT,
        FOREIGN KEY (routine_id) REFERENCES routines (id)
      );

      CREATE INDEX IF NOT EXISTS idx_routine_days_routine
        ON routine_days (routine_id, sort_order);

      CREATE TABLE IF NOT EXISTS routine_exercises (
        id TEXT PRIMARY KEY NOT NULL,
        routine_day_id TEXT NOT NULL,
        exercise_id TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        sets_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT,
        deleted_at TEXT,
        FOREIGN KEY (routine_day_id) REFERENCES routine_days (id),
        FOREIGN KEY (exercise_id) REFERENCES exercises (id)
      );

      CREATE INDEX IF NOT EXISTS idx_routine_exercises_day
        ON routine_exercises (routine_day_id, sort_order);

      CREATE TABLE IF NOT EXISTS workout_sessions (
        id TEXT PRIMARY KEY NOT NULL,
        routine_id TEXT,
        routine_day_id TEXT,
        title TEXT NOT NULL,
        started_at_utc TEXT NOT NULL,
        finished_at_utc TEXT,
        duration_seconds INTEGER NOT NULL DEFAULT 0,
        local_date TEXT NOT NULL,
        total_sets INTEGER NOT NULL DEFAULT 0,
        completed_sets INTEGER NOT NULL DEFAULT 0,
        total_volume_grams INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_workout_sessions_date
        ON workout_sessions (started_at_utc DESC);
      CREATE INDEX IF NOT EXISTS idx_workout_sessions_local_date
        ON workout_sessions (local_date);

      ALTER TABLE exercise_logs ADD COLUMN session_id TEXT;
      ALTER TABLE exercise_logs ADD COLUMN set_type TEXT NOT NULL DEFAULT 'normal';
      ALTER TABLE exercise_logs ADD COLUMN set_order INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE exercise_logs ADD COLUMN completed INTEGER NOT NULL DEFAULT 1;

      CREATE INDEX IF NOT EXISTS idx_exercise_logs_session
        ON exercise_logs (session_id, set_order);
    `,
  },
  {
    version: 4,
    name: '0004_add_rest_timers_and_supersets',
    sql: `
      ALTER TABLE routines ADD COLUMN rest_enabled INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE routines ADD COLUMN rest_between_sets_sec INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE routines ADD COLUMN rest_between_exercises_sec INTEGER NOT NULL DEFAULT 0;

      ALTER TABLE routine_exercises ADD COLUMN custom_rest_sec INTEGER;
      ALTER TABLE routine_exercises ADD COLUMN superset_group TEXT;
    `,
  },
  {
    version: 5,
    name: '0005_create_reminders_and_hydration',
    sql: `
      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY NOT NULL,
        template_key TEXT NOT NULL DEFAULT 'custom',
        title TEXT NOT NULL,
        body TEXT,
        enabled INTEGER NOT NULL DEFAULT 0,
        schedule_type TEXT NOT NULL DEFAULT 'daily_time',
        interval_minutes INTEGER,
        start_hour INTEGER NOT NULL DEFAULT 8,
        start_minute INTEGER NOT NULL DEFAULT 0,
        end_hour INTEGER NOT NULL DEFAULT 22,
        end_minute INTEGER NOT NULL DEFAULT 0,
        days_json TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
        target_value INTEGER,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_reminders_enabled
        ON reminders (enabled);

      CREATE TABLE IF NOT EXISTS hydration_logs (
        id TEXT PRIMARY KEY NOT NULL,
        amount_ml INTEGER NOT NULL,
        logged_at_utc TEXT NOT NULL,
        local_date TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_hydration_logs_local_date
        ON hydration_logs (local_date);
    `,
  },
  {
    version: 6,
    name: '0006_create_body_metrics_logs',
    sql: `
      CREATE TABLE IF NOT EXISTS body_metrics_logs (
        id TEXT PRIMARY KEY NOT NULL,
        local_date TEXT NOT NULL,
        recorded_at_utc TEXT NOT NULL,
        weight_grams INTEGER NOT NULL,
        height_cm REAL NOT NULL,
        waist_cm REAL,
        body_fat_pct REAL,
        muscle_rate_pct REAL,
        body_water_pct REAL,
        bone_mass_grams INTEGER,
        visceral_fat INTEGER,
        steps INTEGER,
        notes TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_body_metrics_local_date
        ON body_metrics_logs (local_date DESC);
    `,
  },
  {
    version: 7,
    name: '0007_create_programs_and_phases',
    sql: `
      CREATE TABLE IF NOT EXISTS programs (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        is_active INTEGER NOT NULL DEFAULT 0,
        source TEXT NOT NULL DEFAULT 'engine',
        goal TEXT NOT NULL DEFAULT 'build_muscle',
        experience_level TEXT NOT NULL DEFAULT 'beginner',
        equipment_access TEXT NOT NULL DEFAULT 'full_gym',
        days_per_week INTEGER NOT NULL DEFAULT 4,
        start_local_date TEXT NOT NULL,
        total_weeks INTEGER NOT NULL DEFAULT 8,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_programs_active
        ON programs (is_active);

      CREATE TABLE IF NOT EXISTS program_phases (
        id TEXT PRIMARY KEY NOT NULL,
        program_id TEXT NOT NULL,
        routine_id TEXT NOT NULL,
        phase_name TEXT NOT NULL,
        phase_order INTEGER NOT NULL DEFAULT 0,
        duration_weeks INTEGER NOT NULL DEFAULT 4,
        target_rir TEXT,
        volume_multiplier REAL NOT NULL DEFAULT 1.0,
        rep_range_hint TEXT,
        deleted_at TEXT,
        FOREIGN KEY (program_id) REFERENCES programs (id),
        FOREIGN KEY (routine_id) REFERENCES routines (id)
      );

      CREATE INDEX IF NOT EXISTS idx_program_phases_program
        ON program_phases (program_id, phase_order);
    `,
  },
  {
    version: 8,
    name: '0008_create_nutrition_tables',
    sql: `
      CREATE TABLE IF NOT EXISTS foods (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        serving_label TEXT NOT NULL DEFAULT '100g',
        calories INTEGER NOT NULL DEFAULT 0,
        protein_g REAL NOT NULL DEFAULT 0,
        carbs_g REAL NOT NULL DEFAULT 0,
        fat_g REAL NOT NULL DEFAULT 0,
        source TEXT NOT NULL DEFAULT 'custom',
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_foods_name
        ON foods (name);

      CREATE TABLE IF NOT EXISTS meals (
        id TEXT PRIMARY KEY NOT NULL,
        local_date TEXT NOT NULL,
        name TEXT NOT NULL,
        tag TEXT,
        meal_time_hhmm TEXT NOT NULL DEFAULT '12:00',
        notes TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_meals_local_date
        ON meals (local_date);

      CREATE TABLE IF NOT EXISTS meal_items (
        id TEXT PRIMARY KEY NOT NULL,
        meal_id TEXT NOT NULL,
        food_id TEXT,
        name TEXT NOT NULL,
        serving_label TEXT NOT NULL DEFAULT '1 serving',
        servings REAL NOT NULL DEFAULT 1,
        calories INTEGER NOT NULL DEFAULT 0,
        protein_g REAL NOT NULL DEFAULT 0,
        carbs_g REAL NOT NULL DEFAULT 0,
        fat_g REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        deleted_at TEXT,
        FOREIGN KEY (meal_id) REFERENCES meals (id)
      );

      CREATE INDEX IF NOT EXISTS idx_meal_items_meal
        ON meal_items (meal_id);
    `,
  },
  {
    version: 9,
    name: '0009_create_daily_vitals_tables',
    sql: `
      CREATE TABLE IF NOT EXISTS step_logs (
        id TEXT PRIMARY KEY NOT NULL,
        local_date TEXT NOT NULL,
        steps INTEGER NOT NULL,
        source TEXT NOT NULL DEFAULT 'manual',
        created_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_step_logs_local_date
        ON step_logs (local_date DESC);

      CREATE TABLE IF NOT EXISTS heart_rate_logs (
        id TEXT PRIMARY KEY NOT NULL,
        local_date TEXT NOT NULL,
        bpm INTEGER NOT NULL,
        context TEXT NOT NULL DEFAULT 'resting',
        notes TEXT,
        recorded_at_utc TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_heart_rate_logs_recorded
        ON heart_rate_logs (recorded_at_utc DESC);
    `,
  },
  {
    version: 10,
    name: '0010_add_body_fat_type',
    sql: `
      ALTER TABLE body_metrics_logs
        ADD COLUMN body_fat_type TEXT NOT NULL DEFAULT 'average';
    `,
  },
  {
    version: 11,
    name: '0011_create_habit_tracker_tables',
    sql: `
      CREATE TABLE IF NOT EXISTS habits (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'tick',
        direction TEXT NOT NULL DEFAULT 'build',
        repeat_goal TEXT NOT NULL DEFAULT 'daily',
        target_value REAL NOT NULL DEFAULT 1,
        unit TEXT,
        category TEXT NOT NULL DEFAULT 'Health',
        icon TEXT NOT NULL DEFAULT 'check',
        color TEXT NOT NULL DEFAULT '#5FD68D',
        reminder_enabled INTEGER NOT NULL DEFAULT 0,
        reminder_times_json TEXT NOT NULL DEFAULT '[]',
        sort_order INTEGER NOT NULL DEFAULT 0,
        archived INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_habits_kind_archived
        ON habits (kind, archived);

      CREATE TABLE IF NOT EXISTS habit_logs (
        id TEXT PRIMARY KEY NOT NULL,
        habit_id TEXT NOT NULL,
        local_date TEXT NOT NULL,
        value REAL NOT NULL DEFAULT 1,
        notes TEXT,
        logged_at_utc TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        sync_status TEXT NOT NULL DEFAULT 'local_only',
        deleted_at TEXT,
        FOREIGN KEY (habit_id) REFERENCES habits (id)
      );

      CREATE INDEX IF NOT EXISTS idx_habit_logs_habit_date
        ON habit_logs (habit_id, local_date DESC);
      CREATE INDEX IF NOT EXISTS idx_habit_logs_local_date
        ON habit_logs (local_date);
    `,
  },
];
