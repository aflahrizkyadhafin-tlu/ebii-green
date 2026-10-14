"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, RotateCcw, Tags, Hand, ZoomIn, ZoomOut } from "lucide-react";
import { Text, usePreferences } from "./PreferencesProvider";
import { chartExtent, clampDomain, panDomain, zoomDomain, type ChartDomain } from "@/lib/chart-viewport";

export type ChartViewport = { range?: ChartDomain; onRangeChange: (range?: ChartDomain) => void };
const clock = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "medium" });
const button = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40";

export default function InteractiveChart({ title, subtitle, extent: inputExtent, resetKey = "", viewport, height = 280, children }: {
  title: string; subtitle?: string; extent: ChartDomain; resetKey?: string; viewport?: ChartViewport; height?: number;
  children: (view: { domain: ChartDomain; showLabels: boolean }) => ReactNode;
}) {
  const { t } = usePreferences();
  const extent = chartExtent(inputExtent[0], inputExtent[1]);
  const [local, setLocal] = useState<{ key: string; range?: ChartDomain }>({ key: resetKey });
  const [fullscreen, setFullscreen] = useState(false), [labels, setLabels] = useState(false), [touchMode, setTouchMode] = useState(false);
  const range = viewport ? viewport.range : local.key === resetKey ? local.range : undefined;
  const domain = range ? clampDomain(range, extent) : extent;
  const [extentFrom, extentTo] = extent, [domainFrom, domainTo] = domain;
  const plot = useRef<HTMLDivElement>(null), dialog = useRef<HTMLDialogElement>(null), expand = useRef<HTMLButtonElement>(null), close = useRef<HTMLButtonElement>(null);
  const mouse = useRef<{ x: number; domain: ChartDomain } | null>(null);
  const touch = useRef<{ x: number; distance: number; domain: ChartDomain } | null>(null);
  const setDomain = useCallback((next?: ChartDomain) => {
    if (viewport) viewport.onRangeChange(next);
    else setLocal({ key: resetKey, range: next });
  }, [viewport, resetKey, setLocal]);
  useEffect(() => {
    if (!fullscreen) return;
    const node = dialog.current, previous = document.body.style.overflow;
    const restoreFocus = () => expand.current?.focus();
    node?.showModal(); document.body.style.overflow = "hidden"; close.current?.focus();
    return () => { node?.close(); document.body.style.overflow = previous; queueMicrotask(restoreFocus); };
  }, [fullscreen]);
  useEffect(() => {
    const node = plot.current;
    if (!node) return;
    const bounds: ChartDomain = [extentFrom, extentTo], current: ChartDomain = [domainFrom, domainTo];
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey && !touchMode && !fullscreen) return;
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      setDomain(zoomDomain(current, bounds, Math.exp(Math.max(-1, Math.min(1, event.deltaY / 300))), (event.clientX - rect.left) / rect.width));
    };
    const start = (event: TouchEvent) => {
      if (event.touches.length < 2 && !touchMode && !fullscreen) return;
      event.preventDefault();
      const a = event.touches[0], b = event.touches[1];
      touch.current = { x: b ? (a.clientX + b.clientX) / 2 : a.clientX,
        distance: b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0, domain: current };
    };
    const move = (event: TouchEvent) => {
      const initial = touch.current;
      if (!initial || !event.touches.length) return;
      event.preventDefault();
      const a = event.touches[0], b = event.touches[1], rect = node.getBoundingClientRect();
      const x = b ? (a.clientX + b.clientX) / 2 : a.clientX;
      const distance = b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
      const zoomed = b && initial.distance > 0 && distance > 0
        ? zoomDomain(initial.domain, bounds, initial.distance / distance, (initial.x - rect.left) / rect.width) : initial.domain;
      setDomain(panDomain(zoomed, bounds, (initial.x - x) / rect.width));
    };
    const end = () => { touch.current = null; };
    node.addEventListener("wheel", wheel, { passive: false });
    node.addEventListener("touchstart", start, { passive: false }); node.addEventListener("touchmove", move, { passive: false });
    node.addEventListener("touchend", end); node.addEventListener("touchcancel", end);
    return () => {
      node.removeEventListener("wheel", wheel); node.removeEventListener("touchstart", start); node.removeEventListener("touchmove", move);
      node.removeEventListener("touchend", end); node.removeEventListener("touchcancel", end);
    };
  }, [extentFrom, extentTo, domainFrom, domainTo, touchMode, fullscreen, setDomain]);
  const content = <div className="min-w-0" data-testid="interactive-chart" data-fullscreen={fullscreen} data-from={domain[0]} data-to={domain[1]} data-labels={labels}>
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0"><p className="text-sm font-bold text-slate-800"><Text>{title}</Text></p>{subtitle && <p className="mt-1 text-xs text-slate-500"><Text>{subtitle}</Text></p>}</div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Kontrol grafik")}>
        <button type="button" className={button} aria-label={t("Perbesar grafik")} title={t("Perbesar grafik")} onClick={() => setDomain(zoomDomain(domain, extent, 0.5))}><ZoomIn className="h-4 w-4" /></button>
        <button type="button" className={button} aria-label={t("Perkecil grafik")} title={t("Perkecil grafik")} disabled={domain[1] - domain[0] >= extent[1] - extent[0]} onClick={() => setDomain(zoomDomain(domain, extent, 2))}><ZoomOut className="h-4 w-4" /></button>
        <button type="button" className={button} aria-label={t("Geser grafik ke kiri")} disabled={domain[0] <= extent[0]} onClick={() => setDomain(panDomain(domain, extent, -0.25))}><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" className={button} aria-label={t("Geser grafik ke kanan")} disabled={domain[1] >= extent[1]} onClick={() => setDomain(panDomain(domain, extent, 0.25))}><ChevronRight className="h-4 w-4" /></button>
        <button type="button" className={button} aria-label={t("Reset zoom")} title={t("Reset zoom")} onClick={() => setDomain()}><RotateCcw className="h-4 w-4" /></button>
        <button type="button" className={button} aria-pressed={labels} onClick={() => setLabels(!labels)}><Tags className="h-4 w-4" /><Text>Label titik</Text></button>
        <button type="button" className={button} aria-pressed={touchMode} onClick={() => setTouchMode(!touchMode)}><Hand className="h-4 w-4" /><Text>Geser sentuh</Text></button>
        <button ref={fullscreen ? close : expand} type="button" className={button} aria-label={t(fullscreen ? "Tutup layar penuh" : "Layar penuh")} title={t(fullscreen ? "Tutup layar penuh" : "Layar penuh")} onClick={() => setFullscreen(!fullscreen)}>
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}<Text>{fullscreen ? "Tutup" : "Layar penuh"}</Text>
        </button>
      </div>
    </div>
    <div ref={plot} tabIndex={0} role="region" aria-label={`${t("Grafik interaktif")} · ${t(title)}`}
      className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
      style={{ height: fullscreen ? "max(250px, calc(100dvh - 220px))" : height, touchAction: touchMode || fullscreen ? "none" : "pan-y", cursor: "grab" }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (["+", "=", "-", "Home", "ArrowLeft", "ArrowRight"].includes(event.key)) event.preventDefault();
        if (["+", "="].includes(event.key)) setDomain(zoomDomain(domain, extent, 0.5));
        if (event.key === "-") setDomain(zoomDomain(domain, extent, 2));
        if (event.key === "Home") setDomain();
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") setDomain(panDomain(domain, extent, event.key === "ArrowLeft" ? -0.25 : 0.25));
      }}
      onPointerDown={(event) => {
        if (event.pointerType === "touch" || event.button !== 0) return;
        mouse.current = { x: event.clientX, domain }; event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!mouse.current || event.pointerType === "touch" || Math.abs(mouse.current.x - event.clientX) < 3) return;
        setDomain(panDomain(mouse.current.domain, extent, (mouse.current.x - event.clientX) / event.currentTarget.clientWidth));
      }} onPointerUp={() => { mouse.current = null; }} onPointerCancel={() => { mouse.current = null; }}>
      {children({ domain, showLabels: labels })}
    </div>
    <p className="mt-2 text-xs text-slate-500">{clock.format(domain[0])} – {clock.format(domain[1])} WIB</p>
    <p className="mt-1 text-xs text-slate-500"><Text>Dua jari untuk zoom. Aktifkan Geser sentuh untuk menggeser dengan satu jari; Ctrl + scroll untuk zoom mouse. Arahkan atau ketuk titik untuk nilai lengkap.</Text></p>
  </div>;
  return <>
    {fullscreen ? <div style={{ height }} /> : content}
    {fullscreen && <dialog ref={dialog} aria-label={`${t("Layar penuh")} · ${t(title)}`} onCancel={(event) => { event.stopPropagation(); setFullscreen(false); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-auto border-0 bg-white p-4 text-slate-800 backdrop:bg-black/60 sm:p-6">
      {content}
    </dialog>}
  </>;
}
