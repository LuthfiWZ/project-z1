import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { getWeekStartDateString } from "@/lib/services/date.utils";
import { getShoppingList } from "@/lib/services/shopping-list.service";
import { dateStringSchema } from "@/lib/validators/meal-plan";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const weekStartParam = request.nextUrl.searchParams.get("weekStart");
    const weekStart = weekStartParam
      ? dateStringSchema.parse(weekStartParam)
      : getWeekStartDateString();

    const items = getShoppingList(user.id, weekStart);
    return apiSuccess(items);
  } catch (error) {
    return handleApiError(error);
  }
}
