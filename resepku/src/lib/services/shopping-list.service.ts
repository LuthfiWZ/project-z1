import { randomUUID } from "node:crypto";

import { getDb } from "@/lib/db/sqlite";
import { Errors } from "@/lib/errors/api-error";
import {
  addDaysToDateString,
  getWeekStartDateString,
} from "@/lib/services/date.utils";
import type { ShoppingItem } from "@/types";

interface ShoppingItemRow {
  id: string;
  week_start: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
  is_purchased: number;
  is_manual: number;
}

interface PlannedIngredientRow {
  plan_servings: number;
  recipe_servings: number;
  name: string;
  quantity: number;
  unit: string;
  category: string;
}

type UnitFamily = "weight" | "volume" | "spoon" | "other";

interface NormalizedUnit {
  family: UnitFamily;
  baseUnit: string;
  factorToBase: number;
}

const UNIT_MAP: Record<string, NormalizedUnit> = {
  g: { family: "weight", baseUnit: "gram", factorToBase: 1 },
  gr: { family: "weight", baseUnit: "gram", factorToBase: 1 },
  gram: { family: "weight", baseUnit: "gram", factorToBase: 1 },
  kg: { family: "weight", baseUnit: "gram", factorToBase: 1000 },
  kilogram: { family: "weight", baseUnit: "gram", factorToBase: 1000 },

  ml: { family: "volume", baseUnit: "ml", factorToBase: 1 },
  mililiter: { family: "volume", baseUnit: "ml", factorToBase: 1 },
  l: { family: "volume", baseUnit: "ml", factorToBase: 1000 },
  liter: { family: "volume", baseUnit: "ml", factorToBase: 1000 },

  sdt: { family: "spoon", baseUnit: "sdt", factorToBase: 1 },
  "sendok teh": { family: "spoon", baseUnit: "sdt", factorToBase: 1 },
  sdm: { family: "spoon", baseUnit: "sdt", factorToBase: 3 },
  "sendok makan": { family: "spoon", baseUnit: "sdt", factorToBase: 3 },
};

