"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, ChevronDown, Gauge, Info, TrendingUp } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";

type PondKey = "a" | "b" | "c";
type ParamKey = "ph" | "temp" | "nh3" | "no2" | "do" | "salinity";
type HorizonKey = 6 | 12 | 24;
type DriverState = "Optimal" | "Waspada" | "Tidak tersedia";

interface DriverRow {
  label: string;
  pct: number;
  state: DriverState;
}

interface ForecastSeries {
  current: number;
  dec: number;
  mae: number;
  historyLeft: readonly number[];
  historyRight: readonly number[];
  forecastDeltas: readonly number[]; // normalized offsets for +3h, +6h, +12h / horizon
  uncertainty: readonly [number, number, number];
}

interface PondPredictionProfile {
  id: PondKey;
  label: string;
  status: "Optimal" | "Perlu perhatian";
  arcPct: number;
  influenceCount: number;
  drivers: readonly DriverRow[];
  series: Record<ParamKey, ForecastSeries>;
}

const PARAM_TABS: readonly { key: ParamKey; label: string; unit: string }[] = [
  { key: "ph", label: "pH", unit: "" },
  { key: "temp", label: "Suhu", unit: "°C" },
  { key: "nh3", label: "NH₃", unit: "mg/L" },
  { key: "no2", label: "NO₂", unit: "mg/L" },
  { key: "do", label: "DO", unit: "mg/L" },
  { key: "salinity", label: "Salinitas", unit: "ppt" },
];

const HORIZON_TABS: readonly { value: HorizonKey; label: string }[] = [
  { value: 6, label: "6 jam" },
  { value: 12, label: "12 jam" },
  { value: 24, label: "24 jam" },
];

