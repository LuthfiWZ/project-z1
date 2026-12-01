import { NextRequest } from "next/server";

import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { createRecipe, listRecipes } from "@/lib/services/recipe.service";
import { createRecipeSchema } from "@/lib/validators/recipe";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const viewer = await getCurrentUser(request);
    const { searchParams } = request.nextUrl;

    const maxTimeRaw = searchParams.get("maxTime");
    const maxTime =
      maxTimeRaw && !Number.isNaN(Number(maxTimeRaw))
        ? Number(maxTimeRaw)
        : undefined;

    const publicParam = searchParams.get("public");
    const mineParam = searchParams.get("mine");
    const ingredientsRaw = searchParams.get("ingredients");

    const recipes = listRecipes(
      {
        search: searchParams.get("search") || undefined,
        category: searchParams.get("category") || undefined,
        maxTime,
        public:
          publicParam === "true"
            ? true
            : publicParam === "false"
              ? false
              : undefined,
        mine: mineParam === "true",
        ingredients: ingredientsRaw
          ? ingredientsRaw
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      },
      viewer,
    );

    return apiSuccess(recipes);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const input = createRecipeSchema.parse(body);
    const recipe = createRecipe(input, user);
    return apiSuccess(recipe, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
