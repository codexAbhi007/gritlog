import * as SQLite from 'expo-sqlite';

import { MIGRATIONS } from './migrations';

interface SeedExercise {
  id: string;
  name: string;
  muscleGroup: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string | null;
  level: string | null;
  force: string | null;
  mechanic: string | null;
  category: string | null;
  trackingType: string;
  isPinLoaded: boolean;
  images: string[];
  instructions: string[];
}

const DB_NAME = 'gritlog.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    await runMigrations(db);
    await seedOfflineExercisesIfNeeded(db);
    dbInstance = db;
    return db;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const rows = await db.getAllAsync<{ version: number }>(
    'SELECT version FROM schema_migrations',
  );
  const applied = new Set(rows.map((r) => r.version));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;

    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      await db.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        [migration.version, migration.name, new Date().toISOString()],
      );
    });
  }
}

async function seedOfflineExercisesIfNeeded(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM exercises WHERE source = 'seed'",
  );
  const seedList = require('../../assets/data/exercises.seed.json') as SeedExercise[];

  // Backfill image paths on existing v1 seeded databases (safe idempotent upgrade for v2)
  if (row && row.cnt > 0) {
    const missing = await db.getFirstAsync<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM exercises WHERE source = 'seed' AND (images_json IS NULL OR images_json = '[]')",
    );
    if (missing && missing.cnt > 0) {
      await db.withTransactionAsync(async () => {
        const stmt = await db.prepareAsync(
          'UPDATE exercises SET images_json = ? WHERE id = ?',
        );
        try {
          for (const ex of seedList) {
            if (ex.images && ex.images.length > 0) {
              await stmt.executeAsync([JSON.stringify(ex.images), ex.id]);
            }
          }
        } finally {
          await stmt.finalizeAsync();
        }
      });
    }
    return;
  }

  // Bundled offline JSON from yuhonas/free-exercise-db (zero API calls for catalog data)
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(`
      INSERT OR IGNORE INTO exercises (
        id, name, muscle_group, primary_muscles_json, secondary_muscles_json,
        equipment, level, force, mechanic, category,
        tracking_type, is_pin_loaded, machine_brand, default_load_mode,
        images_json, instructions_json, form_notes, source, version, sync_status,
        created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    try {
      for (const ex of seedList) {
        await stmt.executeAsync([
          ex.id,
          ex.name,
          ex.muscleGroup,
          JSON.stringify(ex.primaryMuscles ?? []),
          JSON.stringify(ex.secondaryMuscles ?? []),
          ex.equipment ?? null,
          ex.level ?? null,
          ex.force ?? null,
          ex.mechanic ?? null,
          ex.category ?? null,
          ex.trackingType ?? 'weight_reps',
          ex.isPinLoaded ? 1 : 0,
          null,
          'weight',
          JSON.stringify(ex.images ?? []),
          JSON.stringify(ex.instructions ?? []),
          null,
          'seed',
          1,
          'local_only',
          now,
          now,
          null,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });
}
