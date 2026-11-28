"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, Bell, BookOpen, ClipboardList, Home, LogOut, Menu, X } from "lucide-react";
import type { AppUser } from "@/data/mockUsers";
import { clearAuthenticatedSession } from "@/lib/authSession";
import { useOperations } from "@/lib/operations-context";
import { usePetambakMode } from "@/lib/petambakModeContext";
import { PETAMBAK_STEPS, readGuideProgress, type GuideProgress } from "@/lib/petambak-guide";
import Sidebar, { NAV_ITEMS } from "./Sidebar";
import Topbar from "./Topbar";
import BrandLogo from "./BrandLogo";
import PreferenceControls from "./PreferenceControls";
import DashboardFooter from "./DashboardFooter";
import { Text, usePreferences } from "./PreferencesProvider";

const Experience = createContext<{
  selectedPond: string; selectPond: (id: string) => void;
  progress: GuideProgress; startGuide: (restart?: boolean) => void;
} | null>(null);
export const usePetambakExperience = () => useContext(Experience);

const daily = [
  { href: "/dashboard", label: "Beranda", icon: Home },
  { href: "/dashboard/sensors", label: "Air", icon: Activity },
  { href: "/dashboard/alerts", label: "Peringatan", icon: Bell },
  { href: "/dashboard/logbook", label: "Catatan", icon: ClipboardList },
];
const groups = [
  { title: "Pantau dan pahami", paths: ["water-quality-guide", "graphs", "energy", "ai-recommendation", "ai-prediction", "ai-forecast"] },
  { title: "Alat dan pengaturan", paths: ["devices", "aerators", "maintenance", "costs", "settings", "ai-evaluation", "account"] },
];
const names: Record<string, string> = { settings: "Batas kualitas air", devices: "Status dan pengaturan alat", aerators: "Pemantauan aerator", "ai-recommendation": "Saran tindakan" };
const writeStorage = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* The app remains usable with browser storage disabled. */ } };

function FarmerMenu({ user, onClose, onLogout, logoutError }: { user: AppUser; onClose: () => void; onLogout: () => void; logoutError: string }) {
  const { t } = usePreferences();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    const previous = document.body.style.overflow;
    element.showModal(); document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = previous; };
  }, []);
  return <dialog ref={dialog} className="petambak-menu dashboard-modal"
    aria-labelledby="farmer-menu-title" onClose={() => { if (!dialog.current?.open) onClose(); }}>
    <div className="dashboard-modal-heading"><div><h2 id="farmer-menu-title" className="text-lg font-bold"><Text>Menu lainnya</Text></h2><p className="mt-1 break-words text-sm text-slate-500">{user.name} · <Text>Petambak</Text></p></div><button type="button" aria-label={t("Tutup menu")} onClick={() => dialog.current?.close()} className="dashboard-button dashboard-button-icon"><X className="h-5 w-5" /></button></div>
    <nav aria-label={t("Menu Petambak")}>
      {groups.map((group) => <section key={group.title} className="mt-5"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500"><Text>{group.title}</Text></h3>
        {group.paths.map((path) => { const item = NAV_ITEMS.find((entry) => entry.href === `/dashboard/${path}` && entry.roles.includes("petambak"));
          return item ? <Link key={path} href={item.href} onClick={() => dialog.current?.close()} aria-current={pathname === item.href ? "page" : undefined} className="dashboard-nav-link">{item.icon}<Text>{names[path] ?? item.label}</Text></Link> : null;
        })}</section>)}
      <Link href="/dashboard/guide" onClick={() => dialog.current?.close()} className="dashboard-button mt-5"><BookOpen className="h-5 w-5" /><Text>Panduan Petambak</Text></Link>
    </nav>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4"><PreferenceControls variant="dashboard" /><button type="button" onClick={onLogout} className="dashboard-button"><LogOut className="h-4 w-4" /><Text>Keluar</Text></button></div>
    {logoutError && <p role="alert" className="mt-3 text-sm text-red-700"><Text>{logoutError}</Text></p>}
  </dialog>;
}

