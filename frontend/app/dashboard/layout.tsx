import type { Metadata } from "next";
import DashboardLayoutShell from "@/components/DashboardLayoutShell";
import { requireUser } from "@/lib/server/http";
import { redirect } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./nexlink.css";

const dashboardFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dashboard",
  display: "swap",
});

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

export default async function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user=await requireUser().catch(()=>null);
  if(!user) redirect("/login");
  return <div className={`ebii-dashboard ${dashboardFont.variable}`}><DashboardLayoutShell user={user}>{children}</DashboardLayoutShell></div>;
}