const PREDICTION_PONDS: Record<PondKey, PondPredictionProfile> = {
  a: {
    id: "a",
    label: "Kolam Demo A",
    status: "Optimal",
    arcPct: 92,
    influenceCount: 0,
    drivers: [
      { label: "pH", pct: 18, state: "Optimal" },
      { label: "Suhu", pct: 20, state: "Optimal" },
      { label: "NH₃", pct: 15, state: "Optimal" },
      { label: "NO₂", pct: 16, state: "Optimal" },
      { label: "NO₃", pct: 22, state: "Optimal" },
      { label: "DO", pct: 20, state: "Optimal" },
      { label: "Salinitas", pct: 19, state: "Optimal" },
    ],
    series: {
      ph: {
        current: 7.92,
        dec: 2,
        mae: 0.05,
        historyLeft: [7.88, 7.89, 7.9, 7.88, 7.87, 7.86, 7.85],
        historyRight: [7.84, 7.85, 7.86, 7.87, 7.89, 7.9, 7.91, 7.92],
        forecastDeltas: [0.02, 0.03, 0.05],
        uncertainty: [0.04, 0.06, 0.09],
      },
      temp: {
        current: 29.4,
        dec: 1,
        mae: 0.2,
        historyLeft: [28.6, 28.5, 28.4, 28.5, 28.7, 28.9, 29.0],
        historyRight: [29.1, 29.3, 29.5, 29.6, 29.5, 29.4, 29.4, 29.4],
        forecastDeltas: [0.2, 0.1, -0.3],
        uncertainty: [0.15, 0.25, 0.4],
      },
      nh3: {
        current: 0.012,
        dec: 3,
        mae: 0.004,
        historyLeft: [0.01, 0.011, 0.011, 0.01, 0.01, 0.011, 0.011],
        historyRight: [0.011, 0.012, 0.012, 0.011, 0.012, 0.012, 0.012, 0.012],
        forecastDeltas: [0.001, 0.002, 0.003],
        uncertainty: [0.002, 0.003, 0.005],
      },
      no2: {
        current: 0.04,
        dec: 2,
        mae: 0.01,
        historyLeft: [0.03, 0.03, 0.04, 0.04, 0.03, 0.03, 0.04],
        historyRight: [0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04],
        forecastDeltas: [0.0, 0.01, 0.01],
        uncertainty: [0.01, 0.01, 0.02],
      },
      do: {
        current: 5.8,
        dec: 1,
        mae: 0.12,
        historyLeft: [5.4, 5.4, 5.5, 5.5, 5.6, 5.6, 5.7],
        historyRight: [5.7, 5.7, 5.75, 5.8, 5.8, 5.8, 5.8, 5.8],
        forecastDeltas: [0.05, 0.1, 0.15],
        uncertainty: [0.08, 0.14, 0.22],
      },
      salinity: {
        current: 18.5,
        dec: 1,
        mae: 0.15,
        historyLeft: [18.4, 18.4, 18.5, 18.5, 18.4, 18.4, 18.5],
        historyRight: [18.5, 18.5, 18.5, 18.5, 18.5, 18.5, 18.5, 18.5],
        forecastDeltas: [0.0, 0.1, 0.1],
        uncertainty: [0.1, 0.18, 0.28],
      },
    },
  },
  b: {
    id: "b",
    label: "Kolam Demo B",
    status: "Perlu perhatian",
    arcPct: 68,
    influenceCount: 1,
    drivers: [
      { label: "pH", pct: 22, state: "Optimal" },
      { label: "Suhu", pct: 24, state: "Optimal" },
      { label: "NH₃", pct: 58, state: "Waspada" },
      { label: "NO₂", pct: 20, state: "Optimal" },
      { label: "NO₃", pct: 21, state: "Optimal" },
      { label: "DO", pct: 26, state: "Optimal" },
      { label: "Salinitas", pct: 16, state: "Optimal" },
    ],
    series: {
      ph: {
        current: 7.45,
        dec: 2,
        mae: 0.06,
        historyLeft: [7.54, 7.52, 7.5, 7.49, 7.48, 7.46, 7.45],
        historyRight: [7.44, 7.45, 7.46, 7.46, 7.45, 7.45, 7.45, 7.45],
        forecastDeltas: [-0.03, -0.07, -0.14],
        uncertainty: [0.06, 0.08, 0.12],
      },
      temp: {
        current: 30.2,
        dec: 1,
        mae: 0.24,
        historyLeft: [29.4, 29.5, 29.7, 29.8, 30.0, 30.1, 30.1],
        historyRight: [30.1, 30.2, 30.3, 30.3, 30.2, 30.2, 30.2, 30.2],
        forecastDeltas: [0.3, 0.4, 0.2],
        uncertainty: [0.18, 0.28, 0.45],
      },
      nh3: {
        current: 0.034,
        dec: 3,
        mae: 0.005,
        historyLeft: [0.022, 0.024, 0.026, 0.028, 0.03, 0.031, 0.032],
        historyRight: [0.032, 0.033, 0.033, 0.034, 0.034, 0.034, 0.034, 0.034],
        forecastDeltas: [0.004, 0.008, 0.012],
        uncertainty: [0.003, 0.005, 0.008],
      },
      no2: {
        current: 0.14,
        dec: 2,
        mae: 0.02,
        historyLeft: [0.11, 0.12, 0.12, 0.13, 0.13, 0.13, 0.14],
        historyRight: [0.14, 0.14, 0.14, 0.14, 0.14, 0.14, 0.14, 0.14],
        forecastDeltas: [0.01, 0.02, 0.03],
        uncertainty: [0.01, 0.02, 0.03],
      },
      do: {
        current: 5.4,
        dec: 1,
        mae: 0.14,
        historyLeft: [5.6, 5.5, 5.5, 5.4, 5.4, 5.3, 5.3],
        historyRight: [5.3, 5.35, 5.4, 5.4, 5.4, 5.4, 5.4, 5.4],
        forecastDeltas: [-0.08, -0.15, -0.24],
        uncertainty: [0.1, 0.16, 0.25],
      },
      salinity: {
        current: 0.8,
        dec: 1,
        mae: 0.1,
        historyLeft: [0.7, 0.7, 0.8, 0.8, 0.8, 0.8, 0.8],
        historyRight: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8],
        forecastDeltas: [0.0, 0.0, 0.1],
        uncertainty: [0.05, 0.08, 0.12],
      },
    },
  },
  c: {
    id: "c",
    label: "Kolam Demo C",
    status: "Perlu perhatian",
    arcPct: 62,
    influenceCount: 3,
    drivers: [
      { label: "pH", pct: 18, state: "Optimal" },
      { label: "Suhu", pct: 18, state: "Optimal" },
      { label: "NH₃", pct: 61, state: "Waspada" },
      { label: "NO₂", pct: 18, state: "Optimal" },
      { label: "NO₃", pct: 0, state: "Tidak tersedia" },
      { label: "DO", pct: 61, state: "Waspada" },
      { label: "Salinitas", pct: 18, state: "Optimal" },
    ],
    series: {
      ph: {
        current: 8.31,
        dec: 2,
        mae: 0.06,
        historyLeft: [8.31, 8.33, 8.3, 8.28, 8.29, 8.25, 8.24, 8.15],
        historyRight: [8.06, 8.03, 8.0, 7.96, 7.96, 7.97, 8.02, 8.12, 8.2, 8.3, 8.31],
        forecastDeltas: [-0.02, -0.13, -0.35],
        uncertainty: [0.07, 0.09, 0.13],
      },
      temp: {
        current: 31.2,
        dec: 1,
        mae: 0.25,
        historyLeft: [30.1, 30.0, 29.8, 29.9, 30.2, 30.4, 30.6, 30.8],
        historyRight: [30.9, 31.0, 31.1, 31.2, 31.3, 31.3, 31.2, 31.2],
        forecastDeltas: [0.2, -0.1, -0.6],
        uncertainty: [0.18, 0.3, 0.48],
      },
      nh3: {
        current: 0.064,
        dec: 3,
        mae: 0.006,
        historyLeft: [0.042, 0.045, 0.047, 0.05, 0.052, 0.054, 0.055],
        historyRight: [0.056, 0.058, 0.06, 0.061, 0.062, 0.063, 0.064, 0.064],
        forecastDeltas: [0.005, 0.011, 0.019],
        uncertainty: [0.004, 0.007, 0.011],
      },
      no2: {
        current: 0.18,
        dec: 2,
        mae: 0.02,
        historyLeft: [0.14, 0.15, 0.15, 0.16, 0.16, 0.17, 0.17],
        historyRight: [0.17, 0.17, 0.18, 0.18, 0.18, 0.18, 0.18, 0.18],
        forecastDeltas: [0.01, 0.02, 0.04],
        uncertainty: [0.01, 0.02, 0.03],
      },
      do: {
        current: 4.3,
        dec: 1,
        mae: 0.15,
        historyLeft: [4.9, 4.8, 4.8, 4.7, 4.6, 4.5, 4.5],
        historyRight: [4.4, 4.4, 4.35, 4.3, 4.25, 4.25, 4.3, 4.3],
        forecastDeltas: [-0.1, -0.2, -0.35],
        uncertainty: [0.12, 0.19, 0.28],
      },
      salinity: {
        current: 19.2,
        dec: 1,
        mae: 0.18,
        historyLeft: [19.1, 19.1, 19.2, 19.2, 19.1, 19.2, 19.2],
        historyRight: [19.2, 19.2, 19.2, 19.2, 19.2, 19.2, 19.2, 19.2],
        forecastDeltas: [0.0, 0.1, 0.1],
        uncertainty: [0.1, 0.16, 0.25],
      },
    },
  },
};

