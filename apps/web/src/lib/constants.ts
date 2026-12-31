import type {
  FoodRow,
  HabitLogRow,
  HabitRow,
  SetType,
  TrackingSettings,
  UnitSystem,
  WaterUnit,
  WorkoutSettings,
} from './types';

export interface AccentSwatch {
  id: string;
  name: string;
  accent: string;
  lip: string;
  ink: string;
  soft: string;
}

export const ACCENT_SWATCHES: AccentSwatch[] = [
  { id: 'volt', name: 'Acid Volt', accent: '#C8F135', lip: '#8EAD1D', ink: '#0B0C0B', soft: 'rgba(200,241,53,0.14)' },
  { id: 'emerald', name: 'Emerald', accent: '#34D399', lip: '#199668', ink: '#0B0C0B', soft: 'rgba(52,211,153,0.14)' },
  { id: 'mint', name: 'Mint', accent: '#2DD4BF', lip: '#1A9889', ink: '#0B0C0B', soft: 'rgba(45,212,191,0.14)' },
  { id: 'cyan', name: 'Cryo Cyan', accent: '#5CE1E6', lip: '#28A6AB', ink: '#0B0C0B', soft: 'rgba(92,225,230,0.14)' },
  { id: 'sky', name: 'Sky', accent: '#38BDF8', lip: '#0E87BE', ink: '#0B0C0B', soft: 'rgba(56,189,248,0.14)' },
  { id: 'blue', name: 'Electric Blue', accent: '#60A5FA', lip: '#2D6EC4', ink: '#0B0C0B', soft: 'rgba(96,165,250,0.14)' },
  { id: 'cobalt', name: 'Cobalt', accent: '#3B82F6', lip: '#1D56B3', ink: '#FFFFFF', soft: 'rgba(59,130,246,0.16)' },
  { id: 'indigo', name: 'Indigo', accent: '#818CF8', lip: '#4E58C2', ink: '#0B0C0B', soft: 'rgba(129,140,248,0.16)' },
  { id: 'violet', name: 'Violet', accent: '#A78BFA', lip: '#7255C7', ink: '#0B0C0B', soft: 'rgba(167,139,250,0.16)' },
  { id: 'orchid', name: 'Orchid', accent: '#E879F9', lip: '#AC42BA', ink: '#0B0C0B', soft: 'rgba(232,121,249,0.15)' },
  { id: 'cream', name: 'Warm Sand', accent: '#FDE68A', lip: '#C5AD4B', ink: '#0B0C0B', soft: 'rgba(253,230,138,0.15)' },
  { id: 'amber', name: 'Amber Oats', accent: '#F7B955', lip: '#BE8425', ink: '#0B0C0B', soft: 'rgba(247,185,85,0.14)' },
  { id: 'orange', name: 'Solar Orange', accent: '#FB923C', lip: '#C25F14', ink: '#0B0C0B', soft: 'rgba(251,146,60,0.15)' },
  { id: 'burn', name: 'Signal Burn', accent: '#FF5A36', lip: '#BD3B1E', ink: '#0B0C0B', soft: 'rgba(255,90,54,0.15)' },
  { id: 'crimson', name: 'Crimson', accent: '#F43F5E', lip: '#B31C38', ink: '#FFFFFF', soft: 'rgba(244,63,94,0.16)' },
  { id: 'rose', name: 'Coral Berry', accent: '#FF7A8A', lip: '#C44556', ink: '#0B0C0B', soft: 'rgba(255,122,138,0.15)' },
  { id: 'pink', name: 'Blush', accent: '#F472B6', lip: '#BD3C80', ink: '#0B0C0B', soft: 'rgba(244,114,182,0.15)' },
  { id: 'lime', name: 'Neon Lime', accent: '#A3E635', lip: '#6DA615', ink: '#0B0C0B', soft: 'rgba(163,230,53,0.15)' },
  { id: 'sage', name: 'Titanium', accent: '#CBD5E1', lip: '#8998AA', ink: '#0B0C0B', soft: 'rgba(203,213,225,0.14)' },
  { id: 'bone', name: 'Gym Chalk', accent: '#F3F1EA', lip: '#B9B5A9', ink: '#0B0C0B', soft: 'rgba(243,241,234,0.14)' },
];

export const DEFAULT_TRACKING_SETTINGS: TrackingSettings = {
  stepsEnabled: true,
  dailyStepGoal: 8000,
  heartRateEnabled: true,
  waterUnit: 'ml',
  waterStepMl: 250,
  stepIncrement: 500,
};