function roundQuantity(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeUnit(unit: string): NormalizedUnit {
  const clean = unit.trim().toLowerCase();
  return (
    UNIT_MAP[clean] ?? {
      family: "other",
      baseUnit: clean,
      factorToBase: 1,
    }
  );
}

export function formatDisplayQuantityAndUnit(
  baseQuantity: number,
  family: UnitFamily,
  baseUnit: string,
): { quantity: number; unit: string } {
  if (family === "weight" && baseQuantity >= 1000) {
    return { quantity: roundQuantity(baseQuantity / 1000), unit: "kg" };
  }
  if (family === "volume" && baseQuantity >= 1000) {
    return { quantity: roundQuantity(baseQuantity / 1000), unit: "l" };
  }
  if (family === "spoon" && baseQuantity >= 3) {
    return { quantity: roundQuantity(baseQuantity / 3), unit: "sdm" };
  }
  return { quantity: roundQuantity(baseQuantity), unit: baseUnit };
}

export interface AggregatableIngredient {
  name: string;
  quantity: number;
  unit: string;
  category?: string;
  planServings: number;
  recipeServings: number;
}

export interface AggregatedShoppingIngredient {
  name: string;
  quantity: number;
  unit: string;
  category: string;
  mergeKey: string;
}

function buildMergeKey(name: string, unit: string): string {
  const norm = normalizeUnit(unit);
  const familyKey = norm.family === "other" ? norm.baseUnit : norm.family;
  return `${name.trim().toLowerCase()}::${familyKey}`;
}

export function aggregateIngredientsForShoppingList(
  entries: AggregatableIngredient[],
): AggregatedShoppingIngredient[] {
  const grouped = new Map<
    string,
    {
      name: string;
      baseQuantity: number;
      family: UnitFamily;
      baseUnit: string;
      category: string;
    }
  >();

  for (const entry of entries) {
    const ratio =
      entry.recipeServings > 0 ? entry.planServings / entry.recipeServings : 1;
    const scaledQty = entry.quantity * ratio;
    const norm = normalizeUnit(entry.unit);
    const baseQty = scaledQty * norm.factorToBase;
    const key = buildMergeKey(entry.name, entry.unit);

    const existing = grouped.get(key);
    if (existing) {
      existing.baseQuantity += baseQty;
    } else {
      grouped.set(key, {
        name: entry.name.trim(),
        baseQuantity: baseQty,
        family: norm.family,
        baseUnit: norm.baseUnit,
        category: entry.category?.trim() || "Lainnya",
      });
    }
  }

  return Array.from(grouped.entries())
    .map(([mergeKey, item]) => {
      const formatted = formatDisplayQuantityAndUnit(
        item.baseQuantity,
        item.family,
        item.baseUnit,
      );
      return {
        name: item.name,
        quantity: formatted.quantity,
        unit: formatted.unit,
        category: item.category,
        mergeKey,
      };
    })
    .sort((a, b) => {
      const catCmp = a.category.localeCompare(b.category, "id");
      if (catCmp !== 0) return catCmp;
      return a.name.localeCompare(b.name, "id");
    });
}

function mapShoppingRow(row: ShoppingItemRow): ShoppingItem {
  return {
    id: row.id,
    name: row.name,
    quantity: row.quantity,
    unit: row.unit,
    category: row.category,
    isPurchased: row.is_purchased === 1,
    isManual: row.is_manual === 1,
    weekStart: row.week_start,
  };
}

export function getShoppingList(
  userId: string,
  weekStartInput?: string,
): ShoppingItem[] {
  const weekStart = weekStartInput || getWeekStartDateString();
  const db = getDb();

  const rows = db
    .prepare(
      `SELECT id, week_start, name, quantity, unit, category, is_purchased, is_manual
       FROM shopping_items
       WHERE user_id = ? AND week_start = ?
       ORDER BY category ASC, is_manual ASC, name ASC`,
    )
    .all(userId, weekStart) as unknown as ShoppingItemRow[];

  return rows.map(mapShoppingRow);
}

export function generateShoppingList(
  userId: string,
  weekStartInput?: string,
): ShoppingItem[] {
  const weekStart = weekStartInput || getWeekStartDateString();
  const weekEnd = addDaysToDateString(weekStart, 6);
  const db = getDb();

  const plannedRows = db
    .prepare(
      `SELECT mp.servings AS plan_servings,
              r.servings AS recipe_servings,
              ri.name,
              ri.quantity,
              ri.unit,
              ri.category
       FROM meal_plans mp
       JOIN recipes r ON r.id = mp.recipe_id
       JOIN recipe_ingredients ri ON ri.recipe_id = r.id
       WHERE mp.user_id = ?
         AND mp.plan_date >= ?
         AND mp.plan_date <= ?`,
    )
    .all(userId, weekStart, weekEnd) as unknown as PlannedIngredientRow[];

  const aggregated = aggregateIngredientsForShoppingList(
    plannedRows.map((row) => ({
      name: row.name,
      quantity: row.quantity,
      unit: row.unit,
      category: row.category,
      planServings: row.plan_servings,
      recipeServings: row.recipe_servings,
    })),
  );

  // Pertahankan status centang item otomatis sebelumnya
  const prevAutoRows = db
    .prepare(
      `SELECT name, unit, is_purchased
       FROM shopping_items
       WHERE user_id = ? AND week_start = ? AND is_manual = 0`,
    )
    .all(userId, weekStart) as unknown as Array<{
    name: string;
    unit: string;
    is_purchased: number;
  }>;

  const purchasedMap = new Map<string, boolean>();
  for (const prev of prevAutoRows) {
    purchasedMap.set(buildMergeKey(prev.name, prev.unit), prev.is_purchased === 1);
  }

  const now = new Date().toISOString();

  db.exec("BEGIN");
  try {
    // Hapus hanya item otomatis (is_manual = 0); item manual tetap aman
    db.prepare(
      "DELETE FROM shopping_items WHERE user_id = ? AND week_start = ? AND is_manual = 0",
    ).run(userId, weekStart);

    const insertStmt = db.prepare(`
      INSERT INTO shopping_items (
        id, user_id, week_start, name, quantity, unit, category,
        is_purchased, is_manual, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);

    for (const item of aggregated) {
      const wasPurchased = purchasedMap.get(item.mergeKey) ?? false;
      insertStmt.run(
        `shop-${randomUUID()}`,
        userId,
        weekStart,
        item.name,
        item.quantity,
        item.unit,
        item.category,
        wasPurchased ? 1 : 0,
        now,
        now,
      );
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getShoppingList(userId, weekStart);
}

export function addManualShoppingItem(
  userId: string,
  input: {
    weekStart?: string;
    name: string;
    quantity: number;
    unit: string;
    category: string;
  },
): ShoppingItem {
  const weekStart = input.weekStart || getWeekStartDateString();
  const db = getDb();
  const id = `shop-${randomUUID()}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO shopping_items (
      id, user_id, week_start, name, quantity, unit, category,
      is_purchased, is_manual, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`,
  ).run(
    id,
    userId,
    weekStart,
    input.name.trim(),
    roundQuantity(input.quantity),
    input.unit.trim(),
    input.category.trim() || "Lainnya",
    now,
    now,
  );

  const row = db
    .prepare(
      `SELECT id, week_start, name, quantity, unit, category, is_purchased, is_manual
       FROM shopping_items WHERE id = ?`,
    )
    .get(id) as ShoppingItemRow;

  return mapShoppingRow(row);
}

export function updateShoppingItem(
  userId: string,
  id: string,
  input: {
    name?: string;
    quantity?: number;
    unit?: string;
    category?: string;
    isPurchased?: boolean;
  },
): ShoppingItem {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id, week_start, name, quantity, unit, category, is_purchased, is_manual
       FROM shopping_items WHERE id = ? AND user_id = ?`,
    )
    .get(id, userId) as ShoppingItemRow | undefined;

  if (!existing) {
    throw Errors.notFound("Item daftar belanja tidak ditemukan.");
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE shopping_items
     SET name = ?, quantity = ?, unit = ?, category = ?, is_purchased = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
  ).run(
    input.name?.trim() ?? existing.name,
    input.quantity !== undefined ? roundQuantity(input.quantity) : existing.quantity,
    input.unit?.trim() ?? existing.unit,
    input.category?.trim() ?? existing.category,
    input.isPurchased !== undefined
      ? input.isPurchased
        ? 1
        : 0
      : existing.is_purchased,
    now,
    id,
    userId,
  );

  const updated = db
    .prepare(
      `SELECT id, week_start, name, quantity, unit, category, is_purchased, is_manual
       FROM shopping_items WHERE id = ?`,
    )
    .get(id) as ShoppingItemRow;

  return mapShoppingRow(updated);
}

export function deleteShoppingItem(userId: string, id: string): void {
  const db = getDb();
  const result = db
    .prepare("DELETE FROM shopping_items WHERE id = ? AND user_id = ?")
    .run(id, userId);

  if (result.changes === 0) {
    throw Errors.notFound("Item daftar belanja tidak ditemukan.");
  }
}

function groupByCategory(items: ShoppingItem[]): Map<string, ShoppingItem[]> {
  const map = new Map<string, ShoppingItem[]>();
  for (const item of items) {
    const category = item.category || "Lainnya";
    const list = map.get(category) || [];
    list.push(item);
    map.set(category, list);
  }
  return map;
}

export function formatShoppingListForWhatsApp(
  items: ShoppingItem[],
  weekStart: string,
): string {
  const lines: string[] = [
    `*Daftar Belanja Resepku (Minggu ${weekStart})*`,
    "",
  ];

  if (items.length === 0) {
    lines.push("Belum ada item di daftar belanja minggu ini.");
    return lines.join("\n");
  }

  const grouped = groupByCategory(items);
  for (const [category, catItems] of Array.from(grouped.entries())) {
    lines.push(`*${category}*`);
    for (const item of catItems) {
      const check = item.isPurchased ? "[x]" : "[ ]";
      lines.push(`${check} ${item.name} — ${item.quantity} ${item.unit}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function generateShoppingListPdf(
  items: ShoppingItem[],
  weekStart: string,
): Buffer {
  const contentLines: string[] = [
    `Daftar Belanja Resepku - Minggu ${weekStart}`,
    "==========================================",
    "",
  ];

  if (items.length === 0) {
    contentLines.push("Belum ada item belanja untuk minggu ini.");
  } else {
    const grouped = groupByCategory(items);
    for (const [category, catItems] of Array.from(grouped.entries())) {
      contentLines.push(`[${category}]`);
      for (const item of catItems) {
        const mark = item.isPurchased ? "[x]" : "[ ]";
        contentLines.push(
          `  ${mark} ${item.name} - ${item.quantity} ${item.unit}`,
        );
      }
      contentLines.push("");
    }
  }

  // Split ke halaman-halaman (maks 44 baris per halaman)
  const linesPerPage = 44;
  const pages: string[][] = [];
  for (let i = 0; i < contentLines.length; i += linesPerPage) {
    pages.push(contentLines.slice(i, i + linesPerPage));
  }

  const objects: string[] = [];
  const pageObjectIds: number[] = [];

  // Object 1: Catalog, Object 2: Pages, Object 3: Font
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push(""); // placeholder untuk Pages
  objects.push(
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  );

  let nextObjId = 4;
  for (const pageLines of pages) {
    const streamOps: string[] = ["BT", "/F1 11 Tf", "50 760 Td", "15 TL"];
    pageLines.forEach((line, idx) => {
      const escaped = escapePdfText(line);
      if (idx === 0) {
        streamOps.push(`(${escaped}) Tj`);
      } else {
        streamOps.push(`T* (${escaped}) Tj`);
      }
    });
    streamOps.push("ET");
    const stream = streamOps.join("\n");

    const contentObjId = nextObjId++;
    const pageObjId = nextObjId++;
    pageObjectIds.push(pageObjId);

    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
    );
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );
  }

  objects[1] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjectIds.length} >>\nendobj\n`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
