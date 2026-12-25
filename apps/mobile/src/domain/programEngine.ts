import type {
  EquipmentAccess,
  ExperienceLevel,
  FitnessGoal,
  FocusArea,
  Gender,
  HealthLimitation,
} from './profile';
import type { Routine, WeekdayKey } from './routine';

export interface ProgramPhase {
  id: string;
  programId: string;
  routineId: string;
  routineName: string;
  phaseName: string;
  phaseOrder: number;
  durationWeeks: number;
  targetRir: string;
  volumeMultiplier: number;
  repRangeHint: string;
  routine?: Routine;
}

export interface Program {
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
  phases: ProgramPhase[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveProgramPosition {
  program: Program;
  currentWeek: number; // 1..totalWeeks
  totalWeeks: number;
  currentPhase: ProgramPhase | null;
  phaseIndex: number;
  weekInPhase: number;
  progressPct: number; // 0..100
  isCompleted: boolean;
}

export function getActiveProgramPosition(program: Program): ActiveProgramPosition {
  const start = new Date(`${program.startLocalDate}T00:00:00`);
  const now = new Date();
  const diffDays = Math.max(0, Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const rawWeek = Math.floor(diffDays / 7) + 1;
  const totalWeeks = Math.max(
    1,
    program.phases.reduce((acc, p) => acc + Math.max(1, p.durationWeeks), 0),
  );
  const currentWeek = Math.min(totalWeeks, rawWeek);
  const isCompleted = rawWeek > totalWeeks;

  let cursor = 0;
  let currentPhase: ProgramPhase | null = program.phases[0] ?? null;
  let phaseIndex = 0;
  let weekInPhase = 1;

  for (let i = 0; i < program.phases.length; i++) {
    const p = program.phases[i];
    const dur = Math.max(1, p.durationWeeks);
    if (currentWeek <= cursor + dur) {
      currentPhase = p;
      phaseIndex = i;
      weekInPhase = currentWeek - cursor;
      break;
    }
    cursor += dur;
  }

  return {
    program,
    currentWeek,
    totalWeeks,
    currentPhase,
    phaseIndex,
    weekInPhase,
    progressPct: Math.min(100, Math.round((currentWeek / totalWeeks) * 100)),
    isCompleted,
  };
}

export interface EnginePhaseBlueprint {
  phaseName: string;
  durationWeeks: number;
  targetRir: string;
  volumeMultiplier: number;
  repMin: string;
  repMax: string;
  setAdjust: number; // delta applied to base working sets
}

export interface ProgramBlueprint {
  programName: string;
  description: string;
  splitName: string;
  scheduleKeys: WeekdayKey[];
  dayTemplates: {
    title: string;
    focusAreas: string;
    slots: {
      muscleGroup: string;
      preferredKeywords: string[];
      fallbackName: string;
      baseSets: number;
    }[];
  }[];
  phases: EnginePhaseBlueprint[];
}

export interface EngineInput {
  goal: FitnessGoal;
  experience: ExperienceLevel;
  equipment: EquipmentAccess;
  daysPerWeek: number;
  gender: Gender;
  focusAreas: FocusArea[];
  healthLimitations: HealthLimitation[];
}

/**
 * Joint-safety contraindication keywords excluded automatically when user flags a limitation.
 */
export const CONTRAINDICATIONS: Partial<Record<HealthLimitation, string[]>> = {
  knees: ['jump', 'plyo', 'sissy', 'deep barbell squat', 'pistol'],
  lower_back: ['good morning', 'stiff-legged barbell deadlift', 'deficit deadlift', 'superman'],
  shoulders: ['behind the neck', 'behind neck', 'upright barbell row', 'upright row', 'dips'],
  wrists_elbows: ['skull crusher', 'barbell wrist', 'reverse barbell curl'],
  neck_upper_back: ['behind the neck', 'neck'],
  low_impact: ['jump', 'plyo', 'burpee', 'box jump', 'sprint', 'bounding'],
};

export function buildProgramBlueprint(input: EngineInput): ProgramBlueprint {
  const { goal, experience, daysPerWeek, gender, focusAreas } = input;
  const isFemale = gender === 'female';
  const focusSet = new Set<string>(focusAreas);

  const baseSetsByExp =
    experience === 'beginner' ? 2 : experience === 'intermediate' ? 3 : 4;

  // 1. Multi-phase periodization tailored to goal
  let phases: EnginePhaseBlueprint[] = [];
  if (goal === 'build_muscle') {
    phases = [
      { phaseName: 'Accumulation', durationWeeks: 4, targetRir: '2–3 RIR', volumeMultiplier: 1.0, repMin: isFemale ? '10' : '8', repMax: isFemale ? '14' : '12', setAdjust: 0 },
      { phaseName: 'Intensification', durationWeeks: 4, targetRir: '1–2 RIR', volumeMultiplier: 1.15, repMin: '6', repMax: '10', setAdjust: 1 },
      { phaseName: 'Deload', durationWeeks: 1, targetRir: '4–5 RIR', volumeMultiplier: 0.55, repMin: '10', repMax: '12', setAdjust: -1 },
    ];
  } else if (goal === 'get_stronger') {
    phases = [
      { phaseName: 'Strength Base', durationWeeks: 4, targetRir: '2–3 RIR', volumeMultiplier: 1.0, repMin: '6', repMax: '8', setAdjust: 0 },
      { phaseName: 'Neural Peak', durationWeeks: 4, targetRir: '1–2 RIR', volumeMultiplier: 0.9, repMin: '4', repMax: '6', setAdjust: 0 },
      { phaseName: 'Deload', durationWeeks: 1, targetRir: '4–5 RIR', volumeMultiplier: 0.55, repMin: '6', repMax: '8', setAdjust: -1 },
    ];
  } else if (goal === 'lose_fat') {
    phases = [
      { phaseName: 'Metabolic Cut', durationWeeks: 4, targetRir: '2 RIR', volumeMultiplier: 1.0, repMin: '10', repMax: '15', setAdjust: 0 },
      { phaseName: 'Strength Anchor', durationWeeks: 3, targetRir: '1–2 RIR', volumeMultiplier: 0.9, repMin: '6', repMax: '10', setAdjust: 0 },
      { phaseName: 'Deload', durationWeeks: 1, targetRir: '4 RIR', volumeMultiplier: 0.6, repMin: '10', repMax: '12', setAdjust: -1 },
    ];
  } else {
    // Recomp / General — clean alternating 4-wk undulating phases
    phases = [
      { phaseName: 'Foundation', durationWeeks: 4, targetRir: '2–3 RIR', volumeMultiplier: 1.0, repMin: '10', repMax: '12', setAdjust: 0 },
      { phaseName: 'Overload', durationWeeks: 4, targetRir: '1–2 RIR', volumeMultiplier: 1.1, repMin: '8', repMax: '10', setAdjust: 1 },
    ];
  }

  const boost = (muscle: string, base = baseSetsByExp) =>
    focusSet.has(muscle) ? base + 1 : base;

  // 2. Split architecture selected by days/week + experience + sex recovery/emphasis
  const days = Math.max(3, Math.min(6, daysPerWeek));
  let splitName = 'Upper / Lower';
  let scheduleKeys: WeekdayKey[] = ['mon', 'tue', 'thu', 'fri'];
  let dayTemplates: ProgramBlueprint['dayTemplates'] = [];

  if (days <= 3) {
    splitName = experience === 'beginner' ? 'Full Body 3x' : '3 Day PPL';
    scheduleKeys = ['mon', 'wed', 'fri'];
    dayTemplates =
      experience === 'beginner'
        ? [
            {
              title: 'Full Body A',
              focusAreas: 'Quads, Chest, Back, Core',
              slots: [
                { muscleGroup: 'legs', preferredKeywords: ['squat', 'leg press', 'goblet'], fallbackName: 'Bodyweight Squat', baseSets: boost('legs') },
                { muscleGroup: 'chest', preferredKeywords: ['bench press', 'pushup', 'chest press'], fallbackName: 'Push-Up', baseSets: boost('chest') },
                { muscleGroup: 'back', preferredKeywords: ['row', 'lat pulldown'], fallbackName: 'Inverted Row', baseSets: boost('back') },
                { muscleGroup: 'shoulders', preferredKeywords: ['lateral raise', 'overhead press'], fallbackName: 'Dumbbell Lateral Raise', baseSets: boost('shoulders', 2) },
                { muscleGroup: 'abs', preferredKeywords: ['plank', 'crunch', 'leg raise'], fallbackName: 'Plank Hold', baseSets: boost('abs', 2) },
              ],
            },
            {
              title: 'Full Body B',
              focusAreas: 'Posterior Chain, Shoulders, Pull',
              slots: [
                { muscleGroup: 'legs', preferredKeywords: ['romanian deadlift', 'hip thrust', 'lunge'], fallbackName: 'Glute Bridge', baseSets: boost('legs') },
                { muscleGroup: 'shoulders', preferredKeywords: ['shoulder press', 'overhead press'], fallbackName: 'Pike Push-Up', baseSets: boost('shoulders') },
                { muscleGroup: 'back', preferredKeywords: ['pulldown', 'pullup', 'chin'], fallbackName: 'Band Assisted Pull-Up', baseSets: boost('back') },
                { muscleGroup: 'arms', preferredKeywords: ['curl', 'hammer curl'], fallbackName: 'Alternating Curl', baseSets: boost('arms', 2) },
                { muscleGroup: 'abs', preferredKeywords: ['dead bug', 'knee raise', 'plank'], fallbackName: 'Dead Bug', baseSets: boost('abs', 2) },
              ],
            },
            {
              title: 'Full Body C',
              focusAreas: 'Hypertrophy Balance',
              slots: [
                { muscleGroup: 'chest', preferredKeywords: ['incline', 'dumbbell press', 'fly'], fallbackName: 'Incline Push-Up', baseSets: boost('chest') },
                { muscleGroup: 'legs', preferredKeywords: ['split squat', 'leg curl', 'calf'], fallbackName: 'Reverse Lunge', baseSets: boost('legs') },
                { muscleGroup: 'back', preferredKeywords: ['seated row', 'cable row', 'dumbbell row'], fallbackName: 'Single-Arm Row', baseSets: boost('back') },
                { muscleGroup: 'arms', preferredKeywords: ['tricep', 'pushdown', 'extension'], fallbackName: 'Chair Dip', baseSets: boost('arms', 2) },
                { muscleGroup: 'abs', preferredKeywords: ['russian twist', 'hollow', 'crunch'], fallbackName: 'Hollow Hold', baseSets: boost('abs', 2) },
              ],
            },
          ]
        : [
            {
              title: 'Push',
              focusAreas: 'Chest, Shoulders, Triceps',
              slots: [
                { muscleGroup: 'chest', preferredKeywords: ['bench press', 'chest press'], fallbackName: 'Push-Up', baseSets: boost('chest') },
                { muscleGroup: 'chest', preferredKeywords: ['incline', 'fly'], fallbackName: 'Incline Press', baseSets: boost('chest', 2) },
                { muscleGroup: 'shoulders', preferredKeywords: ['overhead press', 'lateral raise'], fallbackName: 'Lateral Raise', baseSets: boost('shoulders') },
                { muscleGroup: 'arms', preferredKeywords: ['tricep', 'pushdown'], fallbackName: 'Tricep Extension', baseSets: boost('arms', 2) },
              ],
            },
            {
              title: 'Pull',
              focusAreas: 'Back, Rear Delts, Biceps',
              slots: [
                { muscleGroup: 'back', preferredKeywords: ['lat pulldown', 'pullup'], fallbackName: 'Pull-Up', baseSets: boost('back') },
                { muscleGroup: 'back', preferredKeywords: ['row', 'seated row'], fallbackName: 'Cable Row', baseSets: boost('back') },
                { muscleGroup: 'shoulders', preferredKeywords: ['face pull', 'rear delt'], fallbackName: 'Rear Delt Raise', baseSets: boost('shoulders', 2) },
                { muscleGroup: 'arms', preferredKeywords: ['bicep curl', 'hammer curl'], fallbackName: 'Bicep Curl', baseSets: boost('arms', 2) },
              ],
            },
            {
              title: 'Legs & Core',
              focusAreas: 'Quads, Glutes, Hamstrings, Abs',
              slots: [
                { muscleGroup: 'legs', preferredKeywords: ['squat', 'leg press'], fallbackName: 'Goblet Squat', baseSets: boost('legs') },
                { muscleGroup: 'legs', preferredKeywords: isFemale ? ['hip thrust', 'glute bridge', 'romanian'] : ['romanian deadlift', 'leg curl'], fallbackName: 'Romanian Deadlift', baseSets: boost('legs') },
                { muscleGroup: 'legs', preferredKeywords: ['lunge', 'calf'], fallbackName: 'Walking Lunge', baseSets: boost('legs', 2) },
                { muscleGroup: 'abs', preferredKeywords: ['plank', 'leg raise'], fallbackName: 'Plank', baseSets: boost('abs', 2) },
              ],
            },
          ];
  } else if (days === 4) {
    splitName = 'Upper / Lower 4D';
    scheduleKeys = ['mon', 'tue', 'thu', 'fri'];
    dayTemplates = [
      {
        title: 'Upper A',
        focusAreas: 'Chest, Back, Shoulders',
        slots: [
          { muscleGroup: 'chest', preferredKeywords: ['bench press', 'chest press'], fallbackName: 'Push-Up', baseSets: boost('chest') },
          { muscleGroup: 'back', preferredKeywords: ['row', 'seated cable'], fallbackName: 'Bent-Over Row', baseSets: boost('back') },
          { muscleGroup: 'shoulders', preferredKeywords: ['overhead press', 'shoulder press'], fallbackName: 'Shoulder Press', baseSets: boost('shoulders', 2) },
          { muscleGroup: 'arms', preferredKeywords: ['tricep', 'pushdown'], fallbackName: 'Tricep Pushdown', baseSets: boost('arms', 2) },
          { muscleGroup: 'arms', preferredKeywords: ['curl'], fallbackName: 'Bicep Curl', baseSets: boost('arms', 2) },
        ],
      },
      {
        title: 'Lower A',
        focusAreas: isFemale ? 'Glutes, Quads, Core' : 'Quads, Hamstrings, Calves',
        slots: [
          { muscleGroup: 'legs', preferredKeywords: isFemale ? ['hip thrust', 'glute', 'squat'] : ['squat', 'leg press'], fallbackName: 'Squat', baseSets: boost('legs') },
          { muscleGroup: 'legs', preferredKeywords: ['romanian deadlift', 'leg curl'], fallbackName: 'Romanian Deadlift', baseSets: boost('legs') },
          { muscleGroup: 'legs', preferredKeywords: ['lunge', 'split squat', 'extension'], fallbackName: 'Split Squat', baseSets: boost('legs', 2) },
          { muscleGroup: 'abs', preferredKeywords: ['leg raise', 'plank'], fallbackName: 'Plank', baseSets: boost('abs', 2) },
        ],
      },
      {
        title: 'Upper B',
        focusAreas: 'Incline, Lats, Delts, Arms',
        slots: [
          { muscleGroup: 'chest', preferredKeywords: ['incline', 'dumbbell press', 'fly'], fallbackName: 'Incline Press', baseSets: boost('chest') },
          { muscleGroup: 'back', preferredKeywords: ['lat pulldown', 'pullup'], fallbackName: 'Lat Pulldown', baseSets: boost('back') },
          { muscleGroup: 'shoulders', preferredKeywords: ['lateral raise', 'face pull'], fallbackName: 'Lateral Raise', baseSets: boost('shoulders') },
          { muscleGroup: 'arms', preferredKeywords: ['hammer curl', 'preacher'], fallbackName: 'Hammer Curl', baseSets: boost('arms', 2) },
        ],
      },
      {
        title: 'Lower B',
        focusAreas: 'Posterior Chain, Glutes, Abs',
        slots: [
          { muscleGroup: 'legs', preferredKeywords: isFemale ? ['hip thrust', 'bulgarian', 'step'] : ['leg press', 'hack squat'], fallbackName: 'Step-Up', baseSets: boost('legs') },
          { muscleGroup: 'legs', preferredKeywords: ['leg curl', 'hamstring', 'rdl'], fallbackName: 'Hamstring Curl', baseSets: boost('legs') },
          { muscleGroup: 'legs', preferredKeywords: ['calf'], fallbackName: 'Calf Raise', baseSets: boost('legs', 2) },
          { muscleGroup: 'abs', preferredKeywords: ['crunch', 'cable crunch', 'dead bug'], fallbackName: 'Crunch', baseSets: boost('abs', 2) },
        ],
      },
    ];
  } else {
    // 5 or 6 days → PPL Hybrid or 6-Day PPL
    splitName = days === 5 ? 'PPL + Upper/Lower' : '6 Day PPL';
    scheduleKeys = days === 5 ? ['mon', 'tue', 'wed', 'fri', 'sat'] : ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    dayTemplates = [
      {
        title: 'Push A',
        focusAreas: 'Chest, Shoulders, Triceps',
        slots: [
          { muscleGroup: 'chest', preferredKeywords: ['bench press', 'chest press'], fallbackName: 'Chest Press', baseSets: boost('chest') },
          { muscleGroup: 'chest', preferredKeywords: ['incline', 'dumbbell press'], fallbackName: 'Incline Dumbbell Press', baseSets: boost('chest', 2) },
          { muscleGroup: 'shoulders', preferredKeywords: ['lateral raise'], fallbackName: 'Lateral Raise', baseSets: boost('shoulders', 2) },
          { muscleGroup: 'arms', preferredKeywords: ['tricep pushdown', 'extension'], fallbackName: 'Tricep Extension', baseSets: boost('arms', 2) },
        ],
      },
      {
        title: 'Pull A',
        focusAreas: 'Back, Rear Delts, Biceps',
        slots: [
          { muscleGroup: 'back', preferredKeywords: ['lat pulldown', 'pullup'], fallbackName: 'Lat Pulldown', baseSets: boost('back') },
          { muscleGroup: 'back', preferredKeywords: ['row', 'seated row'], fallbackName: 'Seated Row', baseSets: boost('back') },
          { muscleGroup: 'shoulders', preferredKeywords: ['face pull', 'rear delt'], fallbackName: 'Rear Delt Fly', baseSets: boost('shoulders', 2) },
          { muscleGroup: 'arms', preferredKeywords: ['curl'], fallbackName: 'Bicep Curl', baseSets: boost('arms', 2) },
        ],
      },
      {
        title: 'Legs A',
        focusAreas: isFemale ? 'Glutes, Quads, Core' : 'Quads, Hamstrings, Calves',
        slots: [
          { muscleGroup: 'legs', preferredKeywords: isFemale ? ['hip thrust', 'squat'] : ['squat', 'leg press'], fallbackName: 'Squat', baseSets: boost('legs') },
          { muscleGroup: 'legs', preferredKeywords: ['romanian deadlift', 'leg curl'], fallbackName: 'Leg Curl', baseSets: boost('legs') },
          { muscleGroup: 'legs', preferredKeywords: ['extension', 'lunge'], fallbackName: 'Lunge', baseSets: boost('legs', 2) },
          { muscleGroup: 'abs', preferredKeywords: ['plank', 'leg raise'], fallbackName: 'Plank', baseSets: boost('abs', 2) },
        ],
      },
      {
        title: days === 5 ? 'Upper' : 'Push B',
        focusAreas: days === 5 ? 'Chest, Back, Arms' : 'Incline, Delts, Triceps',
        slots: [
          { muscleGroup: 'chest', preferredKeywords: ['incline', 'fly'], fallbackName: 'Incline Press', baseSets: boost('chest') },
          { muscleGroup: 'back', preferredKeywords: ['dumbbell row', 'cable row'], fallbackName: 'Single-Arm Row', baseSets: boost('back', 2) },
          { muscleGroup: 'shoulders', preferredKeywords: ['overhead press', 'shoulder press'], fallbackName: 'Shoulder Press', baseSets: boost('shoulders', 2) },
          { muscleGroup: 'arms', preferredKeywords: ['tricep'], fallbackName: 'Overhead Tricep Extension', baseSets: boost('arms', 2) },
        ],
      },
      {
        title: days === 5 ? 'Lower' : 'Pull B',
        focusAreas: days === 5 ? 'Glutes, Hamstrings, Abs' : 'Lats, Thickness, Arms',
        slots:
          days === 5
            ? [
                { muscleGroup: 'legs', preferredKeywords: ['hip thrust', 'bulgarian', 'split'], fallbackName: 'Split Squat', baseSets: boost('legs') },
                { muscleGroup: 'legs', preferredKeywords: ['hamstring', 'rdl'], fallbackName: 'RDL', baseSets: boost('legs') },
                { muscleGroup: 'legs', preferredKeywords: ['calf'], fallbackName: 'Calf Raise', baseSets: boost('legs', 2) },
                { muscleGroup: 'abs', preferredKeywords: ['crunch', 'hollow'], fallbackName: 'Crunch', baseSets: boost('abs', 2) },
              ]
            : [
                { muscleGroup: 'back', preferredKeywords: ['pullup', 'lat pulldown'], fallbackName: 'Neutral Pulldown', baseSets: boost('back') },
                { muscleGroup: 'back', preferredKeywords: ['t-bar', 'chest supported', 'row'], fallbackName: 'Chest-Supported Row', baseSets: boost('back') },
                { muscleGroup: 'arms', preferredKeywords: ['hammer curl', 'incline curl'], fallbackName: 'Hammer Curl', baseSets: boost('arms', 2) },
              ],
      },
    ];

    if (days === 6) {
      dayTemplates.push({
        title: 'Legs B',
        focusAreas: 'Posterior Chain, Glutes, Abs',
        slots: [
          { muscleGroup: 'legs', preferredKeywords: isFemale ? ['hip thrust', 'glute bridge'] : ['leg press', 'hack squat'], fallbackName: 'Glute Bridge', baseSets: boost('legs') },
          { muscleGroup: 'legs', preferredKeywords: ['leg curl', 'romanian'], fallbackName: 'Hamstring Curl', baseSets: boost('legs') },
          { muscleGroup: 'legs', preferredKeywords: ['calf'], fallbackName: 'Standing Calf Raise', baseSets: boost('legs', 2) },
          { muscleGroup: 'abs', preferredKeywords: ['cable crunch', 'plank', 'leg raise'], fallbackName: 'Hanging Knee Raise', baseSets: boost('abs', 2) },
        ],
      });
    }
  }

  const goalLabel =
    goal === 'build_muscle'
      ? 'Hypertrophy'
      : goal === 'get_stronger'
        ? 'Strength'
        : goal === 'lose_fat'
          ? 'Cut'
          : 'Recomp';

  return {
    programName: `${goalLabel} · ${splitName}`,
    description: `${phases.length}-phase periodized plan for ${experience} (${days}d/wk) with joint-safe exercise selection.`,
    splitName,
    scheduleKeys,
    dayTemplates,
    phases,
  };
}
