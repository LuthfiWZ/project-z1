import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import {
  deleteShoppingItem,
  updateShoppingItem,
} from "@/lib/services/shopping-list.service";
import { updateShoppingItemSchema } from "@/lib/validators/shopping";

interface RouteContext {
  params: { id: string };
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const input = updateShoppingItemSchema.parse(body);
    const updated = updateShoppingItem(user.id, params.id, input);
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    deleteShoppingItem(user.id, params.id);
    return apiSuccess({ deleted: true, id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
