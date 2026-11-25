import Link from "next/link";
import { Text } from "@/components/PreferencesProvider";

export default function NotFound() {
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_18%_16%,rgba(18,160,102,0.13),transparent_38%),radial-gradient(ellipse_at_86%_82%,rgba(165,223,197,0.34),transparent_42%),linear-gradient(135deg,#f1f8f4_0%,#e8f2ec_48%,#f4f7f4_100%)] px-5 py-12 text-slate-900 dark:bg-[radial-gradient(ellipse_at_18%_16%,rgba(18,160,102,0.2),transparent_38%),radial-gradient(ellipse_at_86%_82%,rgba(6,74,49,0.45),transparent_42%),linear-gradient(135deg,#0a1712_0%,#101d19_48%,#111827_100%)] dark:text-slate-100 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-35 [background-image:linear-gradient(rgba(0,117,72,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(0,117,72,0.045)_1px,transparent_1px)] [background-size:44px_44px] dark:opacity-20" />
      <section className="w-full max-w-xl overflow-hidden rounded-3xl border border-white/80 bg-white/90 shadow-[0_28px_80px_-32px_rgba(3,43,29,0.28)] backdrop-blur-xl dark:border-brand-800 dark:bg-brand-950/95 dark:shadow-black/40">
        <div className="relative isolate overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 px-7 py-9 text-white sm:px-10 sm:py-11">
          <div aria-hidden="true" className="absolute -right-5 -top-12 -z-10 select-none text-[180px] font-bold leading-none text-white/[0.08] sm:text-[220px]">
            404
          </div>
          <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-brand-100">
            <Text>Halaman tidak ditemukan</Text>
          </span>
          <h1 className="mt-5 max-w-md text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            <Text>Sepertinya Anda tersesat di kolam lain.</Text>
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
            <Text>Tautan ini mungkin sudah berubah atau tidak tersedia. Anda bisa kembali ke beranda atau membuka dashboard.</Text>
          </p>
        </div>

        <div className="flex flex-col gap-3 p-6 sm:flex-row sm:justify-end sm:p-8">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <Text>Kembali ke Beranda</Text>
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-brand-700 dark:bg-[#103b2c] dark:text-brand-100 dark:hover:border-brand-500 dark:hover:bg-brand-900 dark:hover:text-white"
          >
            <Text>Buka Dashboard</Text> <span aria-hidden="true" className="ml-2">&#8594;</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
