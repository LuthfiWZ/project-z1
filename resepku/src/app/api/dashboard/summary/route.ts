import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { getDashboardSummary } from "@/lib/services/dashboard.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const summary = getDashboardSummary(user);
    return apiSuccess(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
