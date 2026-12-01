import { NextRequest, NextResponse } from "next/server";

import { requireUser } from "@/lib/auth/session";
import { apiSuccess, Errors, handleApiError } from "@/lib/errors/api-error";
import { getWeekStartDateString } from "@/lib/services/date.utils";
import {
  formatShoppingListForWhatsApp,
  generateShoppingListPdf,
  getShoppingList,
} from "@/lib/services/shopping-list.service";
import { dateStringSchema } from "@/lib/validators/meal-plan";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const weekStartParam = request.nextUrl.searchParams.get("weekStart");
    const format = (
      request.nextUrl.searchParams.get("format") || "text"
    ).toLowerCase();

    const weekStart = weekStartParam
      ? dateStringSchema.parse(weekStartParam)
      : getWeekStartDateString();

    const items = getShoppingList(user.id, weekStart);

    if (format === "pdf") {
      const pdfBuffer = generateShoppingListPdf(items, weekStart);
      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="daftar-belanja-${weekStart}.pdf"`,
        },
      });
    }

    if (format === "text") {
      const text = formatShoppingListForWhatsApp(items, weekStart);
      return apiSuccess({ weekStart, text, items });
    }

    throw Errors.validation("Format ekspor harus 'text' atau 'pdf'.");
  } catch (error) {
    return handleApiError(error);
  }
}
