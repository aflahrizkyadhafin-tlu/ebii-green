import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Water Quality & Commodity Guide",
  description: "EBII water quality reference bands (Ideal, Normal, Caution, Critical) for Freshwater Tilapia, Saline Tilapia, Catfish, and Vannamei Shrimp based on SRAC, KKP, FAO, BSIP, and Permen KP 75/2016.",
  alternates: { canonical: "/panduan" },
};

export default function PanduanLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
