import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Solusi Petambak & Admin Mitra",
  description: "Peran Petambak dan Admin Mitra dalam EBII Green System: tampilan sederhana ramah ponsel, manajemen multi-kolam, notifikasi WhatsApp, dan logbook operasional.",
  alternates: { canonical: "/solusi" },
};

export default function SolusiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