function Walkthrough({ step, onStep, onPause, onFinish }: { step: number; onStep: (step: number) => void; onPause: () => void; onFinish: () => void }) {
  const { t } = usePreferences();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const item = PETAMBAK_STEPS[step];
  const pause = () => { dialog.current?.close(); onPause(); };
  useEffect(() => {
    const element = dialog.current!; element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    let frame = 0, scrolled = false;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = pathname === item.path ? [...document.querySelectorAll<HTMLElement>(`[data-guide="${item.target}"]`)].find((element) => element.getClientRects().length > 0) : null;
        if (target && !scrolled) {
          scrolled = true;
          if (item.target !== "farmer-navigation") window.scrollTo({ top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - 130), behavior: "instant" });
        }
        const bounds = target?.getBoundingClientRect();
        const next = bounds ? { top: bounds.top, left: bounds.left, width: bounds.width, height: Math.min(bounds.height, Math.max(60, window.innerHeight - 420)) } : null;
        setRect((old) => JSON.stringify(old) === JSON.stringify(next) ? old : next);
      });
    };
    update();
    const observer = new MutationObserver(update);
    const main = document.querySelector("main"); if (main) observer.observe(main, { childList: true, subtree: true });
    window.addEventListener("resize", update); window.addEventListener("scroll", update, true);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); };
  }, [item, pathname]);
  return <>
    {rect && <div data-testid="guide-highlight" aria-hidden="true" className="dashboard-guide-highlight pointer-events-none fixed z-50" style={{ ...rect }} />}
    <dialog ref={dialog} aria-labelledby="guide-step-title" aria-describedby="guide-step-description" className={`petambak-walkthrough dashboard-modal ${item.target === "farmer-navigation" ? "petambak-walkthrough-top" : ""}`}
      onCancel={(event) => { event.preventDefault(); pause(); }}>
      <div className="flex items-center justify-between gap-2"><p className="dashboard-text-primary text-xs font-bold"><Text>Panduan</Text> · {step + 1}/{PETAMBAK_STEPS.length}</p><button type="button" aria-label={t("Tutup panduan")} onClick={pause} className="dashboard-button dashboard-button-icon"><X className="h-5 w-5" /></button></div>
      <h2 id="guide-step-title" className="mt-1 text-base font-bold" aria-live="polite"><Text>{item.title}</Text></h2>
      <div id="guide-step-description" aria-live="polite"><p className="mt-2 text-sm leading-relaxed"><Text>{item.action}</Text></p><p className="mt-2 text-xs leading-relaxed text-slate-500"><Text>{item.result}</Text></p>
        {pathname === item.path && !rect && <p className="mt-2 text-xs text-amber-700"><Text>Bagian ini belum tersedia. Tunggu data dimuat atau pilih kolam yang ditugaskan. Anda tetap dapat melanjutkan panduan.</Text></p>}
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2"><button type="button" disabled={step === 0} onClick={() => onStep(step - 1)} className="dashboard-button"><Text>Sebelumnya</Text></button><button type="button" onClick={step === PETAMBAK_STEPS.length - 1 ? () => { dialog.current?.close(); onFinish(); } : () => onStep(step + 1)} className="dashboard-button dashboard-button-primary"><Text>{step === PETAMBAK_STEPS.length - 1 ? "Selesai" : "Berikutnya"}</Text></button></div>
      <button type="button" onClick={pause} className="dashboard-link-button mt-2 w-full"><Text>Tutup dan coba sendiri</Text></button>
    </dialog>
  </>;
}

