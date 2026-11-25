import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About EBII Green System | PT Sivia Teknologi Indonesia",
  description: "EBII Green System is part of PT Sivia Teknologi Indonesia, delivering real-data IoT aquaculture water quality monitoring, AI insights, and aerator energy analytics.",
  alternates: { canonical: "/tentang" },
};

export default function TentangLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
