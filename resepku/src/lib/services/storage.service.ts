import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { AppError, Errors } from "@/lib/errors/api-error";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function saveRecipePhoto(
  recipeId: string,
  file: File,
): Promise<string> {
  const ext = ALLOWED_MIME_EXTENSIONS[file.type];
  if (!ext) {
    throw Errors.validation("Format gambar harus JPG, PNG, atau WebP.");
  }

  if (file.size === 0) {
    throw Errors.validation("File gambar kosong.");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new AppError(
      "PAYLOAD_TOO_LARGE",
      "Ukuran gambar maksimal 5 MB.",
      413,
    );
  }

  const safeRecipeId = recipeId.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `${safeRecipeId}-${randomUUID()}.${ext}`;
  const uploadDir = path.resolve(process.cwd(), "public", "uploads", "recipes");

  await mkdir(uploadDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, fileName), buffer);

  return `/uploads/recipes/${fileName}`;
}
