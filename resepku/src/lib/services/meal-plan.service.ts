import { randomUUID } from "node:crypto";

import { getDb } from "@/lib/db/sqlite";
import { Errors } from "@/lib/errors/api-error";
import {
  addDaysToDateString,
  getWeekStartDateString,
} from "@/lib/services/date.utils";
import { getRecipeById } from "@/lib/services/recipe.service";
import type { MealPlanItem, MealType, User } from "@/types";

interface MealPlanRow {
  id: string;
  plan_date: string;
  meal_type: MealType;
  recipe_id: string;
  recipe_title: string;
  recipe_image_url: string;
  servings: number;
}

function mapMealPlanRow(row: MealPlanRow): MealPlanItem {
  return {
    id: row.id,
    date: row.plan_date,
    mealType: row.meal_type,
    recipeId: row.recipe_id,
    recipeTitle: row.recipe_title,
    recipeImageUrl: row.recipe_image_url,
    servings: row.servings,
  };
}

export function listMealPlans(
  userId: string,
  weekStartInput?: string,
): MealPlanItem[] {
  const weekStart = weekStartInput || getWeekStartDateString();
  const weekEnd = addDaysToDateString(weekStart, 6);

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT mp.id, mp.plan_date, mp.meal_type, mp.recipe_id,
              r.title AS recipe_title, r.image_url AS recipe_image_url,
              mp.servings
       FROM meal_plans mp
       JOIN recipes r ON r.id = mp.recipe_id
       WHERE mp.user_id = ?
         AND mp.plan_date >= ?
         AND mp.plan_date <= ?
       ORDER BY mp.plan_date ASC,
         CASE mp.meal_type
           WHEN 'breakfast' THEN 1
           WHEN 'lunch' THEN 2
           WHEN 'dinner' THEN 3
         END ASC`,
    )
    .all(userId, weekStart, weekEnd) as unknown as MealPlanRow[];

  return rows.map(mapMealPlanRow);
}

export function listMealPlansByDate(
  userId: string,
  dateStr: string,
): MealPlanItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT mp.id, mp.plan_date, mp.meal_type, mp.recipe_id,
              r.title AS recipe_title, r.image_url AS recipe_image_url,
              mp.servings
       FROM meal_plans mp
       JOIN recipes r ON r.id = mp.recipe_id
       WHERE mp.user_id = ? AND mp.plan_date = ?
       ORDER BY CASE mp.meal_type
         WHEN 'breakfast' THEN 1
         WHEN 'lunch' THEN 2
         WHEN 'dinner' THEN 3
       END ASC`,
    )
    .all(userId, dateStr) as unknown as MealPlanRow[];

  return rows.map(mapMealPlanRow);
}

export function getMealPlanById(userId: string, id: string): MealPlanItem {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT mp.id, mp.plan_date, mp.meal_type, mp.recipe_id,
              r.title AS recipe_title, r.image_url AS recipe_image_url,
              mp.servings
       FROM meal_plans mp
       JOIN recipes r ON r.id = mp.recipe_id
       WHERE mp.id = ? AND mp.user_id = ?`,
    )
    .get(id, userId) as MealPlanRow | undefined;

  if (!row) {
    throw Errors.notFound("Rencana makan tidak ditemukan.");
  }

  return mapMealPlanRow(row);
}

export function upsertMealPlan(
  user: User,
  input: {
    date: string;
    mealType: MealType;
    recipeId: string;
    servings: number;
  },
): MealPlanItem {
  // Validasi akses resep
  getRecipeById(input.recipeId, user);

  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id FROM meal_plans
       WHERE user_id = ? AND plan_date = ? AND meal_type = ?`,
    )
    .get(user.id, input.date, input.mealType) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE meal_plans
       SET recipe_id = ?, servings = ?
       WHERE id = ? AND user_id = ?`,
    ).run(input.recipeId, input.servings, existing.id, user.id);

    return getMealPlanById(user.id, existing.id);
  }

  const id = `mp-${randomUUID()}`;
  db.prepare(
    `INSERT INTO meal_plans (id, user_id, recipe_id, plan_date, meal_type, servings, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    user.id,
    input.recipeId,
    input.date,
    input.mealType,
    input.servings,
    new Date().toISOString(),
  );

  return getMealPlanById(user.id, id);
}

export function updateMealPlan(
  user: User,
  id: string,
  input: {
    date?: string;
    mealType?: MealType;
    recipeId?: string;
    servings?: number;
  },
): MealPlanItem {
  const existing = getMealPlanById(user.id, id);

  if (input.recipeId) {
    getRecipeById(input.recipeId, user);
  }

  const nextDate = input.date ?? existing.date;
  const nextMealType = input.mealType ?? existing.mealType;
  const nextRecipeId = input.recipeId ?? existing.recipeId;
  const nextServings = input.servings ?? existing.servings;

  const db = getDb();
  const conflict = db
    .prepare(
      `SELECT id FROM meal_plans
       WHERE user_id = ? AND plan_date = ? AND meal_type = ? AND id != ?`,
    )
    .get(user.id, nextDate, nextMealType, id) as { id: string } | undefined;

  if (conflict) {
    throw Errors.conflict("Slot waktu makan pada tanggal tersebut sudah terisi.");
  }

  db.prepare(
    `UPDATE meal_plans
     SET plan_date = ?, meal_type = ?, recipe_id = ?, servings = ?
     WHERE id = ? AND user_id = ?`,
  ).run(nextDate, nextMealType, nextRecipeId, nextServings, id, user.id);

  return getMealPlanById(user.id, id);
}

export function deleteMealPlan(userId: string, id: string): void {
  const db = getDb();
  const result = db
    .prepare("DELETE FROM meal_plans WHERE id = ? AND user_id = ?")
    .run(id, userId);

  if (result.changes === 0) {
    throw Errors.notFound("Rencana makan tidak ditemukan.");
  }
}
