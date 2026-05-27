"use client";

import { useRouter } from "next/navigation";
import { LogOut, Bell, User, ChevronRight, LayoutDashboard, Layers } from "lucide-react";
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

export default function Topbar({ role, userName, pageTitle, petambakMode, onModeToggle }: TopbarProps) {
  const router = useRouter();

  const handleLogout = () => {
    clearAuthenticatedSession();
    router.push("/");
  };

  const roleStyle =
    role === "admin"    ? "bg-violet-100 text-violet-700 border-violet-200" :
    role === "petambak" ? "bg-teal-100 text-teal-700 border-teal-200"       :
                          "bg-gray-100 text-gray-600 border-gray-200";

  return (
    <header className="bg-white border-b border-gray-100 px-5 py-3 flex items-center justify-between shadow-sm shrink-0">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-gray-400 font-medium hidden sm:block">EBII</span>
        <ChevronRight className="w-3.5 h-3.5 text-gray-300 hidden sm:block" />
        <span className="text-sm font-semibold text-gray-800">{pageTitle ?? "Dashboard"}</span>
        {petambakMode && (
          <>
            <ChevronRight className="w-3 h-3 text-gray-200" />
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
              petambakMode === "simple"
                ? "bg-teal-50 text-teal-600 border-teal-200"
                : "bg-gray-50 text-gray-500 border-gray-200"
            }`}>
              {petambakMode === "simple" ? "Tampilan Sederhana" : "Tampilan Detail"}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* Petambak mode toggle */}
        {petambakMode && onModeToggle && (
          <button
            onClick={onModeToggle}
            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              petambakMode === "simple"
                ? "bg-slate-800 text-white border-slate-700 hover:bg-slate-700 shadow-sm"
                : "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100"
            }`}
          >
            {petambakMode === "simple"
              ? <><Layers className="w-3 h-3" /> Tampilan Detail</>
              : <><LayoutDashboard className="w-3 h-3" /> Tampilan Sederhana</>
            }
          </button>
        )}

        {/* Live indicator */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-100 rounded-full">
          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wide">Live</span>
        </div>

        {/* Notification */}
        <button className="relative p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full" />
        </button>

        {/* Role badge */}
        <span className={`hidden sm:inline-flex text-[11px] font-semibold px-2.5 py-1 rounded-full border ${roleStyle}`}>
          {ROLE_LABELS[role]}
        </span>

        <div className="w-px h-5 bg-gray-100 mx-0.5" />

        {/* User avatar + name */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-linear-to-br from-teal-500 to-emerald-500 rounded-full flex items-center justify-center shadow-sm shrink-0">
            <User className="w-4 h-4 text-white" />
          </div>
          {userName && (
            <span className="text-sm text-gray-700 font-medium hidden md:block max-w-35 truncate">{userName}</span>
          )}
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-all border border-transparent hover:border-red-100"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:block font-medium">Keluar</span>
        </button>
      </div>
    </header>
  );
}
