import { randomUUID } from "node:crypto";

import { getDb } from "@/lib/db/sqlite";
import { Errors } from "@/lib/errors/api-error";
import { listRecipes } from "@/lib/services/recipe.service";
import type {
  AdminUser,
  Category,
  MasterIngredient,
  ModerationStatus,
  Recipe,
  User,
  UserRole,
} from "@/types";

function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// --- Categories ---

export function listCategories(): Category[] {
  const db = getDb();
  return db
    .prepare("SELECT id, name, slug FROM categories ORDER BY name ASC")
    .all() as unknown as Category[];
}

export function createCategory(input: {
  name: string;
  slug?: string;
}): Category {
  const db = getDb();
  const name = input.name.trim();
  const slug = input.slug?.trim() || toSlug(name);

  if (!slug) {
    throw Errors.validation("Slug kategori tidak valid.");
  }

  const duplicate = db
    .prepare("SELECT id FROM categories WHERE LOWER(name) = LOWER(?) OR slug = ?")
    .get(name, slug) as { id: string } | undefined;

  if (duplicate) {
    throw Errors.conflict("Kategori atau slug sudah digunakan.");
  }

  const id = `cat-${randomUUID()}`;
  db.prepare(
    "INSERT INTO categories (id, name, slug, created_at) VALUES (?, ?, ?, ?)",
  ).run(id, name, slug, new Date().toISOString());

  return { id, name, slug };
}

export function updateCategory(
  id: string,
  input: { name?: string; slug?: string },
): Category {
  const db = getDb();
  const existing = db
    .prepare("SELECT id, name, slug FROM categories WHERE id = ?")
    .get(id) as Category | undefined;

  if (!existing) {
    throw Errors.notFound("Kategori tidak ditemukan.");
  }

  const nextName = input.name?.trim() ?? existing.name;
  const nextSlug = input.slug?.trim() ?? (input.name ? toSlug(nextName) : existing.slug);

  const duplicate = db
    .prepare(
      "SELECT id FROM categories WHERE (LOWER(name) = LOWER(?) OR slug = ?) AND id != ?",
    )
    .get(nextName, nextSlug, id) as { id: string } | undefined;

  if (duplicate) {
    throw Errors.conflict("Nama atau slug kategori sudah digunakan.");
  }

  db.prepare("UPDATE categories SET name = ?, slug = ? WHERE id = ?").run(
    nextName,
    nextSlug,
    id,
  );

  return { id, name: nextName, slug: nextSlug };
}

export function deleteCategory(id: string): void {
  const db = getDb();
  const result = db.prepare("DELETE FROM categories WHERE id = ?").run(id);
  if (result.changes === 0) {
    throw Errors.notFound("Kategori tidak ditemukan.");
  }
}

// --- Master Ingredients ---

interface MasterIngredientRow {
  id: string;
  name: string;
  default_unit: string;
  category: string;
}

export function listMasterIngredients(): MasterIngredient[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, name, default_unit, category FROM ingredients ORDER BY name ASC",
    )
    .all() as unknown as MasterIngredientRow[];

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    defaultUnit: row.default_unit,
    category: row.category,
  }));
}

