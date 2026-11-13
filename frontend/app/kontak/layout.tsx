import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Partner Onboarding & Access Contact",
  description: "Preparation guide for pond registration, IoT logger provisioning, and user phone activation on EBII Green System by PT Sivia Teknologi Indonesia.",
  alternates: { canonical: "/kontak" },
};

export default function KontakLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
