"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { UserRole, canAccess } from "@/lib/roleAccess";
import { startAuthenticatedSession } from "@/lib/authSession";
import type { AppUser } from "@/data/mockUsers";
import { OperationsProvider } from "@/lib/operations-context";
import { PetambakModeProvider, usePetambakMode } from "@/lib/petambakModeContext";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/dashboard/sensors": "Monitoring Sensor",
  "/dashboard/ai-recommendation": "AI - Rekomendasi",
  "/dashboard/ai-prediction": "AI - Prediksi Saat Ini",
  "/dashboard/ai-forecast": "AI - Peramalan",
  "/dashboard/energy": "Energi & Karbon",
  "/dashboard/ponds": "Manajemen Tambak",
  "/dashboard/users": "Manajemen User",
  "/dashboard/settings": "Manajemen Threshold Sensor",
  "/dashboard/devices": "Perangkat & Integrasi IoT",
  "/dashboard/alerts": "Pusat Alarm",
  "/dashboard/aerators": "Aerator Intelligence",
  "/dashboard/do": "Monitoring DO",
  "/dashboard/logbook": "Logbook & Siklus Budidaya",
  "/dashboard/costs": "Biaya Operasional",
  "/dashboard/maintenance": "Kalibrasi & Perawatan",
  "/dashboard/ai-evaluation": "Evaluasi AI",
  "/dashboard/account": "Keamanan Akun",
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
  const showSidebar = !(role === "petambak" && mode === "simple");

  return (
    <div className="flex min-h-screen bg-gray-50">
      {showSidebar && <Sidebar role={role} />}
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          role={role}
          userName={userName}
          pageTitle={pageTitle}
          petambakMode={role === "petambak" ? mode : undefined}
          onModeToggle={role === "petambak" ? toggle : undefined}
        />
        <main className="flex-1 overflow-auto p-4 sm:p-6">
          {children}
        </main>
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
      <DashboardShell role={user.role} userName={user.name} pageTitle={pageTitle}>
        {children}
      </DashboardShell>
    </PetambakModeProvider></OperationsProvider>
  );
}
