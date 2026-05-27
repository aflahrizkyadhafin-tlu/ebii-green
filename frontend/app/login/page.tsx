"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  Eye,
  EyeOff,
  Leaf,
  LockKeyhole,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { DEMO_LOGIN_ACCOUNTS, MOCK_USERS } from "@/data/mockUsers";
import { authenticateAccount, startAuthenticatedSession } from "@/lib/authSession";
import { ROLE_ROUTES } from "@/lib/roleAccess";

const LOGIN_PROFILES = DEMO_LOGIN_ACCOUNTS.flatMap((credential) => {
  const user = MOCK_USERS.find((entry) => entry.id === credential.userId);
  return user && (user.role === "admin" || user.role === "petambak")
    ? [{ credential, user }]
    : [];
});

export default function LoginPage() {
  const router = useRouter();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function selectDemoAccount(phone: string, accountPassword: string) {
    setPhoneNumber(phone);
    setPassword(accountPassword);
    setError("");
  }

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const result = authenticateAccount(phoneNumber, password);
    if (!result.user) {
      setError(result.error ?? "Login tidak berhasil.");
      setLoading(false);
      return;
    }

    startAuthenticatedSession(result.user);
    router.push(ROLE_ROUTES[result.user.role]);
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 px-4 py-5 sm:p-8">
      <div className="absolute -left-36 top-16 h-96 w-96 rounded-full bg-teal-500/18 blur-3xl" />
      <div className="absolute -right-28 bottom-0 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(45,212,191,0.12),transparent_44%)]" />

      <div className="relative mx-auto grid min-h-[calc(100vh-2.5rem)] w-full max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative hidden overflow-hidden bg-linear-to-br from-teal-800 via-teal-900 to-slate-950 p-10 text-white lg:flex lg:flex-col">
          <div className="absolute right-8 top-16 h-40 w-40 rounded-full border border-teal-400/20" />
          <div className="absolute right-20 top-28 h-40 w-40 rounded-full border border-emerald-400/20" />
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/12 ring-1 ring-white/15">
              <Droplets className="h-7 w-7 text-teal-200" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-wide">EBII Green System</p>
              <p className="text-xs text-teal-200">Smart Aquaculture Monitoring</p>
            </div>
          </div>

          <div className="mt-16 max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1.5 text-xs font-semibold text-teal-100">
              <ShieldCheck className="h-4 w-4" />
              Akses aman sesuai tambak
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-tight">
              Pantau tambak dengan keputusan yang lebih tepat.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-teal-100/80">
              Setiap petambak masuk ke data tambaknya sendiri, termasuk sensor, energi, rekomendasi AI,
              dan threshold operasional.
            </p>
          </div>

          <div className="mt-auto rounded-2xl border border-white/10 bg-white/6 p-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-200">Akun Demo Tersedia</p>
            <div className="mt-4 grid gap-2">
              {LOGIN_PROFILES.map(({ credential, user }) => (
                <button
                  type="button"
                  key={user.id}
                  onClick={() => selectDemoAccount(credential.phoneNumber, credential.password)}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-3 text-left transition-colors hover:bg-white/10"
                >
                  <span>
                    <span className="block text-xs font-semibold text-white">{user.name}</span>
                    <span className="mt-0.5 block text-[11px] text-teal-100/70">
                      {credential.phoneNumber} / {credential.password}
                    </span>
                  </span>
                  <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                    user.status === "Aktif" ? "bg-emerald-400/15 text-emerald-200" : "bg-red-400/15 text-red-200"
                  }`}>
                    {user.status}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-center bg-white px-6 py-8 sm:px-12 lg:px-14">
          <div className="mb-9 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600">
              <Droplets className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="font-bold text-gray-900">EBII Green System</p>
              <p className="text-xs text-gray-400">Smart Aquaculture Monitoring</p>
            </div>
          </div>

          <div className="max-w-md">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-600">Selamat datang kembali</p>
            <h2 className="mt-3 text-3xl font-bold text-slate-900">Masuk ke dashboard</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              Gunakan nomor HP terdaftar dan password untuk mengakses monitoring tambak Anda.
            </p>

            <form className="mt-8 space-y-5" onSubmit={handleLogin}>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-gray-700">Nomor HP</span>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-gray-400" />
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={phoneNumber}
                    onChange={(event) => {
                      setPhoneNumber(event.target.value);
                      setError("");
                    }}
                    placeholder="Contoh: 081234560002"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-11 pr-4 text-sm font-medium text-gray-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-100"
                    required
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-gray-700">Password</span>
                <div className="relative">
                  <LockKeyhole className="absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-gray-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError("");
                    }}
                    placeholder="Masukkan password"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-11 pr-12 text-sm font-medium text-gray-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-100"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-teal-600 to-emerald-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-200 transition hover:from-teal-700 hover:to-emerald-700 disabled:cursor-wait disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Memproses login...
                  </>
                ) : (
                  <>
                    Masuk Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>


            <div className="mt-7 flex items-center justify-between gap-4 border-t border-gray-100 pt-5 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5">
                <Leaf className="h-4 w-4 text-emerald-500" />
                Sustainable Aquaculture
              </span>
              <Link href="/guest" className="font-semibold text-teal-700 hover:text-teal-800">
                Lihat sebagai tamu
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
