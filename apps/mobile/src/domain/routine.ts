import type { Exercise, LoadMode, TrackingType } from './exercise';
import type { WeekStart } from './profile';

export type SetType = 'warmup' | 'normal' | 'drop' | 'failure';

export const SET_TYPES: { value: SetType; label: string; short: string }[] = [
  { value: 'warmup', label: 'Warmup', short: 'W' },
  { value: 'normal', label: 'Normal', short: 'N' },
  { value: 'drop', label: 'Drop Set', short: 'D' },
  { value: 'failure', label: 'Failure', short: 'F' },
];

export function getSetTypeStyle(
  setType: SetType,
  accent: string,
  accentSoft: string,
): { text: string; bg: string; border: string; label: string; short: string } {
  switch (setType) {
    case 'warmup':
      return {
        text: '#F7B955',
        bg: 'rgba(247, 185, 85, 0.14)',
        border: '#F7B955',
        label: 'WARM',
        short: 'W',
      };
    case 'drop':
      return {
        text: '#5CE1E6',
        bg: 'rgba(92, 225, 230, 0.14)',
        border: '#5CE1E6',
        label: 'DROP',
        short: 'D',
      };
    case 'failure':
      return {
        text: '#FF5A36',
        bg: 'rgba(255, 90, 54, 0.15)',
        border: '#FF5A36',
        label: 'FAIL',
        short: 'F',
      };
    default:
      return {
        text: accent,
        bg: accentSoft,
        border: accent,
        label: 'WORK',
        short: 'N',
      };
  }
}

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export const WEEKDAY_LABELS: Record<WeekdayKey, { short: string; full: string }> = {
  mon: { short: 'MON', full: 'Monday' },
  tue: { short: 'TUE', full: 'Tuesday' },
  wed: { short: 'WED', full: 'Wednesday' },
  thu: { short: 'THU', full: 'Thursday' },
  fri: { short: 'FRI', full: 'Friday' },
  sat: { short: 'SAT', full: 'Saturday' },
  sun: { short: 'SUN', full: 'Sunday' },
};

export function getWeekdayOrder(weekStartsOn: WeekStart): WeekdayKey[] {
  return weekStartsOn === 'sunday'
    ? ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
    : ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
}

export function getTodayWeekdayKey(date = new Date()): WeekdayKey {
  const map: WeekdayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[date.getDay()];
}

export type WeeklySchedule = Partial<Record<WeekdayKey, string | null>>;

export interface PlannedSet {
  id: string;
  targetLoad: string; // kg/lb OR pin slot string (kept editable in builder)
  targetLoadMode: LoadMode;
  targetReps: string;
  targetRepsMax?: string; // optional upper bound for Rep Range (e.g. "8" to "10")
  targetTimeSec: string;
  targetDistanceM: string;
  setType: SetType;
}

export interface RoutineExerciseItem {
  id: string;
  routineDayId: string;
  exerciseId: string;
  sortOrder: number;
  sets: PlannedSet[];
  notes: string | null;
  customRestSec: number | null; // null = inherit universal routine rest
  supersetGroup: string | null; // shared ID links exercises into a superset
  exercise: Exercise;
}

export interface RoutineDay {
  id: string;
  routineId: string;
  title: string;
  focusAreas: string;
  sortOrder: number;
  exercises: RoutineExerciseItem[];
}

export interface Routine {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  restEnabled: boolean;
  restBetweenSetsSec: number;
  restBetweenExercisesSec: number;
  weeklySchedule: WeeklySchedule;
  source: 'template' | 'custom';
  days: RoutineDay[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export function formatRestLabel(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return 'OFF';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return s === 0 ? `${m}:00` : `${m}:${String(s).padStart(2, '0')}`;
}

export interface WorkoutSessionSummary {
  id: string;
  routineId: string | null;
  routineDayId: string | null;
  title: string;
  startedAtUtc: string;
  finishedAtUtc: string | null;
  durationSeconds: number;
  localDate: string;
  totalSets: number;
  completedSets: number;
  totalVolumeGrams: number;
  notes: string | null;
}

export interface WorkoutSessionLogItem {
  id: string;
  exerciseId: string;
  exerciseName: string;
  trackingType: TrackingType;
  loadMode: LoadMode | null;
  weightGrams: number | null;
  pinNumber: number | null;
  displayUnit: 'kg' | 'lb' | 'pin' | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  rpe?: number | null;
  setType: SetType;
  setOrder: number;
  completed: boolean;
}

export interface WorkoutSessionDetail extends WorkoutSessionSummary {
  logs: WorkoutSessionLogItem[];
}

export interface ActiveWorkoutSetDraft {
  id: string;
  loadMode: LoadMode;
  loadValue: string; // kg/lb or pin number
  reps: string;
  durationSec: string;
  distanceM: string;
  rpe?: string;
  setType: SetType;
  completed: boolean;
}

export interface ActiveWorkoutExerciseDraft {
  id: string;
  exercise: Exercise;
  sets: ActiveWorkoutSetDraft[];
}

export function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatVolume(grams: number, unitSystem: 'metric' | 'imperial'): string {
  if (grams <= 0) return unitSystem === 'imperial' ? '0 lb' : '0 kg';
  if (unitSystem === 'imperial') {
    const lb = Math.round(grams / 453.59237);
    return `${lb.toLocaleString()} lb`;
  }
  const kg = Math.round(grams / 1000);
  return `${kg.toLocaleString()} kg`;
}

export function countRoutineDaySets(day: RoutineDay): number {
  return day.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
}

export function makeDefaultSet(setType: SetType = 'normal', loadMode: LoadMode = 'weight'): PlannedSet {
  return {
    id: `ps_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    targetLoad: '',
    targetLoadMode: loadMode,
    targetReps: setType === 'warmup' ? '12' : '10',
    targetTimeSec: '60',
    targetDistanceM: '500',
    setType,
  };
}
