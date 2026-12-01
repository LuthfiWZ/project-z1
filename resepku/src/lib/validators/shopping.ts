import { z } from "zod";

import { dateStringSchema } from "@/lib/validators/meal-plan";

export const generateShoppingListSchema = z.object({
  weekStart: dateStringSchema,
});

export const createShoppingItemSchema = z.object({
  weekStart: dateStringSchema.optional(),
  name: z.string().trim().min(1, "Nama item wajib diisi.").max(120),
  quantity: z.coerce.number().positive("Jumlah harus lebih dari 0."),
  unit: z.string().trim().min(1, "Satuan wajib diisi.").max(30),
  category: z.string().trim().min(1).max(50).default("Lainnya"),
});

export const updateShoppingItemSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    quantity: z.coerce.number().positive().optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    category: z.string().trim().min(1).max(50).optional(),
    isPurchased: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan pada item belanja.",
  });
