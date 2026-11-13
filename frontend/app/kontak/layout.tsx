import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Onboarding Mitra & Kontak Akses",
  description: "Panduan persiapan pendaftaran tambak, perangkat logger IoT, dan aktivasi nomor HP pengguna di platform EBII Green System.",
  alternates: { canonical: "/kontak" },
};

export default function KontakLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