export const DEFAULT_WORKOUT_SETTINGS: WorkoutSettings = {
  defaultRestTimerSec: 0,
  keepAwake: true,
  rpeTracking: false,
  smartSupersetScroll: true,
  inlineTimer: true,
  livePrHaptics: true,
  autoStartRestTimer: true,
};

export const HABIT_CATEGORIES = [
  'Discipline', 'Recovery', 'Sleep', 'Mobility', 'Mindset',
  'Study', 'Work', 'Morning', 'Evening', 'Social', 'Other',
] as const;

export const HABIT_COLORS = [
  '#FF6B6B', '#FF9F43', '#54A0FF', '#7C7CFF', '#B983FF', '#5FD68D', '#48DBFB', '#FF8C69',
];

export const HABIT_UNIT_PRESETS = ['min', 'hrs', 'pages', 'sessions', 'times'];

export const EXERCISE_IMAGE_BASE =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

export const APK_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL ||
  'https://github.com/codexAbhi007/gritlog/releases/latest';

export const SEED_FOODS: Omit<FoodRow, 'version' | 'createdAt' | 'updatedAt' | 'deletedAt'>[] = [
  { id: 'food_whey', name: 'Whey Protein', servingLabel: '1 scoop (30g)', calories: 120, proteinG: 24, carbsG: 3, fatG: 1.5, source: 'seed' },
  { id: 'food_chicken_100', name: 'Chicken Breast (Cooked)', servingLabel: '100g', calories: 165, proteinG: 31, carbsG: 0, fatG: 3.6, source: 'seed' },
  { id: 'food_egg', name: 'Whole Egg (Boiled)', servingLabel: '1 large', calories: 72, proteinG: 6.3, carbsG: 0.4, fatG: 4.8, source: 'seed' },
  { id: 'food_egg_white', name: 'Egg White', servingLabel: '1 large', calories: 17, proteinG: 3.6, carbsG: 0.2, fatG: 0.1, source: 'seed' },
  { id: 'food_paneer', name: 'Paneer (Low Fat)', servingLabel: '100g', calories: 215, proteinG: 20, carbsG: 3.5, fatG: 13, source: 'seed' },
  { id: 'food_tofu', name: 'Firm Tofu', servingLabel: '100g', calories: 144, proteinG: 17, carbsG: 3, fatG: 8, source: 'seed' },
  { id: 'food_oats', name: 'Rolled Oats', servingLabel: '50g dry', calories: 190, proteinG: 6.5, carbsG: 34, fatG: 3.5, source: 'seed' },
  { id: 'food_rice_cooked', name: 'White Rice (Cooked)', servingLabel: '1 cup (158g)', calories: 205, proteinG: 4.3, carbsG: 45, fatG: 0.4, source: 'seed' },
  { id: 'food_brown_rice', name: 'Brown Rice (Cooked)', servingLabel: '1 cup (195g)', calories: 216, proteinG: 5, carbsG: 45, fatG: 1.8, source: 'seed' },
  { id: 'food_roti', name: 'Whole Wheat Roti', servingLabel: '1 medium', calories: 104, proteinG: 3.1, carbsG: 20, fatG: 1.2, source: 'seed' },
  { id: 'food_dal', name: 'Cooked Dal (Lentils)', servingLabel: '1 bowl (200g)', calories: 198, proteinG: 11, carbsG: 28, fatG: 4.5, source: 'seed' },
  { id: 'food_chana', name: 'Boiled Chickpeas', servingLabel: '100g', calories: 164, proteinG: 8.9, carbsG: 27, fatG: 2.6, source: 'seed' },
  { id: 'food_soya', name: 'Soya Chunks (Dry)', servingLabel: '50g', calories: 172, proteinG: 26, carbsG: 16, fatG: 0.5, source: 'seed' },
  { id: 'food_greek_yogurt', name: 'Greek Yogurt (Plain)', servingLabel: '150g', calories: 110, proteinG: 15, carbsG: 6, fatG: 2.5, source: 'seed' },
  { id: 'food_curd', name: 'Curd / Dahi', servingLabel: '1 bowl (150g)', calories: 92, proteinG: 5.5, carbsG: 7, fatG: 4.5, source: 'seed' },
  { id: 'food_milk', name: 'Milk (Toned)', servingLabel: '250ml', calories: 145, proteinG: 8, carbsG: 12, fatG: 7.5, source: 'seed' },
  { id: 'food_banana', name: 'Banana', servingLabel: '1 medium', calories: 105, proteinG: 1.3, carbsG: 27, fatG: 0.4, source: 'seed' },
  { id: 'food_apple', name: 'Apple', servingLabel: '1 medium', calories: 95, proteinG: 0.5, carbsG: 25, fatG: 0.3, source: 'seed' },
  { id: 'food_pb', name: 'Peanut Butter', servingLabel: '1 tbsp (16g)', calories: 94, proteinG: 4, carbsG: 3.1, fatG: 8, source: 'seed' },
  { id: 'food_almonds', name: 'Almonds', servingLabel: '15g (~12 nuts)', calories: 87, proteinG: 3.2, carbsG: 3.2, fatG: 7.5, source: 'seed' },
  { id: 'food_bread', name: 'Whole Wheat Bread', servingLabel: '1 slice', calories: 80, proteinG: 4, carbsG: 14, fatG: 1.1, source: 'seed' },
  { id: 'food_sweet_potato', name: 'Sweet Potato (Boiled)', servingLabel: '100g', calories: 86, proteinG: 1.6, carbsG: 20, fatG: 0.1, source: 'seed' },
  { id: 'food_potato', name: 'Potato (Boiled)', servingLabel: '100g', calories: 87, proteinG: 1.9, carbsG: 20, fatG: 0.1, source: 'seed' },
  { id: 'food_fish', name: 'Salmon / Grilled Fish', servingLabel: '100g', calories: 208, proteinG: 20, carbsG: 0, fatG: 13, source: 'seed' },
  { id: 'food_tuna', name: 'Tuna (Water Packed)', servingLabel: '100g', calories: 116, proteinG: 26, carbsG: 0, fatG: 0.8, source: 'seed' },
  { id: 'food_broccoli', name: 'Mixed Veggies / Broccoli', servingLabel: '100g', calories: 35, proteinG: 2.8, carbsG: 7, fatG: 0.4, source: 'seed' },
  { id: 'food_olive_oil', name: 'Olive Oil / Ghee', servingLabel: '1 tsp (5g)', calories: 45, proteinG: 0, carbsG: 0, fatG: 5, source: 'seed' },
  { id: 'food_poha', name: 'Poha (Cooked)', servingLabel: '1 bowl (150g)', calories: 180, proteinG: 3.5, carbsG: 33, fatG: 4, source: 'seed' },
  { id: 'food_idli', name: 'Idli', servingLabel: '2 pieces', calories: 116, proteinG: 4, carbsG: 24, fatG: 0.4, source: 'seed' },
  { id: 'food_coffee', name: 'Black Coffee / Tea (No Sugar)', servingLabel: '1 cup', calories: 5, proteinG: 0, carbsG: 1, fatG: 0, source: 'seed' },
];

