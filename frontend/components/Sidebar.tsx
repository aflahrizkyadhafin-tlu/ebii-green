"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Activity, BarChart3, Brain, Zap, Users, Settings,
  Leaf, ChevronLeft, ChevronRight, ChevronDown, Droplets, Target, CalendarDays, Radio, Bell, Wrench, ClipboardList, Wallet, ShieldCheck, LockKeyhole, BookOpen,
} from "lucide-react";
import { UserRole, ROLE_LABELS } from "@/lib/roleAccess";
import { useState } from "react";
import BrandLogo from "./BrandLogo";
import { Text, usePreferences } from "./PreferencesProvider";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
  group: "main" | "ai" | "admin" | "advanced";
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard",                   label: "Dashboard",         icon: <LayoutDashboard className="w-5 h-5" />, roles: ["admin", "petambak"], group: "main"  },
  { href: "/dashboard/sensors",           label: "Monitoring Sensor", icon: <Activity className="w-5 h-5" />,       roles: ["admin", "petambak"], group: "main"  },
  { href: "/dashboard/graphs", label: "Grafik Gabungan", icon: <BarChart3 className="w-5 h-5" />, roles: ["admin", "petambak"], group: "main" },
  { href: "/dashboard/energy",            label: "Energi & Karbon",  icon: <Zap className="w-5 h-5" />,            roles: ["admin", "petambak"], group: "main"  },
  { href: "/dashboard/settings",          label: "Threshold Sensor", icon: <Settings className="w-5 h-5" />,       roles: ["admin", "petambak"], group: "main"  },
  { href: "/dashboard/water-quality-guide", label: "Panduan Kualitas Air", icon: <BookOpen className="w-5 h-5" />, roles: ["admin", "petambak"], group: "main" },
  { href: "/dashboard/devices", label:"Perangkat & IoT", icon:<Radio className="w-5 h-5"/>,roles:["admin","petambak"],group:"advanced" },
  { href: "/dashboard/alerts", label:"Pusat Alarm", icon:<Bell className="w-5 h-5"/>,roles:["admin","petambak"],group:"advanced" },
  { href: "/dashboard/aerators", label:"Aerator Intelligence", icon:<Zap className="w-5 h-5"/>,roles:["admin","petambak"],group:"advanced" },
  { href: "/dashboard/logbook", label:"Logbook Budidaya", icon:<ClipboardList className="w-5 h-5"/>,roles:["admin","petambak"],group:"advanced" },
  { href: "/dashboard/costs", label:"Biaya Operasional", icon:<Wallet className="w-5 h-5"/>,roles:["admin","petambak"],group:"advanced" },
  { href: "/dashboard/maintenance", label:"Kalibrasi & Perawatan", icon:<Wrench className="w-5 h-5"/>,roles:["admin","petambak"],group:"advanced" },
  { href: "/dashboard/ai-evaluation", label:"Evaluasi AI", icon:<ShieldCheck className="w-5 h-5"/>,roles:["admin","petambak"],group:"advanced" },
  { href: "/dashboard/account", label:"Keamanan Akun", icon:<LockKeyhole className="w-5 h-5"/>,roles:["admin","petambak"],group:"advanced" },
  { href: "/dashboard/guide", label:"Panduan Petambak", icon:<BookOpen className="w-5 h-5"/>,roles:["petambak"],group:"advanced" },
  { href: "/dashboard/ai-recommendation", label: "Rekomendasi",      icon: <Brain className="w-5 h-5" />,          roles: ["admin", "petambak"], group: "ai"    },
  { href: "/dashboard/ai-prediction",     label: "Prediksi Saat Ini", icon: <Target className="w-5 h-5" />,        roles: ["admin", "petambak"], group: "ai"    },
  { href: "/dashboard/ai-forecast",       label: "Peramalan",        icon: <CalendarDays className="w-5 h-5" />,   roles: ["admin", "petambak"], group: "ai"    },
  { href: "/dashboard/ai-baseline", label: "Baseline Model", icon: <BarChart3 className="w-5 h-5" />, roles: ["admin"], group: "ai" },
  { href: "/dashboard/ponds",             label: "Mitra & Kolam/Tambak", icon: <Droplets className="w-5 h-5" />,       roles: ["admin"],             group: "admin" },
  { href: "/dashboard/users",             label: "Manajemen User",   icon: <Users className="w-5 h-5" />,          roles: ["admin"],             group: "admin" },
];

