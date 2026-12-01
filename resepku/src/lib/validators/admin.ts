import { z } from "zod";

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama kategori minimal 2 karakter.")
    .max(60, "Nama kategori maksimal 60 karakter."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung.")
    .optional(),
});

export const updateCategorySchema = createCategorySchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Tidak ada data kategori yang diubah." },
);

export const createMasterIngredientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama bahan wajib diisi.")
    .max(100),
  defaultUnit: z.string().trim().min(1, "Satuan default wajib diisi.").max(30),
  category: z.string().trim().min(1).max(50).default("Bahan pokok"),
});

export const updateMasterIngredientSchema = createMasterIngredientSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada data bahan yang diubah.",
  });

export const moderateRecipeSchema = z.object({
  moderationStatus: z.enum(["pending", "approved", "rejected"]).optional(),
  isPublic: z.boolean().optional(),
}).refine((data) => data.moderationStatus !== undefined || data.isPublic !== undefined, {
  message: "Status moderasi atau visibilitas wajib diisi.",
});

export const updateAdminUserSchema = z.object({
  role: z.enum(["user", "admin"]).optional(),
  isActive: z.boolean().optional(),
}).refine((data) => data.role !== undefined || data.isActive !== undefined, {
  message: "Role atau status aktif wajib diisi.",
});