export function createMasterIngredient(input: {
  name: string;
  defaultUnit: string;
  category: string;
}): MasterIngredient {
  const db = getDb();
  const name = input.name.trim();

  const duplicate = db
    .prepare("SELECT id FROM ingredients WHERE LOWER(name) = LOWER(?)")
    .get(name) as { id: string } | undefined;

  if (duplicate) {
    throw Errors.conflict("Bahan dengan nama tersebut sudah ada.");
  }

  const id = `ing-${randomUUID()}`;
  db.prepare(
    `INSERT INTO ingredients (id, name, default_unit, category, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(
    id,
    name,
    input.defaultUnit.trim(),
    input.category.trim(),
    new Date().toISOString(),
  );

  return {
    id,
    name,
    defaultUnit: input.defaultUnit.trim(),
    category: input.category.trim(),
  };
}

export function updateMasterIngredient(
  id: string,
  input: { name?: string; defaultUnit?: string; category?: string },
): MasterIngredient {
  const db = getDb();
  const existing = db
    .prepare(
      "SELECT id, name, default_unit, category FROM ingredients WHERE id = ?",
    )
    .get(id) as MasterIngredientRow | undefined;

  if (!existing) {
    throw Errors.notFound("Bahan tidak ditemukan.");
  }

  const nextName = input.name?.trim() ?? existing.name;
  const nextUnit = input.defaultUnit?.trim() ?? existing.default_unit;
  const nextCategory = input.category?.trim() ?? existing.category;

  const duplicate = db
    .prepare(
      "SELECT id FROM ingredients WHERE LOWER(name) = LOWER(?) AND id != ?",
    )
    .get(nextName, id) as { id: string } | undefined;

  if (duplicate) {
    throw Errors.conflict("Nama bahan sudah digunakan.");
  }

  db.prepare(
    `UPDATE ingredients SET name = ?, default_unit = ?, category = ? WHERE id = ?`,
  ).run(nextName, nextUnit, nextCategory, id);

  return {
    id,
    name: nextName,
    defaultUnit: nextUnit,
    category: nextCategory,
  };
}

export function deleteMasterIngredient(id: string): void {
  const db = getDb();
  const result = db.prepare("DELETE FROM ingredients WHERE id = ?").run(id);
  if (result.changes === 0) {
    throw Errors.notFound("Bahan tidak ditemukan.");
  }
}

// --- Moderation & Users ---

export function listAllRecipesForAdmin(admin: User): Recipe[] {
  return listRecipes({}, admin);
}

export function moderateRecipe(
  recipeId: string,
  input: { moderationStatus?: ModerationStatus; isPublic?: boolean },
  admin: User,
): Recipe {
  const db = getDb();
  const existing = db
    .prepare("SELECT id, moderation_status, is_public FROM recipes WHERE id = ?")
    .get(recipeId) as
    | { id: string; moderation_status: ModerationStatus; is_public: number }
    | undefined;

  if (!existing) {
    throw Errors.notFound("Resep tidak ditemukan.");
  }

  const nextStatus = input.moderationStatus ?? existing.moderation_status;
  const nextPublic =
    input.isPublic !== undefined
      ? input.isPublic
        ? 1
        : 0
      : existing.is_public;

  db.prepare(
    `UPDATE recipes
     SET moderation_status = ?, is_public = ?, updated_at = ?
     WHERE id = ?`,
  ).run(nextStatus, nextPublic, new Date().toISOString(), recipeId);

  const updated = listRecipes({}, admin).find((r) => r.id === recipeId);
  if (!updated) {
    throw Errors.notFound("Resep tidak ditemukan.");
  }
  return updated;
}

export function listAdminUsers(): AdminUser[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, email, role, avatar_url, is_active, created_at
       FROM profiles
       ORDER BY created_at DESC`,
    )
    .all() as unknown as Array<{
    id: string;
    name: string;
    email: string;
    role: UserRole;
    avatar_url: string | null;
    is_active: number;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    ...(row.avatar_url ? { avatarUrl: row.avatar_url } : {}),
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  }));
}

export function updateAdminUser(
  targetUserId: string,
  input: { role?: UserRole; isActive?: boolean },
  actor: User,
): AdminUser {
  if (targetUserId === actor.id && input.isActive === false) {
    throw Errors.badRequest("Admin tidak dapat menonaktifkan akun sendiri.");
  }

  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id, name, email, role, avatar_url, is_active, created_at
       FROM profiles WHERE id = ?`,
    )
    .get(targetUserId) as
    | {
        id: string;
        name: string;
        email: string;
        role: UserRole;
        avatar_url: string | null;
        is_active: number;
        created_at: string;
      }
    | undefined;

  if (!existing) {
    throw Errors.notFound("Pengguna tidak ditemukan.");
  }

  const nextRole = input.role ?? existing.role;
  const nextActive =
    input.isActive !== undefined
      ? input.isActive
        ? 1
        : 0
      : existing.is_active;

  db.prepare(
    `UPDATE profiles
     SET role = ?, is_active = ?, updated_at = ?
     WHERE id = ?`,
  ).run(nextRole, nextActive, new Date().toISOString(), targetUserId);

  return {
    id: existing.id,
    name: existing.name,
    email: existing.email,
    role: nextRole,
    ...(existing.avatar_url ? { avatarUrl: existing.avatar_url } : {}),
    isActive: nextActive === 1,
    createdAt: existing.created_at,
  };
}
