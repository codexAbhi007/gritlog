import {
  DEFAULT_TRACKING_SETTINGS,
  DEFAULT_WORKOUT_SETTINGS,
  getLocalDateString,
} from './constants';
import type { WorkspaceSnapshot } from './types';

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return getLocalDateString(d);
}

function isoDaysAgo(n: number, hour = 18, minute = 30): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createStaticEmptyWorkspace(): WorkspaceSnapshot {
  return {
    profile: {
      firstName: 'Athlete',
      lastName: '',
      homeGym: '',
      avatarUri: null,
      age: 25,
      gender: 'male',
      unitSystem: 'metric',
      weekStartsOn: 'monday',
      heightCm: 175,
      weightKg: 75,
      targetWeightKg: 72,
      waistCm: null,
      goal: 'recomp',
      activityLevel: 'moderate',
      trainingDaysPerWeek: 4,
      experienceLevel: 'intermediate',
      equipmentAccess: 'full_gym',
      dailyStepsGoal: 8000,
      targets: {
        dailyCalories: 2400,
        proteinGrams: 150,
        carbsGrams: 260,
        fatGrams: 75,
        hydrationMl: 3000,
      },
    },
    theme: { accentId: 'volt', appearance: 'dark' },
    trackingSettings: { ...DEFAULT_TRACKING_SETTINGS },
    workoutSettings: { ...DEFAULT_WORKOUT_SETTINGS },
    customExercises: [],
    routines: [],
    routineDays: [],
    routineExercises: [],
    programs: [],
    programPhases: [],
    workoutSessions: [],
    exerciseLogs: [],
    customFoods: [],
    meals: [],
    mealItems: [],
    reminders: [],
    hydrationLogs: [],
    bodyMetricsLogs: [],
    stepLogs: [],
    heartRateLogs: [],
    habits: [],
    habitLogs: [],
  };
}

