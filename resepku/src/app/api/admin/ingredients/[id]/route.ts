import { NextRequest } from "next/server";

import { requireAdmin } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import {
  deleteMasterIngredient,
  updateMasterIngredient,
} from "@/lib/services/admin.service";
import { updateMasterIngredientSchema } from "@/lib/validators/admin";

interface RouteContext {
  params: { id: string };
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const input = updateMasterIngredientSchema.parse(body);
    const updated = updateMasterIngredient(params.id, input);
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin(request);
    deleteMasterIngredient(params.id);
    return apiSuccess({ deleted: true, id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
