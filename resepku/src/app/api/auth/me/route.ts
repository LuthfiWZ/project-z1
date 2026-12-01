import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { updateProfile } from "@/lib/services/auth.service";
import { updateProfileSchema } from "@/lib/validators/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    return apiSuccess({ user });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const input = updateProfileSchema.parse(body);
    const updated = updateProfile(user.id, input);
    return apiSuccess({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
