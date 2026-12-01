import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, unlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const PORT = 3199;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const RESEPKU_DIR = path.resolve(process.cwd());

function createCookieJar() {
  const store = new Map();
  return {
    capture(response) {
      const setCookies = response.headers.getSetCookie?.() || [];
      for (const raw of setCookies) {
        const [pair] = raw.split(";");
        const eqIdx = pair.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = pair.slice(0, eqIdx).trim();
        const value = pair.slice(eqIdx + 1).trim();
        if (!value || raw.toLowerCase().includes("max-age=0")) {
          store.delete(key);
        } else {
          store.set(key, value);
        }
      }
    },
    header() {
      return Array.from(store.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    },
    has(name) {
      return store.has(name);
    },
  };
}

async function apiFetch(jar, route, options = {}) {
  const headers = new Headers(options.headers || {});
  const cookieHeader = jar?.header();
  if (cookieHeader) {
    headers.set("Cookie", cookieHeader);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${BASE_URL}${route}`, {
    ...options,
    headers,
  });

  if (jar) {
    jar.capture(res);
  }

  return res;
}

async function waitForServerReady(timeoutMs = 10000) {
  const start = Date.now();
  let lastReason = "unknown";
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
      lastReason = `HTTP ${res.status}: ${await res.text()}`;
    } catch (err) {
      lastReason = err instanceof Error ? err.message : String(err);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server Next.js tidak siap dalam batas waktu (${lastReason}).`);
}

test("Resepku Backend End-to-End API Test Suite", async (t) => {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), "resepku-test-"));
  const tempDbPath = path.join(tempDir, "test.db");

  const nextBin = path.join(RESEPKU_DIR, "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: RESEPKU_DIR,
    env: {
      ...process.env,
      RESEPKU_DB_PATH: tempDbPath,
      SESSION_SECRET: "test-session-secret-for-resepku-suite",
    },
    stdio: "pipe",
  });

  let serverLogs = "";
  let uploadedImageUrl = "";
  server.stdout.on("data", (chunk) => {
    serverLogs += chunk.toString();
  });
  server.stderr.on("data", (chunk) => {
    serverLogs += chunk.toString();
  });

  t.after(async () => {
    if (server.exitCode === null) {
      server.kill("SIGTERM");
      await Promise.race([
        once(server, "exit"),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
    }
    try {
      rmSync(tempDir, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 100,
      });
    } catch {
      // Abaikan jika OS masih menahan handle direktori sementara
    }
    if (uploadedImageUrl) {
      const filePath = path.join(RESEPKU_DIR, "public", uploadedImageUrl.replace(/^\//, ""));
      try {
        unlinkSync(filePath);
      } catch {
        // Abaikan jika sudah dihapus
      }
    }
  });

  try {
    await waitForServerReady();
  } catch (err) {
    throw new Error(`${err.message}\nServer logs:\n${serverLogs}`);
  }

  const userJar = createCookieJar();
  const adminJar = createCookieJar();
  let createdRecipeId = "";
  let createdMealPlanId = "";
  let manualShoppingId = "";
  let generatedChickenId = "";

  await t.test("Halaman publik /, /login, /register, /jelajah merespons 200 (bukan 404)", async () => {
    for (const route of ["/", "/login", "/register", "/jelajah"]) {
      const res = await apiFetch(null, route);
      assert.equal(res.status, 200, `Rute ${route} harus mengembalikan HTTP 200`);
    }
  });

  await t.test("GET /api/health mengembalikan status ok dan jumlah resep awal", async () => {
    const res = await apiFetch(null, "/api/health");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.status, "ok");
    assert.equal(body.data.storage, "sqlite");
    assert.equal(body.data.recipesCount, 10);
  });

  await t.test("GET /api/categories mengembalikan kategori seed", async () => {
    const res = await apiFetch(null, "/api/categories");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.data));
    assert.ok(body.data.length >= 6);
  });

  await t.test("POST /api/auth/register membuat akun baru dan mengeset cookie sesi", async () => {
    const res = await apiFetch(userJar, "/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Budi Santoso",
        email: "budi@example.com",
        password: "rahasia123",
      }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.data.user.email, "budi@example.com");
    assert.equal(body.data.user.role, "user");
    assert.ok(userJar.has("resepku_session"));
    assert.ok(userJar.has("resepku_role"));
  });

  await t.test("POST /api/auth/register menolak email duplikat (409)", async () => {
    const res = await apiFetch(null, "/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Budi 2",
        email: "budi@example.com",
        password: "rahasia123",
      }),
    });
    assert.equal(res.status, 409);
    const body = await res.json();
    assert.equal(body.error.code, "CONFLICT");
  });

  await t.test("GET /api/auth/me mengembalikan user saat login dan 401 saat belum login", async () => {
    const unauth = await apiFetch(null, "/api/auth/me");
    assert.equal(unauth.status, 401);

    const auth = await apiFetch(userJar, "/api/auth/me");
    assert.equal(auth.status, 200);
    const body = await auth.json();
    assert.equal(body.data.user.name, "Budi Santoso");
  });

  await t.test("CRUD Resep + Filter Bahan + Upload Foto", async () => {
    // Buat resep privat dengan 2 bahan untuk uji konversi satuan nanti
    const createRes = await apiFetch(userJar, "/api/recipes", {
      method: "POST",
      body: JSON.stringify({
        title: "Ayam Panggang Madu",
        description: "Ayam panggang bumbu madu dan bawang putih",
        imageUrl: "",
        category: "Makanan Utama",
        servings: 2,
        cookingTime: 35,
        isPublic: false,
        ingredients: [
          { name: "Dada ayam", quantity: 500, unit: "gram", category: "Protein" },
          { name: "Madu", quantity: 2, unit: "sdm", category: "Bumbu" },
        ],
        steps: [
          { instruction: "Lumuri ayam dengan madu dan bumbu." },
          { instruction: "Panggang selama 30 menit hingga matang." },
        ],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    createdRecipeId = created.data.id;
    assert.equal(created.data.title, "Ayam Panggang Madu");
    assert.equal(created.data.isPublic, false);

    // Orang lain (tidak login) tidak boleh melihat resep privat
    const unauthDetail = await apiFetch(null, `/api/recipes/${createdRecipeId}`);
    assert.equal(unauthDetail.status, 403);

    // Filter "masak apa dari bahan yang ada"
    const byIngredient = await apiFetch(userJar, "/api/recipes?ingredients=Madu,Ayam");
    assert.equal(byIngredient.status, 200);
    const matched = await byIngredient.json();
    assert.ok(matched.data.some((r) => r.id === createdRecipeId));

    // Update resep
    const updateRes = await apiFetch(userJar, `/api/recipes/${createdRecipeId}`, {
      method: "PUT",
      body: JSON.stringify({ cookingTime: 40 }),
    });
    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(updated.data.cookingTime, 40);

    // Upload foto resep (PNG minimal valid header)
    const form = new FormData();
    const fakePng = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])], {
      type: "image/png",
    });
    form.append("file", fakePng, "ayam.png");

    const uploadRes = await apiFetch(userJar, `/api/recipes/${createdRecipeId}/photo`, {
      method: "POST",
      body: form,
    });
    assert.equal(uploadRes.status, 200);
    const uploadBody = await uploadRes.json();
    uploadedImageUrl = uploadBody.data.imageUrl;
    assert.ok(uploadedImageUrl.startsWith("/uploads/recipes/"));
  });

  await t.test("Favorit: tambah, lihat daftar, hapus", async () => {
    const addFav = await apiFetch(userJar, "/api/favorites/recipe-001", {
      method: "POST",
    });
    assert.equal(addFav.status, 201);

    const listFav = await apiFetch(userJar, "/api/favorites");
    assert.equal(listFav.status, 200);
    const favBody = await listFav.json();
    assert.equal(favBody.data.length, 1);
    assert.equal(favBody.data[0].id, "recipe-001");

    const delFav = await apiFetch(userJar, "/api/favorites/recipe-001", {
      method: "DELETE",
    });
    assert.equal(delFav.status, 200);
  });

  await t.test("Meal Plan + Generate Daftar Belanja Otomatis (skala porsi, konversi satuan, simpan manual & centang) + Ekspor", async () => {
    const weekStart = "2026-11-30";

    // Resep kedua untuk menggabungkan Dada ayam (500g) + Dada ayam (700g) -> 1.2 kg, dan Madu (2 sdm) + Madu (3 sdt) -> 3 sdm
    const secondRecipeRes = await apiFetch(userJar, "/api/recipes", {
      method: "POST",
      body: JSON.stringify({
        title: "Sup Ayam Madu Jahe",
        description: "Sup ayam hangat",
        imageUrl: "",
        category: "Sup",
        servings: 1,
        cookingTime: 25,
        isPublic: false,
        ingredients: [
          { name: "Dada ayam", quantity: 0.7, unit: "kg", category: "Protein" },
          { name: "Madu", quantity: 3, unit: "sdt", category: "Bumbu" },
        ],
        steps: [{ instruction: "Rebus semua bahan." }],
      }),
    });
    assert.equal(secondRecipeRes.status, 201);
    const secondRecipe = (await secondRecipeRes.json()).data;

    // Meal plan 1: Ayam Panggang Madu (servings resep=2, rencana=4 -> 2x: Dada ayam 1000g, Madu 4 sdm = 12 sdt)
    const mp1 = await apiFetch(userJar, "/api/meal-plans", {
      method: "POST",
      body: JSON.stringify({
        date: "2026-11-30",
        mealType: "lunch",
        recipeId: createdRecipeId,
        servings: 4,
      }),
    });
    assert.equal(mp1.status, 201);
    createdMealPlanId = (await mp1.json()).data.id;

    // Meal plan 2: Sup Ayam (servings resep=1, rencana=1 -> 1x: Dada ayam 0.7 kg = 700g, Madu 3 sdt)
    const mp2 = await apiFetch(userJar, "/api/meal-plans", {
      method: "POST",
      body: JSON.stringify({
        date: "2026-12-01",
        mealType: "dinner",
        recipeId: secondRecipe.id,
        servings: 1,
      }),
    });
    assert.equal(mp2.status, 201);

    // Tambah item manual
    const manualRes = await apiFetch(userJar, "/api/shopping-list/items", {
      method: "POST",
      body: JSON.stringify({
        weekStart,
        name: "Sabun Cuci Piring",
        quantity: 1,
        unit: "botol",
        category: "Rumah Tangga",
      }),
    });
    assert.equal(manualRes.status, 201);
    manualShoppingId = (await manualRes.json()).data.id;

    // Generate daftar belanja: total Dada ayam = 1000g + 700g = 1.7 kg, Madu = 12 sdt + 3 sdt = 15 sdt = 5 sdm
    const genRes = await apiFetch(userJar, "/api/shopping-list/generate", {
      method: "POST",
      body: JSON.stringify({ weekStart }),
    });
    assert.equal(genRes.status, 200);
    const genBody = await genRes.json();

    const chicken = genBody.data.find((i) => i.name === "Dada ayam");
    const honey = genBody.data.find((i) => i.name === "Madu");
    const manual = genBody.data.find((i) => i.id === manualShoppingId);

    assert.ok(chicken, "Dada ayam harus ada di daftar belanja");
    assert.equal(chicken.quantity, 1.7);
    assert.equal(chicken.unit, "kg");

    assert.ok(honey, "Madu harus ada di daftar belanja");
    assert.equal(honey.quantity, 5);
    assert.equal(honey.unit, "sdm");

    assert.ok(manual, "Item manual harus tetap dipertahankan setelah generate");
    generatedChickenId = chicken.id;

    // Centang Dada ayam lalu generate ulang -> status centang tetap dipertahankan
    const checkRes = await apiFetch(userJar, `/api/shopping-list/items/${generatedChickenId}`, {
      method: "PUT",
      body: JSON.stringify({ isPurchased: true }),
    });
    assert.equal(checkRes.status, 200);

    const regenRes = await apiFetch(userJar, "/api/shopping-list/generate", {
      method: "POST",
      body: JSON.stringify({ weekStart }),
    });
    assert.equal(regenRes.status, 200);
    const regenBody = await regenRes.json();
    const chickenAfter = regenBody.data.find((i) => i.name === "Dada ayam");
    assert.equal(chickenAfter.isPurchased, true);

    // Ekspor teks WhatsApp
    const textExport = await apiFetch(
      userJar,
      `/api/shopping-list/export?weekStart=${weekStart}&format=text`,
    );
    assert.equal(textExport.status, 200);
    const textBody = await textExport.json();
    assert.ok(textBody.data.text.includes("Dada ayam"));

    // Ekspor PDF
    const pdfExport = await apiFetch(
      userJar,
      `/api/shopping-list/export?weekStart=${weekStart}&format=pdf`,
    );
    assert.equal(pdfExport.status, 200);
    assert.equal(pdfExport.headers.get("content-type"), "application/pdf");
    const pdfBytes = Buffer.from(await pdfExport.arrayBuffer());
    assert.ok(pdfBytes.subarray(0, 5).toString("utf8") === "%PDF-");

    // Hapus meal plan
    const delMp = await apiFetch(userJar, `/api/meal-plans/${createdMealPlanId}`, {
      method: "DELETE",
    });
    assert.equal(delMp.status, 200);
  });

  await t.test("GET /api/dashboard/summary mengembalikan ringkasan user", async () => {
    const res = await apiFetch(userJar, "/api/dashboard/summary");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.userName, "Budi Santoso");
    assert.ok(typeof body.data.shoppingProgress.total === "number");
    assert.ok(typeof body.data.weeklySummary.plannedMeals === "number");
  });

  await t.test("RBAC Admin: user biasa ditolak (403), admin berhasil moderasi & kelola master data", async () => {
    const forbiddenRes = await apiFetch(userJar, "/api/admin/users");
    assert.equal(forbiddenRes.status, 403);

    // Login sebagai admin seed
    const adminLogin = await apiFetch(adminJar, "/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@resepku.app",
        password: "admin123",
      }),
    });
    assert.equal(adminLogin.status, 200);

    const usersRes = await apiFetch(adminJar, "/api/admin/users");
    assert.equal(usersRes.status, 200);
    const usersBody = await usersRes.json();
    assert.ok(usersBody.data.some((u) => u.email === "budi@example.com"));

    // Buat kategori baru & hapus lagi
    const catRes = await apiFetch(adminJar, "/api/admin/categories", {
      method: "POST",
      body: JSON.stringify({ name: "Kue Basah" }),
    });
    assert.equal(catRes.status, 201);
    const catId = (await catRes.json()).data.id;

    const delCat = await apiFetch(adminJar, `/api/admin/categories/${catId}`, {
      method: "DELETE",
    });
    assert.equal(delCat.status, 200);

    // Moderasi resep
    const modRes = await apiFetch(adminJar, `/api/admin/recipes/${createdRecipeId}`, {
      method: "PATCH",
      body: JSON.stringify({ moderationStatus: "approved", isPublic: true }),
    });
    assert.equal(modRes.status, 200);
    assert.equal((await modRes.json()).data.isPublic, true);

    // Logout user
    const logoutRes = await apiFetch(userJar, "/api/auth/logout", {
      method: "POST",
    });
    assert.equal(logoutRes.status, 200);
    const meAfterLogout = await apiFetch(userJar, "/api/auth/me");
    assert.equal(meAfterLogout.status, 401);
  });

  await t.test("Validasi Zod (400) & Akses Kontrol Kepemilikan Resep (403)", async () => {
    // Payload registrasi tidak valid -> 400 VALIDATION_ERROR
    const badReg = await apiFetch(null, "/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "A", email: "bukan-email", password: "123" }),
    });
    assert.equal(badReg.status, 400);
    const badRegBody = await badReg.json();
    assert.equal(badRegBody.error.code, "VALIDATION_ERROR");

    // Login demo user (user-001) dan coba edit resep milik Budi -> 403 FORBIDDEN
    const demoJar = createCookieJar();
    const demoLogin = await apiFetch(demoJar, "/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "demo@resepku.app",
        password: "password123",
      }),
    });
    assert.equal(demoLogin.status, 200);

    const forbiddenEdit = await apiFetch(demoJar, `/api/recipes/${createdRecipeId}`, {
      method: "PUT",
      body: JSON.stringify({ title: "Dibajak" }),
    });
    assert.equal(forbiddenEdit.status, 403);
  });
});