export const ML_PER_FL_OZ = 29.5735;

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function mlToOz(ml: number): number {
  return Math.round(ml / ML_PER_FL_OZ);
}

export function ozToMl(oz: number): number {
  return Math.round(oz * ML_PER_FL_OZ);
}

export function formatWater(ml: number, unit: WaterUnit): string {
  if (unit === 'oz') return `${mlToOz(ml)} oz`;
  return `${Math.round(ml).toLocaleString()} ml`;
}

export function formatWeightFromKg(kg: number, units: UnitSystem): string {
  if (units === 'imperial') return `${(kg * 2.20462).toFixed(1)} lb`;
  return `${kg.toFixed(1).replace(/\.0$/, '')} kg`;
}

export function formatVolume(grams: number, units: UnitSystem): string {
  if (grams <= 0) return units === 'imperial' ? '0 lb' : '0 kg';
  if (units === 'imperial') return `${Math.round(grams / 453.59237).toLocaleString()} lb`;
  return `${Math.round(grams / 1000).toLocaleString()} kg`;
}

export function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${p(mins)}:${p(secs)}` : `${p(mins)}:${p(secs)}`;
}

export function formatClock12h(hour: number, minute: number): string {
  const h24 = ((hour % 24) + 24) % 24;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${ampm}`;
}

export function setTypeMeta(setType: SetType): { short: string; color: string; bg: string } {
  switch (setType) {
    case 'warmup':
      return { short: 'W', color: '#F7B955', bg: 'rgba(247,185,85,0.14)' };
    case 'drop':
      return { short: 'D', color: '#5CE1E6', bg: 'rgba(92,225,230,0.14)' };
    case 'failure':
      return { short: 'F', color: '#FF5A36', bg: 'rgba(255,90,54,0.15)' };
    default:
      return { short: 'N', color: 'var(--accent-volt)', bg: 'var(--accent-volt-soft)' };
  }
}

