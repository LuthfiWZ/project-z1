import { z } from "zod";

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.");

export const mealTypeSchema = z.enum(["breakfast", "lunch", "dinner"]);

export const createMealPlanSchema = z.object({
  date: dateStringSchema,
  mealType: mealTypeSchema,
  recipeId: z.string().trim().min(1, "Resep wajib dipilih."),
  servings: z.coerce
    .number()
    .int("Porsi harus bilangan bulat.")
    .positive("Porsi minimal 1.")
    .max(50)
    .default(1),
});

export const updateMealPlanSchema = z
  .object({
    date: dateStringSchema.optional(),
    mealType: mealTypeSchema.optional(),
    recipeId: z.string().trim().min(1).optional(),
    servings: z.coerce.number().int().positive().max(50).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan rencana makan.",
  });
