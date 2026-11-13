import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Panduan Kualitas Air & Komoditas",
  description: "Rujukan kualitas air EBII untuk Nila Tawar, Nila Salin, Lele, dan Vaname Payau lengkap dengan pita Ideal, Normal, Waspada, Kritis, serta sumber SRAC, KKP, FAO, BSIP, dan Permen KP 75/2016.",
  alternates: { canonical: "/panduan" },
};

export default function PanduanLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
