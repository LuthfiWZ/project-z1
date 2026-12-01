import { NextRequest } from "next/server";

import { requireAdmin } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { listAllRecipesForAdmin } from "@/lib/services/admin.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    const recipes = listAllRecipesForAdmin(admin);
    return apiSuccess(recipes);
  } catch (error) {
    return handleApiError(error);
  }
}
