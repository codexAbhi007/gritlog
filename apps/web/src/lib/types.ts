export type UnitSystem = 'metric' | 'imperial';
export type WaterUnit = 'ml' | 'oz';
export type WeekStart = 'monday' | 'sunday';
export type AppearanceMode = 'system' | 'light' | 'dark';
export type Gender = 'male' | 'female' | 'non_binary' | 'prefer_not_to_say';
export type FitnessGoal = 'build_muscle' | 'get_stronger' | 'lose_fat' | 'recomp' | 'general';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'athlete';
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
export type EquipmentAccess = 'full_gym' | 'home_dumbbells' | 'bodyweight';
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
export type LoadMode = 'weight' | 'pin';
export type SetType = 'warmup' | 'normal' | 'drop' | 'failure';
export type BodyFatType = 'average' | 'subcutaneous' | 'visceral';
export type HeartRateContext = 'resting' | 'general' | 'post_workout';
export type HabitKind = 'tick' | 'measurable';
export type HabitDirection = 'build' | 'quit';
export type HabitRepeatGoal = 'daily' | 'multiple' | 'weekly';

export interface UserTargets {
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  hydrationMl: number;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  homeGym?: string;
  avatarUri?: string | null;
  age: number;
  gender: Gender;
  unitSystem: UnitSystem;
  weekStartsOn: WeekStart;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  waistCm: number | null;
  goal: FitnessGoal;
  secondaryGoals?: FitnessGoal[];
  activityLevel: ActivityLevel;
  trainingDaysPerWeek: number;
  experienceLevel: ExperienceLevel;
  equipmentAccess: EquipmentAccess;
  dailyStepsGoal: number;
  targets: UserTargets;
}

export interface ThemeSettings {
  accentId: string;
  appearance: AppearanceMode;
}

export interface TrackingSettings {
  stepsEnabled: boolean;
  dailyStepGoal: number;
  heartRateEnabled: boolean;
  waterUnit: WaterUnit;
  waterStepMl: number;
  stepIncrement: number;
}

export interface WorkoutSettings {
  defaultRestTimerSec: number;
  keepAwake: boolean;
  rpeTracking: boolean;
  smartSupersetScroll: boolean;
  inlineTimer: boolean;
  livePrHaptics: boolean;
  autoStartRestTimer: boolean;
}

