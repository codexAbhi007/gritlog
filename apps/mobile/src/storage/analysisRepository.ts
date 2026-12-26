import { getDatabase } from '../db/database';
import {
  calcBmi,
  calcBmr,
  calcIdealWeight,
  calcLeanBodyMass,
  calcOneRepMax,
} from '../domain/calculators';
import { createClientId, getLocalDateString } from '../domain/exercise';
import type { UserProfile } from '../domain/profile';

export type AnalysisRange = '1W' | '1M' | '3M' | '6M' | '1Y' | 'ALL';

export type BodyFatType = 'average' | 'subcutaneous' | 'visceral';

export const BODY_FAT_TYPE_LABELS: Record<BodyFatType, string> = {
  average: 'Average',
  subcutaneous: 'Subcutaneous',
  visceral: 'Visceral',
};

export interface BodyMetricsEntry {
  id: string;
  localDate: string;
  recordedAtUtc: string;
  weightKg: number;
  heightCm: number;
  waistCm: number | null;
  bodyFatPct: number | null;
  bodyFatType: BodyFatType;
  muscleRatePct: number | null;
  bodyWaterPct: number | null;
  boneMassKg: number | null;
  visceralFat: number | null;
  steps: number | null;
  notes: string | null;
}

export interface DerivedPhysiology {
  weightKg: number;
  bmi: number;
  bmiCategory: string;
  bmr: number;
  idealWeightKg: number;
  bodyFatPct: number;
  leanMassKg: number;
  fatMassKg: number;
  muscleRatePct: number;
  bodyWaterPct: number;
  boneMassKg: number;
  skeletalMuscleKg: number;
  visceralFat: number;
  ffmi: number;
  bodyScore: number;
}

export interface MuscleDistributionItem {
  muscleGroup: string;
  sets: number;
  pct: number;
}

export interface VolumePoint {
  label: string;
  localDate: string;
  volumeKg: number;
  sets: number;
  sessions: number;
}

export interface ExerciseCurvePoint {
  localDate: string;
  e1RmKg: number;
  bestWeightKg: number;
  reps: number;
}

export interface LoggedExerciseOption {
  exerciseId: string;
  name: string;
  points: number;
}

interface BodyMetricRow {
  id: string;
  local_date: string;
  recorded_at_utc: string;
  weight_grams: number;
  height_cm: number;
  waist_cm: number | null;
  body_fat_pct: number | null;
  body_fat_type: string | null;
  muscle_rate_pct: number | null;
  body_water_pct: number | null;
  bone_mass_grams: number | null;
  visceral_fat: number | null;
  steps: number | null;
  notes: string | null;
}

const roundDec1 = (n: number) => Math.round(n * 10) / 10;

