"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Menu } from "lucide-react";
import BrandLogo from "./BrandLogo";
import PreferenceControls from "./PreferenceControls";
import { Text, usePreferences } from "./PreferencesProvider";

const NAV_ITEMS = [
  { href: "/", label: "Beranda" },
  { href: "/solusi", label: "Solusi" },
  { href: "/teknologi", label: "Teknologi" },
  { href: "/panduan", label: "Panduan Air" },
  { href: "/tentang", label: "Tentang" },
  { href: "/faq", label: "FAQ" },
] as const;

const HOME_ANCHORS = [
  { href: "#fitur", label: "Fitur" },
  { href: "#parameter", label: "Parameter" },
  { href: "#pemantauan", label: "Pemantauan" },
] as const;

export default function PublicHeader({ login = false }: { login?: boolean }) {
  const { t } = usePreferences();
  const pathname = usePathname() || "/";
  const isHome = pathname === "/";

  const closeMobileMenu = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("a")) {
      event.currentTarget.closest("details")?.removeAttribute("open");
    }
  };

  return (
    <header className="public-header">
      <a className="public-skip" href="#konten">
        <Text>Lewati ke konten</Text>
      </a>
      <div className="public-container public-header-nav">
        <nav className="public-header-main" aria-label={t("Navigasi utama")}>
          <Link href="/" className="public-brand-link" aria-label={t("EBII Green System · Beranda")}>
            <BrandLogo className="public-logo" />
          </Link>
          {!login && (
            <div className="public-desktop-nav">
              {NAV_ITEMS.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                    <Text>{item.label}</Text>
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        <div className="public-header-actions">
          <PreferenceControls />
          {login ? (
            <Link href="/" className="public-back" aria-label={t("Kembali ke beranda")}>
              <ArrowLeft size={18} aria-hidden="true" />
              <span>
                <Text>Beranda</Text>
              </span>
            </Link>
          ) : (
            <>
              <Link href="/login" className="public-button public-header-login">
                <Text>Masuk</Text>
              </Link>
              <details className="public-mobile-nav">
                <summary aria-label={t("Buka menu navigasi")}>
                  <Menu size={22} aria-hidden="true" />
                </summary>
                <nav aria-label={t("Navigasi ponsel")} onClick={closeMobileMenu}>
                  {NAV_ITEMS.map((item) => {
                    const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                    return (
                      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                        <Text>{item.label}</Text>
                      </Link>
                    );
                  })}
                  {isHome && (
                    <>
                      <div className="public-mobile-divider" aria-hidden="true" />
                      {HOME_ANCHORS.map((anchor) => (
                        <a key={anchor.href} href={anchor.href}>
                          <Text>{anchor.label}</Text>
                        </a>
                      ))}
                    </>
                  )}
                  <div className="public-mobile-divider" aria-hidden="true" />
                  <Link href="/kontak">
                    <Text>Hubungi Kami</Text>
                  </Link>
                  <Link href="/guest">
                    <Text>Lihat Demo Tamu</Text>
                  </Link>
                  <Link href="/login">
                    <Text>Masuk Dashboard</Text>
                  </Link>
                </nav>
              </details>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
