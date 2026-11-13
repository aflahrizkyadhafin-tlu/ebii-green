"use client";

import Link from "next/link";
import { ArrowLeft, Menu } from "lucide-react";
import BrandLogo from "./BrandLogo";
import PreferenceControls from "./PreferenceControls";
import { Text, usePreferences } from "./PreferencesProvider";

const sections = [["fitur", "Fitur"], ["parameter", "Parameter"], ["pemantauan", "Pemantauan"]];

export default function PublicHeader({ login = false }: { login?: boolean }) {
  const { t } = usePreferences();
  return <header className="public-header">
    <a className="public-skip" href="#konten"><Text>Lewati ke konten</Text></a>
    <div className="public-container public-header-inner">
      <Link href="/" aria-label={t("EBII Green System · Beranda")}><BrandLogo className="public-logo" /></Link>
      {!login && <nav className="public-desktop-nav" aria-label={t("Navigasi utama")}>
        {sections.map(([id, label]) => <a href={`#${id}`} key={id}><Text>{label}</Text></a>)}
      </nav>}
      <div className="public-header-actions">
        <PreferenceControls />
        {login ? <Link href="/" className="public-back" aria-label={t("Kembali ke beranda")}><ArrowLeft size={18} aria-hidden="true" /><span><Text>Beranda</Text></span></Link> : <>
          <Link href="/login" className="public-button public-header-login"><Text>Masuk</Text></Link>
          <details className="public-mobile-nav">
            <summary aria-label={t("Buka menu navigasi")}><Menu size={22} aria-hidden="true" /></summary>
            <nav aria-label={t("Navigasi ponsel")} onClick={(event) => {
              if ((event.target as HTMLElement).closest("a")) event.currentTarget.closest("details")?.removeAttribute("open");
            }}>
              {sections.map(([id, label]) => <a href={`#${id}`} key={id}><Text>{label}</Text></a>)}
              <Link href="/guest"><Text>Lihat Demo Tamu</Text></Link>
              <Link href="/login"><Text>Masuk Dashboard</Text></Link>
            </nav>
          </details>
        </>}
      </div>
    </div>
  </header>;
}
