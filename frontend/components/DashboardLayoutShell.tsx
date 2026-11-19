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
  "/dashboard/do": "Monitoring Sensor",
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
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const allowed = canAccess(user.role, normalizedPath);

  useEffect(() => {
    startAuthenticatedSession(user);
    if (!allowed) {
      router.replace("/dashboard");
    }
  }, [allowed, router, user]);

  const pageTitle = PAGE_TITLES[normalizedPath] ?? "Dashboard";
  const content = allowed ? (
    children
  ) : (
    <div role="status" className="dashboard-card dashboard-loading">
      <Text>Mengalihkan ke halaman yang sesuai…</Text>
    </div>
  );

  return (
    <OperationsProvider><PetambakModeProvider>
      {user.role === "petambak" ? <PetambakExperience key={user.id} user={user} pageTitle={pageTitle}>{content}</PetambakExperience> :
        <DashboardShell role={user.role} userName={user.name} pageTitle={pageTitle}>{content}</DashboardShell>}
    </PetambakModeProvider></OperationsProvider>
  );
}
