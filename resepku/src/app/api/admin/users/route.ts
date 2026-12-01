import { NextRequest } from "next/server";

import { requireAdmin } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { listAdminUsers } from "@/lib/services/admin.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const users = listAdminUsers();
    return apiSuccess(users);
  } catch (error) {
    return handleApiError(error);
  }
}
