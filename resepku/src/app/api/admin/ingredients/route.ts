import { NextRequest } from "next/server";

import { requireAdmin } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import {
  createMasterIngredient,
  listMasterIngredients,
} from "@/lib/services/admin.service";
import { createMasterIngredientSchema } from "@/lib/validators/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const ingredients = listMasterIngredients();
    return apiSuccess(ingredients);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const input = createMasterIngredientSchema.parse(body);
    const ingredient = createMasterIngredient(input);
    return apiSuccess(ingredient, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
