"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BrainCircuit,
  ChevronDown,
  Layers,
  LineChart,
  Menu,
  TrendingUp,
  X,
} from "lucide-react";
import BrandLogo from "./BrandLogo";
import PreferenceControls from "./PreferenceControls";
import { Text, usePreferences } from "./PreferencesProvider";

const MONITORING_ITEMS = [
  { href: "/monitoring/sensor", label: "Monitoring Sensor", desc: "Parameter terkini & status kolam", icon: Activity },
  { href: "/monitoring/grafik", label: "Grafik Gabungan", desc: "Perbandingan tren & statistik", icon: LineChart },
] as const;

const FITUR_ITEMS = [
  { href: "/fitur", label: "Fitur", desc: "Semua modul & pratinjau interaktif", icon: Layers },
  { href: "/fitur/rekomendasi-ai", label: "Rekomendasi & AI", desc: "Saran tindakan berbasis kondisi & aturan", icon: BrainCircuit },
  { href: "/fitur/prediksi-peramalan", label: "Prediksi & Peramalan", desc: "Estimasi snapshot & proyeksi tren parameter", icon: TrendingUp },
] as const;

const DROPDOWN_MENUS: Record<
  string,
  {
    activeCheck: (pathname: string) => boolean;
    items: readonly { href: string; label: string; desc: string; icon: ComponentType<{ size?: number }> }[];
  }
> = {
  Monitoring: {
    activeCheck: (path) => path.startsWith("/monitoring"),
    items: MONITORING_ITEMS,
  },
  Fitur: {
    activeCheck: (path) => path === "/fitur" || path.startsWith("/fitur/"),
    items: FITUR_ITEMS,
  },
};

const NAV_ITEMS = [
  { hash: "#konten", href: "/", label: "Beranda", chevron: false },
  { hash: null, href: "/tentang", label: "Tentang EBII", chevron: false },
  { hash: null, href: "/teknologi", label: "Teknologi", chevron: false },
  { hash: null, href: "/monitoring/sensor", label: "Monitoring", chevron: true },
  { hash: null, href: "/fitur", label: "Fitur", chevron: true },
  { hash: null, href: "/panduan", label: "Panduan", chevron: false },
] as const;

const HOME_ANCHORS = [
  { href: "#pemantauan", label: "Pemantauan" },
  { href: "#parameter", label: "Parameter" },
  { href: "#faq", label: "FAQ" },
] as const;

