import { randomUUID } from "node:crypto";

import { getDb } from "@/lib/db/sqlite";
import { Errors } from "@/lib/errors/api-error";
import type {
  Ingredient,
  ModerationStatus,
  Recipe,
  RecipeFilters,
  RecipeStep,
  User,
} from "@/types";

interface RecipeRow {
  id: string;
  author_id: string;
  author_name: string;
  category_name: string;
  title: string;
  description: string;
  image_url: string;
  servings: number;
  cooking_time: number;
  is_public: number;
  moderation_status: ModerationStatus;
  created_at: string;
}

interface RecipeIngredientRow {
  id: string;
  recipe_id: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
}

interface RecipeStepRow {
  id: string;
  recipe_id: string;
  instruction: string;
}

export interface RecipeInput {
  title: string;
  description: string;
  imageUrl: string;
  category: string;
  servings: number;
  cookingTime: number;
  isPublic: boolean;
  ingredients: Array<{
    name: string;
    quantity: number;
    unit: string;
    category?: string;
  }>;
  steps: Array<{
    instruction: string;
  }>;
}

function hydrateRecipes(
  rows: RecipeRow[],
  viewerId?: string,
): Recipe[] {
  if (rows.length === 0) return [];

  const db = getDb();
  const recipeIds = rows.map((r) => r.id);
  const placeholders = recipeIds.map(() => "?").join(", ");

  const ingredientRows = db
    .prepare(
      `SELECT id, recipe_id, name, quantity, unit, category
       FROM recipe_ingredients
       WHERE recipe_id IN (${placeholders})
       ORDER BY sort_order ASC`,
    )
    .all(...recipeIds) as unknown as RecipeIngredientRow[];

  const stepRows = db
    .prepare(
      `SELECT id, recipe_id, instruction
       FROM recipe_steps
       WHERE recipe_id IN (${placeholders})
       ORDER BY step_number ASC`,
    )
    .all(...recipeIds) as unknown as RecipeStepRow[];

  const favoriteSet = new Set<string>();
  if (viewerId) {
    const favRows = db
      .prepare(
        `SELECT recipe_id FROM favorites
         WHERE user_id = ? AND recipe_id IN (${placeholders})`,
      )
      .all(viewerId, ...recipeIds) as unknown as Array<{ recipe_id: string }>;

    for (const fav of favRows) {
      favoriteSet.add(fav.recipe_id);
    }
  }

  const ingredientsByRecipe = new Map<string, Ingredient[]>();
  for (const ing of ingredientRows) {
    const list = ingredientsByRecipe.get(ing.recipe_id) || [];
    list.push({
      id: ing.id,
      name: ing.name,
      quantity: ing.quantity,
      unit: ing.unit,
      category: ing.category,
    });
    ingredientsByRecipe.set(ing.recipe_id, list);
  }

  const stepsByRecipe = new Map<string, RecipeStep[]>();
  for (const step of stepRows) {
    const list = stepsByRecipe.get(step.recipe_id) || [];
    list.push({
      id: step.id,
      instruction: step.instruction,
    });
    stepsByRecipe.set(step.recipe_id, list);
  }

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    imageUrl: row.image_url,
    category: row.category_name,
    servings: row.servings,
    cookingTime: row.cooking_time,
    isPublic: row.is_public === 1,
    moderationStatus: row.moderation_status,
    authorId: row.author_id,
    authorName: row.author_name,
    ingredients: ingredientsByRecipe.get(row.id) || [],
    steps: stepsByRecipe.get(row.id) || [],
    isFavorite: viewerId ? favoriteSet.has(row.id) : false,
    createdAt: row.created_at,
  }));
}