export default function PetambakExperience({ user, pageTitle, children }: { user: AppUser; pageTitle: string; children: ReactNode }) {
  const { t } = usePreferences();
  const { mode, setMode } = usePetambakMode();
  const { error, setUpdatesActive } = useOperations();
  const pathname = usePathname(), router = useRouter();
  const [selectedPond, setPond] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [progress, setProgress] = useState<GuideProgress>({ step: 0, completed: false });
  const [ready, setReady] = useState(false), [tour, setTour] = useState(false), [menu, setMenu] = useState(false), [logoutError, setLogoutError] = useState("");
  const resumeFocus = useRef<HTMLElement | null>(null);
  const guideKey = `ebii_petambak_guide_v1:${user.id}`, pondKey = `ebii_petambak_pond_v1:${user.id}`;
  useEffect(() => {
    const timer = setTimeout(() => {
      try { setProgress(readGuideProgress(localStorage.getItem(guideKey))); setPond(localStorage.getItem(pondKey) ?? ""); } catch { /* Storage is optional. */ }
      setReady(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [guideKey, pondKey]);
  const selectPond = (id: string) => { setPond(id); writeStorage(pondKey, id); };
  const saveProgress = (next: GuideProgress) => { setProgress(next); writeStorage(guideKey, JSON.stringify(next)); };
  const goStep = (step: number) => {
    if (step < 0 || step >= PETAMBAK_STEPS.length) return;
    saveProgress({ step, completed: false });
    if (pathname !== PETAMBAK_STEPS[step].path) router.push(PETAMBAK_STEPS[step].path);
  };
  const startGuide = (restart = false) => {
    resumeFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMenu(false); setTour(true); goStep(restart || progress.completed ? 0 : progress.step);
  };
  const pause = () => {
    setTour(false);
    requestAnimationFrame(() => (resumeFocus.current?.isConnected ? resumeFocus.current : document.querySelector<HTMLElement>('[data-guide-link], a[href="/dashboard/guide"]'))?.focus({ preventScroll: true }));
  };
  const logout = async () => {
    setUpdatesActive(false); setLogoutError("");
    try { await clearAuthenticatedSession(); router.push("/"); router.refresh(); }
    catch { setUpdatesActive(true); setLogoutError("Gagal keluar. Coba lagi."); }
  };
  const moreActive = !daily.some((item) => item.href === pathname);
  const simple = mode === "simple";
  return <Experience.Provider value={{ selectedPond, selectPond, progress, startGuide }}>
    <div className={simple ? "min-h-screen bg-[#f4f8ff]" : "dashboard-shell"}>
      {!simple && <Sidebar role="petambak" collapsed={collapsed} />}
      <div data-testid="petambak-layout" className={simple ? "petambak-app dashboard-farmer-app mx-auto flex min-h-screen w-full max-w-[1360px] flex-col" : "dashboard-column"} data-mode={mode}>
      {simple ? <header className="petambak-header dashboard-farmer-header sticky top-0 z-30 px-4 py-2.5 md:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" aria-label="EBII Green System · Dashboard" className="inline-flex shrink-0 items-center"><BrandLogo className="w-16" /></Link>
            <nav aria-label={t("Navigasi Petambak Desktop")} className="hidden items-center gap-1 md:flex">
              {daily.map((item) => (
                <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className="dashboard-farmer-top-link">
                  <item.icon className="h-4 w-4" />
                  <span><Text>{item.label}</Text></span>
                </Link>
              ))}
              <button type="button" aria-haspopup="dialog" aria-expanded={menu} data-active={moreActive} onClick={() => setMenu(true)} className="dashboard-farmer-top-link">
                <Menu className="h-4 w-4" />
                <span><Text>Lainnya</Text></span>
              </button>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <div className="dashboard-tabs shrink-0" aria-label={t("Tampilan Petambak")}>
              {(["simple", "detail"] as const).map((value) => <button key={value} type="button" aria-label={t(value === "simple" ? "Tampilan Sederhana" : "Tampilan Detail")} aria-pressed={mode === value} onClick={() => setMode(value)} className="dashboard-button dashboard-button-small"><Text>{value === "simple" ? "Ringkas" : "Detail"}</Text></button>)}
            </div>
            <Link data-guide-link href="/dashboard/guide" className="dashboard-link-button text-xs"><BookOpen className="h-4 w-4" /><Text>Panduan</Text></Link>
          </div>
        </div>
        {error && <p className="mt-1 text-xs text-amber-700" role="status"><Text>Koneksi terganggu</Text></p>}
      </header> : <Topbar role="petambak" userName={user.name} pageTitle={pageTitle} petambakMode={mode} onModeToggle={() => setMode("simple")} sidebarCollapsed={collapsed} onSidebarToggle={() => setCollapsed(!collapsed)} />}
      <main className={simple ? "petambak-main min-w-0 flex-1 p-3 md:p-6" : "dashboard-main"}>
        {simple && ready && pathname === "/dashboard" && !progress.completed && !tour && <section className="dashboard-panel dashboard-primary-panel mb-4 flex items-center justify-between gap-2"><h2 className="text-sm font-bold"><Text>Mulai dari sini</Text></h2><button type="button" onClick={() => startGuide()} className="dashboard-button dashboard-button-primary dashboard-button-small"><Text>{progress.step ? "Lanjutkan panduan" : "Mulai panduan"}</Text></button></section>}
        {children}
      </main>
      {!simple ? <DashboardFooter /> : <div className="hidden md:block"><DashboardFooter /></div>}
      {simple && <nav data-guide="farmer-navigation" aria-label={t("Navigasi Petambak")} className="petambak-bottom-nav dashboard-farmer-nav fixed bottom-0 z-30 grid px-1 pt-1 md:hidden">
        {daily.map((item) => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className="dashboard-farmer-nav-item"><item.icon className="h-5 w-5" /><Text>{item.label}</Text></Link>)}
        <button type="button" aria-haspopup="dialog" aria-expanded={menu} data-active={moreActive} onClick={() => setMenu(true)} className="dashboard-farmer-nav-item"><Menu className="h-5 w-5" /><Text>Lainnya</Text></button>
      </nav>}
      {simple && menu && <FarmerMenu user={user} onClose={() => setMenu(false)} onLogout={() => void logout()} logoutError={logoutError} />}
      {tour && <Walkthrough step={progress.step} onStep={goStep} onPause={pause} onFinish={() => { saveProgress({ step: 0, completed: true }); pause(); }} />}
    </div></div>
  </Experience.Provider>;
}
