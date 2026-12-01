import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { hashPassword } from "@/lib/auth/password";
import { mockCategories, mockRecipes } from "@/lib/mock-data";

const globalForDb = globalThis as unknown as {
  __resepkuDb?: DatabaseSync;
  __resepkuDbPath?: string;
};

function resolveDbPath(): string {
  const configured = process.env.RESEPKU_DB_PATH?.trim();
  if (configured) {
    return configured === ":memory:"
      ? ":memory:"
      : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), "data", "resepku.db");
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      avatar_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      default_unit TEXT NOT NULL DEFAULT 'gram',
      category TEXT NOT NULL DEFAULT 'Bahan pokok',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      category_name TEXT NOT NULL DEFAULT 'Makanan Utama',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      servings INTEGER NOT NULL DEFAULT 1 CHECK (servings > 0),
      cooking_time INTEGER NOT NULL DEFAULT 15 CHECK (cooking_time > 0),
      is_public INTEGER NOT NULL DEFAULT 0,
      moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipe_ingredients (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      ingredient_id TEXT REFERENCES ingredients(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      quantity REAL NOT NULL CHECK (quantity > 0),
      unit TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Lainnya',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS recipe_steps (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      step_number INTEGER NOT NULL CHECK (step_number > 0),
      instruction TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, recipe_id)
    );

    CREATE TABLE IF NOT EXISTS meal_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      plan_date TEXT NOT NULL,
      meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner')),
      servings INTEGER NOT NULL DEFAULT 1 CHECK (servings > 0),
      created_at TEXT NOT NULL,
      UNIQUE (user_id, plan_date, meal_type)
    );

    CREATE TABLE IF NOT EXISTS shopping_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      week_start TEXT NOT NULL,
      name TEXT NOT NULL,
      quantity REAL NOT NULL CHECK (quantity > 0),
      unit TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Lainnya',
      is_purchased INTEGER NOT NULL DEFAULT 0,
      is_manual INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_recipes_author ON recipes(author_id);
    CREATE INDEX IF NOT EXISTS idx_recipes_public ON recipes(is_public, moderation_status);
    CREATE INDEX IF NOT EXISTS idx_meal_plans_user_date ON meal_plans(user_id, plan_date);
    CREATE INDEX IF NOT EXISTS idx_shopping_items_user_week ON shopping_items(user_id, week_start);
  `);
}

function seedInitialData(db: DatabaseSync): void {
  const existingUsers = db
    .prepare("SELECT COUNT(*) AS count FROM profiles")
    .get() as { count: number };

  if (existingUsers.count > 0) {
    return;
  }

  const now = new Date().toISOString();

  const insertProfile = db.prepare(`
    INSERT INTO profiles (id, name, email, password_hash, role, avatar_url, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const demoPasswordHash = hashPassword("password123");
  const adminPasswordHash = hashPassword("admin123");

  insertProfile.run("user-001", "Ayu", "demo@resepku.app", demoPasswordHash, "user", null, now, now);
  insertProfile.run("admin-001", "Admin Resepku", "admin@resepku.app", adminPasswordHash, "admin", null, now, now);

  const insertCategory = db.prepare(`
    INSERT OR IGNORE INTO categories (id, name, slug, created_at)
    VALUES (?, ?, ?, ?)
  `);
  for (const cat of mockCategories) {
    insertCategory.run(cat.id, cat.name, cat.slug, now);
  }

  const categoryIdByName = new Map(mockCategories.map((c) => [c.name, c.id]));

  const insertMasterIngredient = db.prepare(`
    INSERT OR IGNORE INTO ingredients (id, name, default_unit, category, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const seenIngredients = new Set<string>();
  let ingCounter = 1;
  for (const recipe of mockRecipes) {
    for (const ing of recipe.ingredients) {
      const normalized = ing.name.trim().toLowerCase();
      if (!seenIngredients.has(normalized)) {
        seenIngredients.add(normalized);
        insertMasterIngredient.run(
          `master-ing-${ingCounter++}`,
          ing.name,
          ing.unit,
          ing.category || "Lainnya",
          now,
        );
      }
    }
  }

  const insertRecipe = db.prepare(`
    INSERT INTO recipes (
      id, author_id, category_id, category_name, title, description,
      image_url, servings, cooking_time, is_public, moderation_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)
  `);

  const insertRecipeIngredient = db.prepare(`
    INSERT INTO recipe_ingredients (id, recipe_id, ingredient_id, name, quantity, unit, category, sort_order)
    VALUES (?, ?, NULL, ?, ?, ?, ?, ?)
  `);

  const insertRecipeStep = db.prepare(`
    INSERT INTO recipe_steps (id, recipe_id, step_number, instruction)
    VALUES (?, ?, ?, ?)
  `);

  const insertFavorite = db.prepare(`
    INSERT OR IGNORE INTO favorites (user_id, recipe_id, created_at)
    VALUES (?, ?, ?)
  `);

  for (const recipe of mockRecipes) {
    insertRecipe.run(
      recipe.id,
      recipe.authorId,
      categoryIdByName.get(recipe.category) ?? null,
      recipe.category,
      recipe.title,
      recipe.description,
      recipe.imageUrl,
      recipe.servings,
      recipe.cookingTime,
      recipe.isPublic ? 1 : 0,
      recipe.createdAt,
      recipe.createdAt,
    );

    recipe.ingredients.forEach((ing, idx) => {
      insertRecipeIngredient.run(
        ing.id,
        recipe.id,
        ing.name,
        ing.quantity,
        ing.unit,
        ing.category || "Lainnya",
        idx,
      );
    });

    recipe.steps.forEach((step, idx) => {
      insertRecipeStep.run(step.id, recipe.id, idx + 1, step.instruction);
    });

    if (recipe.isFavorite) {
      insertFavorite.run("user-001", recipe.id, now);
    }
  }
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDbPath();

  if (globalForDb.__resepkuDb && globalForDb.__resepkuDbPath === targetPath) {
    return globalForDb.__resepkuDb;
  }

  if (targetPath !== ":memory:") {
    mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  initializeSchema(db);
  seedInitialData(db);

  globalForDb.__resepkuDb = db;
  globalForDb.__resepkuDbPath = targetPath;

  return db;
}

export function resetDbConnectionForTests(): void {
  if (globalForDb.__resepkuDb) {
    globalForDb.__resepkuDb.close();
    globalForDb.__resepkuDb = undefined;
    globalForDb.__resepkuDbPath = undefined;
  }
}