export default function Sidebar({ role }: { role: UserRole }) {
  const pathname  = usePathname();
  const { t } = usePreferences();
  const [collapsed, setCollapsed] = useState(false);

  const filteredNav = NAV_ITEMS.filter((item) => item.roles.includes(role));
  const mainNav     = filteredNav.filter((item) => item.group === "main");
  const aiNav       = filteredNav.filter((item) => item.group === "ai");
  const adminNav    = filteredNav.filter((item) => item.group === "admin");
  const advancedNav = filteredNav.filter((item) => item.group === "advanced");

  const linkClass = (href: string) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
      pathname === href
        ? "bg-linear-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-900/30"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    } ${collapsed ? "justify-center" : ""}`;

  return (
    <aside
      className={`hidden lg:flex sticky top-0 h-screen flex-col bg-white text-slate-900 transition-all duration-300 ${
        collapsed ? "w-[68px]" : "w-60"
      } min-h-screen relative shrink-0 border-r border-slate-200`}
    >
      {/* Logo */}
      <Link href="/dashboard" aria-label="EBII Green System · Dashboard" className="block border-b border-slate-200 px-2 py-2">
        <BrandLogo className={collapsed ? "w-full" : "w-52 mx-auto"} />
      </Link>

      {/* Role chip */}
      {!collapsed && (
        <div className="mx-3 mt-3 px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
          <span className="text-[10px] text-slate-600 uppercase tracking-wider font-medium"><Text>Mode</Text></span>
          <span className={`text-[11px] font-semibold ${role === "admin" ? "text-violet-700" : "text-teal-700"}`}>
            {t(ROLE_LABELS[role])}
          </span>
        </div>
      )}

      {/* Nav */}
      <nav data-guide={role === "petambak" ? "farmer-navigation" : undefined} aria-label={t("Navigasi dashboard")} className="flex-1 overflow-y-auto py-4 px-2">
        {!collapsed && (
          <p className="px-3 text-[10px] text-slate-600 uppercase tracking-wider font-semibold mb-2"><Text>Menu</Text></p>
        )}
        <div className="space-y-0.5">
          {mainNav.map((item) => (
            <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} title={collapsed ? t(item.label) : undefined} className={linkClass(item.href)}>
              <span className="shrink-0">{item.icon}</span>
              {!collapsed && <span className="truncate"><Text>{item.label}</Text></span>}
            </Link>
          ))}
        </div>

        <div className="mt-5">
          {!collapsed && (
            <p className="px-3 text-[10px] text-slate-600 uppercase tracking-wider font-semibold mb-2"><Text>AI</Text></p>
          )}
          {collapsed && <div className="my-3 border-t border-slate-800/60" />}
          <div className="space-y-0.5">
            {aiNav.map((item) => (
              <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} title={collapsed ? t(item.label) : undefined} className={linkClass(item.href)}>
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate"><Text>{item.label}</Text></span>}
              </Link>
            ))}
          </div>
        </div>

        {adminNav.length > 0 && (
          <div className="mt-5">
            {!collapsed && (
              <p className="px-3 text-[10px] text-slate-600 uppercase tracking-wider font-semibold mb-2"><Text>Admin Tools</Text></p>
            )}
            {collapsed && <div className="my-3 border-t border-slate-800/60" />}
            <div className="space-y-0.5">
              {adminNav.map((item) => (
                <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} title={collapsed ? t(item.label) : undefined} className={linkClass(item.href)}>
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate"><Text>{item.label}</Text></span>}
                </Link>
              ))}
            </div>
          </div>
        )}

        <details key={pathname} open={advancedNav.some((item) => item.href === pathname)} className="group mt-5 border-t border-slate-200 pt-3">
          <summary title={collapsed ? t("Lanjutan") : undefined} className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">
            <Settings className="h-5 w-5 shrink-0" />
            {!collapsed && <span className="flex-1"><Text>Lanjutan</Text></span>}
            {!collapsed && <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />}
          </summary>
          <div className="mt-1 space-y-0.5">
            {advancedNav.map((item) => (
              <Link key={item.href} href={item.href} title={collapsed ? t(item.label) : undefined} aria-current={pathname === item.href ? "page" : undefined} className={linkClass(item.href)}>
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate"><Text>{item.label}</Text></span>}
              </Link>
            ))}
          </div>
        </details>
      </nav>

      {/* Eco badge */}
      {!collapsed && (
        <div className="mx-3 mb-5 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <div className="flex items-center gap-2 mb-1.5">
            <Leaf className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-xs font-semibold text-emerald-700"><Text>Eco Smart</Text></span>
            <span className="ml-auto w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed"><Text>Kolam/Tambak cerdas berbasis IoT & AI</Text></p>
        </div>
      )}

      {/* Collapse button */}
      <button
        type="button"
        aria-label={t(collapsed ? "Perluas navigasi" : "Ringkas navigasi")}
        aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3.5 top-[4.5rem] w-7 h-7 bg-white border border-slate-200 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors shadow-lg z-10"
      >
        <Text>{collapsed
          ? <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          : <ChevronLeft  className="w-3.5 h-3.5 text-slate-400" />
        }</Text>
      </button>
    </aside>
  );
}
