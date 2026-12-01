import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { listFavorites } from "@/lib/services/recipe.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const favorites = listFavorites(user.id);
    return apiSuccess(favorites);
  } catch (error) {
    return handleApiError(error);
  }
}
