"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard route error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl py-8">
      <section className="dashboard-card space-y-4">
        <span className="dashboard-badge dashboard-tone-danger">
          Terjadi kesalahan tampilan
        </span>
        <h1 className="text-xl font-bold text-[#002147]">
          Halaman dashboard tidak dapat ditampilkan
        </h1>
        <p className="text-sm leading-relaxed text-[#4f6d9a]">
          Data sesi Anda tetap aman. Silakan muat ulang tampilan ini atau kembali ke ringkasan dashboard.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="dashboard-button dashboard-button-primary"
          >
            Muat ulang tampilan
          </button>
          <Link href="/dashboard" className="dashboard-button">
            Kembali ke Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
