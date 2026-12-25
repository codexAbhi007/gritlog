export type Gender = 'male' | 'female' | 'non_binary' | 'prefer_not_to_say';
export type UnitSystem = 'metric' | 'imperial';
export type WeekStart = 'monday' | 'sunday';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'athlete';
export type FitnessGoal = 'build_muscle' | 'lose_fat' | 'get_stronger' | 'recomp' | 'general';
export type PacePreset = 'steady' | 'balanced' | 'focused';
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
export type EquipmentAccess = 'full_gym' | 'dumbbells' | 'bodyweight';

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  beginner: 'Beginner (< 1 yr)',
  intermediate: 'Intermediate (1–3 yrs)',
  advanced: 'Advanced (3+ yrs)',
};

export const EQUIPMENT_LABELS: Record<EquipmentAccess, string> = {
  full_gym: 'Full Gym',
  dumbbells: 'Dumbbells / Home',
  bodyweight: 'Bodyweight Only',
};
export type HealthLimitation =
  | 'none'
  | 'lower_back'
  | 'knees'
  | 'shoulders'
  | 'wrists_elbows'
  | 'neck_upper_back'
  | 'hips_ankles'
  | 'high_blood_pressure'
  | 'asthma'
  | 'low_impact';

export const HEALTH_LIMITATION_LABELS: Record<HealthLimitation, string> = {
  none: 'None / No issues',
  lower_back: 'Lower Back',
  knees: 'Knees',
  shoulders: 'Shoulders',
  wrists_elbows: 'Wrists / Elbows',
  neck_upper_back: 'Neck / Upper Back',
  hips_ankles: 'Hips / Ankles',
  high_blood_pressure: 'High Blood Pressure',
  asthma: 'Asthma / Breathing',
  low_impact: 'Avoid High Impact',
};

export type FocusArea =
  | 'full_body'
  | 'chest'
  | 'back'
  | 'arms'
  | 'shoulders'
  | 'abs'
  | 'legs'
  | 'glutes';

/**
 * Draft form state persisted locally during the 5-step onboarding carousel.
 * All numeric inputs stay as strings until validated/converted to avoid cursor jumps.
 */
export interface OnboardingDraft {
  // Step 1: Identity
  firstName: string;
  lastName: string;
  age: string;
  gender: Gender | null;

  // Step 2: Body & Preferences
  unitSystem: UnitSystem;
  weight: string; // kg (metric) or lb (imperial)
  heightCm: string; // metric cm
  heightFt: string; // imperial ft
  heightIn: string; // imperial in
  waist: string; // optional: cm (metric) or in (imperial)
  weekStartsOn: WeekStart;

  // Step 3: Activity Level
  activityLevel: ActivityLevel | null;

  // Step 4: Goals
  goal: FitnessGoal | null;

  // Step 5: Focus Areas (multi-select)
  focusAreas: FocusArea[];

  // Step 6: Health & Joint Considerations (optional multi-select)
  healthLimitations: HealthLimitation[];
  healthNote: string;

  // Step 7: Target & Milestones
  targetWeight: string; // in active unitSystem
  pace: PacePreset;
  trainingDaysPerWeek: number;
  experienceLevel?: ExperienceLevel;
  equipmentAccess?: EquipmentAccess;
  milestoneNote: string; // optional user milestone (e.g. "Bench 100kg", "Run 10K")
}

/**
 * Canonical local-first profile stored in SI units (kg / cm) per docs/ARCHITECTURE.md.
 * (No database schema DDL — lightweight JSON snapshot for v0 local persistence.)
 */
export interface ComputedTargets {
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  hydrationMl: number;
  estimatedWeeksToTarget: number;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  age: number;
  gender: Gender;
  unitSystem: UnitSystem;
  weightKg: number;
  heightCm: number;
  waistCm: number | null;
  weekStartsOn: WeekStart;
  activityLevel: ActivityLevel;
  goal: FitnessGoal;
  secondaryGoals?: FitnessGoal[];
  focusAreas: FocusArea[];
  healthLimitations: HealthLimitation[];
  healthNote: string;
  targetWeightKg: number;
  pace: PacePreset;
  trainingDaysPerWeek: number;
  experienceLevel?: ExperienceLevel;
  equipmentAccess?: EquipmentAccess;
  milestoneNote: string;
  homeGym?: string;
  dailyStepsGoal?: number;
  avatarUri?: string | null;
  targets: ComputedTargets;
  completedAtIso: string;
}