export function listRecipes(
  filters: RecipeFilters = {},
  viewer?: User | null,
): Recipe[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters.mine && viewer) {
    conditions.push("r.author_id = ?");
    params.push(viewer.id);
  } else if (filters.public === true) {
    conditions.push("r.is_public = 1 AND r.moderation_status = 'approved'");
  } else if (viewer?.role === "admin") {
    // Admin bisa melihat semua resep
  } else if (viewer) {
    conditions.push(
      "((r.is_public = 1 AND r.moderation_status = 'approved') OR r.author_id = ?)",
    );
    params.push(viewer.id);
  } else {
    conditions.push("r.is_public = 1 AND r.moderation_status = 'approved'");
  }

  if (filters.category && filters.category !== "Semua") {
    conditions.push("LOWER(r.category_name) = LOWER(?)");
    params.push(filters.category.trim());
  }

  if (filters.maxTime !== undefined && Number.isFinite(filters.maxTime)) {
    conditions.push("r.cooking_time <= ?");
    params.push(filters.maxTime);
  }

  if (filters.search?.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    conditions.push(`(
      LOWER(r.title) LIKE ?
      OR LOWER(r.description) LIKE ?
      OR EXISTS (
        SELECT 1 FROM recipe_ingredients ri
        WHERE ri.recipe_id = r.id AND LOWER(ri.name) LIKE ?
      )
    )`);
    params.push(q, q, q);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = db
    .prepare(
      `SELECT r.id, r.author_id, p.name AS author_name, r.category_name,
              r.title, r.description, r.image_url, r.servings, r.cooking_time,
              r.is_public, r.moderation_status, r.created_at
       FROM recipes r
       JOIN profiles p ON p.id = r.author_id
       ${whereClause}
       ORDER BY r.created_at DESC`,
    )
    .all(...params) as unknown as RecipeRow[];

  let recipes = hydrateRecipes(rows, viewer?.id);

  // Filter "masak apa dari bahan yang ada" & urutkan berdasarkan kecocokan bahan terbanyak
  const wantedIngredients = (filters.ingredients || [])
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  if (wantedIngredients.length > 0) {
    const scored = recipes
      .map((recipe) => {
        const recipeIngNames = recipe.ingredients.map((i) =>
          i.name.toLowerCase(),
        );
        const matchCount = wantedIngredients.filter((wanted) =>
          recipeIngNames.some((name) => name.includes(wanted)),
        ).length;
        return { recipe, matchCount };
      })
      .filter((entry) => entry.matchCount > 0)
      .sort((a, b) => b.matchCount - a.matchCount);

    recipes = scored.map((entry) => entry.recipe);
  }

  return recipes;
}

export function getRecipeById(
  id: string,
  viewer?: User | null,
): Recipe {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT r.id, r.author_id, p.name AS author_name, r.category_name,
              r.title, r.description, r.image_url, r.servings, r.cooking_time,
              r.is_public, r.moderation_status, r.created_at
       FROM recipes r
       JOIN profiles p ON p.id = r.author_id
       WHERE r.id = ?`,
    )
    .get(id) as RecipeRow | undefined;

  if (!row) {
    throw Errors.notFound("Resep tidak ditemukan.");
  }

  const canView =
    (row.is_public === 1 && row.moderation_status === "approved") ||
    row.author_id === viewer?.id ||
    viewer?.role === "admin";

  if (!canView) {
    throw Errors.forbidden("Anda tidak memiliki akses ke resep privat ini.");
  }

  return hydrateRecipes([row], viewer?.id)[0];
}

function resolveCategoryId(categoryName: string): string | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id FROM categories WHERE LOWER(name) = LOWER(?)")
    .get(categoryName.trim()) as { id: string } | undefined;
  return row?.id ?? null;
}

function insertIngredientsAndSteps(
  recipeId: string,
  ingredients: RecipeInput["ingredients"],
  steps: RecipeInput["steps"],
): void {
  const db = getDb();
  const insertIng = db.prepare(`
    INSERT INTO recipe_ingredients (id, recipe_id, ingredient_id, name, quantity, unit, category, sort_order)
    VALUES (?, ?, NULL, ?, ?, ?, ?, ?)
  `);

  ingredients.forEach((ing, idx) => {
    insertIng.run(
      randomUUID(),
      recipeId,
      ing.name.trim(),
      ing.quantity,
      ing.unit.trim(),
      ing.category?.trim() || "Lainnya",
      idx,
    );
  });

  const insertStep = db.prepare(`
    INSERT INTO recipe_steps (id, recipe_id, step_number, instruction)
    VALUES (?, ?, ?, ?)
  `);

  steps.forEach((step, idx) => {
    insertStep.run(randomUUID(), recipeId, idx + 1, step.instruction.trim());
  });
}

export function createRecipe(input: RecipeInput, author: User): Recipe {
  const db = getDb();
  const id = `recipe-${randomUUID()}`;
  const now = new Date().toISOString();
  const categoryId = resolveCategoryId(input.category);

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO recipes (
        id, author_id, category_id, category_name, title, description,
        image_url, servings, cooking_time, is_public, moderation_status,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)`,
    ).run(
      id,
      author.id,
      categoryId,
      input.category.trim(),
      input.title.trim(),
      input.description.trim(),
      input.imageUrl.trim(),
      input.servings,
      input.cookingTime,
      input.isPublic ? 1 : 0,
      now,
      now,
    );

    insertIngredientsAndSteps(id, input.ingredients, input.steps);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getRecipeById(id, author);
}

