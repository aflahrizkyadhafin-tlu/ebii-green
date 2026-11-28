"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Activity, BarChart3, Brain, Zap, Users, Settings,
  Droplets, Target, CalendarDays, Radio, Bell, Wrench, ClipboardList, Wallet, ShieldCheck, LockKeyhole, BookOpen,
} from "lucide-react";
import { UserRole, ROLE_LABELS } from "@/lib/roleAccess";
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

const groups = [
  { id: "main", label: "Dashboard", icon: <LayoutDashboard className="h-5 w-5" /> },
  { id: "ai", label: "Analisis AI", icon: <Brain className="h-5 w-5" /> },
  { id: "advanced", label: "Operasional", icon: <ClipboardList className="h-5 w-5" /> },
  { id: "admin", label: "Administrasi", icon: <Users className="h-5 w-5" /> },
];

export default function Sidebar({ role, collapsed = false }: { role: UserRole; collapsed?: boolean }) {
  const pathname = usePathname();
  const { t } = usePreferences();
  const items = NAV_ITEMS.filter(item => item.roles.includes(role));
  return <aside className="dashboard-sidebar" data-collapsed={collapsed} aria-label={t("Navigasi dashboard")}>
    {collapsed && <div className="dashboard-rail">
      <Link href="/dashboard" aria-label="EBII Green System · Dashboard" className="dashboard-rail-brand"><Image src="/ebii-icon-192.png" alt="" width={40} height={40} /></Link>
      <nav aria-label={t("Menu")} data-guide={role === "petambak" ? "farmer-navigation" : undefined} className="dashboard-mini-nav">
        {groups.map(group => {
          const entries = items.filter(item => item.group === group.id);
          return entries.length ? <div key={group.id} role="group" aria-label={t(group.label)} className="dashboard-mini-group">
            {entries.map(item => <Link key={item.href} href={item.href} title={t(item.label)} aria-label={t(item.label)} aria-current={pathname === item.href ? "page" : undefined} className="dashboard-rail-link">{item.icon}</Link>)}
          </div> : null;
        })}
      </nav>
    </div>}
    {!collapsed && <div className="dashboard-sidebar-panel">
      <Link href="/dashboard" aria-label="EBII Green System · Dashboard" className="dashboard-sidebar-brand"><BrandLogo className="w-36" /></Link>
      <nav className="dashboard-navigation" data-guide={role === "petambak" ? "farmer-navigation" : undefined} aria-label={t("Menu dashboard")}>
        {groups.filter(group => items.some(item => item.group === group.id)).map(group => <section key={group.id} className="dashboard-nav-group">
          <h2><Text>{group.label}</Text></h2>
          {items.filter(item => item.group === group.id).map(item => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className="dashboard-nav-link"><span className="dashboard-nav-icon" aria-hidden="true">{item.icon}</span><span><Text>{item.label}</Text></span></Link>)}
        </section>)}
      </nav>
      <div className="dashboard-sidebar-status">
        <span className="dashboard-sidebar-status-dot" aria-hidden="true" />
        <div className="min-w-0">
          <strong>{t(ROLE_LABELS[role])}</strong>
          <small>EBII Green System</small>
        </div>
      </div>
    </div>}
  </aside>;
}
