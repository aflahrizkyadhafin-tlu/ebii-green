"use client";

import { useMemo, useState } from "react";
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

export default function MonitoringGrafikPage() {
  const { t, language } = usePreferences();
  const [pondId, setPondId] = useState<string>(PONDS[0].id);
  const [period, setPeriod] = useState<PeriodKey>("24h");
  const [viewMode, setViewMode] = useState<ViewMode>("combined");
  const [activeParams, setActiveParams] = useState<string[]>(() =>
    PARAM_SPECS.filter((p) => p.defaultOn).map((p) => p.id),
  );
  const [exportNote, setExportNote] = useState<string>("");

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

  const toggleParam = (id: string) => {
    setActiveParams((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const chartLines = useMemo(() => {
    const w = 960;
    const h = 320;
    const padX = 24;
    const padY = 20;
    return PARAM_SPECS.filter((p) => activeParams.includes(p.id)).map((param) => {
      const vals = seriesMap[param.id] ?? [0];
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const span = Math.max(0.0001, max - min);
      const points = vals
        .map((v, i) => {
          const x = Number((padX + (i / Math.max(1, vals.length - 1)) * (w - padX * 2)).toFixed(1));
          const y = Number((h - padY - ((v - min) / span) * (h - padY * 2)).toFixed(1));
          return `${x},${y}`;
        })
        .join(" ");
      return { param, vals, points };
    });
  }, [activeParams, seriesMap]);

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

            {viewMode === "combined" ? (
              <>
                <svg
                  className="public-grafik-svg"
                  viewBox="0 0 960 320"
                  role="img"
                  aria-label={t("Contoh grafik pemantauan demo, bukan pembacaan aktual")}
                >
                  {[48, 114, 180, 246, 300].map((y) => (
                    <line key={y} x1="24" y1={y} x2="936" y2={y} className="chart-grid" />
                  ))}
                  {chartLines.map(({ param, points }) => (
                    <polyline
                      key={param.id}
                      fill="none"
                      stroke={param.color}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={points}
                    />
                  ))}
                </svg>
                <div className="public-grafik-axis" aria-hidden="true">
                  {xLabels.map((lbl, idx) => (
                    <span key={`${lbl}-${idx}`}>{lbl}</span>
                  ))}
                </div>
              </>
            ) : (
              <div className="public-grafik-split-grid">
                {chartLines.map(({ param, vals }) => {
                  const latest = vals[vals.length - 1] ?? 0;
                  const min = Math.min(...vals);
                  const max = Math.max(...vals);
                  const span = Math.max(0.0001, max - min);
                  const miniPts = vals
                    .map((v, i) => {
                      const x = Number((8 + (i / Math.max(1, vals.length - 1)) * 244).toFixed(1));
                      const y = Number((66 - ((v - min) / span) * 48).toFixed(1));
                      return `${x},${y}`;
                    })
                    .join(" ");
                  return (
                    <article className="public-grafik-mini-card" key={param.id}>
                      <div className="public-grafik-mini-head">
                        <span>
                          <i className="public-grafik-dot" style={{ background: param.color }} aria-hidden="true" />
                          <Text>{param.tableLabel}</Text>
                        </span>
                        <strong>
                          {number(latest, param.dec)} {param.unit}
                        </strong>
                      </div>
                      <svg viewBox="0 0 260 76" aria-hidden="true">
                        <polyline fill="none" stroke={param.color} strokeWidth="2.2" strokeLinecap="round" points={miniPts} />
                      </svg>
                    </article>
                  );
                })}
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
