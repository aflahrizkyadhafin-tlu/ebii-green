"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { getRoleFromStorage, UserRole, canAccess } from "@/lib/roleAccess";
import { getCurrentUserFromStorage } from "@/lib/authSession";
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
        <main className="flex-1 overflow-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayoutShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter();
  const pathname = usePathname();
  const [role, setRole] = useState<UserRole | null>(null);
  const [userName, setUserName] = useState("");

  useEffect(() => {
    const storedRole = getRoleFromStorage();
    if (!storedRole || storedRole === "tamu") {
      router.replace(storedRole === "tamu" ? "/guest" : "/login");
      return;
    }
    if (!canAccess(storedRole, pathname)) {
      router.replace("/dashboard");
      return;
    }
    const currentUser = getCurrentUserFromStorage();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRole(storedRole);
    setUserName(currentUser?.name ?? (storedRole === "admin" ? "Administrator" : "Petambak"));
  }, [pathname, router]);

  if (!role) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const pageTitle = PAGE_TITLES[pathname] ?? "Dashboard";

  return (
    <PetambakModeProvider>
      <DashboardShell role={role} userName={userName} pageTitle={pageTitle}>
        {children}
      </DashboardShell>
    </PetambakModeProvider>
  );
}
