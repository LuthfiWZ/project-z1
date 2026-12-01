import { NextRequest } from "next/server";

import { requireAdmin } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { moderateRecipe } from "@/lib/services/admin.service";
import { deleteRecipe } from "@/lib/services/recipe.service";
import { moderateRecipeSchema } from "@/lib/validators/admin";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const admin = await requireAdmin(request);
    const body = await request.json();
    const input = moderateRecipeSchema.parse(body);
    const updated = moderateRecipe(params.id, input, admin);
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const admin = await requireAdmin(request);
    deleteRecipe(params.id, admin);
    return apiSuccess({ deleted: true, id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
