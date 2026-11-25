import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f9ff] px-6 py-16 text-[#002147]">
      <div className="w-full max-w-lg rounded-[22px] border border-[#d6e4f0] bg-white p-8 text-center shadow-[0_12px_34px_-10px_rgba(0,33,71,0.12)]">
        <span className="inline-flex items-center rounded-full border border-[#c8e1ff] bg-[#eef5ff] px-3.5 py-1 text-xs font-semibold text-[#0066d6]">
          404 · Halaman tidak ditemukan
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#002147] sm:text-3xl">
          Rute yang Anda tuju tidak tersedia
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#4f6d9a]">
          Tautan mungkin telah berubah atau alamat halaman kurang tepat. Silakan kembali ke halaman utama atau lanjutkan ke dashboard.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0084f3] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#006ed1]"
          >
            Kembali ke Beranda
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#d6e4f0] bg-white px-5 py-2.5 text-sm font-semibold text-[#002147] transition hover:bg-[#f5f9ff]"
          >
            Buka Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
