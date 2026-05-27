import type { Metadata } from "next";
import DashboardLayoutShell from "@/components/DashboardLayoutShell";

export const metadata: Metadata = {
  title: "Dashboard",
  alternates: {
    canonical: null,
  },
  robots: {
    index: false,
    follow: false,
    noarchive: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <DashboardLayoutShell>{children}</DashboardLayoutShell>;
}