export interface ExerciseRecord {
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
  trackingType: TrackingType;
  isPinLoaded: boolean;
  machineBrand: string | null;
  defaultLoadMode: LoadMode;
  images: string[];
  instructions: string[];
  formNotes: string | null;
  source: 'seed' | 'custom';
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PlannedSet {
  id: string;
  targetLoad: string;
  targetLoadMode: LoadMode;
  targetReps: string;
  targetRepsMax?: string;
  targetTimeSec: string;
  targetDistanceM: string;
  setType: SetType;
}

export interface RoutineExerciseRow {
  id: string;
  routineDayId: string;
  exerciseId: string;
  sortOrder: number;
  sets: PlannedSet[];
  notes: string | null;
  customRestSec: number | null;
  supersetGroup: string | null;
  deletedAt: string | null;
}

export interface RoutineDayRow {
  id: string;
  routineId: string;
  title: string;
  focusAreas: string;
  sortOrder: number;
  deletedAt: string | null;
}

export interface RoutineRow {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  restEnabled: boolean;
  restBetweenSetsSec: number;
  restBetweenExercisesSec: number;
  weeklySchedule: Record<string, string | null>;
  source: 'template' | 'custom';
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ProgramPhaseRow {
  id: string;
  programId: string;
  routineId: string;
  phaseName: string;
  phaseOrder: number;
  durationWeeks: number;
  targetRir: string;
  volumeMultiplier: number;
  repRangeHint: string;
  deletedAt: string | null;
}

export interface ProgramRow {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  source: 'engine' | 'custom';
  goal: FitnessGoal;
  experienceLevel: ExperienceLevel;
  equipmentAccess: EquipmentAccess;
  daysPerWeek: number;
  startLocalDate: string;
  totalWeeks: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface WorkoutSessionRow {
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
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ExerciseLogRow {
  id: string;
  exerciseId: string;
  sessionId: string | null;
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
  setType: SetType;
  setOrder: number;
  completed: boolean;
  performedAtUtc: string;
  localDate: string;
  version: number;
  deletedAt: string | null;
}

export interface FoodRow {
  id: string;
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: 'seed' | 'custom';
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface MealRow {
  id: string;
  localDate: string;
  name: string;
  tag: string | null;
  mealTimeHhmm: string;
  notes: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface MealItemRow {
  id: string;
  mealId: string;
  foodId: string | null;
  name: string;
  servingLabel: string;
  servings: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  createdAt: string;
  deletedAt: string | null;
}

export interface ReminderRow {
  id: string;
  templateKey: 'water' | 'creatine' | 'protein' | 'stretch' | 'sleep' | 'custom';
  title: string;
  body: string;
  enabled: boolean;
  scheduleType: 'interval' | 'daily_time';
  intervalMinutes: number;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  days: number[];
  targetValue: number | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface HydrationLogRow {
  id: string;
  amountMl: number;
  loggedAtUtc: string;
  localDate: string;
  version: number;
  deletedAt: string | null;
}

export interface BodyMetricsRow {
  id: string;
  localDate: string;
  recordedAtUtc: string;
  weightGrams: number;
  heightCm: number;
  waistCm: number | null;
  bodyFatPct: number | null;
  bodyFatType: BodyFatType;
  muscleRatePct: number | null;
  bodyWaterPct: number | null;
  boneMassGrams: number | null;
  visceralFat: number | null;
  notes: string | null;
  version: number;
  deletedAt: string | null;
}

export interface StepLogRow {
  id: string;
  localDate: string;
  steps: number;
  source: string;
  createdAt: string;
  deletedAt: string | null;
}

export interface HeartRateLogRow {
  id: string;
  localDate: string;
  bpm: number;
  context: HeartRateContext;
  notes: string | null;
  recordedAtUtc: string;
  deletedAt: string | null;
}

export interface HabitReminderTime {
  id: string;
  hour: number;
  minute: number;
  days: number[];
  alarm: boolean;
}

export interface HabitRow {
  id: string;
  name: string;
  kind: HabitKind;
  direction: HabitDirection;
  repeatGoal: HabitRepeatGoal;
  targetValue: number;
  unit: string | null;
  category: string;
  icon: string;
  color: string;
  reminderEnabled: boolean;
  reminderTimes: HabitReminderTime[];
  sortOrder: number;
  archived: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface HabitLogRow {
  id: string;
  habitId: string;
  localDate: string;
  value: number;
  notes: string | null;
  loggedAtUtc: string;
  version: number;
  deletedAt: string | null;
}

export interface WorkspaceSnapshot {
  profile: UserProfile;
  theme: ThemeSettings;
  trackingSettings: TrackingSettings;
  workoutSettings: WorkoutSettings;
  customExercises: ExerciseRecord[];
  routines: RoutineRow[];
  routineDays: RoutineDayRow[];
  routineExercises: RoutineExerciseRow[];
  programs: ProgramRow[];
  programPhases: ProgramPhaseRow[];
  workoutSessions: WorkoutSessionRow[];
  exerciseLogs: ExerciseLogRow[];
  customFoods: FoodRow[];
  meals: MealRow[];
  mealItems: MealItemRow[];
  reminders: ReminderRow[];
  hydrationLogs: HydrationLogRow[];
  bodyMetricsLogs: BodyMetricsRow[];
  stepLogs: StepLogRow[];
  heartRateLogs: HeartRateLogRow[];
  habits: HabitRow[];
  habitLogs: HabitLogRow[];
}

export type AppSectionKey =
  | 'today'
  | 'workouts'
  | 'programs'
  | 'routines'
  | 'exercises'
  | 'fuel'
  | 'habits'
  | 'analysis'
  | 'utilities'
  | 'settings';
