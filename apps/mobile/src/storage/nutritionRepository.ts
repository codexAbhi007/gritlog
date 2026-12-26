import { getDatabase } from '../db/database';
import { createClientId, getLocalDateString } from '../domain/exercise';
import {
  roundMacro,
  SEED_FOODS,
  sumMacros,
  type DailyNutritionSummary,
  type FoodItem,
  type Meal,
  type MealItem,
  type NutritionTrendPoint,
} from '../domain/nutrition';

let seeded = false;

async function ensureSeedFoods(): Promise<void> {
  if (seeded) return;
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM foods WHERE source = 'seed'",
  );
  if ((row?.cnt ?? 0) === 0) {
    const now = new Date().toISOString();
    await db.withTransactionAsync(async () => {
      for (const f of SEED_FOODS) {
        await db.runAsync(
          `INSERT OR IGNORE INTO foods (
            id, name, serving_label, calories, protein_g, carbs_g, fat_g,
            source, version, sync_status, created_at, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'seed', 1, 'local_only', ?, ?, NULL)`,
          [f.id, f.name, f.servingLabel, f.calories, f.proteinG, f.carbsG, f.fatG, now, now],
        );
      }
    });
  }
  seeded = true;
}

export async function listFoods(search = ''): Promise<FoodItem[]> {
  await ensureSeedFoods();
  const db = await getDatabase();
  const q = search.trim();
  const rows = q
    ? await db.getAllAsync<{
        id: string;
        name: string;
        serving_label: string;
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        source: string;
      }>(
        `SELECT id, name, serving_label, calories, protein_g, carbs_g, fat_g, source
         FROM foods
         WHERE deleted_at IS NULL AND name LIKE ?
         ORDER BY CASE WHEN source = 'custom' THEN 0 ELSE 1 END, name ASC`,
        [`%${q}%`],
      )
    : await db.getAllAsync<{
        id: string;
        name: string;
        serving_label: string;
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        source: string;
      }>(
        `SELECT id, name, serving_label, calories, protein_g, carbs_g, fat_g, source
         FROM foods
         WHERE deleted_at IS NULL
         ORDER BY CASE WHEN source = 'custom' THEN 0 ELSE 1 END, name ASC`,
      );

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    servingLabel: r.serving_label,
    calories: r.calories,
    proteinG: r.protein_g,
    carbsG: r.carbs_g,
    fatG: r.fat_g,
    source: r.source === 'seed' ? 'seed' : 'custom',
  }));
}

export async function saveCustomFood(input: {
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}): Promise<FoodItem> {
  await ensureSeedFoods();
  const db = await getDatabase();
  const id = createClientId('food');
  const now = new Date().toISOString();
  const item: FoodItem = {
    id,
    name: input.name.trim(),
    servingLabel: input.servingLabel.trim() || '1 serving',
    calories: Math.max(0, Math.round(input.calories)),
    proteinG: Math.max(0, roundMacro(input.proteinG)),
    carbsG: Math.max(0, roundMacro(input.carbsG)),
    fatG: Math.max(0, roundMacro(input.fatG)),
    source: 'custom',
  };

  await db.runAsync(
    `INSERT INTO foods (
      id, name, serving_label, calories, protein_g, carbs_g, fat_g,
      source, version, sync_status, created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'custom', 1, 'local_only', ?, ?, NULL)`,
    [
      item.id,
      item.name,
      item.servingLabel,
      item.calories,
      item.proteinG,
      item.carbsG,
      item.fatG,
      now,
      now,
    ],
  );
  return item;
}

export async function updateFood(
  foodId: string,
  input: {
    name: string;
    servingLabel: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  },
): Promise<FoodItem> {
  await ensureSeedFoods();
  const db = await getDatabase();
  const now = new Date().toISOString();
  const item: FoodItem = {
    id: foodId,
    name: input.name.trim(),
    servingLabel: input.servingLabel.trim() || '1 serving',
    calories: Math.max(0, Math.round(input.calories)),
    proteinG: Math.max(0, roundMacro(input.proteinG)),
    carbsG: Math.max(0, roundMacro(input.carbsG)),
    fatG: Math.max(0, roundMacro(input.fatG)),
    source: 'custom',
  };

  await db.runAsync(
    `UPDATE foods
     SET name = ?, serving_label = ?, calories = ?, protein_g = ?, carbs_g = ?, fat_g = ?,
         version = version + 1, sync_status = 'pending', updated_at = ?
     WHERE id = ? AND source = 'custom' AND deleted_at IS NULL`,
    [
      item.name,
      item.servingLabel,
      item.calories,
      item.proteinG,
      item.carbsG,
      item.fatG,
      now,
      foodId,
    ],
  );
  return item;
}

