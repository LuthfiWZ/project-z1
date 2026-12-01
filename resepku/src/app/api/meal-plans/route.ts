import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { getWeekStartDateString } from "@/lib/services/date.utils";
import { listMealPlans, upsertMealPlan } from "@/lib/services/meal-plan.service";
import {
  createMealPlanSchema,
  dateStringSchema,
} from "@/lib/validators/meal-plan";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const weekStartParam = request.nextUrl.searchParams.get("weekStart");
    const weekStart = weekStartParam
      ? dateStringSchema.parse(weekStartParam)
      : getWeekStartDateString();

    const items = listMealPlans(user.id, weekStart);
    return apiSuccess(items);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const input = createMealPlanSchema.parse(body);
    const item = upsertMealPlan(user, input);
    return apiSuccess(item, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
