"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalPageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f9ff] px-6 py-16 text-[#002147]">
      <div className="w-full max-w-lg rounded-[22px] border border-[#d6e4f0] bg-white p-8 text-center shadow-[0_12px_34px_-10px_rgba(0,33,71,0.12)]">
        <span className="inline-flex items-center rounded-full border border-[#fecaca] bg-[#fef2f2] px-3.5 py-1 text-xs font-semibold text-[#b91c1c]">
          Gangguan sementara
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#002147]">
          Halaman gagal dimuat
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#4f6d9a]">
          Terjadi kesalahan tak terduga saat memuat tampilan ini. Coba muat ulang halaman atau kembali ke beranda.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0084f3] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#006ed1]"
          >
            Coba lagi
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#d6e4f0] bg-white px-5 py-2.5 text-sm font-semibold text-[#002147] transition hover:bg-[#f5f9ff]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