export async function listRecentFoods(limit = 8): Promise<FoodItem[]> {
  await ensureSeedFoods();
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    serving_label: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    source: string;
    last_used: string;
  }>(
    `SELECT f.id, f.name, f.serving_label, f.calories, f.protein_g, f.carbs_g, f.fat_g, f.source,
            MAX(mi.created_at) AS last_used
     FROM meal_items mi
     INNER JOIN foods f ON f.id = mi.food_id
     WHERE mi.deleted_at IS NULL AND f.deleted_at IS NULL
     GROUP BY f.id
     ORDER BY last_used DESC
     LIMIT ?`,
    [limit],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    servingLabel: r.serving_label,
    calories: r.calories,
    proteinG: r.protein_g,
    carbsG: r.carbs_g,
    fatG: r.fat_g,
    source: r.source === 'seed' ? 'seed' : 'custom',
  }));
}

export async function softDeleteFood(foodId: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    "UPDATE foods SET deleted_at = ?, updated_at = ?, sync_status = 'pending' WHERE id = ? AND source = 'custom'",
    [now, now, foodId],
  );
}

export async function getDailyNutrition(localDate?: string): Promise<DailyNutritionSummary> {
  await ensureSeedFoods();
  const dateKey = localDate ?? getLocalDateString();
  const db = await getDatabase();

  const mealRows = await db.getAllAsync<{
    id: string;
    local_date: string;
    name: string;
    tag: string | null;
    meal_time_hhmm: string;
    notes: string | null;
  }>(
    `SELECT id, local_date, name, tag, meal_time_hhmm, notes
     FROM meals
     WHERE deleted_at IS NULL AND local_date = ?
     ORDER BY meal_time_hhmm ASC, created_at ASC`,
    [dateKey],
  );

  if (mealRows.length === 0) {
    return {
      localDate: dateKey,
      meals: [],
      totals: { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    };
  }

  const itemRows = await db.getAllAsync<{
    id: string;
    meal_id: string;
    food_id: string | null;
    name: string;
    serving_label: string;
    servings: number;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }>(
    `SELECT id, meal_id, food_id, name, serving_label, servings,
            calories, protein_g, carbs_g, fat_g
     FROM meal_items
     WHERE deleted_at IS NULL
       AND meal_id IN (${mealRows.map(() => '?').join(',')})
     ORDER BY created_at ASC`,
    mealRows.map((m) => m.id),
  );

  const byMeal = new Map<string, MealItem[]>();
  for (const r of itemRows) {
    const arr = byMeal.get(r.meal_id) ?? [];
    arr.push({
      id: r.id,
      mealId: r.meal_id,
      foodId: r.food_id,
      name: r.name,
      servingLabel: r.serving_label,
      servings: r.servings,
      calories: r.calories,
      proteinG: r.protein_g,
      carbsG: r.carbs_g,
      fatG: r.fat_g,
    });
    byMeal.set(r.meal_id, arr);
  }

  const meals: Meal[] = mealRows.map((m) => {
    const items = byMeal.get(m.id) ?? [];
    return {
      id: m.id,
      localDate: m.local_date,
      name: m.name,
      tag: m.tag,
      mealTimeHhmm: m.meal_time_hhmm,
      notes: m.notes,
      items,
      totals: sumMacros(items),
    };
  });

  return {
    localDate: dateKey,
    meals,
    totals: sumMacros(meals.map((m) => m.totals)),
  };
}

export async function createMeal(input: {
  localDate: string;
  name: string;
  tag?: string | null;
  mealTimeHhmm: string;
  notes?: string | null;
}): Promise<string> {
  const db = await getDatabase();
  const id = createClientId('meal');
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO meals (
      id, local_date, name, tag, meal_time_hhmm, notes,
      version, sync_status, created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, 1, 'local_only', ?, ?, NULL)`,
    [
      id,
      input.localDate,
      input.name.trim(),
      input.tag?.trim() || null,
      input.mealTimeHhmm,
      input.notes?.trim() || null,
      now,
      now,
    ],
  );
  return id;
}

export async function updateMeal(
  mealId: string,
  input: {
    name: string;
    tag?: string | null;
    mealTimeHhmm: string;
    notes?: string | null;
  },
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE meals
     SET name = ?, tag = ?, meal_time_hhmm = ?, notes = ?,
         version = version + 1, sync_status = 'pending', updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [
      input.name.trim(),
      input.tag?.trim() || null,
      input.mealTimeHhmm,
      input.notes?.trim() || null,
      now,
      mealId,
    ],
  );
}

export async function updateMealItemServings(itemId: string, newServings: number): Promise<void> {
  const db = await getDatabase();
  const mult = Math.max(0.1, newServings);
  const existing = await db.getFirstAsync<{
    food_id: string | null;
    servings: number;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }>(
    'SELECT food_id, servings, calories, protein_g, carbs_g, fat_g FROM meal_items WHERE id = ? AND deleted_at IS NULL',
    [itemId],
  );
  if (!existing) return;

  let baseCal = existing.servings > 0 ? existing.calories / existing.servings : existing.calories;
  let basePro = existing.servings > 0 ? existing.protein_g / existing.servings : existing.protein_g;
  let baseCarb = existing.servings > 0 ? existing.carbs_g / existing.servings : existing.carbs_g;
  let baseFat = existing.servings > 0 ? existing.fat_g / existing.servings : existing.fat_g;

  if (existing.food_id) {
    const foodRow = await db.getFirstAsync<{
      calories: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
    }>('SELECT calories, protein_g, carbs_g, fat_g FROM foods WHERE id = ?', [existing.food_id]);
    if (foodRow) {
      baseCal = foodRow.calories;
      basePro = foodRow.protein_g;
      baseCarb = foodRow.carbs_g;
      baseFat = foodRow.fat_g;
    }
  }

  await db.runAsync(
    `UPDATE meal_items
     SET servings = ?, calories = ?, protein_g = ?, carbs_g = ?, fat_g = ?
     WHERE id = ?`,
    [
      mult,
      Math.round(baseCal * mult),
      roundMacro(basePro * mult),
      roundMacro(baseCarb * mult),
      roundMacro(baseFat * mult),
      itemId,
    ],
  );
}

export async function copyMealsFromDate(
  sourceDate: string,
  targetDate: string,
): Promise<number> {
  if (sourceDate === targetDate) return 0;
  const source = await getDailyNutrition(sourceDate);
  if (source.meals.length === 0) return 0;

  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const meal of source.meals) {
      const newMealId = createClientId('meal');
      await db.runAsync(
        `INSERT INTO meals (
          id, local_date, name, tag, meal_time_hhmm, notes,
          version, sync_status, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, 'local_only', ?, ?, NULL)`,
        [
          newMealId,
          targetDate,
          meal.name,
          meal.tag,
          meal.mealTimeHhmm,
          meal.notes,
          now,
          now,
        ],
      );
      for (const it of meal.items) {
        await db.runAsync(
          `INSERT INTO meal_items (
            id, meal_id, food_id, name, serving_label, servings,
            calories, protein_g, carbs_g, fat_g, created_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
          [
            createClientId('mi'),
            newMealId,
            it.foodId,
            it.name,
            it.servingLabel,
            it.servings,
            it.calories,
            it.proteinG,
            it.carbsG,
            it.fatG,
            now,
          ],
        );
      }
    }
  });

  return source.meals.length;
}

