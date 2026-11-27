"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, ChevronDown, Download } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { PONDS, generateHistory } from "@/data/mockSensors";

type PeriodKey = "24h" | "7d" | "30d";
type ViewMode = "combined" | "split";

const PERIOD_META: Record<PeriodKey, { label: string; title: string; hours: number; step: number }> = {
  "24h": { label: "24 Jam", title: "24 jam terakhir", hours: 24, step: 1 },
  "7d": { label: "7 Hari", title: "7 hari terakhir", hours: 7 * 24, step: 6 },
  "30d": { label: "30 Hari", title: "30 hari terakhir", hours: 30 * 24, step: 24 },
};

const POND_EXTRAS: Record<string, { doBase: number; salBase: number }> = {
  "pond-001": { doBase: 5.8, salBase: 18.5 },
  "pond-002": { doBase: 6.1, salBase: 0.5 },
  "pond-003": { doBase: 5.4, salBase: 19.2 },
};

interface ParamSpec {
  id: string;
  pillLabel: string;
  tableLabel: string;
  unit: string;
  dec: number;
  color: string;
  defaultOn: boolean;
}

const PARAM_SPECS: readonly ParamSpec[] = [
  { id: "ph", pillLabel: "pH", tableLabel: "pH", unit: "", dec: 2, color: "#4f46e5", defaultOn: true },
  { id: "temp", pillLabel: "Suhu", tableLabel: "Suhu air", unit: "°C", dec: 1, color: "#d97706", defaultOn: true },
  { id: "nh3", pillLabel: "NH₃", tableLabel: "Amonia bebas (NH₃)", unit: "mg/L", dec: 3, color: "#dc2626", defaultOn: true },
  { id: "no2", pillLabel: "NO₂", tableLabel: "Nitrit (NO₂)", unit: "mg/L", dec: 3, color: "#1d4ed8", defaultOn: true },
  { id: "no3", pillLabel: "NO₃", tableLabel: "Nitrat (NO₃)", unit: "mg/L", dec: 1, color: "#0f766e", defaultOn: false },
  { id: "do", pillLabel: "DO", tableLabel: "Oksigen terlarut (DO)", unit: "mg/L", dec: 1, color: "#0284c7", defaultOn: true },
  { id: "salinity", pillLabel: "Salinitas", tableLabel: "Salinitas", unit: "ppt", dec: 1, color: "#059669", defaultOn: false },
  { id: "rssi", pillLabel: "RSSI", tableLabel: "Sinyal perangkat (RSSI)", unit: "dBm", dec: 0, color: "#334155", defaultOn: false },
];

function signalDbm(signalStrength: number): number {
  return Math.round(-110 + (Math.max(0, Math.min(100, signalStrength)) / 100) * 52);
}

