import { z } from "zod";

export const recipeIngredientInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Nama bahan wajib diisi.").max(100),
  quantity: z.coerce.number().positive("Jumlah bahan harus lebih dari 0."),
  unit: z.string().trim().min(1, "Satuan bahan wajib diisi.").max(30),
  category: z.string().trim().max(50).optional().default("Lainnya"),
});

export const recipeStepInputSchema = z.object({
  id: z.string().optional(),
  instruction: z
    .string()
    .trim()
    .min(1, "Instruksi langkah memasak wajib diisi.")
    .max(1000),
});

export const createRecipeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Judul resep minimal 2 karakter.")
    .max(120, "Judul resep maksimal 120 karakter."),
  description: z.string().trim().max(1000).default(""),
  imageUrl: z.string().trim().max(500).default(""),
  category: z.string().trim().min(1, "Kategori wajib dipilih.").max(60),
  servings: z.coerce
    .number()
    .int("Porsi harus berupa bilangan bulat.")
    .positive("Porsi minimal 1.")
    .max(100),
  cookingTime: z.coerce
    .number()
    .int("Waktu masak harus berupa bilangan bulat.")
    .positive("Waktu masak minimal 1 menit.")
    .max(1440),
  isPublic: z.boolean().default(false),
  ingredients: z
    .array(recipeIngredientInputSchema)
    .min(1, "Resep minimal memiliki 1 bahan."),
  steps: z
    .array(recipeStepInputSchema)
    .min(1, "Resep minimal memiliki 1 langkah memasak."),
});

export const updateRecipeSchema = createRecipeSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Tidak ada data resep yang diperbarui." },
);
