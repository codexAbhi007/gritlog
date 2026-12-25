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
];
