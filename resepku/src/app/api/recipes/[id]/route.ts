import { NextRequest } from "next/server";

import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import {
  deleteRecipe,
  getRecipeById,
  updateRecipe,
} from "@/lib/services/recipe.service";
import { updateRecipeSchema } from "@/lib/validators/recipe";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: { id: string };
}

export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const viewer = await getCurrentUser(request);
    const recipe = getRecipeById(params.id, viewer);
    return apiSuccess(recipe);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const input = updateRecipeSchema.parse(body);
    const updated = updateRecipe(params.id, input, user);
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    deleteRecipe(params.id, user);
    return apiSuccess({ deleted: true, id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
