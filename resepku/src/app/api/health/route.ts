import { getDb } from "@/lib/db/sqlite";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const row = db
      .prepare("SELECT COUNT(*) AS recipe_count FROM recipes")
      .get() as { recipe_count: number };

    const supabase = getSupabaseConfig();

    return apiSuccess({
      status: "ok",
      storage: supabase.isConfigured ? "supabase" : "sqlite",
      recipesCount: row.recipe_count,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
