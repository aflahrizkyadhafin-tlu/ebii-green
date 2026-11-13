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
  const activeGroup = items.find(item => item.href === pathname)?.group;
  return <aside className="dashboard-sidebar" data-collapsed={collapsed} aria-label={t("Navigasi dashboard")}>
    <div className="dashboard-rail">
      <Link href="/dashboard" aria-label="EBII Green System · Dashboard" className="dashboard-rail-brand"><Image src="/ebii-icon-192.png" alt="" width={40} height={40} /></Link>
      {collapsed ? <nav aria-label={t("Menu")} data-guide={role === "petambak" ? "farmer-navigation" : undefined} className="dashboard-mini-nav">
        {groups.map(group => {
          const entries = items.filter(item => item.group === group.id);
          return entries.length ? <div key={group.id} role="group" aria-label={t(group.label)} className="dashboard-mini-group">
            {entries.map(item => <Link key={item.href} href={item.href} title={t(item.label)} aria-label={t(item.label)} aria-current={pathname === item.href ? "page" : undefined} className="dashboard-rail-link">{item.icon}</Link>)}
          </div> : null;
        })}
      </nav> : <>
        <nav aria-label={t("Akses cepat")}>{groups.filter(group => items.some(item => item.group === group.id)).map(group =>
          <Link key={group.id} href={items.find(item => item.group === group.id)!.href} aria-label={t(group.label)} title={t(group.label)} aria-current={group.id === activeGroup ? "location" : undefined} className="dashboard-rail-link">{group.icon}</Link>
        )}</nav>
        <Link href="/dashboard/account" aria-label={t("Keamanan Akun")} title={t("Keamanan Akun")} className="dashboard-rail-link mb-4 mt-auto"><LockKeyhole className="h-5 w-5" /></Link>
      </>}
    </div>
    {!collapsed && <div className="dashboard-sidebar-panel">
      <Link href="/dashboard" aria-label="EBII Green System · Dashboard" className="dashboard-sidebar-brand"><BrandLogo className="w-36" /></Link>
      <nav className="dashboard-navigation" data-guide={role === "petambak" ? "farmer-navigation" : undefined} aria-label={t("Menu dashboard")}>
        {groups.filter(group => items.some(item => item.group === group.id)).map(group => <section key={group.id} className="dashboard-nav-group">
          <h2><Text>{group.label}</Text></h2>
          {items.filter(item => item.group === group.id).map(item => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className="dashboard-nav-link"><span className="shrink-0">{item.icon}</span><span><Text>{item.label}</Text></span></Link>)}
        </section>)}
      </nav>
      <div className="dashboard-sidebar-help"><strong><Text>Panduan Kualitas Air</Text></strong><p><Text>Batas parameter dan tindak lanjut sesuai komoditas.</Text></p><Link href="/dashboard/water-quality-guide"><BookOpen className="h-4 w-4" /><Text>Buka panduan</Text></Link></div>
      <p className="mb-3 text-center text-xs">{t(ROLE_LABELS[role])} · EBII Green System</p>
    </div>}
  </aside>;
}
