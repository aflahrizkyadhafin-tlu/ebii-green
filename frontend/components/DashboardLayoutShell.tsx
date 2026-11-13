"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { UserRole, canAccess } from "@/lib/roleAccess";
import { startAuthenticatedSession } from "@/lib/authSession";
import type { AppUser } from "@/data/mockUsers";
import { OperationsProvider } from "@/lib/operations-context";
import { PetambakModeProvider, usePetambakMode } from "@/lib/petambakModeContext";
import PetambakExperience from "@/components/PetambakExperience";
import DashboardFooter from "./DashboardFooter";
import Link from "next/link";
import { ChevronRight, House } from "lucide-react";
import { Text } from "./PreferencesProvider";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/dashboard/sensors": "Monitoring Sensor",
  "/dashboard/graphs": "Grafik Gabungan",
  "/dashboard/water-quality-guide": "Panduan Kualitas Air",
  "/dashboard/ai-recommendation": "AI - Rekomendasi",
  "/dashboard/ai-prediction": "AI - Prediksi Saat Ini",
  "/dashboard/ai-forecast": "AI - Peramalan",
  "/dashboard/ai-baseline": "Baseline Model",
  "/dashboard/energy": "Energi & Karbon",
  "/dashboard/ponds": "Mitra & Kolam/Tambak",
  "/dashboard/users": "Manajemen User",
  "/dashboard/settings": "Manajemen Threshold Sensor",
  "/dashboard/devices": "Perangkat & Integrasi IoT",
  "/dashboard/alerts": "Pusat Alarm",
  "/dashboard/aerators": "Aerator Intelligence",
  "/dashboard/logbook": "Logbook & Siklus Budidaya",
  "/dashboard/costs": "Biaya Operasional",
  "/dashboard/maintenance": "Kalibrasi & Perawatan",
  "/dashboard/ai-evaluation": "Evaluasi AI",
  "/dashboard/account": "Keamanan Akun",
  "/dashboard/guide": "Panduan Petambak",
};

function DashboardShell({
  role,
  userName,
  pageTitle,
  children,
}: {
  role: UserRole;
  userName: string;
  pageTitle: string;
  children: React.ReactNode;
}) {
  const { mode, toggle } = usePetambakMode();
  const [collapsed, setCollapsed] = useState(false);
  const showSidebar = !(role === "petambak" && mode === "simple");

  return (
    <div className="dashboard-shell">
      {showSidebar && <Sidebar role={role} collapsed={collapsed} />}
      <div className="dashboard-column">
        <Topbar
          role={role}
          userName={userName}
          pageTitle={pageTitle}
          petambakMode={mode}
          onModeToggle={toggle}
          sidebarCollapsed={collapsed}
          onSidebarToggle={() => setCollapsed(!collapsed)}
        />
        <main className="dashboard-main">
          <nav className="dashboard-breadcrumb" aria-label="Breadcrumb"><Link href="/dashboard" className="inline-flex items-center gap-1"><House className="h-3.5 w-3.5" /><Text>Beranda</Text></Link><ChevronRight className="h-3 w-3" /><span aria-current="page"><Text>{pageTitle}</Text></span></nav>
          {children}
        </main>
        <DashboardFooter />
      </div>
    </div>
  );
}

export default function DashboardLayoutShell({ children,user }: Readonly<{ children: React.ReactNode;user:AppUser }>) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    startAuthenticatedSession(user);
    if (!canAccess(user.role, pathname)) {
      router.replace("/dashboard");
      return;
    }
  }, [pathname, router,user]);

  const pageTitle = PAGE_TITLES[pathname] ?? "Dashboard";

  return (
    <OperationsProvider><PetambakModeProvider>
      {user.role === "petambak" ? <PetambakExperience key={user.id} user={user} pageTitle={pageTitle}>{children}</PetambakExperience> :
        <DashboardShell role={user.role} userName={user.name} pageTitle={pageTitle}>{children}</DashboardShell>}
    </PetambakModeProvider></OperationsProvider>
  );
}