function formatAxisLabel(iso: string, period: PeriodKey): string {
  const d = new Date(iso);
  if (period === "24h") {
    const h = (d.getUTCHours() + 7) % 24;
    return `${String(h).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  }
  const day = d.getUTCDate();
  const mon = d.getUTCMonth() + 1;
  return `${day}/${mon}`;
}

const CHART_W = 960;
const CHART_H = 320;
const PAD_X = 24;
const PAD_Y = 20;
const AXIS_W = 48;
const Y_TICKS = [0, 1, 2, 3, 4].map((k) => PAD_Y + (k * (CHART_H - PAD_Y * 2)) / 4);

interface Pt {
  x: number;
  y: number;
}

/**
 * Kurva halus (monotone cubic / Fritsch–Carlson) → path SVG berisi segmen Bézier.
 * Berbeda dari Catmull-Rom biasa, kurva ini TIDAK melampaui nilai data (tanpa overshoot),
 * sehingga puncak/lembah asli tetap akurat.
 */
function buildSmoothPath(pts: Pt[]): string {
  const n = pts.length;
  if (n === 0) return "";
  const f = (v: number) => v.toFixed(1);
  if (n === 1) return `M${f(pts[0].x)},${f(pts[0].y)}`;
  if (n === 2) return `M${f(pts[0].x)},${f(pts[0].y)} L${f(pts[1].x)},${f(pts[1].y)}`;

  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x || 0.0001;
    m[i] = (pts[i + 1].y - pts[i].y) / dx[i];
  }
  const t: number[] = new Array(n).fill(0);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      t[i] = tau * a * m[i];
      t[i + 1] = tau * b * m[i];
    }
  }

  let d = `M${f(pts[0].x)},${f(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${f(pts[i].x + h)},${f(pts[i].y + t[i] * h)} ${f(pts[i + 1].x - h)},${f(pts[i + 1].y - t[i + 1] * h)} ${f(pts[i + 1].x)},${f(pts[i + 1].y)}`;
  }
  return d;
}

/**
 * Perataan visual (kernel 1-2-1, diulang) agar kurva lebar dan bulat seperti grafik area modern.
 * Hanya memengaruhi bentuk garis; nilai di tooltip/tabel tetap data asli.
 * Set SMOOTHING_PASSES = 0 untuk mematikan.
 */
const SMOOTHING_PASSES = 2;

function smoothSeries(vals: number[], passes = SMOOTHING_PASSES): number[] {
  let cur = vals.slice();
  for (let p = 0; p < passes; p++) {
    cur = cur.map((v, i) => {
      if (i === 0 || i === cur.length - 1) return v;
      return (cur[i - 1] + 2 * v + cur[i + 1]) / 4;
    });
  }
  return cur;
}

function clampIndex(i: number, n: number): number {
  return Math.max(0, Math.min(n - 1, i));
}

interface MiniCardProps {
  param: ParamSpec;
  vals: number[];
  times: string[];
  fmt: (value: number, dec: number) => string;
}

/** Kartu mini untuk tampilan "Per parameter": kurva halus + kursor interaktif. */
function MiniCard({ param, vals, times, fmt }: MiniCardProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const n = vals.length;
  const smooth = smoothSeries(vals);
  const min = Math.min(...smooth);
  const max = Math.max(...smooth);
  const span = Math.max(0.0001, max - min);
  const pts: Pt[] = smooth.map((v, i) => ({
    x: 8 + (i / Math.max(1, n - 1)) * 244,
    y: 66 - ((v - min) / span) * 48,
  }));
  const path = buildSmoothPath(pts);
  const shown = hover !== null ? clampIndex(hover, n) : n - 1;

  const indexFromClientX = (clientX: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return n - 1;
    const vx = ((clientX - rect.left) / rect.width) * 260;
    return clampIndex(Math.round(((vx - 8) / 244) * (n - 1)), n);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") setHover((c) => clampIndex((c ?? -1) + 1, n));
    else if (e.key === "ArrowLeft") setHover((c) => clampIndex((c ?? n) - 1, n));
    else if (e.key === "Home") setHover(0);
    else if (e.key === "End") setHover(n - 1);
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  return (
    <article className="public-grafik-mini-card">
      <div className="public-grafik-mini-head">
        <span>
          <i className="public-grafik-dot" style={{ background: param.color }} aria-hidden="true" />
          <Text>{param.tableLabel}</Text>
        </span>
        <strong>
          {fmt(vals[shown] ?? 0, param.dec)} {param.unit}
        </strong>
      </div>
      <div
        tabIndex={0}
        role="group"
        aria-label={`${param.tableLabel}: ${times[shown] ?? ""} — ${fmt(vals[shown] ?? 0, param.dec)} ${param.unit}`}
        onKeyDown={onKeyDown}
        onBlur={() => setHover(null)}
        style={{ outline: "none" }}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 260 76"
          style={{ touchAction: "pan-y", cursor: "crosshair", width: "100%" }}
          onPointerMove={(e) => setHover(indexFromClientX(e.clientX))}
          onPointerDown={(e) => setHover(indexFromClientX(e.clientX))}
          onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
        >
          <path d={path} fill="none" stroke={param.color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {hover !== null && pts[shown] && (
            <g pointerEvents="none">
              <line x1={pts[shown].x} x2={pts[shown].x} y1="6" y2="70" stroke="#64748b" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
              <circle cx={pts[shown].x} cy={pts[shown].y} r="4" fill={param.color} stroke="#fff" strokeWidth="2" />
            </g>
          )}
        </svg>
      </div>
      <small style={{ display: "block", minHeight: 16, fontSize: 11, color: "#64748b" }}>
        {hover !== null ? times[shown] : ""}
      </small>
    </article>
  );
}

const LEAVE_MS = 500;

type LeavingLine = {
  param: ParamSpec;
  path: string;
  pondId: string;
  period: PeriodKey;
};

export default function MonitoringGrafikPage() {
  const { t, language } = usePreferences();
  const [pondId, setPondId] = useState<string>(PONDS[0].id);
  const [period, setPeriod] = useState<PeriodKey>("24h");
  const [viewMode, setViewMode] = useState<ViewMode>("combined");
  const [activeParams, setActiveParams] = useState<string[]>(() =>
    PARAM_SPECS.filter((p) => p.defaultOn).map((p) => p.id),
  );
  const [exportNote, setExportNote] = useState<string>("");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [focusParam, setFocusParam] = useState<string | null>(null);
  const chartSvgRef = useRef<SVGSVGElement>(null);
  const [axisParamId, setAxisParamId] = useState<string | null>(null);
  const [leavingLines, setLeavingLines] = useState<LeavingLine[]>([]);
  const leaveTimers = useRef<Record<string, number>>({});

  const activePond = PONDS.find((p) => p.id === pondId) ?? PONDS[0];
  const periodMeta = PERIOD_META[period];
  const extras = POND_EXTRAS[activePond.id] ?? POND_EXTRAS["pond-001"];

  const number = (value: number, dec = 2) =>
    new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(value);

  const rawHistory = useMemo(() => {
    const end = new Date("2026-05-26T08:00:00Z");
    const start = new Date(end.getTime() - periodMeta.hours * 3600_000);
    return generateHistory(activePond.id, start, end, periodMeta.step);
  }, [activePond.id, periodMeta.hours, periodMeta.step]);

  const seriesMap = useMemo(() => {
    const map: Record<string, number[]> = {
      ph: rawHistory.map((r) => r.ph),
      temp: rawHistory.map((r) => r.temperature),
      nh3: rawHistory.map((r) => r.ammonia),
      no2: rawHistory.map((r) => r.nitrite),
      no3: rawHistory.map((r) => r.nitrate),
      do: rawHistory.map((r, i) => Number((extras.doBase + Math.sin(i * 0.45) * 0.45 + (r.temperature < 29 ? 0.2 : -0.15)).toFixed(2))),
      salinity: rawHistory.map((_, i) => Number((extras.salBase + Math.sin(i * 0.35) * 0.2).toFixed(2))),
      rssi: rawHistory.map((r) => signalDbm(r.signalStrength)),
    };
    return map;
  }, [extras.doBase, extras.salBase, rawHistory]);

  const pointCount = rawHistory.length;

  const chartLines = useMemo(() => {
    return PARAM_SPECS.filter((p) => activeParams.includes(p.id)).map((param) => {
      const vals = seriesMap[param.id] ?? [0];
      const smooth = smoothSeries(vals);
      const min = Math.min(...smooth);
      const max = Math.max(...smooth);
      const span = Math.max(0.0001, max - min);
      const pts: Pt[] = smooth.map((v, i) => ({
        x: PAD_X + (i / Math.max(1, vals.length - 1)) * (CHART_W - PAD_X * 2),
        y: CHART_H - PAD_Y - ((v - min) / span) * (CHART_H - PAD_Y * 2),
      }));
      const path = buildSmoothPath(pts);
      return { param, vals, pts, path, min, max };
    });
  }, [activeParams, seriesMap]);

  useEffect(() => {
    const timers = leaveTimers.current;
    return () => Object.values(timers).forEach((id) => window.clearTimeout(id));
  }, []);

  const toggleParam = (id: string) => {
    window.clearTimeout(leaveTimers.current[id]);

    if (!activeParams.includes(id)) {
      // Dipilih kembali: batalkan animasi keluar, garis digambar ulang.
      setLeavingLines((prev) => prev.filter((l) => l.param.id !== id));
      setActiveParams((prev) => [...prev, id]);
      return;
    }

    if (activeParams.length <= 1) return;

    // Dinonaktifkan: simpan garisnya dulu agar bisa dianimasikan keluar.
    const line = chartLines.find((l) => l.param.id === id);
    if (line) {
      setLeavingLines((prev) => [
        ...prev.filter((l) => l.param.id !== id),
        { param: line.param, path: line.path, pondId: activePond.id, period },
      ]);
      leaveTimers.current[id] = window.setTimeout(() => {
        setLeavingLines((prev) => prev.filter((l) => l.param.id !== id));
      }, LEAVE_MS);
    }
    setActiveParams((prev) => prev.filter((item) => item !== id));
  };

  const tooltipTimes = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-US", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    });
    return rawHistory.map((r) => `${fmt.format(new Date(r.timestamp))} WIB`);
  }, [language, rawHistory]);

  const axisLine = chartLines.find((l) => l.param.id === axisParamId) ?? chartLines[0];

  const leavingNow = leavingLines.filter((l) => l.pondId === activePond.id && l.period === period);

  const focus = focusParam && activeParams.includes(focusParam) ? focusParam : null;
  const activeIdx = hoverIdx !== null && pointCount > 0 ? clampIndex(hoverIdx, pointCount) : null;
  const hoverX = activeIdx !== null ? PAD_X + (activeIdx / Math.max(1, pointCount - 1)) * (CHART_W - PAD_X * 2) : 0;
  const hoverPct = (hoverX / CHART_W) * 100;

  const indexFromClientX = (clientX: number) => {
    const rect = chartSvgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return pointCount - 1;
    const vx = ((clientX - rect.left) / rect.width) * CHART_W;
    return clampIndex(Math.round(((vx - PAD_X) / (CHART_W - PAD_X * 2)) * (pointCount - 1)), pointCount);
  };

  const handleChartPointer = (e: PointerEvent<SVGSVGElement>) => setHoverIdx(indexFromClientX(e.clientX));

  const handleChartKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (pointCount === 0) return;
    if (e.key === "ArrowRight") setHoverIdx((c) => clampIndex((c ?? -1) + 1, pointCount));
    else if (e.key === "ArrowLeft") setHoverIdx((c) => clampIndex((c ?? pointCount) - 1, pointCount));
    else if (e.key === "Home") setHoverIdx(0);
    else if (e.key === "End") setHoverIdx(pointCount - 1);
    else if (e.key === "Escape") setHoverIdx(null);
    else return;
    e.preventDefault();
  };

  const xLabels = useMemo(() => {
    if (!rawHistory.length) return [];
    const count = 7;
    return Array.from({ length: count }, (_, idx) => {
      const index = Math.min(rawHistory.length - 1, Math.round((idx / (count - 1)) * (rawHistory.length - 1)));
      return formatAxisLabel(rawHistory[index].timestamp, period);
    });
  }, [period, rawHistory]);

  const statRows = useMemo(() => {
    const fmtNum = (value: number, dec: number) =>
      new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec,
      }).format(value);
    return PARAM_SPECS.map((spec) => {
      const vals = seriesMap[spec.id] ?? [0];
      const latest = vals[vals.length - 1] ?? 0;
      const avg = vals.reduce((s, v) => s + v, 0) / Math.max(1, vals.length);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const fmtVal = (v: number) => `${fmtNum(v, spec.dec)}${spec.unit ? ` ${spec.unit}` : ""}`;
      return {
        spec,
        latest: fmtVal(latest),
        avg: fmtVal(avg),
        min: fmtVal(min),
        max: fmtVal(max),
        completeness: "100%",
      };
    });
  }, [language, seriesMap]);

  const handleExport = () => {
    const header = ["Parameter", "Terakhir", "Rata-rata", "Min", "Maks", "Kelengkapan"].join(",");
    const body = statRows
      .map((r) => [r.spec.tableLabel, r.latest, r.avg, r.min, r.max, r.completeness].map((c) => `"${c}"`).join(","))
      .join("\n");
    const blob = new Blob([`${header}\n${body}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ebii-${activePond.id}-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setExportNote(`${activePond.name} (${periodMeta.label})`);
  };

  return (
    <PublicShell>
      {/* 1. Light Hero Card + Blue Wave */}
      <section className="public-about-hero-band" aria-labelledby="mon-chart-title">
        <div className="public-container">
          <div className="public-about-hero-card">
            <div className="public-about-hero-head">
              <nav className="public-about-breadcrumb" aria-label={t("Jejak halaman")}>
                <Link href="/">
                  <Text>Beranda</Text>
                </Link>
                <span aria-hidden="true">›</span>
                <Link href="/monitoring/sensor">
                  <Text>Monitoring</Text>
                </Link>
                <span aria-hidden="true">›</span>
                <strong>
                  <Text>Grafik Gabungan</Text>
                </strong>
              </nav>

              <span className="public-eyebrow">
                <BarChart3 size={14} aria-hidden="true" />
                <Text>Grafik demo</Text>
              </span>

              <h1 id="mon-chart-title" className="public-about-title">
                <Text>Bandingkan tren,</Text>{" "}
                <span className="public-accent">
                  <Text>temukan polanya.</Text>
                </span>
              </h1>

              <p className="public-about-lead">
                <Text>
                  Tampilkan beberapa parameter sekaligus untuk melihat hubungan antarparameter — misalnya pH dan amonia bebas yang naik bersama di sore hari.
                </Text>
              </p>
            </div>

            <div className="public-about-wave-stage public-grafik-wave-stage">
              <svg className="public-about-wave-svg" viewBox="0 0 1200 130" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0,28 C280,-6 920,-6 1200,28 L1200,130 L0,130 Z" className="about-wave-1" />
                <path d="M0,54 C320,16 880,16 1200,54 L1200,130 L0,130 Z" className="about-wave-2" />
                <path d="M0,84 C350,42 850,42 1200,84 L1200,130 L0,130 Z" className="about-wave-3" />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Toolbar + Interactive Multi-Line Chart */}
      <section className="public-section public-grafik-main-section" aria-label={t("Grafik Gabungan")}>
        <div className="public-container">
          <div className="public-grafik-toolbar">
            <div className="public-grafik-controls">
              <div className="public-grafik-control-block">
                <span className="public-pond-select-label">
                  <Text>KOLAM DEMO</Text>
                </span>
                <details className="public-pond-dropdown">
                  <summary aria-label={t("Pilih kolam demo")}>
                    <span>{activePond.name}</span>
                    <ChevronDown size={15} aria-hidden="true" />
                  </summary>
                  <div className="public-pond-dropdown-menu" role="group" aria-label={t("Pilih kolam demo")}>
                    {PONDS.map((pond) => (
                      <button
                        key={pond.id}
                        type="button"
                        aria-pressed={activePond.id === pond.id}
                        onClick={(event) => {
                          setPondId(pond.id);
                          event.currentTarget.closest("details")?.removeAttribute("open");
                        }}
                      >
                        {pond.name}
                      </button>
                    ))}
                  </div>
                </details>
              </div>

              <div className="public-grafik-control-block">
                <span className="public-pond-select-label">
                  <Text>PERIODE</Text>
                </span>
                <div className="public-mon-pill-group" role="group" aria-label={t("Periode")}>
                  {(Object.keys(PERIOD_META) as PeriodKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={period === key}
                      onClick={() => setPeriod(key)}
                    >
                      <Text>{PERIOD_META[key].label}</Text>
                    </button>
                  ))}
                </div>
              </div>

              <div className="public-grafik-control-block">
                <span className="public-pond-select-label">
                  <Text>TAMPILAN</Text>
                </span>
                <div className="public-mon-pill-group" role="group" aria-label={t("Tampilan")}>
                  <button
                    type="button"
                    aria-pressed={viewMode === "combined"}
                    onClick={() => setViewMode("combined")}
                  >
                    <Text>Gabungan</Text>
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === "split"}
                    onClick={() => setViewMode("split")}
                  >
                    <Text>Per parameter</Text>
                  </button>
                </div>
              </div>
            </div>

            <button type="button" className="public-mon-lock-btn" onClick={handleExport}>
              <Download size={14} aria-hidden="true" />
              <Text>Ekspor</Text>
            </button>
          </div>

          {exportNote && (
            <p className="public-grafik-export-note" role="status">
              CSV: {exportNote}
            </p>
          )}

          <div className="public-grafik-param-pills" role="group" aria-label={t("Parameter")}>
            {PARAM_SPECS.map((spec) => {
              const active = activeParams.includes(spec.id);
              return (
                <button
                  key={spec.id}
                  type="button"
                  className="public-grafik-param-btn"
                  aria-pressed={active}
                  onClick={() => toggleParam(spec.id)}
                  onMouseEnter={() => active && setFocusParam(spec.id)}
                  onMouseLeave={() => setFocusParam(null)}
                  onFocus={() => active && setFocusParam(spec.id)}
                  onBlur={() => setFocusParam(null)}
                >
                  <span className="public-grafik-dot" style={{ background: spec.color }} aria-hidden="true" />
                  <Text>{spec.pillLabel}</Text>
                </button>
              );
            })}
          </div>

          <div className="public-grafik-chart-card">
            <div className="public-grafik-chart-head">
              <div>
                <h2>
                  {activePond.name} · <Text>{periodMeta.title}</Text>
                </h2>
                <p>
                  <Text>Skala dinormalisasi per parameter · arahkan kursor atau gunakan tombol panah untuk nilai asli</Text>
                </p>
              </div>
              <span className="public-demo-pill">
                <Text>Data Demo</Text>
              </span>
            </div>

            <style>{`
              @keyframes grafik-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
              .grafik-line { stroke-dasharray: 1; animation: grafik-draw .9s cubic-bezier(.22,.61,.36,1) both; transition: opacity .2s ease, stroke-width .2s ease; }
              @keyframes grafik-erase { from { stroke-dashoffset: 0; opacity: 1; } to { stroke-dashoffset: 1; opacity: 0; } }
              .grafik-line-out { stroke-dasharray: 1; animation: grafik-erase ${LEAVE_MS}ms cubic-bezier(.55,.06,.68,.19) both; pointer-events: none; }
              .public-grafik-svg .chart-grid { stroke-dasharray: 2 5; stroke-linecap: round; }
              .grafik-tooltip { transition: left .08s linear; }
              @media (prefers-reduced-motion: reduce) {
                .grafik-line { animation: none; }
                .grafik-line-out { display: none; }
                .grafik-tooltip { transition: none; }
              }
            `}</style>

            {viewMode === "combined" ? (
              <>
                {axisLine && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 8px", fontSize: 12 }}>
                    <label htmlFor="grafik-axis-select" style={{ color: "#64748b" }}>
                      <Text>Skala sumbu kiri</Text>
                    </label>
                    <select
                      id="grafik-axis-select"
                      value={axisLine.param.id}
                      onChange={(e) => setAxisParamId(e.target.value)}
                      style={{
                        padding: "4px 8px",
                        borderRadius: 8,
                        border: "1px solid rgba(100,116,139,0.35)",
                        background: "transparent",
                        color: "inherit",
                        fontSize: 12,
                      }}
                    >
                      {chartLines.map(({ param }) => (
                        <option key={param.id} value={param.id}>
                          {param.pillLabel}
                          {param.unit ? ` (${param.unit})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div style={{ display: "flex", alignItems: "stretch" }}>
                  <div aria-hidden="true" style={{ position: "relative", width: AXIS_W, flexShrink: 0 }}>
                    {axisLine &&
                      Y_TICKS.map((y, k) => {
                        const value = axisLine.max - (k / (Y_TICKS.length - 1)) * (axisLine.max - axisLine.min);
                        return (
                          <span
                            key={y}
                            style={{
                              position: "absolute",
                              right: 8,
                              top: `${(y / CHART_H) * 100}%`,
                              transform: "translateY(-50%)",
                              fontSize: 11,
                              fontWeight: 600,
                              lineHeight: 1,
                              whiteSpace: "nowrap",
                              fontVariantNumeric: "tabular-nums",
                              color: axisLine.param.color,
                            }}
                          >
                            {number(value, axisLine.param.dec)}
                          </span>
                        );
                      })}
                  </div>
                <div
                  tabIndex={0}
                  role="group"
                  aria-label={t("Contoh grafik pemantauan demo, bukan pembacaan aktual")}
                  onKeyDown={handleChartKey}
                  onBlur={() => setHoverIdx(null)}
                  style={{ position: "relative", outline: "none", flex: 1, minWidth: 0 }}
                >
                  <svg
                    ref={chartSvgRef}
                    className="public-grafik-svg"
                    viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                    style={{ touchAction: "pan-y", cursor: "crosshair", display: "block" }}
                    onPointerMove={handleChartPointer}
                    onPointerDown={handleChartPointer}
                    onPointerLeave={(e) => e.pointerType === "mouse" && setHoverIdx(null)}
                  >
                    {Y_TICKS.map((y) => (
                      <line key={y} x1="24" y1={y} x2="936" y2={y} className="chart-grid" />
                    ))}

                    {/* Garis yang baru dinonaktifkan: dianimasikan keluar lalu dilepas */}
                    {leavingNow.map(({ param, path }) => (
                      <path
                        key={`line-out-${param.id}`}
                        className="grafik-line-out"
                        pathLength={1}
                        d={path}
                        fill="none"
                        stroke={param.color}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}

                    {chartLines.map(({ param, path }) => {
                      const dimmed = focus !== null && focus !== param.id;
                      const emphasised = focus === param.id;
                      return (
                        <path
                          key={`${activePond.id}-${period}-${param.id}`}
                          className="grafik-line"
                          pathLength={1}
                          d={path}
                          fill="none"
                          stroke={param.color}
                          strokeWidth={emphasised ? 3.5 : 2.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={dimmed ? 0.18 : 1}
                        />
                      );
                    })}

                    {activeIdx !== null && (
                      <g pointerEvents="none">
                        <line
                          x1={hoverX}
                          x2={hoverX}
                          y1={PAD_Y - 8}
                          y2={CHART_H - PAD_Y + 4}
                          stroke="#64748b"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                          opacity="0.6"
                        />
                        {chartLines.map(({ param, pts }) => {
                          const p = pts[activeIdx];
                          if (!p) return null;
                          const dimmed = focus !== null && focus !== param.id;
                          return (
                            <circle
                              key={param.id}
                              cx={p.x}
                              cy={p.y}
                              r={6}
                              fill="#fff"
                              stroke={param.color}
                              strokeWidth="3"
                              opacity={dimmed ? 0.3 : 1}
                            />
                          );
                        })}
                      </g>
                    )}
                  </svg>

                  {activeIdx !== null && (
                    <div
                      className="grafik-tooltip"
                      role="status"
                      aria-live="polite"
                      style={{
                        position: "absolute",
                        top: 8,
                        left: `${hoverPct}%`,
                        transform: hoverPct > 60 ? "translateX(calc(-100% - 14px))" : "translateX(14px)",
                        pointerEvents: "none",
                        minWidth: 168,
                        padding: "10px 12px",
                        borderRadius: 12,
                        background: "rgba(255,255,255,0.96)",
                        color: "#0f172a",
                        border: "1px solid rgba(15,23,42,0.12)",
                        boxShadow: "0 10px 28px rgba(15,23,42,0.16)",
                        backdropFilter: "blur(6px)",
                        fontSize: 12,
                        lineHeight: 1.45,
                        zIndex: 2,
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: 6, color: "#475569" }}>{tooltipTimes[activeIdx]}</div>
                      {chartLines.map(({ param, vals }) => (
                        <div
                          key={param.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 14,
                            opacity: focus !== null && focus !== param.id ? 0.4 : 1,
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <span className="public-grafik-dot" style={{ background: param.color }} aria-hidden="true" />
                            {param.pillLabel}
                          </span>
                          <strong style={{ fontVariantNumeric: "tabular-nums" }}>
                            {number(vals[activeIdx] ?? 0, param.dec)}
                            {param.unit ? ` ${param.unit}` : ""}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                </div>
                <div className="public-grafik-axis" style={{ marginLeft: AXIS_W }} aria-hidden="true">
                  {xLabels.map((lbl, idx) => (
                    <span key={`${lbl}-${idx}`}>{lbl}</span>
                  ))}
                </div>
              </>
            ) : (
              <div className="public-grafik-split-grid">
                {chartLines.map(({ param, vals }) => (
                  <MiniCard key={`${activePond.id}-${period}-${param.id}`} param={param} vals={vals} times={tooltipTimes} fmt={number} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Ringkasan Statistik Table + Links */}
      <section className="public-section public-section-tinted" aria-labelledby="stats-title">
        <div className="public-container">
          <div className="public-mon-section-head">
            <h2 id="stats-title">
              <Text>Ringkasan statistik</Text> · <Text>{periodMeta.title}</Text>
            </h2>
            <p>
              <Text>Dihitung dari data yang tersedia saja; titik kosong tidak dihitung sebagai nol.</Text>
            </p>
          </div>

          <div className="public-grafik-stats-card">
            <div className="public-mon-table-wrap">
              <table className="public-grafik-stats-table">
                <thead>
                  <tr>
                    <th>
                      <Text>PARAMETER</Text>
                    </th>
                    <th>
                      <Text>TERAKHIR</Text>
                    </th>
                    <th>
                      <Text>RATA-RATA</Text>
                    </th>
                    <th>
                      <Text>MIN</Text>
                    </th>
                    <th>
                      <Text>MAKS</Text>
                    </th>
                    <th>
                      <Text>KELENGKAPAN</Text>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {statRows.map((row) => (
                    <tr key={row.spec.id}>
                      <td>
                        <span className="public-grafik-param-cell">
                          <i className="public-grafik-dot" style={{ background: row.spec.color }} aria-hidden="true" />
                          <strong>
                            <Text>{row.spec.tableLabel}</Text>
                          </strong>
                        </span>
                      </td>
                      <td>{row.latest}</td>
                      <td>{row.avg}</td>
                      <td>{row.min}</td>
                      <td>{row.max}</td>
                      <td>{row.completeness}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="public-grafik-bottom-links">
            <Link href="/monitoring/sensor" className="public-inline-link">
              <Text>Kembali ke monitoring sensor</Text>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link href="/fitur/prediksi-peramalan#peramalan" className="public-inline-link">
              <Text>Lihat peramalan tren</Text>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
