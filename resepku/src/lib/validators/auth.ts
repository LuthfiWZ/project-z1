import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(80, "Nama maksimal 80 karakter."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email tidak valid."),
  password: z
    .string()
    .min(6, "Password minimal 6 karakter.")
    .max(128, "Password terlalu panjang."),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email tidak valid."),
  password: z.string().min(1, "Password wajib diisi."),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(80, "Nama maksimal 80 karakter.")
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .url("URL avatar tidak valid.")
    .or(z.literal(""))
    .optional(),
  password: z
    .string()
    .min(6, "Password baru minimal 6 karakter.")
    .max(128, "Password terlalu panjang.")
    .optional(),
});
