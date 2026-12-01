import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { addManualShoppingItem } from "@/lib/services/shopping-list.service";
import { createShoppingItemSchema } from "@/lib/validators/shopping";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const input = createShoppingItemSchema.parse(body);
    const item = addManualShoppingItem(user.id, input);
    return apiSuccess(item, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
