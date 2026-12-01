"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ChefHat,
  Clock,
  Search,
  Sparkles,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { api } from "@/lib/api";
import type { Category, Recipe } from "@/types";

const TIME_OPTIONS = [
  { label: "Semua waktu", value: "" },
  { label: "≤ 20 menit", value: "20" },
  { label: "≤ 45 menit", value: "45" },
  { label: "≤ 60 menit", value: "60" },
];

export default function JelajahResepPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [maxTime, setMaxTime] = useState("");
  const [ingredientsText, setIngredientsText] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [activeRecipe, setActiveRecipe] = useState<Recipe | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const parsedIngredients = ingredientsText
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      const [recipeList, categoryList] = await Promise.all([
        api.getRecipes({
          public: true,
          search: search.trim() || undefined,
          category: selectedCategory !== "Semua" ? selectedCategory : undefined,
          maxTime: maxTime ? Number(maxTime) : undefined,
          ingredients:
            parsedIngredients.length > 0 ? parsedIngredients : undefined,
        }),
        categories.length > 0
          ? Promise.resolve(categories)
          : api.getCategories(),
      ]);

      setRecipes(recipeList);
      if (categories.length === 0) {
        setCategories(categoryList);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Gagal memuat daftar resep publik.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [search, selectedCategory, maxTime, ingredientsText, categories]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  function resetFilters() {
    setSearch("");
    setSelectedCategory("Semua");
    setMaxTime("");
    setIngredientsText("");
  }

  return (
    <main className="min-h-screen bg-[#FFF7ED]">
      <header className="border-b border-orange-100 bg-white/85 backdrop-blur">
        <div className="page-container flex h-20 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-brand text-white">
              <ChefHat size={25} />
            </span>
            <span className="text-xl font-extrabold text-ink">
              Resepku<span className="text-brand">.</span>
            </span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Menu publik">
            <Link
              href="/jelajah"
              className="rounded-xl bg-orange-50 px-3 py-2 text-sm font-semibold text-brand"
            >
              Jelajah Resep
            </Link>
            <Link
              href="/login"
              className="rounded-xl px-3 py-2 text-sm font-semibold text-ink hover:bg-orange-50"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Daftar
            </Link>
          </nav>
        </div>
      </header>

      <section className="page-container py-10 sm:py-12">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-3 py-1 text-xs font-semibold text-orange-800">
            <Sparkles size={14} />
            Inspirasi Masakan Komunitas
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Jelajahi Resep Publik
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
            Temukan resep berdasarkan nama, kategori, durasi masak, atau bahan
            yang sudah ada di kulkasmu.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="mt-8 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama resep..."
                aria-label="Cari nama resep"
                className="h-11 w-full rounded-xl border border-orange-200 bg-white pl-10 pr-3.5 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none"
              />
            </div>

            <input
              type="text"
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              placeholder="Bahan yang ada (mis. telur, ayam)"
              aria-label="Filter berdasarkan bahan yang dimiliki"
              className="h-11 w-full rounded-xl border border-orange-200 bg-white px-3.5 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none"
            />

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter kategori resep"
              className="h-11 w-full rounded-xl border border-orange-200 bg-white px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="Semua">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={maxTime}
              onChange={(e) => setMaxTime(e.target.value)}
              aria-label="Filter waktu masak maksimal"
              className="h-11 w-full rounded-xl border border-orange-200 bg-white px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
            >
              {TIME_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {(search || selectedCategory !== "Semua" || maxTime || ingredientsText) && (
            <div className="mt-3 flex items-center justify-between border-t border-orange-50 pt-3 text-xs text-slate-500">
              <span>Menampilkan {recipes.length} resep yang cocok</span>
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-brand hover:underline"
              >
                Reset filter
              </button>
            </div>
          )}
        </div>

        {/* Grid Resep */}
        <div className="mt-8">
          {isLoading ? (
            <LoadingSkeleton count={6} />
          ) : errorMessage ? (
            <ErrorState message={errorMessage} onRetry={loadData} />
          ) : recipes.length === 0 ? (
            <EmptyState
              title="Belum ada resep yang cocok"
              description="Coba ubah kata kunci pencarian, bahan, atau pilih kategori lain."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {recipes.map((recipe) => (
                <article
                  key={recipe.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-soft"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-orange-50">
                    {recipe.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={recipe.imageUrl}
                        alt={recipe.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-brand">
                        <UtensilsCrossed size={36} />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-orange-800 shadow-sm">
                      {recipe.category}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="text-lg font-bold text-ink">
                      {recipe.title}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                      {recipe.description || "Resep rumahan praktis."}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={14} className="text-brand" />
                        {recipe.cookingTime} menit
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={14} className="text-brand" />
                        {recipe.servings} porsi
                      </span>
                      <span>Oleh {recipe.authorName}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveRecipe(recipe)}
                      className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl border border-orange-200 bg-orange-50/70 px-4 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white"
                    >
                      Lihat Bahan & Langkah
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Modal Detail Resep Publik */}
      {activeRecipe && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setActiveRecipe(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-orange-100 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-brand">
                  {activeRecipe.category}
                </span>
                <h2
                  id="recipe-modal-title"
                  className="mt-2 text-2xl font-extrabold text-ink"
                >
                  {activeRecipe.title}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {activeRecipe.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRecipe(null)}
                aria-label="Tutup detail resep"
                className="flex size-9 shrink-0 items-center justify-center rounded-full border border-orange-100 text-slate-500 hover:bg-orange-50 hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 border-y border-orange-100 py-3 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Clock size={16} className="text-brand" />
                {activeRecipe.cookingTime} menit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users size={16} className="text-brand" />
                {activeRecipe.servings} porsi
              </span>
              <span>Pembuat: {activeRecipe.authorName}</span>
            </div>

            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-ink">
                  Bahan-bahan
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {activeRecipe.ingredients.map((ing) => (
                    <li
                      key={ing.id}
                      className="flex items-center justify-between rounded-lg bg-[#FFF7ED] px-3 py-2"
                    >
                      <span>{ing.name}</span>
                      <span className="font-semibold text-ink">
                        {ing.quantity} {ing.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-ink">
                  Langkah Memasak
                </h3>
                <ol className="mt-3 space-y-2.5 text-sm text-slate-700">
                  {activeRecipe.steps.map((step, idx) => (
                    <li key={step.id} className="flex gap-2.5">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                        {idx + 1}
                      </span>
                      <span className="leading-6">{step.instruction}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-orange-100 pt-4">
              <p className="text-xs text-slate-500">
                Ingin menjadwalkan resep ini ke menu mingguan?
              </p>
              <Link
                href="/login"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
              >
                Masuk untuk Rencanakan Menu
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
