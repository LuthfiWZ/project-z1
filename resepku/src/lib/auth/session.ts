import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";

import { ROLE_COOKIE, SESSION_COOKIE } from "@/lib/auth";
import { getDb } from "@/lib/db/sqlite";
import { Errors } from "@/lib/errors/api-error";
import type { User, UserRole } from "@/types";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 hari

interface SessionPayload {
  sub: string;
  role: UserRole;
  exp: number;
}

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "resepku-local-dev-secret-key-change-me"
  );
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(userId: string, role: UserRole): string {
  const payload: SessionPayload = {
    sub: userId,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token?: string | null): SessionPayload | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SessionPayload;

    if (!parsed.sub || (parsed.role !== "user" && parsed.role !== "admin")) {
      return null;
    }

    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function setAuthCookies(
  response: NextResponse,
  user: User,
  token: string,
): void {
  const isProd = process.env.NODE_ENV === "production";

  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  response.cookies.set(ROLE_COOKIE, user.role, {
    httpOnly: false,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  response.cookies.set(ROLE_COOKIE, "", {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

function extractToken(request?: NextRequest): string | undefined {
  if (request) {
    const cookieToken = request.cookies.get(SESSION_COOKIE)?.value;
    if (cookieToken) return cookieToken;

    const authHeader = request.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      return authHeader.slice(7).trim();
    }
    return undefined;
  }

  try {
    return cookies().get(SESSION_COOKIE)?.value;
  } catch {
    return undefined;
  }
}

export async function getCurrentUser(
  request?: NextRequest,
): Promise<User | null> {
  const token = extractToken(request);
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, name, email, role, avatar_url, is_active
       FROM profiles
       WHERE id = ?`,
    )
    .get(payload.sub) as
    | {
        id: string;
        name: string;
        email: string;
        role: UserRole;
        avatar_url: string | null;
        is_active: number;
      }
    | undefined;

  if (!row || row.is_active !== 1) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    ...(row.avatar_url ? { avatarUrl: row.avatar_url } : {}),
  };
}

export async function requireUser(request?: NextRequest): Promise<User> {
  const user = await getCurrentUser(request);
  if (!user) {
    throw Errors.unauthorized();
  }
  return user;
}

export async function requireAdmin(request?: NextRequest): Promise<User> {
  const user = await requireUser(request);
  if (user.role !== "admin") {
    throw Errors.forbidden("Akses khusus admin.");
  }
  return user;
}
