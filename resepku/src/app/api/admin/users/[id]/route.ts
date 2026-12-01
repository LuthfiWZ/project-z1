import { NextRequest } from "next/server";

import { requireAdmin } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { updateAdminUser } from "@/lib/services/admin.service";
import { updateAdminUserSchema } from "@/lib/validators/admin";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const admin = await requireAdmin(request);
    const body = await request.json();
    const input = updateAdminUserSchema.parse(body);
    const updated = updateAdminUser(params.id, input, admin);
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
