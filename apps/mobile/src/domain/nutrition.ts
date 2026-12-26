export interface FoodItem {
  id: string;
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: 'seed' | 'custom';
}

export interface MealItem {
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
}

export interface Meal {
  id: string;
  localDate: string;
  name: string;
  tag: string | null;
  mealTimeHhmm: string;
  notes: string | null;
  items: MealItem[];
  totals: MacroTotals;
}

export interface MacroTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface DailyNutritionSummary {
  localDate: string;
  meals: Meal[];
  totals: MacroTotals;
}

export interface NutritionTrendPoint {
  localDate: string;
  label: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const MEAL_PRESETS = [
  'Breakfast',
  'Tiffin',
  'Lunch',
  'Pre-Workout',
  'Post-Workout',
  'Dinner',
  'Snack',
] as const;

export const MEAL_TAGS = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Pre-Workout',
  'Post-Workout',
  'Snack',
  'High Protein',
  'Cheat Meal',
] as const;

export const SEED_FOODS: Omit<FoodItem, 'source'>[] = [
  { id: 'food_whey', name: 'Whey Protein', servingLabel: '1 scoop (30g)', calories: 120, proteinG: 24, carbsG: 3, fatG: 1.5 },
  { id: 'food_chicken_100', name: 'Chicken Breast (Cooked)', servingLabel: '100g', calories: 165, proteinG: 31, carbsG: 0, fatG: 3.6 },
  { id: 'food_egg', name: 'Whole Egg (Boiled)', servingLabel: '1 large', calories: 72, proteinG: 6.3, carbsG: 0.4, fatG: 4.8 },
  { id: 'food_egg_white', name: 'Egg White', servingLabel: '1 large', calories: 17, proteinG: 3.6, carbsG: 0.2, fatG: 0.1 },
  { id: 'food_paneer', name: 'Paneer (Low Fat)', servingLabel: '100g', calories: 215, proteinG: 20, carbsG: 3.5, fatG: 13 },
  { id: 'food_tofu', name: 'Firm Tofu', servingLabel: '100g', calories: 144, proteinG: 17, carbsG: 3, fatG: 8 },
  { id: 'food_oats', name: 'Rolled Oats', servingLabel: '50g dry', calories: 190, proteinG: 6.5, carbsG: 34, fatG: 3.5 },
  { id: 'food_rice_cooked', name: 'White Rice (Cooked)', servingLabel: '1 cup (158g)', calories: 205, proteinG: 4.3, carbsG: 45, fatG: 0.4 },
  { id: 'food_brown_rice', name: 'Brown Rice (Cooked)', servingLabel: '1 cup (195g)', calories: 216, proteinG: 5, carbsG: 45, fatG: 1.8 },
  { id: 'food_roti', name: 'Whole Wheat Roti', servingLabel: '1 medium', calories: 104, proteinG: 3.1, carbsG: 20, fatG: 1.2 },
  { id: 'food_dal', name: 'Cooked Dal (Lentils)', servingLabel: '1 bowl (200g)', calories: 198, proteinG: 11, carbsG: 28, fatG: 4.5 },
  { id: 'food_chana', name: 'Boiled Chickpeas', servingLabel: '100g', calories: 164, proteinG: 8.9, carbsG: 27, fatG: 2.6 },
  { id: 'food_soya', name: 'Soya Chunks (Dry)', servingLabel: '50g', calories: 172, proteinG: 26, carbsG: 16, fatG: 0.5 },
  { id: 'food_greek_yogurt', name: 'Greek Yogurt (Plain)', servingLabel: '150g', calories: 110, proteinG: 15, carbsG: 6, fatG: 2.5 },
  { id: 'food_curd', name: 'Curd / Dahi', servingLabel: '1 bowl (150g)', calories: 92, proteinG: 5.5, carbsG: 7, fatG: 4.5 },
  { id: 'food_milk', name: 'Milk (Toned)', servingLabel: '250ml', calories: 145, proteinG: 8, carbsG: 12, fatG: 7.5 },
  { id: 'food_banana', name: 'Banana', servingLabel: '1 medium', calories: 105, proteinG: 1.3, carbsG: 27, fatG: 0.4 },
  { id: 'food_apple', name: 'Apple', servingLabel: '1 medium', calories: 95, proteinG: 0.5, carbsG: 25, fatG: 0.3 },
  { id: 'food_pb', name: 'Peanut Butter', servingLabel: '1 tbsp (16g)', calories: 94, proteinG: 4, carbsG: 3.1, fatG: 8 },
  { id: 'food_almonds', name: 'Almonds', servingLabel: '15g (~12 nuts)', calories: 87, proteinG: 3.2, carbsG: 3.2, fatG: 7.5 },
  { id: 'food_bread', name: 'Whole Wheat Bread', servingLabel: '1 slice', calories: 80, proteinG: 4, carbsG: 14, fatG: 1.1 },
  { id: 'food_sweet_potato', name: 'Sweet Potato (Boiled)', servingLabel: '100g', calories: 86, proteinG: 1.6, carbsG: 20, fatG: 0.1 },
  { id: 'food_potato', name: 'Potato (Boiled)', servingLabel: '100g', calories: 87, proteinG: 1.9, carbsG: 20, fatG: 0.1 },
  { id: 'food_fish', name: 'Salmon / Grilled Fish', servingLabel: '100g', calories: 208, proteinG: 20, carbsG: 0, fatG: 13 },
  { id: 'food_tuna', name: 'Tuna (Water Packed)', servingLabel: '100g', calories: 116, proteinG: 26, carbsG: 0, fatG: 0.8 },
  { id: 'food_broccoli', name: 'Mixed Veggies / Broccoli', servingLabel: '100g', calories: 35, proteinG: 2.8, carbsG: 7, fatG: 0.4 },
  { id: 'food_olive_oil', name: 'Olive Oil / Ghee', servingLabel: '1 tsp (5g)', calories: 45, proteinG: 0, carbsG: 0, fatG: 5 },
  { id: 'food_poha', name: 'Poha (Cooked)', servingLabel: '1 bowl (150g)', calories: 180, proteinG: 3.5, carbsG: 33, fatG: 4 },
  { id: 'food_idli', name: 'Idli', servingLabel: '2 pieces', calories: 116, proteinG: 4, carbsG: 24, fatG: 0.4 },
  { id: 'food_creatine', name: 'Black Coffee / Tea (No Sugar)', servingLabel: '1 cup', calories: 5, proteinG: 0, carbsG: 1, fatG: 0 },
];

export function roundMacro(n: number): number {
  return Math.round(n * 10) / 10;
}

export function sumMacros(
  items: { calories: number; proteinG: number; carbsG: number; fatG: number }[],
): MacroTotals {
  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  for (const it of items) {
    calories += it.calories;
    proteinG += it.proteinG;
    carbsG += it.carbsG;
    fatG += it.fatG;
  }
  return {
    calories: Math.round(calories),
    proteinG: roundMacro(proteinG),
    carbsG: roundMacro(carbsG),
    fatG: roundMacro(fatG),
  };
}
