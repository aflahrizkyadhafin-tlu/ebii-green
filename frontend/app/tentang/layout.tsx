import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tentang EBII Green System",
  description: "Mengenal arsitektur, nilai keterukuran data, serta tata kelola akses EBII Green System untuk budidaya ikan dan udang berkelanjutan.",
  alternates: { canonical: "/tentang" },
};

export default function TentangLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
