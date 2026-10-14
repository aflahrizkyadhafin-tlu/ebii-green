"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { NAV_ITEMS } from "./Sidebar";
import BrandLogo from "./BrandLogo";
import PreferenceControls from "./PreferenceControls";
import { Text, usePreferences } from "./PreferencesProvider";
import { useOperations } from "@/lib/operations-context";
import {
  LogOut,
  Bell,
  User,
  ChevronRight,
  LayoutDashboard,
  Layers,
  BookOpen,
} from "lucide-react";
import { UserRole, ROLE_LABELS } from "@/lib/roleAccess";
import { clearAuthenticatedSession } from "@/lib/authSession";
import type { PetambakMode } from "@/lib/petambakModeContext";

interface TopbarProps {
  role: UserRole;
  userName?: string;
  pageTitle?: string;
  petambakMode?: PetambakMode;
  onModeToggle?: () => void;
}

export default function Topbar({
  role,
  userName,
  pageTitle,
  petambakMode,
  onModeToggle,
}: TopbarProps) {
  const router = useRouter();
  const { t } = usePreferences();
  const { data, error, realtime, realtimeEnabled, realtimeError, setRealtimeEnabled, refresh, setUpdatesActive } = useOperations();
  const [logoutError, setLogoutError] = useState("");

  const handleLogout = async () => {
    setUpdatesActive(false);
    try {
      await clearAuthenticatedSession();
      router.push("/");
      router.refresh();
    } catch {
      setUpdatesActive(true);
      setLogoutError("Gagal keluar. Coba lagi.");
    }
  };

  const roleStyle =
    role === "admin"
      ? "bg-violet-100 text-violet-700 border-violet-200"
      : role === "petambak"
        ? "bg-teal-100 text-teal-700 border-teal-200"
        : "bg-gray-100 text-gray-600 border-gray-200";

  return (
    <header className="bg-white border-b border-gray-100 px-3 sm:px-5 py-3 flex items-center justify-between gap-2 shadow-sm shrink-0">
      {/* Breadcrumb */}
      <div className="flex shrink-0 items-center gap-1.5 xl:min-w-0 xl:flex-1 xl:shrink">
        <Link href="/dashboard" aria-label="EBII Green System · Dashboard" className="shrink-0">
          <BrandLogo className="w-14 sm:w-28" />
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-gray-300 hidden xl:block" />
        <span className="hidden xl:block min-w-0 truncate text-sm font-semibold text-gray-800">
          {t(pageTitle ?? "Dashboard")}
        </span>
        {petambakMode && role !== "petambak" && (
          <>
            <ChevronRight className="hidden xl:block w-3 h-3 text-gray-200" />
            <span
              className={`hidden xl:inline-flex shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                petambakMode === "simple"
                  ? "bg-teal-50 text-teal-600 border-teal-200"
                  : "bg-gray-50 text-gray-500 border-gray-200"
              }`}
            >
              <Text>{petambakMode === "simple"
                ? "Tampilan Sederhana"
                : "Tampilan Detail"}</Text>
            </span>
          </>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1 sm:gap-2 xl:flex-none xl:flex-nowrap">
        <PreferenceControls />
        {role === "petambak" && <Link href="/dashboard/guide" data-guide-link aria-label={t("Panduan")} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold text-teal-700"><BookOpen className="h-4 w-4" /><span className="hidden sm:inline"><Text>Panduan</Text></span></Link>}
        <details data-guide={role === "petambak" ? "farmer-navigation" : undefined} key={pageTitle} className={`relative ${role === "petambak" && petambakMode === "simple" ? "" : "lg:hidden"}`}>
          <summary className="cursor-pointer rounded-lg border border-gray-200 px-2 sm:px-3 py-2 text-xs font-semibold text-slate-600"><Text>
            Menu
          </Text></summary>
          <nav className="fixed inset-x-4 top-16 z-50 max-h-[75vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-64">
            {NAV_ITEMS.filter((item) => item.roles.includes(role)).map(
              (item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(event) =>
                    event.currentTarget
                      .closest("details")
                      ?.removeAttribute("open")
                  }
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-teal-50"
                >
                  {item.icon}
                  <Text>{item.label}</Text>
                </Link>
              ),
            )}
          </nav>
        </details>
        {logoutError && (
          <span role="alert" className="text-xs text-red-600">
            <Text>{logoutError}</Text>
          </span>
        )}
        {/* Petambak mode toggle */}
        {petambakMode && onModeToggle && (
          <button
            aria-label={t(petambakMode === "simple" ? "Tampilan Detail" : "Tampilan Sederhana")}
            onClick={onModeToggle}
            className={`flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              petambakMode === "simple"
                ? "bg-slate-800 text-white border-slate-700 hover:bg-slate-700 shadow-sm"
                : "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100"
            }`}
          >
            {petambakMode === "simple" ? (
              <>
                <Layers className="w-3 h-3" /> <span className="hidden sm:inline"><Text>Tampilan Detail</Text></span>
              </>
            ) : (
              <>
              <LayoutDashboard className="w-3 h-3" /> <span className="hidden sm:inline"><Text>Tampilan Sederhana</Text></span>
              </>
            )}
          </button>
        )}

        {/* Live indicator */}
        <button type="button" data-testid="realtime-toggle" aria-label={t("Realtime MQTT")}
          aria-pressed={realtimeEnabled} title={t(realtimeError || (realtimeEnabled
            ? "Klik untuk beralih ke HTTPS setiap 30 detik." : "Klik untuk mengaktifkan realtime MQTT."))}
          onClick={() => { setRealtimeEnabled(!realtimeEnabled); if (realtimeEnabled) void refresh(); }}
          className={`flex items-center gap-1.5 rounded-xl border px-2 py-2 text-[10px] font-semibold sm:px-3 ${realtime && realtimeEnabled ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${realtime && realtimeEnabled ? "animate-pulse bg-emerald-500" : "bg-slate-400"}`} />
          <span className="hidden sm:inline"><Text>{error ? "Koneksi terganggu" : realtimeEnabled && realtime ? "Realtime MQTT" : realtimeEnabled ? "MQTT menghubungkan · HTTPS 30 dtk" : "HTTPS · 30 detik"}</Text></span>
          <span className="sm:hidden">{realtimeEnabled && realtime ? "MQTT" : "30s"}</span>
        </button>

        {/* Notification */}
        <Link
          href="/dashboard/alerts"
          aria-label={t("Buka pusat alarm")}
          className="hidden sm:inline-flex relative p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
        >
          <Bell className="w-4 h-4" />
          {data?.alarms.some((a) => a.active && !a.acknowledgedAt) && (
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full" />
          )}
        </Link>

        {/* Role badge */}
        <span
          className={`hidden lg:inline-flex text-[11px] font-semibold px-2.5 py-1 rounded-full border ${roleStyle}`}
        >
          {t(ROLE_LABELS[role])}
        </span>

        <div className="hidden lg:block w-px h-5 bg-gray-100 mx-0.5" />

        {/* User avatar + name */}
        <Link href="/dashboard/account" aria-label={t("Keamanan Akun")} className="hidden lg:flex items-center gap-2">
          <div className="w-8 h-8 bg-linear-to-br from-teal-500 to-emerald-500 rounded-full flex items-center justify-center shadow-sm shrink-0">
            <User className="w-4 h-4 text-white" />
          </div>
          {userName && (
            <span className="text-sm text-gray-700 font-medium hidden md:block max-w-35 truncate">
              {userName}
            </span>
          )}
        </Link>

        {/* Logout */}
        <button
          aria-label={t("Keluar")}
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-600 hover:bg-red-50 px-2 sm:px-3 py-1.5 rounded-lg transition-all border border-transparent hover:border-red-100"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:block font-medium"><Text>Keluar</Text></span>
        </button>
      </div>
    </header>
  );
}
