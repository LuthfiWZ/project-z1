import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import {
  deleteMealPlan,
  updateMealPlan,
} from "@/lib/services/meal-plan.service";
import { updateMealPlanSchema } from "@/lib/validators/meal-plan";

interface RouteContext {
  params: { id: string };
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const input = updateMealPlanSchema.parse(body);
    const updated = updateMealPlan(user, params.id, input);
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    deleteMealPlan(user.id, params.id);
    return apiSuccess({ deleted: true, id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