export function createDemoWorkspace(userName = 'Abhirup'): WorkspaceSnapshot {
  const today = getLocalDateString();
  const now = new Date().toISOString();

  return {
    profile: {
      firstName: userName,
      lastName: 'Ghosh',
      homeGym: 'Iron Den',
      avatarUri: null,
      age: 24,
      gender: 'male',
      unitSystem: 'metric',
      weekStartsOn: 'monday',
      heightCm: 176,
      weightKg: 76.4,
      targetWeightKg: 72,
      waistCm: 84,
      goal: 'recomp',
      secondaryGoals: ['recomp', 'get_stronger'],
      activityLevel: 'moderate',
      trainingDaysPerWeek: 5,
      experienceLevel: 'intermediate',
      equipmentAccess: 'full_gym',
      dailyStepsGoal: 8000,
      targets: {
        dailyCalories: 2450,
        proteinGrams: 160,
        carbsGrams: 265,
        fatG: undefined,
        fatGrams: 75,
        hydrationMl: 3000,
      } as WorkspaceSnapshot['profile']['targets'],
    },
    theme: {
      accentId: 'volt',
      appearance: 'dark',
    },
    trackingSettings: { ...DEFAULT_TRACKING_SETTINGS },
    workoutSettings: { ...DEFAULT_WORKOUT_SETTINGS },
    customExercises: [],
    routines: [
      {
        id: 'rtn_demo_ppl',
        name: 'Upper / Lower Split',
        description: 'Balanced 4-day hypertrophy & strength progression split.',
        isActive: true,
        restEnabled: true,
        restBetweenSetsSec: 90,
        restBetweenExercisesSec: 120,
        weeklySchedule: {
          mon: 'rday_upper_a',
          tue: 'rday_lower_a',
          wed: null,
          thu: 'rday_upper_b',
          fri: 'rday_lower_b',
          sat: null,
          sun: null,
        },
        source: 'template',
        version: 1,
        createdAt: isoDaysAgo(40),
        updatedAt: isoDaysAgo(2),
        deletedAt: null,
      },
    ],
    routineDays: [
      { id: 'rday_upper_a', routineId: 'rtn_demo_ppl', title: 'Upper A (Strength)', focusAreas: 'Chest, Back, Shoulders', sortOrder: 0, deletedAt: null },
      { id: 'rday_lower_a', routineId: 'rtn_demo_ppl', title: 'Lower A (Quads)', focusAreas: 'Quads, Hamstrings, Calves', sortOrder: 1, deletedAt: null },
      { id: 'rday_upper_b', routineId: 'rtn_demo_ppl', title: 'Upper B (Volume)', focusAreas: 'Chest, Lats, Arms', sortOrder: 2, deletedAt: null },
      { id: 'rday_lower_b', routineId: 'rtn_demo_ppl', title: 'Lower B (Posterior)', focusAreas: 'Glutes, Hamstrings, Core', sortOrder: 3, deletedAt: null },
    ],
    routineExercises: [
      {
        id: 're_1',
        routineDayId: 'rday_upper_a',
        exerciseId: 'Barbell_Bench_Press_-_Medium_Grip',
        sortOrder: 0,
        sets: [
          { id: 'ps1', targetLoad: '70', targetLoadMode: 'weight', targetReps: '8', targetTimeSec: '60', targetDistanceM: '500', setType: 'normal' },
          { id: 'ps2', targetLoad: '70', targetLoadMode: 'weight', targetReps: '8', targetTimeSec: '60', targetDistanceM: '500', setType: 'normal' },
          { id: 'ps3', targetLoad: '75', targetLoadMode: 'weight', targetReps: '6', targetTimeSec: '60', targetDistanceM: '500', setType: 'failure' },
        ],
        notes: 'Paused reps on last set',
        customRestSec: null,
        supersetGroup: null,
        deletedAt: null,
      },
      {
        id: 're_2',
        routineDayId: 'rday_upper_a',
        exerciseId: 'Bent_Over_Barbell_Row',
        sortOrder: 1,
        sets: [
          { id: 'ps4', targetLoad: '65', targetLoadMode: 'weight', targetReps: '10', targetTimeSec: '60', targetDistanceM: '500', setType: 'normal' },
          { id: 'ps5', targetLoad: '65', targetLoadMode: 'weight', targetReps: '10', targetTimeSec: '60', targetDistanceM: '500', setType: 'normal' },
          { id: 'ps6', targetLoad: '65', targetLoadMode: 'weight', targetReps: '10', targetTimeSec: '60', targetDistanceM: '500', setType: 'normal' },
        ],
        notes: null,
        customRestSec: null,
        supersetGroup: null,
        deletedAt: null,
      },
      {
        id: 're_3',
        routineDayId: 'rday_lower_a',
        exerciseId: 'Barbell_Squat',
        sortOrder: 0,
        sets: [
          { id: 'ps7', targetLoad: '90', targetLoadMode: 'weight', targetReps: '8', targetTimeSec: '60', targetDistanceM: '500', setType: 'normal' },
          { id: 'ps8', targetLoad: '90', targetLoadMode: 'weight', targetReps: '8', targetTimeSec: '60', targetDistanceM: '500', setType: 'normal' },
          { id: 'ps9', targetLoad: '90', targetLoadMode: 'weight', targetReps: '8', targetTimeSec: '60', targetDistanceM: '500', setType: 'normal' },
        ],
        notes: null,
        customRestSec: null,
        supersetGroup: null,
        deletedAt: null,
      },
    ],
    programs: [
      {
        id: 'prg_demo_1',
        name: '12-Week Lean Recomp',
        description: 'Progressive overload across hypertrophy and strength phases.',
        isActive: true,
        source: 'engine',
        goal: 'recomp',
        experienceLevel: 'intermediate',
        equipmentAccess: 'full_gym',
        daysPerWeek: 4,
        startLocalDate: daysAgo(21),
        totalWeeks: 12,
        version: 1,
        createdAt: isoDaysAgo(21),
        updatedAt: isoDaysAgo(1),
        deletedAt: null,
      },
    ],
    programPhases: [
      {
        id: 'ph_demo_1',
        programId: 'prg_demo_1',
        routineId: 'rtn_demo_ppl',
        phaseName: 'Base Volume',
        phaseOrder: 0,
        durationWeeks: 6,
        targetRir: '2 RIR',
        volumeMultiplier: 1.0,
        repRangeHint: '8–12',
        deletedAt: null,
      },
      {
        id: 'ph_demo_2',
        programId: 'prg_demo_1',
        routineId: 'rtn_demo_ppl',
        phaseName: 'Intensity Peak',
        phaseOrder: 1,
        durationWeeks: 6,
        targetRir: '1 RIR',
        volumeMultiplier: 0.9,
        repRangeHint: '5–8',
        deletedAt: null,
      },
    ],
    workoutSessions: [
      { id: 'ws_1', routineId: 'rtn_demo_ppl', routineDayId: 'rday_upper_a', title: 'Upper A (Strength)', startedAtUtc: isoDaysAgo(1, 18, 15), finishedAtUtc: isoDaysAgo(1, 19, 12), durationSeconds: 3420, localDate: daysAgo(1), totalSets: 9, completedSets: 9, totalVolumeGrams: 5420000, notes: 'Felt crisp on bench.', version: 1, createdAt: isoDaysAgo(1, 19, 12), updatedAt: isoDaysAgo(1, 19, 12), deletedAt: null },
      { id: 'ws_2', routineId: 'rtn_demo_ppl', routineDayId: 'rday_lower_a', title: 'Lower A (Quads)', startedAtUtc: isoDaysAgo(3, 19, 0), finishedAtUtc: isoDaysAgo(3, 20, 5), durationSeconds: 3900, localDate: daysAgo(3), totalSets: 12, completedSets: 12, totalVolumeGrams: 7180000, notes: null, version: 1, createdAt: isoDaysAgo(3, 20, 5), updatedAt: isoDaysAgo(3, 20, 5), deletedAt: null },
      { id: 'ws_3', routineId: 'rtn_demo_ppl', routineDayId: 'rday_upper_b', title: 'Upper B (Volume)', startedAtUtc: isoDaysAgo(5, 17, 45), finishedAtUtc: isoDaysAgo(5, 18, 40), durationSeconds: 3300, localDate: daysAgo(5), totalSets: 11, completedSets: 11, totalVolumeGrams: 4860000, notes: null, version: 1, createdAt: isoDaysAgo(5, 18, 40), updatedAt: isoDaysAgo(5, 18, 40), deletedAt: null },
      { id: 'ws_4', routineId: 'rtn_demo_ppl', routineDayId: 'rday_lower_b', title: 'Lower B (Posterior)', startedAtUtc: isoDaysAgo(8, 18, 10), finishedAtUtc: isoDaysAgo(8, 19, 0), durationSeconds: 3000, localDate: daysAgo(8), totalSets: 10, completedSets: 10, totalVolumeGrams: 6250000, notes: null, version: 1, createdAt: isoDaysAgo(8, 19, 0), updatedAt: isoDaysAgo(8, 19, 0), deletedAt: null },
      { id: 'ws_5', routineId: 'rtn_demo_ppl', routineDayId: 'rday_upper_a', title: 'Upper A (Strength)', startedAtUtc: isoDaysAgo(10, 18, 30), finishedAtUtc: isoDaysAgo(10, 19, 25), durationSeconds: 3300, localDate: daysAgo(10), totalSets: 9, completedSets: 9, totalVolumeGrams: 5150000, notes: null, version: 1, createdAt: isoDaysAgo(10, 19, 25), updatedAt: isoDaysAgo(10, 19, 25), deletedAt: null },
      { id: 'ws_6', routineId: 'rtn_demo_ppl', routineDayId: 'rday_lower_a', title: 'Lower A (Quads)', startedAtUtc: isoDaysAgo(14, 18, 20), finishedAtUtc: isoDaysAgo(14, 19, 18), durationSeconds: 3480, localDate: daysAgo(14), totalSets: 12, completedSets: 12, totalVolumeGrams: 6820000, notes: null, version: 1, createdAt: isoDaysAgo(14, 19, 18), updatedAt: isoDaysAgo(14, 19, 18), deletedAt: null },
      { id: 'ws_7', routineId: 'rtn_demo_ppl', routineDayId: 'rday_upper_b', title: 'Upper B (Volume)', startedAtUtc: isoDaysAgo(18, 18, 0), finishedAtUtc: isoDaysAgo(18, 18, 52), durationSeconds: 3120, localDate: daysAgo(18), totalSets: 10, completedSets: 10, totalVolumeGrams: 4610000, notes: null, version: 1, createdAt: isoDaysAgo(18, 18, 52), updatedAt: isoDaysAgo(18, 18, 52), deletedAt: null },
    ],
    exerciseLogs: [
      { id: 'el_1', exerciseId: 'Barbell_Bench_Press_-_Medium_Grip', sessionId: 'ws_1', trackingType: 'weight_reps', loadMode: 'weight', weightGrams: 70000, pinNumber: null, displayUnit: 'kg', reps: 8, durationSeconds: null, distanceMeters: null, rpe: 8, notes: null, setType: 'warmup', setOrder: 1, completed: true, performedAtUtc: isoDaysAgo(1, 18, 20), localDate: daysAgo(1), version: 1, deletedAt: null },
      { id: 'el_2', exerciseId: 'Barbell_Bench_Press_-_Medium_Grip', sessionId: 'ws_1', trackingType: 'weight_reps', loadMode: 'weight', weightGrams: 77500, pinNumber: null, displayUnit: 'kg', reps: 8, durationSeconds: null, distanceMeters: null, rpe: 8.5, notes: null, setType: 'normal', setOrder: 2, completed: true, performedAtUtc: isoDaysAgo(1, 18, 25), localDate: daysAgo(1), version: 1, deletedAt: null },
      { id: 'el_3', exerciseId: 'Barbell_Bench_Press_-_Medium_Grip', sessionId: 'ws_1', trackingType: 'weight_reps', loadMode: 'weight', weightGrams: 80000, pinNumber: null, displayUnit: 'kg', reps: 6, durationSeconds: null, distanceMeters: null, rpe: 9.5, notes: null, setType: 'failure', setOrder: 3, completed: true, performedAtUtc: isoDaysAgo(1, 18, 30), localDate: daysAgo(1), version: 1, deletedAt: null },
      { id: 'el_4', exerciseId: 'Bent_Over_Barbell_Row', sessionId: 'ws_1', trackingType: 'weight_reps', loadMode: 'weight', weightGrams: 65000, pinNumber: null, displayUnit: 'kg', reps: 10, durationSeconds: null, distanceMeters: null, rpe: 8, notes: null, setType: 'normal', setOrder: 4, completed: true, performedAtUtc: isoDaysAgo(1, 18, 40), localDate: daysAgo(1), version: 1, deletedAt: null },
      { id: 'el_5', exerciseId: 'Barbell_Squat', sessionId: 'ws_2', trackingType: 'weight_reps', loadMode: 'weight', weightGrams: 92500, pinNumber: null, displayUnit: 'kg', reps: 8, durationSeconds: null, distanceMeters: null, rpe: 8.5, notes: null, setType: 'normal', setOrder: 1, completed: true, performedAtUtc: isoDaysAgo(3, 19, 15), localDate: daysAgo(3), version: 1, deletedAt: null },
      { id: 'el_6', exerciseId: 'Barbell_Bench_Press_-_Medium_Grip', sessionId: 'ws_5', trackingType: 'weight_reps', loadMode: 'weight', weightGrams: 75000, pinNumber: null, displayUnit: 'kg', reps: 8, durationSeconds: null, distanceMeters: null, rpe: 8.5, notes: null, setType: 'normal', setOrder: 1, completed: true, performedAtUtc: isoDaysAgo(10, 18, 45), localDate: daysAgo(10), version: 1, deletedAt: null },
      { id: 'el_7', exerciseId: 'Barbell_Squat', sessionId: 'ws_6', trackingType: 'weight_reps', loadMode: 'weight', weightGrams: 90000, pinNumber: null, displayUnit: 'kg', reps: 8, durationSeconds: null, distanceMeters: null, rpe: 8, notes: null, setType: 'normal', setOrder: 1, completed: true, performedAtUtc: isoDaysAgo(14, 18, 35), localDate: daysAgo(14), version: 1, deletedAt: null },
    ],
    customFoods: [],
    meals: [
      { id: 'meal_1', localDate: today, name: 'Breakfast', tag: 'Breakfast', mealTimeHhmm: '08:30', notes: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
      { id: 'meal_2', localDate: today, name: 'Lunch', tag: 'High Protein', mealTimeHhmm: '13:15', notes: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    ],
    mealItems: [
      { id: 'mi_1', mealId: 'meal_1', foodId: 'food_oats', name: 'Rolled Oats', servingLabel: '50g dry', servings: 1.5, calories: 285, proteinG: 9.8, carbsG: 51, fatG: 5.3, createdAt: now, deletedAt: null },
      { id: 'mi_2', mealId: 'meal_1', foodId: 'food_whey', name: 'Whey Protein', servingLabel: '1 scoop (30g)', servings: 1, calories: 120, proteinG: 24, carbsG: 3, fatG: 1.5, createdAt: now, deletedAt: null },
      { id: 'mi_3', mealId: 'meal_2', foodId: 'food_chicken_100', name: 'Chicken Breast (Cooked)', servingLabel: '100g', servings: 2, calories: 330, proteinG: 62, carbsG: 0, fatG: 7.2, createdAt: now, deletedAt: null },
      { id: 'mi_4', mealId: 'meal_2', foodId: 'food_rice_cooked', name: 'White Rice (Cooked)', servingLabel: '1 cup (158g)', servings: 1.5, calories: 308, proteinG: 6.5, carbsG: 67.5, fatG: 0.6, createdAt: now, deletedAt: null },
    ],
    reminders: [
      { id: 'tpl_drink_water', templateKey: 'water', title: 'Drink Water', body: 'Stay hydrated — grab a glass.', enabled: true, scheduleType: 'interval', intervalMinutes: 90, startHour: 8, startMinute: 0, endHour: 22, endMinute: 0, days: [0, 1, 2, 3, 4, 5, 6], targetValue: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
      { id: 'rem_creatine', templateKey: 'creatine', title: 'Take Creatine', body: '5g daily for strength & recovery.', enabled: true, scheduleType: 'daily_time', intervalMinutes: 60, startHour: 9, startMinute: 0, endHour: 22, endMinute: 0, days: [0, 1, 2, 3, 4, 5, 6], targetValue: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    ],
    hydrationLogs: [
      { id: 'hyd_1', amountMl: 1250, loggedAtUtc: now, localDate: today, version: 1, deletedAt: null },
    ],
    bodyMetricsLogs: [
      { id: 'bm_1', localDate: daysAgo(28), recordedAtUtc: isoDaysAgo(28, 7), weightGrams: 77800, heightCm: 176, waistCm: 85.5, bodyFatPct: 18.2, bodyFatType: 'average', muscleRatePct: 40.2, bodyWaterPct: 58, boneMassGrams: 3100, visceralFat: 6, notes: null, version: 1, deletedAt: null },
      { id: 'bm_2', localDate: daysAgo(14), recordedAtUtc: isoDaysAgo(14, 7), weightGrams: 77100, heightCm: 176, waistCm: 84.8, bodyFatPct: 17.6, bodyFatType: 'average', muscleRatePct: 40.5, bodyWaterPct: 58.4, boneMassGrams: 3100, visceralFat: 6, notes: null, version: 1, deletedAt: null },
      { id: 'bm_3', localDate: daysAgo(1), recordedAtUtc: isoDaysAgo(1, 7), weightGrams: 76400, heightCm: 176, waistCm: 84, bodyFatPct: 17.1, bodyFatType: 'average', muscleRatePct: 40.9, bodyWaterPct: 58.8, boneMassGrams: 3100, visceralFat: 5, notes: null, version: 1, deletedAt: null },
    ],
    stepLogs: [
      { id: 'st_1', localDate: today, steps: 4200, source: 'manual', createdAt: now, deletedAt: null },
    ],
    heartRateLogs: [
      { id: 'hr_1', localDate: today, bpm: 61, context: 'resting', notes: null, recordedAtUtc: now, deletedAt: null },
    ],
    habits: [
      { id: 'hab_read', name: 'Read Before Bed', kind: 'measurable', direction: 'build', repeatGoal: 'daily', targetValue: 20, unit: 'pages', category: 'Evening', icon: 'book', color: '#C8F135', reminderEnabled: true, reminderTimes: [{ id: 'ht1', hour: 21, minute: 30, days: [0, 1, 2, 3, 4, 5, 6], alarm: false }], sortOrder: 0, archived: false, version: 1, createdAt: isoDaysAgo(20), updatedAt: now, deletedAt: null },
      { id: 'hab_nosugar', name: 'No Late-Night Scrolling', kind: 'tick', direction: 'quit', repeatGoal: 'daily', targetValue: 1, unit: null, category: 'Sleep', icon: 'moon', color: '#A78BFA', reminderEnabled: false, reminderTimes: [], sortOrder: 1, archived: false, version: 1, createdAt: isoDaysAgo(15), updatedAt: now, deletedAt: null },
    ],
    habitLogs: [
      { id: 'hl_1', habitId: 'hab_read', localDate: today, value: 12, notes: null, loggedAtUtc: now, version: 1, deletedAt: null },
      { id: 'hl_2', habitId: 'hab_read', localDate: daysAgo(1), value: 22, notes: null, loggedAtUtc: isoDaysAgo(1, 22), version: 1, deletedAt: null },
      { id: 'hl_3', habitId: 'hab_read', localDate: daysAgo(2), value: 20, notes: null, loggedAtUtc: isoDaysAgo(2, 22), version: 1, deletedAt: null },
      { id: 'hl_4', habitId: 'hab_nosugar', localDate: daysAgo(1), value: 1, notes: null, loggedAtUtc: isoDaysAgo(1, 23), version: 1, deletedAt: null },
      { id: 'hl_5', habitId: 'hab_nosugar', localDate: daysAgo(2), value: 1, notes: null, loggedAtUtc: isoDaysAgo(2, 23), version: 1, deletedAt: null },
      { id: 'hl_6', habitId: 'hab_nosugar', localDate: daysAgo(3), value: 1, notes: null, loggedAtUtc: isoDaysAgo(3, 23), version: 1, deletedAt: null },
    ],
  };
}