export const INITIAL_DRAFT: OnboardingDraft = {
  firstName: '',
  lastName: '',
  age: '',
  gender: null,
  unitSystem: 'metric',
  weight: '',
  heightCm: '',
  heightFt: '',
  heightIn: '',
  waist: '',
  weekStartsOn: 'monday',
  activityLevel: null,
  goal: null,
  focusAreas: [],
  healthLimitations: [],
  healthNote: '',
  targetWeight: '',
  pace: 'balanced',
  trainingDaysPerWeek: 4,
  experienceLevel: 'beginner',
  equipmentAccess: 'full_gym',
  milestoneNote: '',
};

const KG_TO_LB = 2.2046226218;
const CM_TO_IN = 0.3937007874;

export const kgToLb = (kg: number) => kg * KG_TO_LB;
export const lbToKg = (lb: number) => lb / KG_TO_LB;
export const cmToIn = (cm: number) => cm * CM_TO_IN;
export const inToCm = (inches: number) => inches / CM_TO_IN;

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function formatWeight(kg: number, units: UnitSystem): string {
  if (units === 'imperial') return `${round1(kgToLb(kg))} lb`;
  return `${round1(kg)} kg`;
}

export function formatHeight(cm: number, units: UnitSystem): string {
  if (units === 'imperial') {
    const totalIn = Math.round(cmToIn(cm));
    const ft = Math.floor(totalIn / 12);
    const remIn = totalIn % 12;
    return `${ft}'${remIn}"`;
  }
  return `${Math.round(cm)} cm`;
}

export function getHeightCmFromDraft(draft: OnboardingDraft): number {
  if (draft.unitSystem === 'metric') {
    return parseFloat(draft.heightCm);
  }
  const ft = parseFloat(draft.heightFt || '0');
  const inches = parseFloat(draft.heightIn || '0');
  return inToCm(ft * 12 + inches);
}

export function getWeightKgFromValue(value: string, unitSystem: UnitSystem): number {
  const num = parseFloat(value);
  if (Number.isNaN(num)) return NaN;
  return unitSystem === 'imperial' ? lbToKg(num) : num;
}

export function convertDraftUnits(draft: OnboardingDraft, nextUnit: UnitSystem): OnboardingDraft {
  if (draft.unitSystem === nextUnit) return draft;
  const toMetric = nextUnit === 'metric';

  let weight = draft.weight;
  if (draft.weight.trim() && !Number.isNaN(parseFloat(draft.weight))) {
    const v = parseFloat(draft.weight);
    weight = String(round1(toMetric ? lbToKg(v) : kgToLb(v)));
  }

  let targetWeight = draft.targetWeight;
  if (draft.targetWeight.trim() && !Number.isNaN(parseFloat(draft.targetWeight))) {
    const v = parseFloat(draft.targetWeight);
    targetWeight = String(round1(toMetric ? lbToKg(v) : kgToLb(v)));
  }

  let waist = draft.waist;
  if (draft.waist.trim() && !Number.isNaN(parseFloat(draft.waist))) {
    const v = parseFloat(draft.waist);
    waist = String(round1(toMetric ? inToCm(v) : cmToIn(v)));
  }

  let heightCm = draft.heightCm;
  let heightFt = draft.heightFt;
  let heightIn = draft.heightIn;

  if (toMetric) {
    const cm = getHeightCmFromDraft(draft);
    if (!Number.isNaN(cm) && cm > 0) {
      heightCm = String(Math.round(cm));
    }
  } else if (draft.heightCm.trim() && !Number.isNaN(parseFloat(draft.heightCm))) {
    const totalIn = Math.round(cmToIn(parseFloat(draft.heightCm)));
    heightFt = String(Math.floor(totalIn / 12));
    heightIn = String(totalIn % 12);
  }

  return {
    ...draft,
    unitSystem: nextUnit,
    weight,
    targetWeight,
    waist,
    heightCm,
    heightFt,
    heightIn,
  };
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  athlete: 1.9,
};

const PACE_RATE_KG_PER_WEEK: Record<PacePreset, number> = {
  steady: 0.25,
  balanced: 0.45,
  focused: 0.7,
};

