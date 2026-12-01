import { NextRequest } from "next/server";

import { requireAdmin } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { createCategory, listCategories } from "@/lib/services/admin.service";
import { createCategorySchema } from "@/lib/validators/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const categories = listCategories();
    return apiSuccess(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const input = createCategorySchema.parse(body);
    const category = createCategory(input);
    return apiSuccess(category, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
