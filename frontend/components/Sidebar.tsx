"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Activity, Brain, Zap, Users, Settings,
  Leaf, ChevronLeft, ChevronRight, Droplets, Target, CalendarDays,
} from "lucide-react";
import { UserRole, ROLE_LABELS } from "@/lib/roleAccess";
import { useState } from "react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
  group: "main" | "ai" | "admin";
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard",                   label: "Dashboard",         icon: <LayoutDashboard className="w-5 h-5" />, roles: ["admin", "petambak"], group: "main"  },
  { href: "/dashboard/sensors",           label: "Monitoring Sensor", icon: <Activity className="w-5 h-5" />,       roles: ["admin", "petambak"], group: "main"  },
  { href: "/dashboard/energy",            label: "Energi & Karbon",  icon: <Zap className="w-5 h-5" />,            roles: ["admin", "petambak"], group: "main"  },
  { href: "/dashboard/settings",          label: "Threshold Sensor", icon: <Settings className="w-5 h-5" />,       roles: ["admin", "petambak"], group: "main"  },
  { href: "/dashboard/ai-recommendation", label: "Rekomendasi",      icon: <Brain className="w-5 h-5" />,          roles: ["admin", "petambak"], group: "ai"    },
  { href: "/dashboard/ai-prediction",     label: "Prediksi Saat Ini", icon: <Target className="w-5 h-5" />,        roles: ["admin", "petambak"], group: "ai"    },
  { href: "/dashboard/ai-forecast",       label: "Peramalan",        icon: <CalendarDays className="w-5 h-5" />,   roles: ["admin", "petambak"], group: "ai"    },
  { href: "/dashboard/ponds",             label: "Manajemen Tambak", icon: <Droplets className="w-5 h-5" />,       roles: ["admin"],             group: "admin" },
  { href: "/dashboard/users",             label: "Manajemen User",   icon: <Users className="w-5 h-5" />,          roles: ["admin"],             group: "admin" },
];

export default function Sidebar({ role }: { role: UserRole }) {
  const pathname  = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  const filteredNav = NAV_ITEMS.filter((item) => item.roles.includes(role));
  const mainNav     = filteredNav.filter((item) => item.group === "main");
  const aiNav       = filteredNav.filter((item) => item.group === "ai");
  const adminNav    = filteredNav.filter((item) => item.group === "admin");

  const linkClass = (href: string) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
      pathname === href
        ? "bg-linear-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-900/30"
        : "text-slate-400 hover:bg-slate-800 hover:text-white"
    } ${collapsed ? "justify-center" : ""}`;

  return (
    <aside
      className={`hidden lg:flex flex-col bg-slate-950 text-white transition-all duration-300 ${
        collapsed ? "w-[68px]" : "w-60"
      } min-h-screen relative shrink-0 border-r border-slate-800/60`}
    >
      {/* Logo */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-slate-800/60 ${collapsed ? "justify-center" : ""}`}>
        <div className="shrink-0 w-9 h-9 bg-linear-to-br from-teal-400 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-teal-900/40">
          <Droplets className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-sm font-bold text-white tracking-wide leading-tight">EBII</p>
            <p className="text-[11px] text-slate-500 leading-tight mt-0.5">Green System</p>
          </div>
        )}
      </div>

      {/* Role chip */}
      {!collapsed && (
        <div className="mx-3 mt-3 px-3 py-1.5 bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-between">
          <span className="text-[10px] text-slate-600 uppercase tracking-wider font-medium">Mode</span>
          <span className={`text-[11px] font-semibold ${role === "admin" ? "text-violet-400" : "text-teal-400"}`}>
            {ROLE_LABELS[role]}
          </span>
        </div>
      )}

      {/* Nav */}
      <nav aria-label="Navigasi dashboard" className="flex-1 py-4 px-2">
        {!collapsed && (
          <p className="px-3 text-[10px] text-slate-600 uppercase tracking-wider font-semibold mb-2">Menu</p>
        )}
        <div className="space-y-0.5">
          {mainNav.map((item) => (
            <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} title={collapsed ? item.label : undefined} className={linkClass(item.href)}>
              <span className="shrink-0">{item.icon}</span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          ))}
        </div>

        <div className="mt-5">
          {!collapsed && (
            <p className="px-3 text-[10px] text-slate-600 uppercase tracking-wider font-semibold mb-2">AI</p>
          )}
          {collapsed && <div className="my-3 border-t border-slate-800/60" />}
          <div className="space-y-0.5">
            {aiNav.map((item) => (
              <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} title={collapsed ? item.label : undefined} className={linkClass(item.href)}>
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            ))}
          </div>
        </div>

        {adminNav.length > 0 && (
          <div className="mt-5">
            {!collapsed && (
              <p className="px-3 text-[10px] text-slate-600 uppercase tracking-wider font-semibold mb-2">Admin Tools</p>
            )}
            {collapsed && <div className="my-3 border-t border-slate-800/60" />}
            <div className="space-y-0.5">
              {adminNav.map((item) => (
                <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} title={collapsed ? item.label : undefined} className={linkClass(item.href)}>
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Eco badge */}
      {!collapsed && (
        <div className="mx-3 mb-5 p-3 bg-slate-900 rounded-xl border border-slate-800/60">
          <div className="flex items-center gap-2 mb-1.5">
            <Leaf className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-xs font-semibold text-emerald-400">Eco Smart</span>
            <span className="ml-auto w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">Tambak cerdas berbasis IoT & AI</p>
        </div>
      )}

      {/* Collapse button */}
      <button
        type="button"
        aria-label={collapsed ? "Perluas navigasi" : "Ringkas navigasi"}
        aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3.5 top-[4.5rem] w-7 h-7 bg-slate-900 border border-slate-700 rounded-full flex items-center justify-center hover:bg-slate-800 transition-colors shadow-lg z-10"
      >
        {collapsed
          ? <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          : <ChevronLeft  className="w-3.5 h-3.5 text-slate-400" />
        }
      </button>
    </aside>
  );
}