export function computeHabitLogsMap(logs: HabitLogRow[]): Record<string, Record<string, number>> {
  const map: Record<string, Record<string, number>> = {};
  for (const l of logs) {
    if (l.deletedAt) continue;
    if (!map[l.habitId]) map[l.habitId] = {};
    map[l.habitId][l.localDate] = (map[l.habitId][l.localDate] ?? 0) + l.value;
  }
  return map;
}

export function computeHabitWeekTotal(byDate: Record<string, number>, ref = new Date()): number {
  const start = new Date(ref);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    sum += byDate[getLocalDateString(d)] ?? 0;
  }
  return sum;
}

export function isHabitDoneToday(h: HabitRow, todayVal: number): boolean {
  if (todayVal <= 0) return false;
  if (h.kind === 'tick' && h.repeatGoal !== 'multiple') return todayVal >= 1;
  return todayVal >= Math.max(1, h.targetValue);
}

export function computeHabitStreak(h: HabitRow, byDate: Record<string, number>, today = new Date()): number {
  if (h.repeatGoal === 'weekly') {
    const target = Math.max(1, h.targetValue);
    let streak = computeHabitWeekTotal(byDate, today) >= target ? 1 : 0;
    for (let w = 1; w <= 52; w++) {
      const ref = new Date(today);
      ref.setDate(today.getDate() - w * 7);
      if (computeHabitWeekTotal(byDate, ref) >= target) streak += 1;
      else break;
    }
    return streak;
  }
  const target = h.kind === 'tick' && h.repeatGoal === 'daily' ? 1 : Math.max(1, h.targetValue);
  const cursor = new Date(today);
  cursor.setHours(0, 0, 0, 0);
  if ((byDate[getLocalDateString(cursor)] ?? 0) < target) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  for (let i = 0; i < 366; i++) {
    if ((byDate[getLocalDateString(cursor)] ?? 0) >= target) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else break;
  }
  return streak;
}

export function computeHabitBest(h: HabitRow, byDate: Record<string, number>, today = new Date()): number {
  if (h.repeatGoal === 'weekly') {
    const target = Math.max(1, h.targetValue);
    let best = 0;
    let cur = 0;
    for (let w = 52; w >= 0; w--) {
      const ref = new Date(today);
      ref.setDate(today.getDate() - w * 7);
      if (computeHabitWeekTotal(byDate, ref) >= target) {
        cur += 1;
        best = Math.max(best, cur);
      } else cur = 0;
    }
    return best;
  }
  const target = h.kind === 'tick' && h.repeatGoal === 'daily' ? 1 : Math.max(1, h.targetValue);
  const keys = Object.keys(byDate).filter((k) => byDate[k] >= target).sort();
  let best = 0;
  let cur = 0;
  let prev: number | null = null;
  for (const k of keys) {
    const [y, m, d] = k.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    if (prev !== null && Math.round((t - prev) / 86400000) === 1) cur += 1;
    else cur = 1;
    best = Math.max(best, cur);
    prev = t;
  }
  return best;
}

export function computeHabitRate(h: HabitRow, byDate: Record<string, number>, today = new Date()): number {
  if (h.repeatGoal === 'weekly') {
    const target = Math.max(1, h.targetValue);
    let hit = 0;
    for (let w = 0; w < 4; w++) {
      const ref = new Date(today);
      ref.setDate(today.getDate() - w * 7);
      if (computeHabitWeekTotal(byDate, ref) >= target) hit += 1;
    }
    return Math.round((hit / 4) * 100);
  }
  const target = h.kind === 'tick' && h.repeatGoal === 'daily' ? 1 : Math.max(1, h.targetValue);
  let hit = 0;
  for (let i = 0; i < 30; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    if ((byDate[getLocalDateString(d)] ?? 0) >= target) hit += 1;
  }
  return Math.round((hit / 30) * 100);
}

export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function estimateE1RM(weightKg: number, reps: number): number {
  if (reps <= 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

export function computeWorkoutStreak(datesSet: Set<string>, today = new Date()): number {
  const cursor = new Date(today);
  cursor.setHours(0, 0, 0, 0);
  if (!datesSet.has(getLocalDateString(cursor))) cursor.setDate(cursor.getDate() - 1);
  let s = 0;
  for (let i = 0; i < 366; i++) {
    if (datesSet.has(getLocalDateString(cursor))) {
      s += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else break;
  }
  return s;
}