export function computeTargets(profile: {
  age: number;
  gender: Gender;
  weightKg: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: FitnessGoal;
  targetWeightKg: number;
  pace: PacePreset;
}): ComputedTargets {
  // Mifflin-St Jeor baseline (neutral midpoint if user prefers not to specify biological sex)
  const sexOffset = profile.gender === 'male' ? 5 : profile.gender === 'female' ? -161 : -78;
  const bmr = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + sexOffset;
  const tdee = bmr * ACTIVITY_MULTIPLIERS[profile.activityLevel];

  const paceDelta =
    profile.pace === 'steady' ? 250 : profile.pace === 'balanced' ? 400 : 550;

  let dailyCalories = tdee;
  if (profile.goal === 'lose_fat') {
    dailyCalories = tdee - paceDelta;
  } else if (profile.goal === 'build_muscle') {
    dailyCalories = tdee + Math.round(paceDelta * 0.7);
  } else if (profile.goal === 'get_stronger') {
    dailyCalories = tdee + 180;
  }

  // Healthy minimum floor guardrail
  const floor = profile.gender === 'female' ? 1250 : 1450;
  dailyCalories = Math.max(floor, Math.round(dailyCalories / 10) * 10);

  // Macro split optimized for active lifters
  const proteinPerKg =
    profile.goal === 'lose_fat' || profile.goal === 'recomp' ? 2.0 : 1.85;
  const proteinGrams = Math.round(profile.weightKg * proteinPerKg);
  const fatGrams = Math.round((dailyCalories * 0.26) / 9);
  const remainingCals = Math.max(200, dailyCalories - proteinGrams * 4 - fatGrams * 9);
  const carbsGrams = Math.round(remainingCals / 4);

  const hydrationMl = Math.round((profile.weightKg * 35) / 100) * 100;

  const weightDiff = Math.abs(profile.targetWeightKg - profile.weightKg);
  const estimatedWeeksToTarget =
    weightDiff < 0.5
      ? 0
      : Math.max(2, Math.ceil(weightDiff / PACE_RATE_KG_PER_WEEK[profile.pace]));

  return {
    dailyCalories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    hydrationMl,
    estimatedWeeksToTarget,
  };
}

export function buildUserProfile(draft: OnboardingDraft): UserProfile {
  const weightKg = getWeightKgFromValue(draft.weight, draft.unitSystem);
  const heightCm = getHeightCmFromDraft(draft);
  const waistKgOrCm = draft.waist.trim()
    ? draft.unitSystem === 'imperial'
      ? inToCm(parseFloat(draft.waist))
      : parseFloat(draft.waist)
    : null;
  const targetWeightKg = getWeightKgFromValue(draft.targetWeight, draft.unitSystem);
  const age = parseInt(draft.age, 10);
  const gender = draft.gender ?? 'prefer_not_to_say';
  const activityLevel = draft.activityLevel ?? 'moderate';
  const goal = draft.goal ?? 'general';

  const targets = computeTargets({
    age,
    gender,
    weightKg,
    heightCm,
    activityLevel,
    goal,
    targetWeightKg,
    pace: draft.pace,
  });

  return {
    firstName: draft.firstName.trim(),
    lastName: draft.lastName.trim(),
    age,
    gender,
    unitSystem: draft.unitSystem,
    weightKg: round1(weightKg),
    heightCm: Math.round(heightCm),
    waistCm: waistKgOrCm !== null ? round1(waistKgOrCm) : null,
    weekStartsOn: draft.weekStartsOn,
    activityLevel,
    goal,
    focusAreas: draft.focusAreas.length > 0 ? draft.focusAreas : ['full_body'],
    healthLimitations:
      draft.healthLimitations.length > 0 ? draft.healthLimitations : ['none'],
    healthNote: draft.healthNote.trim(),
    targetWeightKg: round1(targetWeightKg),
    pace: draft.pace,
    trainingDaysPerWeek: draft.trainingDaysPerWeek,
    experienceLevel: draft.experienceLevel ?? 'beginner',
    equipmentAccess: draft.equipmentAccess ?? 'full_gym',
    milestoneNote: draft.milestoneNote.trim(),
    homeGym: '',
    dailyStepsGoal: 10000,
    avatarUri: null,
    secondaryGoals: [goal],
    targets,
    completedAtIso: new Date().toISOString(),
  };
}

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  build_muscle: 'Build Muscle',
  lose_fat: 'Lose Fat',
  get_stronger: 'Get Stronger',
  recomp: 'Maintain & Recomp',
  general: 'General Fitness',
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary',
  light: 'Lightly Active',
  moderate: 'Moderately Active',
  very: 'Very Active',
  athlete: 'Athlete',
};

export const FOCUS_AREA_LABELS: Record<FocusArea, string> = {
  full_body: 'Full Body',
  chest: 'Chest',
  back: 'Back',
  arms: 'Arms',
  shoulders: 'Shoulders',
  abs: 'Abs',
  legs: 'Legs',
  glutes: 'Glutes',
};
