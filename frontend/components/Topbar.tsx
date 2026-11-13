"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Bell, BookOpen, CalendarDays, ChevronsLeft, ChevronsRight, Layers, LayoutDashboard, LogOut, Menu, Search } from "lucide-react";
import { NAV_ITEMS } from "./Sidebar";
import BrandLogo from "./BrandLogo";
import PreferenceControls from "./PreferenceControls";
import { Text, usePreferences } from "./PreferencesProvider";
import { useOperations } from "@/lib/operations-context";
import { UserRole, ROLE_LABELS } from "@/lib/roleAccess";
import { clearAuthenticatedSession } from "@/lib/authSession";
import type { PetambakMode } from "@/lib/petambakModeContext";

interface TopbarProps {
  role: UserRole;
  userName?: string;
  pageTitle?: string;
  petambakMode?: PetambakMode;
  onModeToggle?: () => void;
  sidebarCollapsed?: boolean;
  onSidebarToggle?: () => void;
}

export default function Topbar({ role, userName, pageTitle, petambakMode, onModeToggle, sidebarCollapsed, onSidebarToggle }: TopbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = usePreferences();
  const { data, error, realtime, realtimeEnabled, realtimeError, setRealtimeEnabled, refresh, setUpdatesActive } = useOperations();
  const [logoutError, setLogoutError] = useState("");
  const [query, setQuery] = useState(""), [searchOpen, setSearchOpen] = useState(false);
  const menu = NAV_ITEMS.filter(item => item.roles.includes(role));
  const searchResults = menu.filter(item => t(item.label).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const alarms = data?.alarms.filter(alarm => alarm.active && !alarm.acknowledgedAt).length ?? 0;
  const connection = error ? "Koneksi terganggu" : realtimeEnabled && realtime ? "Realtime MQTT" : realtimeEnabled ? "MQTT menghubungkan · HTTPS 30 dtk" : "HTTPS · 30 detik";
  const modeLabel = petambakMode === "simple" ? "Tampilan Detail" : "Tampilan Sederhana";
  const initials = userName?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase() || t(ROLE_LABELS[role])[0];
  async function logout() {
    setUpdatesActive(false);
    try { await clearAuthenticatedSession(); router.push("/"); router.refresh(); }
    catch { setUpdatesActive(true); setLogoutError("Gagal keluar. Coba lagi."); }
  }

  return <header className="dashboard-topbar">
    <div className="dashboard-topbar-start">
      {onSidebarToggle && <button type="button" className="dashboard-icon-button dashboard-collapse" aria-label={t(sidebarCollapsed ? "Perluas navigasi" : "Ringkas navigasi")} aria-expanded={!sidebarCollapsed} onClick={onSidebarToggle}>
        {sidebarCollapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
      </button>}
      <Link href="/dashboard" aria-label="EBII Green System · Dashboard" className="dashboard-mobile-brand"><BrandLogo className="w-16" /></Link>
      <form role="search" className="dashboard-search" onSubmit={event => { event.preventDefault(); if (searchResults[0]) { router.push(searchResults[0].href); setSearchOpen(false); setQuery(""); } }}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }} onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); setSearchOpen(false); } }}>
        <Search aria-hidden="true" />
        <label className="sr-only" htmlFor="dashboard-menu-search"><Text>Cari menu</Text></label>
        <input id="dashboard-menu-search" type="search" autoComplete="off" value={query} placeholder={t("Cari menu…")} onFocus={() => setSearchOpen(true)} onChange={event => { setQuery(event.target.value); setSearchOpen(true); }} />
        {searchOpen && <div className="dashboard-search-results" aria-label={t("Hasil pencarian menu")}>
          {searchResults.length ? searchResults.map(item => <Link key={item.href} href={item.href} onClick={() => { setSearchOpen(false); setQuery(""); }}>{item.icon}<Text>{item.label}</Text></Link>) : <p role="status" className="p-3 text-sm"><Text>Menu tidak ditemukan.</Text></p>}
        </div>}
      </form>
    </div>

    <div className="dashboard-topbar-actions">
      <div className="dashboard-desktop-preferences"><PreferenceControls variant="dashboard" /></div>
      <details key={pageTitle} className="dashboard-mobile-menu" data-guide={role === "petambak" ? "farmer-navigation" : undefined}>
        <summary aria-label={t("Menu")}><Menu className="h-4 w-4" /><span className="dashboard-menu-label"><Text>Menu</Text></span></summary>
        <nav aria-label={t("Menu dashboard")}><div className="dashboard-mobile-preferences"><PreferenceControls variant="dashboard" /></div>{menu.map(item => <Link key={item.href} href={item.href} className="dashboard-nav-link" aria-current={item.href === pathname ? "page" : undefined}
          onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>{item.icon}<Text>{item.label}</Text></Link>)}
          <button type="button" className="dashboard-mobile-logout dashboard-nav-link w-full" onClick={() => void logout()}><LogOut className="h-4 w-4" /><Text>Keluar</Text></button>
        </nav>
      </details>
      {petambakMode && onModeToggle && <button type="button" aria-label={t(modeLabel)} onClick={onModeToggle} className="dashboard-mode-toggle" title={t(modeLabel)}>
        {petambakMode === "simple" ? <Layers className="h-4 w-4" /> : <LayoutDashboard className="h-4 w-4" />}<span className="dashboard-mode-label"><Text>{modeLabel}</Text></span>
      </button>}
      <button type="button" data-testid="realtime-toggle" className="dashboard-live" aria-label={t("Realtime MQTT")} aria-pressed={realtimeEnabled}
        title={t(realtimeError || (realtimeEnabled ? "Klik untuk beralih ke HTTPS setiap 30 detik." : "Klik untuk mengaktifkan realtime MQTT."))}
        onClick={() => { setRealtimeEnabled(!realtimeEnabled); if (realtimeEnabled) void refresh(); }}>
        <span className="dashboard-live-dot" data-live={Boolean(realtime && realtimeEnabled && !error)} />
        <span className="dashboard-live-full"><Text>{connection}</Text></span><span className="dashboard-live-short">{realtimeEnabled && realtime && !error ? "MQTT" : "30s"}</span>
      </button>
      <Link href="/dashboard/alerts" aria-label={t("Buka pusat alarm")} className="dashboard-icon-button dashboard-alarm" title={t("Pusat Alarm")}><Bell className="h-5 w-5" />{alarms > 0 && <span className="dashboard-alarm-count">{alarms > 99 ? "99+" : alarms}</span>}</Link>
      <Link href="/dashboard/logbook" aria-label={t("Logbook Budidaya")} title={t("Logbook Budidaya")} className="dashboard-icon-button dashboard-calendar"><CalendarDays className="h-5 w-5" /></Link>
      {role === "petambak" && <Link href="/dashboard/guide" data-guide-link aria-label={t("Panduan")} title={t("Panduan")} className="dashboard-icon-button"><BookOpen className="h-5 w-5" /></Link>}
      <Link href="/dashboard/account" aria-label={t("Keamanan Akun")} className="dashboard-profile"><span className="dashboard-profile-name"><strong>{userName}</strong><small>{t(ROLE_LABELS[role])}</small></span><span className="dashboard-avatar" aria-hidden="true">{initials}</span></Link>
      <button type="button" aria-label={t("Keluar")} title={t("Keluar")} onClick={() => void logout()} className="dashboard-icon-button dashboard-logout"><LogOut className="h-4 w-4" /><span className="dashboard-logout-label"><Text>Keluar</Text></span></button>
    </div>
    {logoutError && <p role="alert" className="w-full text-xs text-red-700"><Text>{logoutError}</Text></p>}
  </header>;
}
