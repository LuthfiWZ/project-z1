import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { getWeekStartDateString } from "@/lib/services/date.utils";
import { generateShoppingList } from "@/lib/services/shopping-list.service";
import { generateShoppingListSchema } from "@/lib/validators/shopping";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const rawBody = await request.text();
    const weekStart = rawBody
      ? generateShoppingListSchema.parse(JSON.parse(rawBody)).weekStart
      : getWeekStartDateString();

    const items = generateShoppingList(user.id, weekStart);
    return apiSuccess(items);
  } catch (error) {
    return handleApiError(error);
  }
}
