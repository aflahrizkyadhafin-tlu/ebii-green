"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Cpu,
  Fish,
  Lock,
  Radio,
  Ruler,
  Wifi,
  Zap,
} from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { generateEnergyHistory } from "@/data/mockEnergy";
import { PONDS, generateHistory, getLatestByPond } from "@/data/mockSensors";
import { PARAMETER_FILTERS } from "@/lib/publicContent";
import { GUIDE_PROFILES } from "@/lib/water-quality-guide";

type PeriodKey = "24h" | "7d" | "30d";

const POND_META: Record<string, { code: string; commodity: string; ageDays: number; guideId: string; doSample: number; salSample: number }> = {
  "pond-001": { code: "VNM-A1", commodity: "Udang Vaname (payau)", ageDays: 46, guideId: "vaname-payau", doSample: 5.8, salSample: 18.5 },
  "pond-002": { code: "NLA-B2", commodity: "Nila (air tawar)", ageDays: 38, guideId: "nila-tawar", doSample: 6.1, salSample: 0.5 },
  "pond-003": { code: "VNM-C3", commodity: "Udang Vaname (payau)", ageDays: 52, guideId: "vaname-payau", doSample: 5.4, salSample: 19.2 },
};

const PERIOD_TABS: readonly [PeriodKey, string][] = [
  ["24h", "24 Jam"],
  ["7d", "7 Hari"],
  ["30d", "30 Hari"],
];

function signalDbmFromPercent(signalStrength: number): number {
  return Math.round(-110 + (Math.max(0, Math.min(100, signalStrength)) / 100) * 52);
}

function buildSparklinePath(values: number[]): { path: string; area: string } {
  const pts = values.length >= 2 ? values : [0, 1];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(0.001, max - min);
  const coords = pts.map((v, i) => {
    const x = Number((2 + (i / (pts.length - 1)) * 156).toFixed(1));
    const y = Number((28 - ((v - min) / span) * 18).toFixed(1));
    return `${x} ${y}`;
  });
  const path = `M${coords.join(" L")}`;
  const area = `${path} L158 34 L2 34 Z`;
  return { path, area };
}