export function updateRecipe(
  id: string,
  input: Partial<RecipeInput>,
  actor: User,
): Recipe {
  const existing = getRecipeById(id, actor);
  if (existing.authorId !== actor.id && actor.role !== "admin") {
    throw Errors.forbidden("Hanya pembuat resep atau admin yang dapat mengubah resep ini.");
  }

  const db = getDb();
  const now = new Date().toISOString();

  const nextCategory = input.category?.trim() ?? existing.category;
  const nextCategoryId = resolveCategoryId(nextCategory);

  db.exec("BEGIN");
  try {
    db.prepare(
      `UPDATE recipes
       SET category_id = ?,
           category_name = ?,
           title = ?,
           description = ?,
           image_url = ?,
           servings = ?,
           cooking_time = ?,
           is_public = ?,
           updated_at = ?
       WHERE id = ?`,
    ).run(
      nextCategoryId,
      nextCategory,
      input.title?.trim() ?? existing.title,
      input.description?.trim() ?? existing.description,
      input.imageUrl?.trim() ?? existing.imageUrl,
      input.servings ?? existing.servings,
      input.cookingTime ?? existing.cookingTime,
      input.isPublic !== undefined ? (input.isPublic ? 1 : 0) : existing.isPublic ? 1 : 0,
      now,
      id,
    );

    if (input.ingredients) {
      db.prepare("DELETE FROM recipe_ingredients WHERE recipe_id = ?").run(id);
      insertIngredientsAndSteps(
        id,
        input.ingredients,
        input.steps ?? existing.steps,
      );
    } else if (input.steps) {
      db.prepare("DELETE FROM recipe_steps WHERE recipe_id = ?").run(id);
      const insertStep = db.prepare(`
        INSERT INTO recipe_steps (id, recipe_id, step_number, instruction)
        VALUES (?, ?, ?, ?)
      `);
      input.steps.forEach((step, idx) => {
        insertStep.run(randomUUID(), id, idx + 1, step.instruction.trim());
      });
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getRecipeById(id, actor);
}

export function deleteRecipe(id: string, actor: User): void {
  const existing = getRecipeById(id, actor);
  if (existing.authorId !== actor.id && actor.role !== "admin") {
    throw Errors.forbidden("Hanya pembuat resep atau admin yang dapat menghapus resep ini.");
  }

  const db = getDb();
  db.prepare("DELETE FROM recipes WHERE id = ?").run(id);
}

export function listFavorites(userId: string): Recipe[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT r.id, r.author_id, p.name AS author_name, r.category_name,
              r.title, r.description, r.image_url, r.servings, r.cooking_time,
              r.is_public, r.moderation_status, r.created_at
       FROM favorites f
       JOIN recipes r ON r.id = f.recipe_id
       JOIN profiles p ON p.id = r.author_id
       WHERE f.user_id = ?
         AND ((r.is_public = 1 AND r.moderation_status = 'approved') OR r.author_id = ?)
       ORDER BY f.created_at DESC`,
    )
    .all(userId, userId) as unknown as RecipeRow[];

  return hydrateRecipes(rows, userId);
}

export function addFavorite(user: User, recipeId: string): void {
  getRecipeById(recipeId, user); // Pastikan resep ada dan boleh diakses

  const db = getDb();
  db.prepare(
    `INSERT OR IGNORE INTO favorites (user_id, recipe_id, created_at)
     VALUES (?, ?, ?)`,
  ).run(user.id, recipeId, new Date().toISOString());
}

export function removeFavorite(userId: string, recipeId: string): void {
  const db = getDb();
  db.prepare(
    "DELETE FROM favorites WHERE user_id = ? AND recipe_id = ?",
  ).run(userId, recipeId);
}
