import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { listCategories } from "@/lib/services/admin.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const categories = listCategories();
    return apiSuccess(categories);
  } catch (error) {
    return handleApiError(error);
  }
}