const DISTINCTION_CARDS = [
  {
    icon: Activity,
    tone: "teal",
    title: "Histori",
    desc: "Data yang benar-benar terekam oleh sensor, dengan timestamp asli.",
  },
  {
    icon: Gauge,
    tone: "blue",
    title: "Prediksi",
    desc: "Estimasi kondisi kolam pada saat ini dari pembacaan terbaru.",
  },
  {
    icon: TrendingUp,
    tone: "navy",
    title: "Peramalan",
    desc: "Proyeksi ke depan dengan rentang ketidakpastian yang melebar.",
  },
] as const;

export default function PrediksiPeramalanPage() {
  const { t, language } = usePreferences();
  const [pondKey, setPondKey] = useState<PondKey>("c");
  const [paramKey, setParamKey] = useState<ParamKey>("ph");
  const [horizon, setHorizon] = useState<HorizonKey>(12);

  const activePond = PREDICTION_PONDS[pondKey];
  const activeParam = PARAM_TABS.find((item) => item.key === paramKey) ?? PARAM_TABS[0];
  const activeSeries = activePond.series[paramKey];

  const fmt = (val: number, dec = activeSeries.dec) =>
    new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(val);

  const horizonScale = horizon === 6 ? 0.55 : horizon === 24 ? 1.45 : 1;
  const forecastSteps =
    horizon === 6
      ? ["+2 jam", "+4 jam", "+6 jam"]
      : horizon === 24
        ? ["+6 jam", "+12 jam", "+24 jam"]
        : ["+3 jam", "+6 jam", "+12 jam"];

  const forecastPoints = forecastSteps.map((label, idx) => ({
    label,
    value: activeSeries.current + activeSeries.forecastDeltas[idx] * horizonScale,
    err: activeSeries.uncertainty[idx] * horizonScale,
  }));

  const chartModel = (() => {
    const leftPts = activeSeries.historyLeft;
    const rightPts = activeSeries.historyRight;
    const fVals = [activeSeries.current, ...forecastPoints.map((p) => p.value)];
    const fHigh = [activeSeries.current, ...forecastPoints.map((p) => p.value + p.err)];
    const fLow = [activeSeries.current, ...forecastPoints.map((p) => p.value - p.err)];

    const allVals = [...leftPts, ...rightPts, ...fHigh, ...fLow];
    const min = Math.min(...allVals);
    const max = Math.max(...allVals);
    const padSpan = Math.max(0.02, (max - min) * 0.14);
    const yMin = min - padSpan;
    const yMax = max + padSpan;

    const plotLeft = 58;
    const plotRight = 696;
    const splitX = 482;
    const plotTop = 22;
    const plotBottom = 266;
    const yMap = (v: number) => Number((plotBottom - ((v - yMin) / (yMax - yMin)) * (plotBottom - plotTop)).toFixed(1));

    const leftGapEnd = leftPts.length > 0 ? 186 : plotLeft;
    const rightStart = 214;

    const polyLeft = leftPts
      .map((v, i) => {
        const x = Number((plotLeft + (i / Math.max(1, leftPts.length - 1)) * (leftGapEnd - plotLeft)).toFixed(1));
        return `${x},${yMap(v)}`;
      })
      .join(" ");

    const polyRight = rightPts
      .map((v, i) => {
        const x = Number((rightStart + (i / Math.max(1, rightPts.length - 1)) * (splitX - rightStart)).toFixed(1));
        return `${x},${yMap(v)}`;
      })
      .join(" ");

    const polyForecast = fVals
      .map((v, i) => {
        const x = Number((splitX + (i / Math.max(1, fVals.length - 1)) * (plotRight - splitX)).toFixed(1));
        return `${x},${yMap(v)}`;
      })
      .join(" ");

    const polyUpper = fHigh.map((v, i) => {
      const x = Number((splitX + (i / Math.max(1, fHigh.length - 1)) * (plotRight - splitX)).toFixed(1));
      return `${x},${yMap(v)}`;
    });
    const polyLower = fLow
      .map((v, i) => {
        const x = Number((splitX + (i / Math.max(1, fLow.length - 1)) * (plotRight - splitX)).toFixed(1));
        return `${x},${yMap(v)}`;
      })
      .reverse();

    const fanPolygon = [...polyUpper, ...polyLower].join(" ");
    const yTicks = [yMax, yMax - (yMax - yMin) / 3, yMin + (yMax - yMin) / 3, yMin];

    return {
      plotLeft,
      plotRight,
      splitX,
      plotTop,
      plotBottom,
      yMap,
      polyLeft,
      polyRight,
      polyForecast,
      fanPolygon,
      yTicks,
    };
  })();

  const gaugeDash = Math.round((activePond.arcPct / 100) * 188);

  return (
    <PublicShell>
      {/* 1. Hero Card + Blue Wave Toolbar */}
      <section className="public-about-hero-band" aria-labelledby="pred-title">
        <div className="public-container">
          <div className="public-about-hero-card">
            <div className="public-about-hero-head">
              <nav className="public-about-breadcrumb" aria-label={t("Jejak halaman")}>
                <Link href="/">
                  <Text>Beranda</Text>
                </Link>
                <span aria-hidden="true">›</span>
                <Link href="/fitur">
                  <Text>Fitur</Text>
                </Link>
                <span aria-hidden="true">›</span>
                <strong>
                  <Text>Prediksi &amp; Peramalan</Text>
                </strong>
              </nav>

              <span className="public-eyebrow">
                <TrendingUp size={14} aria-hidden="true" />
                <Text>AI · prediksi &amp; peramalan</Text>
              </span>

              <h1 id="pred-title" className="public-about-title">
                <Text>Kondisi sekarang,</Text>{" "}
                <span className="public-accent">
                  <Text>arah ke depan.</Text>
                </span>
              </h1>

              <p className="public-about-lead">
                <Text>
                  Prediksi snapshot menilai kondisi saat ini dari pembacaan terbaru. Peramalan memproyeksikan tren parameter beberapa jam ke depan. Keduanya dibedakan dengan jelas dari data histori.
                </Text>
              </p>
            </div>

            <div className="public-about-wave-stage public-pred-wave-stage">
              <svg className="public-about-wave-svg" viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0,36 C280,-8 920,-8 1200,36 L1200,220 L0,220 Z" className="about-wave-1" />
                <path d="M0,62 C320,16 880,16 1200,62 L1200,220 L0,220 Z" className="about-wave-2" />
                <path d="M0,92 C350,42 850,42 1200,92 L1200,220 L0,220 Z" className="about-wave-3" />
              </svg>

              <div className="public-pred-toolbar-card">
                <div className="public-pred-pond-col">
                  <span className="public-pond-select-label">
                    <Text>KOLAM DEMO</Text>
                  </span>
                  <details className="public-pond-dropdown">
                    <summary aria-label={t("Pilih kolam demo")}>
                      <span>
                        <Text>{activePond.label}</Text>
                      </span>
                      <ChevronDown size={15} aria-hidden="true" />
                    </summary>
                    <div className="public-pond-dropdown-menu" role="group" aria-label={t("Pilih kolam demo")}>
                      {(["a", "b", "c"] as const).map((key) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={pondKey === key}
                          onClick={(event) => {
                            setPondKey(key);
                            event.currentTarget.closest("details")?.removeAttribute("open");
                          }}
                        >
                          <Text>{PREDICTION_PONDS[key].label}</Text>
                        </button>
                      ))}
                    </div>
                  </details>
                </div>

                <div className="public-pred-mode-pills">
                  <a href="#peramalan" className="public-pred-mode-pill">
                    <span className="is-hist-line" aria-hidden="true" />
                    <Text>Histori</Text>
                  </a>
                  <a href="#prediksi-snapshot" className="public-pred-mode-pill">
                    <span className="is-pred-dot" aria-hidden="true" />
                    <Text>Prediksi</Text>
                  </a>
                  <a href="#peramalan" className="public-pred-mode-pill is-soft">
                    <Text>Peramalan</Text>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Snapshot Prediction + Influencing Parameters */}
      <section id="prediksi-snapshot" className="public-section public-about-who-band" aria-labelledby="snapshot-title">
        <div className="public-container">
          <div className="public-about-left-heading">
            <span className="public-eyebrow">
              <Gauge size={14} aria-hidden="true" />
              <Text>Prediksi snapshot</Text>
            </span>
            <h2 id="snapshot-title">
              <Text>Bagaimana kondisi</Text>{" "}
              <span className="public-accent">
                <Text>{activePond.label}</Text>
              </span>{" "}
              <Text>saat ini?</Text>
            </h2>
          </div>

          <div className="public-pred-snapshot-grid">
            <article className={`public-pred-gauge-card ${activePond.status === "Optimal" ? "is-ok" : "is-warn"}`}>
              <svg viewBox="0 0 180 112" className="public-pred-gauge-svg" aria-hidden="true">
                <path d="M 22 96 A 68 68 0 0 1 158 96" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="14" strokeLinecap="round" />
                <path
                  d="M 22 96 A 68 68 0 0 1 158 96"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={`${gaugeDash} 220`}
                />
              </svg>
              <strong>
                <Text>{activePond.status}</Text>
              </strong>
              <p>
                <Text>Snapshot Hari ini · 14:00 WIB</Text>
              </p>
              <span className="public-demo-pill">• DEMO DATA</span>
            </article>

            <article className="public-pred-drivers-card">
              <h3>
                <Text>Parameter yang memengaruhi estimasi</Text>
              </h3>

              <div className="public-pred-drivers-list">
                {activePond.drivers.map((row) => (
                  <div className="public-pred-driver-row" key={row.label}>
                    <span className="public-pred-driver-name">{row.label}</span>
                    <div className="public-pred-driver-track">
                      <span
                        className={
                          row.state === "Optimal"
                            ? "is-ok"
                            : row.state === "Waspada"
                              ? "is-warn"
                              : "is-missing"
                        }
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span
                      className={`public-pred-driver-pill ${
                        row.state === "Optimal" ? "is-ok" : row.state === "Waspada" ? "is-warn" : "is-missing"
                      }`}
                    >
                      • <Text>{row.state}</Text>
                    </span>
                  </div>
                ))}
              </div>

              <p className="public-pred-drivers-note">
                <Text>Panjang batang menggambarkan seberapa jauh parameter dari rentang optimal contoh.</Text>
                <br />
                <Text>Parameter yang tidak tersedia tidak dihitung sebagai normal.</Text> {activePond.influenceCount}{" "}
                <Text>parameter memengaruhi status.</Text>
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 3. Time-Series Forecast + Forecast Points & MAE Card */}
      <section id="peramalan" className="public-section public-section-tinted" aria-labelledby="forecast-title">
        <div className="public-container">
          <div className="public-pred-forecast-head">
            <div>
              <span className="public-eyebrow">
                <TrendingUp size={14} aria-hidden="true" />
                <Text>Peramalan deret waktu</Text>
              </span>
              <h2 id="forecast-title">
                <Text>Ke mana arah</Text>{" "}
                <span className="public-accent">
                  <Text>{activeParam.label}</Text>
                </span>{" "}
                <Text>dalam</Text> {horizon} <Text>jam?</Text>
              </h2>
            </div>
            <span className="public-demo-pill">• SIMULATED FORECAST</span>
          </div>

          <div className="public-pred-controls-row">
            <div className="public-mon-pill-group" role="group" aria-label={t("Pilih parameter peramalan")}>
              {PARAM_TABS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={paramKey === item.key}
                  onClick={() => setParamKey(item.key)}
                >
                  <Text>{item.label}</Text>
                </button>
              ))}
            </div>

            <div className="public-mon-pill-group" role="group" aria-label={t("Pilih rentang peramalan")}>
              {HORIZON_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={horizon === tab.value}
                  onClick={() => setHorizon(tab.value)}
                >
                  <Text>{tab.label}</Text>
                </button>
              ))}
            </div>
          </div>

          <div className="public-pred-workspace-grid">
            <div className="public-pred-chart-card">
              <svg viewBox="0 0 720 315" className="public-pred-chart-svg" role="img" aria-label={t("Grafik histori dan peramalan")}>
                <rect
                  x={chartModel.splitX}
                  y={chartModel.plotTop}
                  width={chartModel.plotRight - chartModel.splitX}
                  height={chartModel.plotBottom - chartModel.plotTop}
                  fill="rgb(37 99 235 / 6%)"
                />
                {chartModel.yTicks.map((val, idx) => {
                  const y = chartModel.yMap(val);
                  return (
                    <g key={idx}>
                      <line x1={chartModel.plotLeft} y1={y} x2={chartModel.plotRight} y2={y} className="grafik-grid-line" />
                      <text x={chartModel.plotLeft - 10} y={y + 4} textAnchor="end" className="grafik-axis-text">
                        {fmt(val)}
                      </text>
                    </g>
                  );
                })}
                <line
                  x1={chartModel.splitX}
                  y1={chartModel.plotTop}
                  x2={chartModel.splitX}
                  y2={chartModel.plotBottom}
                  stroke="#93c5fd"
                  strokeDasharray="4 4"
                />
                <polygon points={chartModel.fanPolygon} fill="rgb(59 130 246 / 14%)" />
                <polyline fill="none" stroke="#0d9488" strokeWidth="2.3" points={chartModel.polyLeft} />
                <polyline fill="none" stroke="#0d9488" strokeWidth="2.3" points={chartModel.polyRight} />
                <polyline fill="none" stroke="#1d4ed8" strokeWidth="2.3" strokeDasharray="5 5" points={chartModel.polyForecast} />

                {[
                  { x: 66, text: "14:00" },
                  { x: 162, text: "20:30" },
                  { x: 258, text: "03:00" },
                  { x: 356, text: "09:30" },
                  { x: 454, text: "16:00" },
                  { x: 560, text: "22:30" },
                  { x: 672, text: horizon === 24 ? "14:00 (+1)" : "02:00 (+1)" },
                ].map((tick) => (
                  <text key={tick.text} x={tick.x} y={294} textAnchor="middle" className="grafik-axis-text">
                    {tick.text}
                  </text>
                ))}
              </svg>

              <div className="public-pred-legend">
                <span>
                  <i className="is-hist" aria-hidden="true" />
                  <Text>Histori 24 jam</Text>
                </span>
                <span>
                  <i className="is-forecast" aria-hidden="true" />
                  <Text>Peramalan</Text>
                </span>
                <span>
                  <i className="is-band" aria-hidden="true" />
                  <Text>Rentang ketidakpastian</Text>
                </span>
              </div>
            </div>

            <aside className="public-pred-sidebar">
              <div className="public-pred-points-card">
                <h3>
                  <Text>Titik peramalan</Text>
                </h3>
                <dl className="public-pred-points-list">
                  <div>
                    <dt>
                      <Text>Sekarang</Text>
                    </dt>
                    <dd>{fmt(activeSeries.current)}</dd>
                  </div>
                  {forecastPoints.map((pt) => (
                    <div key={pt.label}>
                      <dt>
                        <Text>{pt.label}</Text>
                      </dt>
                      <dd>
                        <strong>{fmt(pt.value)}</strong> <span>± {fmt(pt.err)}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="public-pred-mae-card">
                <div className="public-pred-mae-head">
                  <span>
                    <Text>Evaluasi MAE</Text>
                  </span>
                  <Info size={14} aria-hidden="true" />
                </div>
                <strong>{fmt(activeSeries.mae, activeSeries.dec)}</strong>
                <code>MAE = (1/n) Σ |aktual - peramalan|</code>
                <p>
                  <Text>
                    Angka contoh untuk simulasi, bukan hasil validasi model. MAE aktual ditinjau admin mitra.
                  </Text>
                </p>
              </div>
            </aside>
          </div>

          <div className="public-pred-bottom-links">
            <Link href="/fitur/rekomendasi-ai">
              <span>
                <Text>Rekomendasi &amp; AI</Text>
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/monitoring/grafik">
              <span>
                <Text>Grafik histori lengkap</Text>
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Histori / Prediksi / Peramalan Distinction Cards */}
      <section className="public-section" aria-label={t("Perbedaan histori, prediksi, dan peramalan")}>
        <div className="public-container">
          <div className="public-card-grid-3">
            {DISTINCTION_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <article className="public-pred-distinction-card" key={card.title}>
                  <span className="public-accordion-icon" data-tone={card.tone} aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <div>
                    <h3>
                      <Text>{card.title}</Text>
                    </h3>
                    <p>
                      <Text>{card.desc}</Text>
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