export default function PublicHeader({ login = false }: { login?: boolean }) {
  const { t, setLanguage } = usePreferences();
  const pathname = usePathname() || "/";
  const isHome = pathname === "/";
  const heroHeader = !login;
  const [activeHash, setActiveHash] = useState("#konten");
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    if (document.cookie.split(";").some((entry) => entry.trim().startsWith("ebii_language="))) return;
    const task = setTimeout(() => setLanguage("id"), 0);
    return () => clearTimeout(task);
  }, [setLanguage]);

  useEffect(() => {
    if (login) return;
    lastScrollY.current = window.scrollY;

    const updateScrollSpy = (currentY: number) => {
      if (!isHome) return;
      if (currentY <= 24) setActiveHash("#konten");
    };

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      updateScrollSpy(currentY);
      if (currentY <= 24) {
        setHidden(false);
        setScrolled(false);
        lastScrollY.current = currentY;
        return;
      }
      if (currentY > lastScrollY.current + 6) {
        if (currentY > 64) setHidden(true);
        lastScrollY.current = currentY;
      } else if (currentY < lastScrollY.current - 6) {
        setHidden(false);
        setScrolled(currentY > 64);
        lastScrollY.current = currentY;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [login, isHome]);

  useEffect(() => {
    const closeDropdowns = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      const target = event instanceof MouseEvent ? (event.target as Node | null) : null;
      document.querySelectorAll("details.public-nav-dropdown[open]").forEach((el) => {
        if (!target || !el.contains(target)) el.removeAttribute("open");
      });
    };
    document.addEventListener("mousedown", closeDropdowns);
    document.addEventListener("keydown", closeDropdowns);
    return () => {
      document.removeEventListener("mousedown", closeDropdowns);
      document.removeEventListener("keydown", closeDropdowns);
    };
  }, []);

  useEffect(() => {
    if (!isHome) return;
    const syncHash = () => {
      const hash = window.location.hash;
      setActiveHash(NAV_ITEMS.some((item) => item.hash === hash) ? hash : "#konten");
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, [isHome]);

  const handleSectionClick = (event: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    event.preventDefault();
    setActiveHash(hash);
    window.history.pushState(null, "", hash === "#konten" ? "/" : hash);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = reduced ? "auto" : "smooth";
    if (hash === "#konten") {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior, block: "start" });
  };

  const closeMobileMenu = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("a")) {
      event.currentTarget.closest("details")?.removeAttribute("open");
    }
  };

  const hasBlueHero = isHome || pathname === "/login";
  const headerClasses = [
    "public-header",
    heroHeader ? "public-header-hero" : "",
    heroHeader && !hasBlueHero ? "is-subpage" : "",
    hidden ? "is-hidden" : "",
    scrolled ? "is-scrolled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <header className={headerClasses}>
      <a className="public-skip" href="#konten">
        <Text>Lewati ke konten</Text>
      </a>
      <div className="public-container public-header-nav">
        <nav className="public-header-main" aria-label={t("Navigasi utama")}>
          <Link href="/" className="public-brand-link" aria-label={t("EBII Green System · Beranda")}>
            <BrandLogo tone={heroHeader ? "dark" : undefined} className="public-logo" />
          </Link>
          {!login && (
            <div className="public-desktop-nav">
              {NAV_ITEMS.map((item) => {
                const dropdown = DROPDOWN_MENUS[item.label];
                if (dropdown) {
                  const dropdownActive = dropdown.activeCheck(pathname);
                  return (
                    <details className="public-nav-dropdown" key={item.label}>
                      <summary data-active={dropdownActive ? "true" : undefined}>
                        <Text>{item.label}</Text>
                        <ChevronDown size={13} aria-hidden="true" />
                      </summary>
                      <div className="public-nav-dropdown-menu" onClick={closeMobileMenu}>
                        {dropdown.items.map((sub) => {
                          const Icon = sub.icon;
                          return (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              aria-current={pathname === sub.href ? "page" : undefined}
                            >
                              <span className="public-nav-dropdown-icon" aria-hidden="true">
                                <Icon size={18} />
                              </span>
                              <span className="public-nav-dropdown-text">
                                <strong>
                                  <Text>{sub.label}</Text>
                                </strong>
                                <span>
                                  <Text>{sub.desc}</Text>
                                </span>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </details>
                  );
                }
                const hash = isHome ? item.hash : null;
                const active = hash ? activeHash === hash : !isHome && pathname === item.href;
                return hash ? (
                  <a
                    key={item.label}
                    href={hash}
                    aria-current={active ? "page" : undefined}
                    onClick={(event) => handleSectionClick(event, hash)}
                  >
                    <Text>{item.label}</Text>
                    {item.chevron && <ChevronDown size={13} aria-hidden="true" />}
                  </a>
                ) : (
                  <Link key={item.label} href={item.href} aria-current={active ? "page" : undefined}>
                    <Text>{item.label}</Text>
                    {item.chevron && <ChevronDown size={13} aria-hidden="true" />}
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
              <Link
                href="/login"
                className="public-button public-button-outline public-header-login"
                aria-current={pathname === "/login" ? "page" : undefined}
              >
                <Text>Masuk</Text>
              </Link>
              <Link href="/guest" className="public-button public-header-demo">
                <Text>Coba Demo</Text>
              </Link>
              <details className="public-mobile-nav">
                <summary aria-label={t("Buka menu navigasi")}>
                  <span className="public-burger-icon" aria-hidden="true">
                    <Menu className="public-burger-open" size={22} />
                    <X className="public-burger-close" size={22} />
                  </span>
                </summary>
                <nav aria-label={t("Navigasi ponsel")} onClick={closeMobileMenu}>
                  {NAV_ITEMS.map((item) => {
                    const dropdown = DROPDOWN_MENUS[item.label];
                    if (dropdown) {
                      return dropdown.items.map((sub) => (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          aria-current={pathname === sub.href ? "page" : undefined}
                        >
                          <Text>{sub.label}</Text>
                        </Link>
                      ));
                    }
                    const hash = isHome ? item.hash : null;
                    const active = hash ? activeHash === hash : !isHome && pathname === item.href;
                    return hash ? (
                      <a
                        key={item.label}
                        href={hash}
                        aria-current={active ? "page" : undefined}
                        onClick={(event) => handleSectionClick(event, hash)}
                      >
                        <Text>{item.label}</Text>
                      </a>
                    ) : (
                      <Link key={item.label} href={item.href} aria-current={active ? "page" : undefined}>
                        <Text>{item.label}</Text>
                      </Link>
                    );
                  })}
                  {isHome && (
                    <>
                      <div className="public-mobile-divider" aria-hidden="true" />
                      {HOME_ANCHORS.map((anchor) => (
                        <a
                          key={anchor.href}
                          href={anchor.href}
                          onClick={(event) => handleSectionClick(event, anchor.href)}
                        >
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