export async function softDeleteMeal(mealId: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE meal_items SET deleted_at = ? WHERE meal_id = ?',
      [now, mealId],
    );
    await db.runAsync(
      "UPDATE meals SET deleted_at = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
      [now, now, mealId],
    );
  });
}

export async function addMealItem(input: {
  mealId: string;
  food: FoodItem;
  servings: number;
}): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const mult = Math.max(0.1, input.servings);
  await db.runAsync(
    `INSERT INTO meal_items (
      id, meal_id, food_id, name, serving_label, servings,
      calories, protein_g, carbs_g, fat_g, created_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      createClientId('mi'),
      input.mealId,
      input.food.id,
      input.food.name,
      input.food.servingLabel,
      mult,
      Math.round(input.food.calories * mult),
      roundMacro(input.food.proteinG * mult),
      roundMacro(input.food.carbsG * mult),
      roundMacro(input.food.fatG * mult),
      now,
    ],
  );
}

export async function removeMealItem(itemId: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE meal_items SET deleted_at = ? WHERE id = ?',
    [now, itemId],
  );
}

const SHORT_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export async function getNutritionTrend(days = 7): Promise<NutritionTrendPoint[]> {
  await ensureSeedFoods();
  const db = await getDatabase();
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - (days - 1));
  const cutoff = getLocalDateString(start);

  const rows = await db.getAllAsync<{
    local_date: string;
    cal: number;
    p: number;
    c: number;
    f: number;
  }>(
    `SELECT
       m.local_date,
       SUM(mi.calories) AS cal,
       SUM(mi.protein_g) AS p,
       SUM(mi.carbs_g) AS c,
       SUM(mi.fat_g) AS f
     FROM meals m
     INNER JOIN meal_items mi ON mi.meal_id = m.id AND mi.deleted_at IS NULL
     WHERE m.deleted_at IS NULL AND m.local_date >= ?
     GROUP BY m.local_date`,
    [cutoff],
  );

  const lookup = new Map(rows.map((r) => [r.local_date, r]));
  const points: NutritionTrendPoint[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = getLocalDateString(d);
    const hit = lookup.get(key);
    points.push({
      localDate: key,
      label: days <= 7 ? SHORT_DAY[d.getDay()].slice(0, 1) : String(d.getDate()),
      calories: Math.round(hit?.cal ?? 0),
      proteinG: roundMacro(hit?.p ?? 0),
      carbsG: roundMacro(hit?.c ?? 0),
      fatG: roundMacro(hit?.f ?? 0),
    });
  }
  return points;
}
