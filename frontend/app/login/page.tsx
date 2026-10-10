"use client";

import { Text, usePreferences } from "@/components/PreferencesProvider";
import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Leaf,
  LockKeyhole,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { authenticateAccount, startAuthenticatedSession } from "@/lib/authSession";
import { ROLE_ROUTES } from "@/lib/roleAccess";
import BrandLogo from "@/components/BrandLogo";
import PreferenceControls from "@/components/PreferenceControls";

export default function LoginPage() {
  const { t } = usePreferences();
  const router = useRouter();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const result = await authenticateAccount(phoneNumber, password);
    if (!result.user) {
      setError(result.error ?? "Login tidak berhasil.");
      setLoading(false);
      return;
    }

    startAuthenticatedSession(result.user);
    router.push(ROLE_ROUTES[result.user.role]);
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-background px-4 py-5 sm:p-8">
      <div className="relative z-10 mx-auto mb-4 flex max-w-6xl items-center justify-between gap-3">
        <Link href="/" className="text-sm font-semibold text-teal-700"><Text>Kembali ke beranda</Text></Link>
        <PreferenceControls />
      </div>
      <div className="absolute -left-36 top-16 h-96 w-96 rounded-full bg-teal-500/18 blur-3xl" />
      <div className="absolute -right-28 bottom-0 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(45,212,191,0.12),transparent_44%)]" />

      <div className="relative mx-auto grid min-h-[calc(100vh-2.5rem)] w-full max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative hidden overflow-hidden bg-linear-to-br from-teal-50 via-emerald-50 to-white p-10 text-slate-900 lg:flex lg:flex-col dark:from-teal-950 dark:via-slate-900 dark:to-slate-900">
          <div className="absolute right-8 top-16 h-40 w-40 rounded-full border border-teal-400/20" />
          <div className="absolute right-20 top-28 h-40 w-40 rounded-full border border-emerald-400/20" />
          <div>
            <BrandLogo className="w-64" />
            <p className="text-xs text-teal-700"><Text>Smart Aquaculture Monitoring</Text></p>
          </div>

          <div className="mt-16 max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700">
              <ShieldCheck className="h-4 w-4" /><Text>
              Akses aman sesuai kolam/tambak
            </Text></span>
            <h1 className="mt-5 text-4xl font-bold leading-tight"><Text>
              Pantau kolam/tambak dengan keputusan yang lebih tepat.
            </Text></h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600"><Text>
              Setiap petambak masuk ke data tambaknya sendiri, termasuk sensor, energi, rekomendasi AI,
              dan threshold operasional.
            </Text></p>
          </div>

          <div className="mt-auto rounded-2xl border border-teal-100 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700"><Text>Satu alur operasional</Text></p>
            <p className="mt-4 text-sm leading-relaxed text-slate-600"><Text>Telemetri perangkat, alarm, aerator, siklus budidaya, biaya, perawatan, dan evaluasi model terhubung pada data server. Gunakan akun yang sudah terdaftar.</Text></p>
          </div>
        </section>

        <section className="flex flex-col justify-center bg-white px-6 py-8 sm:px-12 lg:px-14">
          <div className="mb-6 lg:hidden">
            <BrandLogo className="w-52" />
            <p className="text-xs text-gray-400"><Text>Smart Aquaculture Monitoring</Text></p>
          </div>

          <div className="max-w-md">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-600"><Text>Selamat datang kembali</Text></p>
            <h2 className="mt-3 text-3xl font-bold text-slate-900"><Text>Masuk ke dashboard</Text></h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-500"><Text>
              Gunakan nomor HP terdaftar dan password untuk mengakses monitoring kolam/tambak Anda.
            </Text></p>

            <form className="mt-8 space-y-5" onSubmit={handleLogin}>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-gray-700"><Text>Nomor HP</Text></span>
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
                    placeholder={t("Contoh: 081234560002")}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-11 pr-4 text-sm font-medium text-gray-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-100"
                    required
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-gray-700"><Text>Password</Text></span>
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
                    placeholder={t("Masukkan password")}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-11 pr-12 text-sm font-medium text-gray-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-100"
                    required
                  />
                  <button
                    type="button"
                    aria-label={t(showPassword ? "Sembunyikan password" : "Tampilkan password")}
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                  <Text>{error}</Text>
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-teal-600 to-emerald-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-200 transition hover:from-teal-700 hover:to-emerald-700 disabled:cursor-wait disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /><Text>
                    Memproses login...
                  </Text></>
                ) : (
                  <><Text>
                    Masuk Dashboard
                    </Text><ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>


            <div className="mt-7 flex items-center justify-between gap-4 border-t border-gray-100 pt-5 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5">
                <Leaf className="h-4 w-4 text-emerald-500" /><Text>
                Sustainable Aquaculture
              </Text></span>
              <Link href="/guest" className="font-semibold text-teal-700 hover:text-teal-800"><Text>
                Lihat sebagai tamu
              </Text></Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