function formatBandRange(range: readonly [number, number], dec = 1): string {
  const [min, max] = range;
  const f = (n: number) =>
    new Intl.NumberFormat("id-ID", { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(n);
  if (min <= 0 && Number.isFinite(max)) return `≤ ${f(max)}`;
  if (!Number.isFinite(max)) return `≥ ${f(min)}`;
  return `${f(min)} – ${f(max)}`;
}

export default function MonitoringSensorPage() {
  const { t, language } = usePreferences();
  const [activePondId, setActivePondId] = useState<string>(PONDS[0].id);
  const [filter, setFilter] = useState<string>("all");
  const [period, setPeriod] = useState<PeriodKey>("24h");

  const latestByPond = useMemo(() => getLatestByPond(PONDS), []);
  const activePond = PONDS.find((pond) => pond.id === activePondId) ?? PONDS[0];
  const meta = POND_META[activePond.id] ?? POND_META["pond-001"];
  const guide = GUIDE_PROFILES.find((g) => g.id === meta.guideId) ?? GUIDE_PROFILES[3];
  const reading = latestByPond[activePond.id];

  const number = (value: number, decimals?: number) =>
    new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: decimals ?? (value < 0 || Number.isInteger(value) ? 0 : 2),
      maximumFractionDigits: decimals ?? 3,
    }).format(value);

  const historySeries = useMemo(() => {
    const end = new Date("2026-05-26T08:00:00Z");
    const hours = period === "24h" ? 24 : period === "7d" ? 7 * 24 : 30 * 24;
    const step = period === "24h" ? 2 : period === "7d" ? 12 : 48;
    const start = new Date(end.getTime() - hours * 3600_000);
    return generateHistory(activePond.id, start, end, step);
  }, [activePond.id, period]);

  const energyStats = useMemo(() => {
    const end = new Date("2026-05-26T08:00:00Z");
    const start = new Date("2026-05-25T08:00:00Z");
    const rows = generateEnergyHistory([activePond], start, end, 1);
    const totalKwh = rows.reduce((sum, r) => sum + r.optimizedKwh, 0);
    const avgWatts = Math.round((totalKwh / Math.max(1, rows.length)) * 1000);
    const aeratorHours = rows.reduce((sum, r) => sum + r.aeratorHours, 0);
    const voltage = activePond.id === "pond-001" ? 221.3 : activePond.id === "pond-002" ? 223.1 : 219.6;
    const powerFactor = 0.94;
    const current = Number((avgWatts / (voltage * powerFactor)).toFixed(2));
    const cumulativeKwh = activePond.id === "pond-001" ? 1286.4 : activePond.id === "pond-002" ? 942.8 : 1510.2;
    return { avgWatts, aeratorHours, voltage, current, powerFactor, frequency: 50.0, cumulativeKwh };
  }, [activePond]);

  const pondRssi = signalDbmFromPercent(reading.signalStrength);
  const isNormal = reading.riskStatus === "Normal";

  const sensorCards = useMemo(() => {
    const items = [
      {
        id: "ph",
        label: "pH",
        unit: "",
        value: reading.ph,
        dec: 2,
        group: "water",
        addon: false,
        ok: reading.ph >= guide.rules.ph.normal[0] && reading.ph <= guide.rules.ph.normal[1],
        statusText: reading.ph >= guide.rules.ph.normal[0] && reading.ph <= guide.rules.ph.normal[1] ? "Optimal" : "Perlu perhatian",
        stroke: "#2563eb",
        fill: "rgb(37 99 235 / 15%)",
        series: historySeries.map((r) => r.ph),
      },
      {
        id: "temp",
        label: "Suhu air",
        unit: "°C",
        value: reading.temperature,
        dec: 1,
        group: "water",
        addon: false,
        ok: reading.temperature >= guide.rules.temperature.normal[0] && reading.temperature <= guide.rules.temperature.normal[1],
        statusText: reading.temperature >= guide.rules.temperature.normal[0] && reading.temperature <= guide.rules.temperature.normal[1] ? "Optimal" : "Perlu perhatian",
        stroke: "#d97706",
        fill: "rgb(245 158 11 / 16%)",
        series: historySeries.map((r) => r.temperature),
      },
      {
        id: "ammonia",
        label: "Amonia bebas (NH₃)",
        unit: "mg/L",
        value: reading.ammonia,
        dec: 3,
        group: "nitrogen",
        addon: false,
        ok: reading.ammonia <= 0.5,
        statusText: reading.ammonia <= 0.5 ? "Optimal" : "Perlu perhatian",
        stroke: "#dc2626",
        fill: "rgb(220 38 38 / 14%)",
        series: historySeries.map((r) => r.ammonia),
      },
      {
        id: "nitrite",
        label: "Nitrit (NO₂)",
        unit: "mg/L",
        value: reading.nitrite,
        dec: 3,
        group: "nitrogen",
        addon: false,
        ok: reading.nitrite <= 0.25,
        statusText: reading.nitrite <= 0.25 ? "Optimal" : "Perlu perhatian",
        stroke: "#0a6bbd",
        fill: "rgb(10 107 189 / 14%)",
        series: historySeries.map((r) => r.nitrite),
      },
      {
        id: "nitrate",
        label: "Nitrat (NO₃)",
        unit: "mg/L",
        value: reading.nitrate,
        dec: 1,
        group: "nitrogen",
        addon: false,
        ok: reading.nitrate <= guide.rules.nitrate.normal[1],
        statusText: reading.nitrate <= guide.rules.nitrate.normal[1] ? "Optimal" : "Perlu perhatian",
        stroke: "#059669",
        fill: "rgb(5 150 105 / 14%)",
        series: historySeries.map((r) => r.nitrate),
      },
      {
        id: "do",
        label: "Oksigen terlarut (DO)",
        unit: "mg/L",
        value: meta.doSample,
        dec: 1,
        group: "water",
        addon: true,
        ok: meta.doSample >= guide.rules.do.normal[0],
        statusText: meta.doSample >= guide.rules.do.normal[0] ? "Optimal" : "Perlu perhatian",
        stroke: "#0284c7",
        fill: "rgb(2 132 199 / 15%)",
        series: historySeries.map((r, i) => Number((meta.doSample + Math.sin(i * 0.7) * 0.3 + (r.temperature > 29.5 ? -0.2 : 0.1)).toFixed(2))),
      },
      {
        id: "salinity",
        label: "Salinitas",
        unit: "ppt",
        value: meta.salSample,
        dec: 1,
        group: "water",
        addon: true,
        ok: meta.salSample >= guide.rules.salinity.normal[0] && meta.salSample <= guide.rules.salinity.normal[1],
        statusText: meta.salSample >= guide.rules.salinity.normal[0] && meta.salSample <= guide.rules.salinity.normal[1] ? "Optimal" : "Perlu perhatian",
        stroke: "#0f766e",
        fill: "rgb(15 118 110 / 15%)",
        series: historySeries.map((_, i) => Number((meta.salSample + Math.cos(i * 0.5) * 0.25).toFixed(2))),
      },
      {
        id: "signal",
        label: "Sinyal perangkat (RSSI)",
        unit: "dBm",
        value: pondRssi,
        dec: 0,
        group: "connection",
        addon: false,
        ok: pondRssi >= -75,
        statusText: pondRssi >= -75 ? "Sinyal kuat" : "Perlu perhatian",
        stroke: "#334155",
        fill: "rgb(51 65 85 / 14%)",
        series: historySeries.map((r) => signalDbmFromPercent(r.signalStrength)),
      },
    ];
    return items.filter((item) => filter === "all" || item.group === filter);
  }, [filter, guide, historySeries, meta.doSample, meta.salSample, pondRssi, reading]);

  const thresholdRows = useMemo(() => {
    const fmtNum = (val: number, dec: number) =>
      new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec,
      }).format(val);
    return [
      { label: "pH", unit: "", optimal: formatBandRange(guide.rules.ph.normal, 1), warn: formatBandRange(guide.rules.ph.warning, 1), current: fmtNum(reading.ph, 2), ok: reading.ph >= guide.rules.ph.normal[0] && reading.ph <= guide.rules.ph.normal[1] },
      { label: "Suhu", unit: "°C", optimal: formatBandRange(guide.rules.temperature.normal, 1), warn: formatBandRange(guide.rules.temperature.warning, 1), current: fmtNum(reading.temperature, 1), ok: reading.temperature >= guide.rules.temperature.normal[0] && reading.temperature <= guide.rules.temperature.normal[1] },
      { label: "NH₃", unit: "mg/L", optimal: formatBandRange(guide.rules.ammonia.normal, 3), warn: formatBandRange(guide.rules.ammonia.warning, 3), current: fmtNum(reading.ammonia, 3), ok: reading.ammonia <= 0.5 },
      { label: "NO₂", unit: "mg/L", optimal: formatBandRange(guide.rules.nitrite.normal, 3), warn: formatBandRange(guide.rules.nitrite.warning, 3), current: fmtNum(reading.nitrite, 3), ok: reading.nitrite <= 0.25 },
      { label: "NO₃", unit: "mg/L", optimal: formatBandRange(guide.rules.nitrate.normal, 1), warn: formatBandRange(guide.rules.nitrate.warning, 1), current: fmtNum(reading.nitrate, 1), ok: reading.nitrate <= guide.rules.nitrate.normal[1] },
      { label: "DO", unit: "mg/L", optimal: formatBandRange(guide.rules.do.normal, 1), warn: formatBandRange(guide.rules.do.warning, 1), current: fmtNum(meta.doSample, 1), ok: meta.doSample >= guide.rules.do.normal[0] },
      { label: "Salinitas", unit: "ppt", optimal: formatBandRange(guide.rules.salinity.normal, 1), warn: formatBandRange(guide.rules.salinity.warning, 1), current: fmtNum(meta.salSample, 1), ok: meta.salSample >= guide.rules.salinity.normal[0] && meta.salSample <= guide.rules.salinity.normal[1] },
    ];
  }, [guide, language, meta.doSample, meta.salSample, reading]);

  return (
    <PublicShell>
      {/* 1. Hero Card + 3 Pond Selectors */}
      <section className="public-about-hero-band" aria-labelledby="mon-sensor-title">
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
                  <Text>Monitoring Sensor</Text>
                </strong>
              </nav>

              <span className="public-eyebrow">
                <Radio size={14} aria-hidden="true" />
                <Text>Monitoring demo</Text>
              </span>

              <h1 id="mon-sensor-title" className="public-about-title">
                <Text>Kondisi kolam,</Text>{" "}
                <span className="public-accent">
                  <Text>sekali pandang.</Text>
                </span>
              </h1>

              <p className="public-about-lead">
                <Text>
                  Pilih kolam demo untuk melihat parameter terkini, status dari threshold, kesehatan perangkat, dan beban kincir. Semua angka adalah data simulasi.
                </Text>
              </p>
            </div>

            <div className="public-about-wave-stage public-mon-wave-stage">
              <svg className="public-about-wave-svg" viewBox="0 0 1200 240" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0,36 C280,-8 920,-8 1200,36 L1200,240 L0,240 Z" className="about-wave-1" />
                <path d="M0,62 C320,16 880,16 1200,62 L1200,240 L0,240 Z" className="about-wave-2" />
                <path d="M0,92 C350,42 850,42 1200,92 L1200,240 L0,240 Z" className="about-wave-3" />
              </svg>

              <div className="public-mon-pond-cards" role="group" aria-label={t("Pilih kolam demo")}>
                {PONDS.map((pond) => {
                  const pMeta = POND_META[pond.id] ?? POND_META["pond-001"];
                  const pLatest = latestByPond[pond.id];
                  const pOk = pLatest.riskStatus === "Normal";
                  return (
                    <button
                      key={pond.id}
                      type="button"
                      className="public-mon-pond-card"
                      aria-pressed={activePond.id === pond.id}
                      onClick={() => setActivePondId(pond.id)}
                    >
                      <div className="public-mon-pond-top">
                        <div>
                          <strong>{pond.name}</strong>
                          <span>
                            {pMeta.code} · <Text>{pMeta.commodity}</Text>
                          </span>
                        </div>
                        <span className={`public-status-chip ${pOk ? "is-ok" : "is-warn"}`}>
                          <Text>{pOk ? "Optimal" : "Perlu perhatian"}</Text>
                        </span>
                      </div>

                      <div className="public-mon-pond-kpis">
                        <div>
                          <small>pH</small>
                          <strong>{number(pLatest.ph, 2)}</strong>
                        </div>
                        <div>
                          <small>
                            <Text>Suhu</Text>
                          </small>
                          <strong>{number(pLatest.temperature, 1)}</strong>
                        </div>
                        <div>
                          <small>NH₃</small>
                          <strong>{number(pLatest.ammonia, 3)}</strong>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Selected Pond Metadata Card */}
      <section className="public-section public-mon-summary-section" aria-label={activePond.name}>
        <div className="public-container">
          <div className="public-mon-summary-card">
            <div className="public-mon-summary-copy">
              <div className="public-mon-summary-title-row">
                <h2>{activePond.name}</h2>
                <span className={`public-status-chip ${isNormal ? "is-ok" : "is-warn"}`}>
                  <Text>{isNormal ? "Optimal" : "Perlu perhatian"}</Text>
                </span>
                <span className="public-demo-pill">
                  <Text>Data Demo</Text>
                </span>
              </div>
              <p>
                <Text>
                  {isNormal
                    ? "Seluruh parameter dalam rentang contoh. Lanjutkan pemantauan berkala."
                    : "Sebagian parameter melewati rentang contoh. Periksa aerasi dan kondisi kolam."}
                </Text>
              </p>
            </div>

            <div className="public-mon-meta-grid">
              <div>
                <span>
                  <Fish size={13} aria-hidden="true" /> <Text>Komoditas</Text>
                </span>
                <strong>
                  <Text>{meta.commodity}</Text>
                </strong>
              </div>
              <div>
                <span>
                  <Ruler size={13} aria-hidden="true" /> <Text>Luas · umur</Text>
                </span>
                <strong>
                  {activePond.area} · {meta.ageDays} <Text>hari</Text>
                </strong>
              </div>
              <div>
                <span>
                  <Clock size={13} aria-hidden="true" /> <Text>Pembacaan</Text>
                </span>
                <strong>
                  <Text>Hari ini · 14:00 WIB</Text>
                </strong>
              </div>
              <div>
                <span>
                  <Cpu size={13} aria-hidden="true" /> <Text>Interval</Text>
                </span>
                <strong>
                  <Text>30 detik</Text>
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Parameter Terkini Grid (4x2) */}
      <section className="public-section public-mon-params-section" aria-labelledby="mon-params-title">
        <div className="public-container">
          <div className="public-mon-section-head">
            <h2 id="mon-params-title">
              <Text>Parameter terkini</Text>
            </h2>
            <p>
              <Text>Parameter dasar selalu ditampilkan; parameter tambahan sesuai instrumen.</Text>
            </p>
          </div>

          <div className="public-mon-toolbar">
            <div className="public-mon-pill-group" role="group" aria-label={t("Kelompok parameter")}>
              {PARAMETER_FILTERS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  <Text>{label}</Text>
                </button>
              ))}
            </div>

            <div className="public-mon-pill-group" role="group" aria-label={t("Periode")}>
              {PERIOD_TABS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={period === key}
                  onClick={() => setPeriod(key)}
                >
                  <Text>{label}</Text>
                </button>
              ))}
            </div>
          </div>

          <div className="public-parameter-grid">
            {sensorCards.map((param) => {
              const spark = buildSparklinePath(param.series);
              return (
                <article className="public-parameter" key={param.id}>
                  <div className="public-parameter-head">
                    <h3>
                      <Text>{param.label}</Text>
                    </h3>
                    {param.addon && (
                      <span className="public-param-addon">
                        <Text>tambahan</Text>
                      </span>
                    )}
                  </div>
                  <div className="public-parameter-body">
                    <div className="public-parameter-value">
                      {number(param.value, param.dec)}
                      {param.unit && <span>{param.unit}</span>}
                    </div>
                    <span className={`public-param-status ${param.ok ? "" : "is-warn"}`}>
                      <i aria-hidden="true" />
                      <Text>{param.statusText}</Text>
                    </span>
                  </div>
                  <svg className="public-sparkline" viewBox="0 0 160 36" aria-hidden="true">
                    <path d={spark.area} fill={param.fill} />
                    <path d={spark.path} fill="none" stroke={param.stroke} strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Perangkat & Konektivitas + Rentang Status */}
      <section className="public-section public-section-tinted" aria-labelledby="device-threshold-title">
        <div className="public-container">
          <div className="public-mon-device-threshold-grid">
            <article className="public-mon-device-card">
              <div className="public-mon-card-title">
                <span className="public-accordion-icon" data-tone="blue" aria-hidden="true">
                  <Wifi size={18} />
                </span>
                <h2 id="device-threshold-title">
                  <Text>Perangkat &amp; konektivitas</Text>
                </h2>
              </div>

              <div className="public-mon-rssi-hero">
                <div className="public-mon-signal-bars" aria-hidden="true">
                  <span style={{ height: "10px" }} />
                  <span style={{ height: "16px" }} />
                  <span style={{ height: "22px" }} />
                  <span style={{ height: "28px" }} className={pondRssi < -75 ? "is-dim" : ""} />
                </div>
                <strong>
                  {pondRssi} <small>dBm</small>
                </strong>
              </div>

              <span className={`public-param-status ${pondRssi >= -75 ? "" : "is-warn"}`}>
                <i aria-hidden="true" />
                <Text>{pondRssi >= -75 ? "Sinyal kuat" : "Perlu perhatian"}</Text>
              </span>

              <dl className="public-mon-kv-list">
                <div>
                  <dt>
                    <Text>IoT Logger</Text>
                  </dt>
                  <dd>
                    <Text>Terhubung (simulasi)</Text>
                  </dd>
                </div>
                <div>
                  <dt>
                    <Text>Transport</Text>
                  </dt>
                  <dd>MQTT over WSS</dd>
                </div>
                <div>
                  <dt>
                    <Text>Pembacaan terakhir</Text>
                  </dt>
                  <dd>
                    <Text>Hari ini · 14:00 WIB</Text>
                  </dd>
                </div>
              </dl>

              <p className="public-mon-rssi-note">
                <Text>RSSI menunjukkan kualitas koneksi perangkat dan tidak memengaruhi status kualitas air.</Text>
              </p>
            </article>

            <article className="public-mon-threshold-card">
              <div className="public-mon-threshold-head">
                <h3>
                  <Text>Rentang status</Text> · <Text>{meta.commodity}</Text>
                </h3>
                <Link href="/login" className="public-mon-lock-btn">
                  <Lock size={13} aria-hidden="true" />
                  <Text>Ubah threshold</Text>
                </Link>
              </div>

              <div className="public-mon-table-wrap">
                <table className="public-mon-threshold-table">
                  <thead>
                    <tr>
                      <th>
                        <Text>PARAMETER</Text>
                      </th>
                      <th>
                        <Text>OPTIMAL</Text>
                      </th>
                      <th>
                        <Text>WASPADA</Text>
                      </th>
                      <th>
                        <Text>SAAT INI</Text>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {thresholdRows.map((row) => (
                      <tr key={row.label}>
                        <td>
                          <strong>
                            <Text>{row.label}</Text>
                          </strong>{" "}
                          {row.unit && <small>{row.unit}</small>}
                        </td>
                        <td data-label="OPTIMAL">{row.optimal}</td>
                        <td data-label="WASPADA">{row.warn}</td>
                        <td data-label="SAAT INI">
                          <div className="public-mon-current-cell">
                            <strong>{row.current}</strong>
                            <span className={`public-param-status ${row.ok ? "" : "is-warn"}`}>
                              <i aria-hidden="true" />
                              <Text>{row.ok ? "Optimal" : "Perlu perhatian"}</Text>
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 5. Meter Energi Kincir + Bottom Blue CTA */}
      <section id="energi" className="public-section" aria-labelledby="energy-meter-title">
        <div className="public-container">
          <div className="public-mon-energy-head">
            <div className="public-mon-card-title">
              <span className="public-mon-amber-icon" aria-hidden="true">
                <Zap size={18} />
              </span>
              <div>
                <h2 id="energy-meter-title">
                  <Text>Meter energi kincir</Text>
                </h2>
                <p>
                  <Text>Enam pembacaan listrik</Text> · <Text>jam operasi hari ini</Text>{" "}
                  {number(energyStats.aeratorHours, 1)} <Text>jam</Text>
                </p>
              </div>
            </div>

            <div className="public-mon-energy-locks">
              <Link href="/login" className="public-mon-lock-btn">
                <Lock size={13} aria-hidden="true" />
                <Text>Kontrol aerator</Text>
              </Link>
              <Link href="/login" className="public-mon-lock-btn">
                <Lock size={13} aria-hidden="true" />
                <Text>Jalankan sikat sensor</Text>
              </Link>
            </div>
          </div>

          <div className="public-mon-energy-grid">
            <article className="public-mon-energy-card">
              <span>
                <Text>Tegangan</Text>
              </span>
              <strong>
                {number(energyStats.voltage, 1)} <small>V</small>
              </strong>
            </article>
            <article className="public-mon-energy-card">
              <span>
                <Text>Arus</Text>
              </span>
              <strong>
                {number(energyStats.current, 2)} <small>A</small>
              </strong>
            </article>
            <article className="public-mon-energy-card">
              <span>
                <Text>Daya aktif</Text>
              </span>
              <strong>
                {number(energyStats.avgWatts, 0)} <small>W</small>
              </strong>
            </article>
            <article className="public-mon-energy-card">
              <span>
                <Text>Faktor daya</Text>
              </span>
              <strong>{number(energyStats.powerFactor, 2)}</strong>
            </article>
            <article className="public-mon-energy-card">
              <span>
                <Text>Frekuensi</Text>
              </span>
              <strong>
                {number(energyStats.frequency, 1)} <small>Hz</small>
              </strong>
            </article>
            <article className="public-mon-energy-card">
              <span>
                <Text>Meter kumulatif</Text>
              </span>
              <strong>
                {number(energyStats.cumulativeKwh, 1)} <small>kWh</small>
              </strong>
            </article>
          </div>

          <div className="public-workflow-blue public-mon-bottom-cta">
            <h2>
              <Text>Lihat bagaimana parameter berubah dari waktu ke waktu.</Text>
            </h2>
            <p>
              <Text>Grafik gabungan 24 jam, 7 hari, dan 30 hari.</Text>
            </p>
            <div className="public-mon-bottom-actions">
              <Link href="/monitoring/grafik" className="public-button public-button-hero-white">
                <Text>Buka grafik gabungan</Text>
                <span className="public-pill-icon" aria-hidden="true">
                  <ArrowRight size={15} />
                </span>
              </Link>
              <Link href="/fitur/rekomendasi-ai" className="public-inline-link public-mon-white-link">
                <Text>Rekomendasi kolam ini</Text>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