export function derivePhysiology(
  entry: {
    weightKg: number;
    heightCm: number;
    bodyFatPct?: number | null;
    muscleRatePct?: number | null;
    bodyWaterPct?: number | null;
    boneMassKg?: number | null;
    visceralFat?: number | null;
  },
  profile: UserProfile,
): DerivedPhysiology {
  const w = Math.max(20, entry.weightKg || profile.weightKg);
  const h = Math.max(100, entry.heightCm || profile.heightCm);

  const bmiRes = calcBmi(w, h);
  const lbmRes = calcLeanBodyMass(profile.gender, w, h, entry.bodyFatPct ?? null);
  const bmrRes = calcBmr({
    gender: profile.gender,
    age: profile.age,
    weightKg: w,
    heightCm: h,
    bodyFatPct: lbmRes?.bodyFatPct ?? entry.bodyFatPct ?? null,
  });
  const idealRes = calcIdealWeight(profile.gender, h);

  const bodyFatPct = roundDec1(entry.bodyFatPct ?? lbmRes?.bodyFatPct ?? 18);
  const leanMassKg = roundDec1(w * (1 - bodyFatPct / 100));
  const fatMassKg = roundDec1(Math.max(0, w - leanMassKg));

  const isFemale = profile.gender === 'female';
  const estWaterPct = roundDec1(entry.bodyWaterPct ?? Math.max(40, Math.min(72, (leanMassKg / w) * 73)));
  const estBoneKg = roundDec1(entry.boneMassKg ?? Math.max(1.5, Math.min(5.5, leanMassKg * (isFemale ? 0.048 : 0.055))));
  const estMuscleRate = roundDec1(
    entry.muscleRatePct ?? Math.max(30, Math.min(82, ((leanMassKg - estBoneKg) / w) * 100 * 0.79)),
  );
  const skeletalMuscleKg = roundDec1(leanMassKg * (isFemale ? 0.44 : 0.49));
  const estVisceral =
    entry.visceralFat ??
    Math.max(1, Math.min(20, Math.round((bodyFatPct - (isFemale ? 12 : 6)) / 2.2) + 2));

  // Composite 0–100 Body Score (neutral, motivating baseline)
  let score = 70;
  const bmi = bmiRes?.bmi ?? 22;
  if (bmi >= 18.5 && bmi <= 24.9) score += 15;
  else if (bmi >= 17 && bmi <= 27.5) score += 8;
  const optimalBf = isFemale ? [16, 26] : [10, 20];
  if (bodyFatPct >= optimalBf[0] && bodyFatPct <= optimalBf[1]) score += 15;
  else if (bodyFatPct <= optimalBf[1] + 5) score += 7;
  score = Math.max(35, Math.min(100, Math.round(score)));

  return {
    weightKg: roundDec1(w),
    bmi: bmiRes?.bmi ?? 0,
    bmiCategory: bmiRes?.category ?? 'Normal Weight',
    bmr: bmrRes?.katch ?? bmrRes?.mifflin ?? 1600,
    idealWeightKg: idealRes?.averageKg ?? w,
    bodyFatPct,
    leanMassKg,
    fatMassKg,
    muscleRatePct: estMuscleRate,
    bodyWaterPct: estWaterPct,
    boneMassKg: estBoneKg,
    skeletalMuscleKg,
    visceralFat: estVisceral,
    ffmi: lbmRes?.ffmi ?? 19,
    bodyScore: score,
  };
}

function getCutoffDate(range: AnalysisRange): string | null {
  if (range === 'ALL') return null;
  const d = new Date();
  const days =
    range === '1W' ? 7 : range === '1M' ? 30 : range === '3M' ? 90 : range === '6M' ? 180 : 365;
  d.setDate(d.getDate() - days);
  return getLocalDateString(d);
}

function mapRow(r: BodyMetricRow): BodyMetricsEntry {
  return {
    id: r.id,
    localDate: r.local_date,
    recordedAtUtc: r.recorded_at_utc,
    weightKg: roundDec1(r.weight_grams / 1000),
    heightCm: r.height_cm,
    waistCm: r.waist_cm,
    bodyFatPct: r.body_fat_pct,
    bodyFatType:
      r.body_fat_type === 'subcutaneous' || r.body_fat_type === 'visceral'
        ? r.body_fat_type
        : 'average',
    muscleRatePct: r.muscle_rate_pct,
    bodyWaterPct: r.body_water_pct,
    boneMassKg: r.bone_mass_grams !== null ? roundDec1(r.bone_mass_grams / 1000) : null,
    visceralFat: r.visceral_fat,
    steps: r.steps,
    notes: r.notes,
  };
}

export async function ensureBaselineBodyMetric(profile: UserProfile): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) as cnt FROM body_metrics_logs WHERE deleted_at IS NULL',
  );
  if (row && row.cnt > 0) return;

  await addBodyMetricsLog({
    localDate: getLocalDateString(),
    weightKg: profile.weightKg,
    heightCm: profile.heightCm,
    waistCm: profile.waistCm,
    notes: 'Baseline from profile',
  });
}

export async function listBodyMetricsLogs(
  range: AnalysisRange = 'ALL',
): Promise<BodyMetricsEntry[]> {
  const db = await getDatabase();
  const cutoff = getCutoffDate(range);
  const rows = cutoff
    ? await db.getAllAsync<BodyMetricRow>(
        `SELECT * FROM body_metrics_logs
         WHERE deleted_at IS NULL AND local_date >= ?
         ORDER BY local_date ASC, recorded_at_utc ASC`,
        [cutoff],
      )
    : await db.getAllAsync<BodyMetricRow>(
        `SELECT * FROM body_metrics_logs
         WHERE deleted_at IS NULL
         ORDER BY local_date ASC, recorded_at_utc ASC`,
      );
  return rows.map(mapRow);
}

