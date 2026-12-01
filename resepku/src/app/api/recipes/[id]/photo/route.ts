import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, Errors, handleApiError } from "@/lib/errors/api-error";
import { getRecipeById, updateRecipe } from "@/lib/services/recipe.service";
import { saveRecipePhoto } from "@/lib/services/storage.service";

interface RouteContext {
  params: { id: string };
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    const existing = getRecipeById(params.id, user);

    if (existing.authorId !== user.id && user.role !== "admin") {
      throw Errors.forbidden("Hanya pembuat resep atau admin yang dapat mengunggah foto.");
    }

    const formData = await request.formData();
    const file = formData.get("file") ?? formData.get("photo");

    if (!(file instanceof File)) {
      throw Errors.validation("File foto wajib disertakan pada field 'file'.");
    }

    const imageUrl = await saveRecipePhoto(params.id, file);
    const updated = updateRecipe(params.id, { imageUrl }, user);

    return apiSuccess({ imageUrl: updated.imageUrl, recipe: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
