"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, ChefHat, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (password.length < 6) {
      const msg = "Password minimal 6 karakter.";
      setErrorMessage(msg);
      return;
    }

    if (password !== confirmPassword) {
      const msg = "Konfirmasi password tidak cocok.";
      setErrorMessage(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await api.register({ name, email, password });
      toast.success(`Akun berhasil dibuat! Halo, ${result.user.name}.`);
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Pendaftaran gagal. Silakan coba lagi.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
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
          <p className="text-sm font-semibold text-brand">Buat akun baru</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
            Mulai atur dapurmu
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Simpan resep favorit, susun menu mingguan, dan buat daftar belanja
            otomatis.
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
              htmlFor="register-name"
              className="block text-sm font-semibold text-ink"
            >
              Nama Lengkap
            </label>
            <input
              id="register-name"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Ayu Lestari"
              className="mt-1.5 h-11 w-full rounded-xl border border-orange-200 bg-white px-3.5 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-sm font-semibold text-ink"
            >
              Email
            </label>
            <input
              id="register-email"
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
              htmlFor="register-password"
              className="block text-sm font-semibold text-ink"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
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

          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-sm font-semibold text-ink"
            >
              Konfirmasi Password
            </label>
            <input
              id="register-confirm-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password"
              className="mt-1.5 h-11 w-full rounded-xl border border-orange-200 bg-white px-3.5 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Mendaftarkan...
              </>
            ) : (
              <>
                Daftar Sekarang <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-brand hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </section>

      <footer className="text-center text-xs text-slate-500">
        © 2026 Resepku. Rencanakan. Masak. Nikmati.
      </footer>
    </main>
  );
}