export interface AddBodyMetricsInput {
  localDate: string;
  weightKg: number;
  heightCm: number;
  waistCm?: number | null;
  bodyFatPct?: number | null;
  bodyFatType?: BodyFatType;
  muscleRatePct?: number | null;
  bodyWaterPct?: number | null;
  boneMassKg?: number | null;
  visceralFat?: number | null;
  steps?: number | null;
  notes?: string | null;
}

export async function addBodyMetricsLog(input: AddBodyMetricsInput): Promise<string> {
  const db = await getDatabase();
  const id = createClientId('bm');
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO body_metrics_logs (
      id, local_date, recorded_at_utc, weight_grams, height_cm, waist_cm,
      body_fat_pct, body_fat_type, muscle_rate_pct, body_water_pct, bone_mass_grams,
      visceral_fat, steps, notes, version, sync_status, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'local_only', NULL)`,
    [
      id,
      input.localDate || getLocalDateString(),
      now,
      Math.round(input.weightKg * 1000),
      roundDec1(input.heightCm),
      input.waistCm ?? null,
      input.bodyFatPct ?? null,
      input.bodyFatType ?? 'average',
      input.muscleRatePct ?? null,
      input.bodyWaterPct ?? null,
      input.boneMassKg !== null && input.boneMassKg !== undefined
        ? Math.round(input.boneMassKg * 1000)
        : null,
      input.visceralFat ?? null,
      input.steps ?? null,
      input.notes?.trim() || null,
    ],
  );
  return id;
}

export async function deleteBodyMetricsLog(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE body_metrics_logs SET deleted_at = ?, sync_status = 'pending' WHERE id = ?",
    [new Date().toISOString(), id],
  );
}

/* ----------------------------- Workout Analytics ----------------------------- */

export async function getWorkoutVolumeSeries(range: AnalysisRange): Promise<{
  points: VolumePoint[];
  totalSessions: number;
  totalVolumeKg: number;
  totalSets: number;
  totalDurationMin: number;
}> {
  const db = await getDatabase();
  const cutoff = getCutoffDate(range);

  const rows = cutoff
    ? await db.getAllAsync<{
        local_date: string;
        total_volume_grams: number;
        completed_sets: number;
        duration_seconds: number;
      }>(
        `SELECT local_date, total_volume_grams, completed_sets, duration_seconds
         FROM workout_sessions
         WHERE deleted_at IS NULL AND completed_sets >= 1 AND duration_seconds >= 60
           AND local_date >= ?
         ORDER BY local_date ASC`,
        [cutoff],
      )
    : await db.getAllAsync<{
        local_date: string;
        total_volume_grams: number;
        completed_sets: number;
        duration_seconds: number;
      }>(
        `SELECT local_date, total_volume_grams, completed_sets, duration_seconds
         FROM workout_sessions
         WHERE deleted_at IS NULL AND completed_sets >= 1 AND duration_seconds >= 60
         ORDER BY local_date ASC`,
      );

  const byDate = new Map<string, VolumePoint>();
  let totalVolumeGrams = 0;
  let totalSets = 0;
  let totalDurationSec = 0;

  for (const r of rows) {
    totalVolumeGrams += r.total_volume_grams;
    totalSets += r.completed_sets;
    totalDurationSec += r.duration_seconds;
    const prev = byDate.get(r.local_date);
    if (prev) {
      prev.volumeKg = roundDec1(prev.volumeKg + r.total_volume_grams / 1000);
      prev.sets += r.completed_sets;
      prev.sessions += 1;
    } else {
      byDate.set(r.local_date, {
        label: r.local_date.slice(5),
        localDate: r.local_date,
        volumeKg: roundDec1(r.total_volume_grams / 1000),
        sets: r.completed_sets,
        sessions: 1,
      });
    }
  }

  return {
    points: Array.from(byDate.values()),
    totalSessions: rows.length,
    totalVolumeKg: Math.round(totalVolumeGrams / 1000),
    totalSets,
    totalDurationMin: Math.round(totalDurationSec / 60),
  };
}

export async function getMuscleDistribution(
  range: AnalysisRange,
): Promise<MuscleDistributionItem[]> {
  const db = await getDatabase();
  const cutoff = getCutoffDate(range);

  const rows = cutoff
    ? await db.getAllAsync<{ muscle_group: string; sets: number }>(
        `SELECT e.muscle_group AS muscle_group, COUNT(el.id) AS sets
         FROM exercise_logs el
         INNER JOIN exercises e ON e.id = el.exercise_id
         INNER JOIN workout_sessions ws ON ws.id = el.session_id
         WHERE el.deleted_at IS NULL AND el.completed = 1
           AND ws.deleted_at IS NULL AND ws.completed_sets >= 1 AND ws.duration_seconds >= 60
           AND el.local_date >= ?
         GROUP BY e.muscle_group
         ORDER BY sets DESC`,
        [cutoff],
      )
    : await db.getAllAsync<{ muscle_group: string; sets: number }>(
        `SELECT e.muscle_group AS muscle_group, COUNT(el.id) AS sets
         FROM exercise_logs el
         INNER JOIN exercises e ON e.id = el.exercise_id
         INNER JOIN workout_sessions ws ON ws.id = el.session_id
         WHERE el.deleted_at IS NULL AND el.completed = 1
           AND ws.deleted_at IS NULL AND ws.completed_sets >= 1 AND ws.duration_seconds >= 60
         GROUP BY e.muscle_group
         ORDER BY sets DESC`,
      );

  const total = rows.reduce((a, r) => a + r.sets, 0) || 1;
  return rows.map((r) => ({
    muscleGroup: r.muscle_group,
    sets: r.sets,
    pct: Math.round((r.sets / total) * 100),
  }));
}

export async function listLoggedExercisesForCurves(): Promise<LoggedExerciseOption[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ exercise_id: string; name: string; pts: number }>(
    `SELECT el.exercise_id, e.name, COUNT(DISTINCT el.local_date) AS pts
     FROM exercise_logs el
     INNER JOIN exercises e ON e.id = el.exercise_id
     WHERE el.deleted_at IS NULL AND el.completed = 1
       AND el.weight_grams IS NOT NULL AND el.reps IS NOT NULL AND el.reps > 0
     GROUP BY el.exercise_id
     ORDER BY pts DESC, e.name ASC
     LIMIT 30`,
  );
  return rows.map((r) => ({
    exerciseId: r.exercise_id,
    name: r.name,
    points: r.pts,
  }));
}

export async function getExerciseStrengthCurve(
  exerciseId: string,
  range: AnalysisRange,
): Promise<ExerciseCurvePoint[]> {
  const db = await getDatabase();
  const cutoff = getCutoffDate(range);

  const rows = cutoff
    ? await db.getAllAsync<{ local_date: string; weight_grams: number; reps: number }>(
        `SELECT local_date, weight_grams, reps
         FROM exercise_logs
         WHERE exercise_id = ? AND deleted_at IS NULL AND completed = 1
           AND weight_grams IS NOT NULL AND reps IS NOT NULL AND reps > 0
           AND local_date >= ?
         ORDER BY local_date ASC`,
        [exerciseId, cutoff],
      )
    : await db.getAllAsync<{ local_date: string; weight_grams: number; reps: number }>(
        `SELECT local_date, weight_grams, reps
         FROM exercise_logs
         WHERE exercise_id = ? AND deleted_at IS NULL AND completed = 1
           AND weight_grams IS NOT NULL AND reps IS NOT NULL AND reps > 0
         ORDER BY local_date ASC`,
        [exerciseId],
      );

  const bestByDate = new Map<string, ExerciseCurvePoint>();
  for (const r of rows) {
    const wKg = roundDec1(r.weight_grams / 1000);
    const est = calcOneRepMax(wKg, Math.min(20, r.reps))?.average ?? wKg;
    const prev = bestByDate.get(r.local_date);
    if (!prev || est > prev.e1RmKg) {
      bestByDate.set(r.local_date, {
        localDate: r.local_date,
        e1RmKg: roundDec1(est),
        bestWeightKg: wKg,
        reps: r.reps,
      });
    }
  }
  return Array.from(bestByDate.values());
}
