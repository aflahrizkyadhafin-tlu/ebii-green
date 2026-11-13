import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Farmer & Partner Admin Solutions",
  description: "Farmer and Partner Admin roles in EBII Green System by PT Sivia Teknologi Indonesia: mobile-friendly pond monitoring, multi-pond operations, WhatsApp alerts, and digital logbooks.",
  alternates: { canonical: "/solusi" },
};

export default function SolusiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
