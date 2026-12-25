import type { UnitSystem } from './profile';

export type TrackingType =
  | 'weight_reps'
  | 'weight_time'
  | 'distance_time'
  | 'weight_distance'
  | 'weight_reps_distance'
  | 'weight_only'
  | 'reps_only'
  | 'time_only'
  | 'distance_only';

export type ExerciseMuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'abs'
  | 'legs'
  | 'glutes'
  | 'neck'
  | 'full_body';

export type LoadMode = 'weight' | 'pin';
export type ExerciseSource = 'seed' | 'custom';
export type SyncStatus = 'local_only' | 'pending' | 'synced';

export interface TrackingTypeMeta {
  value: TrackingType;
  label: string;
  needsLoad: boolean;
  needsReps: boolean;
  needsTime: boolean;
  needsDistance: boolean;
}

/**
 * Exact 9 canonical tracking types matching universal schema & reference UI.
 */
export const TRACKING_TYPES: TrackingTypeMeta[] = [
  { value: 'weight_reps', label: 'Weight + Reps', needsLoad: true, needsReps: true, needsTime: false, needsDistance: false },
  { value: 'weight_time', label: 'Weight + Time', needsLoad: true, needsReps: false, needsTime: true, needsDistance: false },
  { value: 'distance_time', label: 'Distance + Time', needsLoad: false, needsReps: false, needsTime: true, needsDistance: true },
  { value: 'weight_distance', label: 'Weight + Distance', needsLoad: true, needsReps: false, needsTime: false, needsDistance: true },
  { value: 'weight_reps_distance', label: 'Weight + Reps + Distance', needsLoad: true, needsReps: true, needsTime: false, needsDistance: true },
  { value: 'weight_only', label: 'Weight Only', needsLoad: true, needsReps: false, needsTime: false, needsDistance: false },
  { value: 'reps_only', label: 'Reps Only', needsLoad: false, needsReps: true, needsTime: false, needsDistance: false },
  { value: 'time_only', label: 'Time Only', needsLoad: false, needsReps: false, needsTime: true, needsDistance: false },
  { value: 'distance_only', label: 'Distance Only', needsLoad: false, needsReps: false, needsTime: false, needsDistance: true },
];

export const TRACKING_META_MAP: Record<TrackingType, TrackingTypeMeta> = Object.fromEntries(
  TRACKING_TYPES.map((t) => [t.value, t]),
) as Record<TrackingType, TrackingTypeMeta>;

export const MUSCLE_GROUPS: { value: ExerciseMuscleGroup; label: string }[] = [
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'arms', label: 'Arms' },
  { value: 'abs', label: 'Abs' },
  { value: 'legs', label: 'Legs' },
  { value: 'glutes', label: 'Glutes' },
  { value: 'full_body', label: 'Full Body' },
  { value: 'neck', label: 'Neck' },
];

export const MUSCLE_GROUP_LABELS: Record<ExerciseMuscleGroup, string> = Object.fromEntries(
  MUSCLE_GROUPS.map((m) => [m.value, m.label]),
) as Record<ExerciseMuscleGroup, string>;

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: ExerciseMuscleGroup;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string | null;
  level: string | null;
  force: string | null;
  mechanic: string | null;
  category: string | null;
  trackingType: TrackingType;
  isPinLoaded: boolean;
  machineBrand: string | null;
  defaultLoadMode: LoadMode;
  images: string[];
  instructions: string[];
  formNotes: string | null;
  source: ExerciseSource;
  version: number;
  syncStatus: SyncStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ExerciseLog {
  id: string;
  exerciseId: string;
  trackingType: TrackingType;
  loadMode: LoadMode | null;
  weightGrams: number | null;
  pinNumber: number | null;
  displayUnit: 'kg' | 'lb' | 'pin' | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  rpe: number | null;
  notes: string | null;
  performedAtUtc: string;
  localDate: string;
  version: number;
  syncStatus: SyncStatus;
  deletedAt: string | null;
}

export interface ExerciseInput {
  name: string;
  muscleGroup: ExerciseMuscleGroup;
  trackingType: TrackingType;
  equipment?: string | null;
  isPinLoaded?: boolean;
  machineBrand?: string | null;
  defaultLoadMode?: LoadMode;
  formNotes?: string | null;
}

const GRAMS_PER_KG = 1000;
const GRAMS_PER_LB = 453.59237;

export function displayWeightToGrams(value: number, unit: 'kg' | 'lb'): number {
  return Math.round(value * (unit === 'lb' ? GRAMS_PER_LB : GRAMS_PER_KG));
}

export function gramsToDisplayWeight(grams: number, unit: UnitSystem): number {
  const raw = unit === 'imperial' ? grams / GRAMS_PER_LB : grams / GRAMS_PER_KG;
  return Math.round(raw * 10) / 10;
}

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (mins === 0) return `${rem}s`;
  return rem === 0 ? `${mins}m` : `${mins}m ${rem}s`;
}

export function formatLogSummary(log: ExerciseLog, units: UnitSystem): string {
  const parts: string[] = [];
  if (log.loadMode === 'pin' && log.pinNumber !== null) {
    parts.push(`Pin ${log.pinNumber}`);
  } else if (log.weightGrams !== null) {
    const val = gramsToDisplayWeight(log.weightGrams, units);
    parts.push(`${val} ${units === 'imperial' ? 'lb' : 'kg'}`);
  }
  if (log.reps !== null) {
    parts.push(`${log.reps} reps`);
  }
  if (log.distanceMeters !== null) {
    if (log.distanceMeters >= 1000) {
      parts.push(`${(log.distanceMeters / 1000).toFixed(2)} km`);
    } else {
      parts.push(`${log.distanceMeters} m`);
    }
  }
  if (log.durationSeconds !== null) {
    parts.push(formatDuration(log.durationSeconds));
  }
  return parts.join(' × ') || 'Logged';
}

export function createClientId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  const rand2 = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${ts}_${rand}${rand2}`;
}

export function capitalizeWords(value: string | null): string {
  if (!value) return '';
  return value.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Base URL for yuhonas/free-exercise-db images (loaded lazily & cached by the OS image cache).
 * Keeping ~95 MB of raw JPEGs out of the APK preserves lightweight startup & offline SQLite catalog speed.
 */
export const EXERCISE_IMAGE_BASE_URL =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

export function getExerciseImageUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  return `${EXERCISE_IMAGE_BASE_URL}/${relativePath.replace(/^\/+/, '')}`;
}
