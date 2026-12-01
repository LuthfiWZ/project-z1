"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ArrowRight, ChefHat, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const result = await api.login(email, password);
      toast.success(`Selamat datang kembali, ${result.user.name}!`);
      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/dashboard";
      router.replace(safeNext);
      router.refresh();
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Gagal masuk. Periksa email dan password Anda.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  function fillDemoAccount(role: "user" | "admin") {
    if (role === "admin") {
      setEmail("admin@resepku.app");
      setPassword("admin123");
    } else {
      setEmail("demo@resepku.app");
      setPassword("password123");
    }
    setErrorMessage("");
  }

  return (
    <main className="flex min-h-screen flex-col justify-between bg-[#FFF7ED] px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-brand text-white">
            <ChefHat size={22} />
          </span>
          <span className="text-xl font-extrabold text-ink">
            Resepku<span className="text-brand">.</span>
          </span>
        </Link>

        <Link
          href="/jelajah"
          className="text-sm font-medium text-slate-600 hover:text-brand"
        >
          Jelajah Resep
        </Link>
      </div>

      <section className="mx-auto my-8 w-full max-w-md rounded-2xl border border-orange-100 bg-white p-6 shadow-soft sm:p-8">
        <div>
          <p className="text-sm font-semibold text-brand">Masuk ke akun</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
            Selamat datang kembali
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Kelola resep, rencana makan mingguan, dan daftar belanjamu.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-semibold text-ink"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-orange-200 bg-white px-3.5 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-sm font-semibold text-ink"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="h-11 w-full rounded-xl border border-orange-200 bg-white pl-3.5 pr-11 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? "Sembunyikan password" : "Lihat password"
                }
                className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-orange-50 hover:text-ink"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                Masuk <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 rounded-xl border border-orange-100 bg-[#FFF7ED] p-3.5">
          <p className="text-xs font-semibold text-ink">Akun demo cepat:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemoAccount("user")}
              className="rounded-lg border border-orange-200 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-orange-50"
            >
              Isi Demo User
            </button>
            <button
              type="button"
              onClick={() => fillDemoAccount("admin")}
              className="rounded-lg border border-orange-200 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-orange-50"
            >
              Isi Demo Admin
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Belum punya akun?{" "}
          <Link
            href="/register"
            className="font-semibold text-brand hover:underline"
          >
            Daftar gratis
          </Link>
        </p>
      </section>

      <footer className="text-center text-xs text-slate-500">
        © 2026 Resepku. Rencanakan. Masak. Nikmati.
      </footer>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#FFF7ED]">
          <p className="text-sm text-slate-600">Memuat halaman masuk...</p>
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
