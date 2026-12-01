import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { addFavorite, removeFavorite } from "@/lib/services/recipe.service";

interface RouteContext {
  params: { recipeId: string };
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    addFavorite(user, params.recipeId);
    return apiSuccess({ recipeId: params.recipeId, isFavorite: true }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    removeFavorite(user.id, params.recipeId);
    return apiSuccess({ recipeId: params.recipeId, isFavorite: false });
  } catch (error) {
    return handleApiError(error);
  }
}
