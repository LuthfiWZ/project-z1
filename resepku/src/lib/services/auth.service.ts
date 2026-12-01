import { randomUUID } from "node:crypto";

import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { getDb } from "@/lib/db/sqlite";
import { Errors } from "@/lib/errors/api-error";
import type { AuthResponse, User, UserRole } from "@/types";

interface ProfileRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  avatar_url: string | null;
  is_active: number;
}

function mapProfile(row: ProfileRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    ...(row.avatar_url ? { avatarUrl: row.avatar_url } : {}),
  };
}

export function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): AuthResponse & { token: string } {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = db
    .prepare("SELECT id FROM profiles WHERE LOWER(email) = ?")
    .get(normalizedEmail) as { id: string } | undefined;

  if (existing) {
    throw Errors.conflict("Email sudah terdaftar.");
  }

  const id = `user-${randomUUID()}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(input.password);

  db.prepare(
    `INSERT INTO profiles (
      id, name, email, password_hash, role, avatar_url, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'user', NULL, 1, ?, ?)`,
  ).run(id, input.name.trim(), normalizedEmail, passwordHash, now, now);

  const user: User = {
    id,
    name: input.name.trim(),
    email: normalizedEmail,
    role: "user",
  };

  const token = createSessionToken(user.id, user.role);
  return { user, token };
}

export function loginUser(input: {
  email: string;
  password: string;
}): AuthResponse & { token: string } {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const row = db
    .prepare(
      `SELECT id, name, email, password_hash, role, avatar_url, is_active
       FROM profiles
       WHERE LOWER(email) = ?`,
    )
    .get(normalizedEmail) as ProfileRow | undefined;

  if (!row || !verifyPassword(input.password, row.password_hash)) {
    throw Errors.unauthorized("Email atau password salah.");
  }

  if (row.is_active !== 1) {
    throw Errors.forbidden("Akun Anda sedang dinonaktifkan.");
  }

  const user = mapProfile(row);
  const token = createSessionToken(user.id, user.role);
  return { user, token };
}

export function updateProfile(
  userId: string,
  input: { name?: string; avatarUrl?: string; password?: string },
): User {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, name, email, password_hash, role, avatar_url, is_active
       FROM profiles WHERE id = ?`,
    )
    .get(userId) as ProfileRow | undefined;

  if (!row) {
    throw Errors.notFound("Profil pengguna tidak ditemukan.");
  }

  const nextName = input.name?.trim() ?? row.name;
  const nextAvatar =
    input.avatarUrl !== undefined
      ? input.avatarUrl.trim() || null
      : row.avatar_url;
  const nextPasswordHash = input.password
    ? hashPassword(input.password)
    : row.password_hash;

  db.prepare(
    `UPDATE profiles
     SET name = ?, avatar_url = ?, password_hash = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    nextName,
    nextAvatar,
    nextPasswordHash,
    new Date().toISOString(),
    userId,
  );

  return {
    id: row.id,
    name: nextName,
    email: row.email,
    role: row.role,
    ...(nextAvatar ? { avatarUrl: nextAvatar } : {}),
  };
}
