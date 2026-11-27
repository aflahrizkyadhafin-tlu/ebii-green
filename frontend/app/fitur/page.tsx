"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  ChevronDown,
  ClipboardList,
  FileText,
  Gauge,
  Layers,
  Leaf,
  Lock,
  MessageCircle,
  Radio,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  TrendingUp,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";

type ModuleKey = "monitoring" | "grafik" | "rekomendasi" | "prediksi" | "peramalan" | "energi";
type PondKey = "a" | "b" | "c";

interface DemoPondProfile {
  id: PondKey;
  label: string;
  energy7d: readonly { day: string; kwh: number }[];
  activePowerW: number;
  total7dKwh: number;
  emissionKg: number;
  aeratorHourly: readonly number[];
  aeratorHoursToday: number;
  doSeries: readonly number[];
  doLatest: number;
  monitoringRows: readonly { label: string; value: string; status: "Optimal" | "Waspada" | "Tidak tersedia" }[];
  predictionStatus: "Optimal" | "Perlu perhatian";
  forecastSummary: { current: string; plus6h: string; mae: string };
  recommendationTitle: string;
  recommendationNote: string;
}

const HERO_PILLS = [
  { id: "monitoring", label: "Monitoring", icon: Radio, tone: "blue", targetModule: "monitoring" as ModuleKey },
  { id: "grafik", label: "Grafik", icon: BarChart3, tone: "teal", targetModule: "grafik" as ModuleKey },
  { id: "rekomendasi", label: "Rekomendasi", icon: Sparkles, tone: "blue", targetModule: "rekomendasi" as ModuleKey },
  { id: "peramalan", label: "Peramalan", icon: TrendingUp, tone: "navy", targetModule: "peramalan" as ModuleKey },
  { id: "energi", label: "Energi", icon: Leaf, tone: "teal", targetModule: "energi" as ModuleKey },
  { id: "aerator", label: "Aerator", icon: Wind, tone: "cyan", anchor: "#aerator-intelligence" },
  { id: "logbook", label: "Logbook", icon: ClipboardList, tone: "amber", anchor: "#logbook-perawatan" },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle, tone: "blue", anchor: "#kanal-petambak" },
] as const;

const MODULE_ITEMS: {
  id: ModuleKey;
  title: string;
  desc: string;
  cta: string;
  href: string;
  tone: string;
  icon: typeof Radio;
}[] = [
  {
    id: "monitoring",
    title: "Monitoring Sensor",
    desc: "Parameter dasar, parameter tambahan, dan sinyal perangkat.",
    cta: "Buka halaman Monitoring Sensor",
    href: "/monitoring/sensor",
    tone: "blue",
    icon: Radio,
  },
  {
    id: "grafik",
    title: "Grafik Gabungan",
    desc: "Bandingkan tren beberapa parameter sekaligus.",
    cta: "Buka halaman Grafik Gabungan",
    href: "/monitoring/grafik",
    tone: "teal",
    icon: BarChart3,
  },
  {
    id: "rekomendasi",
    title: "Rekomendasi AI",
    desc: "Saran tindakan dari kondisi dan threshold.",
    cta: "Buka halaman Rekomendasi & AI",
    href: "/fitur/rekomendasi-ai",
    tone: "blue",
    icon: Sparkles,
  },
  {
    id: "prediksi",
    title: "Prediksi",
    desc: "Estimasi kondisi kolam saat ini.",
    cta: "Buka halaman Prediksi & Peramalan",
    href: "/fitur/prediksi-peramalan",
    tone: "navy",
    icon: Gauge,
  },
  {
    id: "peramalan",
    title: "Peramalan",
    desc: "Proyeksi tren beberapa jam ke depan.",
    cta: "Buka halaman Prediksi & Peramalan",
    href: "/fitur/prediksi-peramalan#peramalan",
    tone: "blue",
    icon: TrendingUp,
  },
  {
    id: "energi",
    title: "Energi & Karbon",
    desc: "Konsumsi kincir dan estimasi CO₂e.",
    cta: "Buka halaman Energi & Karbon",
    href: "/monitoring/sensor#energi",
    tone: "teal",
    icon: Leaf,
  },
];

const DEMO_POND_PROFILES: Record<PondKey, DemoPondProfile> = {
  a: {
    id: "a",
    label: "Kolam Demo A",
    energy7d: [
      { day: "Jum", kwh: 7.4 },
      { day: "Sab", kwh: 9.2 },
      { day: "Min", kwh: 8.6 },
      { day: "Sen", kwh: 9.5 },
      { day: "Sel", kwh: 7.9 },
      { day: "Rab", kwh: 6.8 },
      { day: "Kam", kwh: 8.4 },
    ],
    activePowerW: 745,
    total7dKwh: 60.8,
    emissionKg: 48.7,
    aeratorHourly: [78, 72, 82, 82, 76, 76, 80, 4, 4, 4, 4, 4, 76, 81, 75],
    aeratorHoursToday: 11.5,
    doSeries: [5.2, 5.1, 5.0, 5.0, 5.0, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.75, 5.8, 5.82],
    doLatest: 5.8,
    monitoringRows: [
      { label: "pH", value: "7,92", status: "Optimal" },
      { label: "Suhu", value: "29,4 °C", status: "Optimal" },
      { label: "NH₃", value: "0,012 mg/L", status: "Optimal" },
      { label: "NO₂", value: "0,04 mg/L", status: "Optimal" },
      { label: "NO₃", value: "3,8 mg/L", status: "Optimal" },
      { label: "DO", value: "5,8 mg/L", status: "Optimal" },
      { label: "Salinitas", value: "18,5 ppt", status: "Optimal" },
      { label: "RSSI", value: "-64 dBm", status: "Optimal" },
    ],
    predictionStatus: "Optimal",
    forecastSummary: { current: "7,92", plus6h: "7,95 ± 0,06", mae: "0,05" },
    recommendationTitle: "Semua parameter berada pada rentang contoh",
    recommendationNote: "Lanjutkan jadwal pemantauan rutin dan pencatatan pakan di logbook.",
  },
  b: {
    id: "b",
    label: "Kolam Demo B",
    energy7d: [
      { day: "Jum", kwh: 9.1 },
      { day: "Sab", kwh: 10.6 },
      { day: "Min", kwh: 10.2 },
      { day: "Sen", kwh: 11.4 },
      { day: "Sel", kwh: 10.8 },
      { day: "Rab", kwh: 10.5 },
      { day: "Kam", kwh: 11.6 },
    ],
    activePowerW: 920,
    total7dKwh: 74.2,
    emissionKg: 59.4,
    aeratorHourly: [84, 82, 86, 86, 80, 78, 4, 4, 72, 74, 78, 82, 85, 86, 84],
    aeratorHoursToday: 13.0,
    doSeries: [4.7, 4.6, 4.6, 4.7, 4.8, 4.8, 4.9, 5.0, 5.1, 5.2, 5.3, 5.35, 5.4, 5.42, 5.45],
    doLatest: 5.4,
    monitoringRows: [
      { label: "pH", value: "7,45", status: "Optimal" },
      { label: "Suhu", value: "30,2 °C", status: "Optimal" },
      { label: "NH₃", value: "0,034 mg/L", status: "Waspada" },
      { label: "NO₂", value: "0,14 mg/L", status: "Optimal" },
      { label: "NO₃", value: "6,2 mg/L", status: "Optimal" },
      { label: "DO", value: "5,4 mg/L", status: "Optimal" },
      { label: "Salinitas", value: "0,8 ppt", status: "Optimal" },
      { label: "RSSI", value: "-68 dBm", status: "Optimal" },
    ],
    predictionStatus: "Perlu perhatian",
    forecastSummary: { current: "7,45", plus6h: "7,39 ± 0,08", mae: "0,06" },
    recommendationTitle: "Amonia bebas mendekati ambang batas",
    recommendationNote: "Kurangi pakan sementara 10–15% dan pantau tren setiap 3 jam.",
  },
  c: {
    id: "c",
    label: "Kolam Demo C",
    energy7d: [
      { day: "Jum", kwh: 11.5 },
      { day: "Sab", kwh: 12.8 },
      { day: "Min", kwh: 12.2 },
      { day: "Sen", kwh: 13.4 },
      { day: "Sel", kwh: 12.9 },
      { day: "Rab", kwh: 13.1 },
      { day: "Kam", kwh: 13.6 },
    ],
    activePowerW: 1120,
    total7dKwh: 89.5,
    emissionKg: 71.6,
    aeratorHourly: [88, 86, 90, 90, 88, 85, 84, 82, 6, 6, 86, 88, 90, 92, 91],
    aeratorHoursToday: 13.5,
    doSeries: [4.9, 4.8, 4.7, 4.6, 4.5, 4.4, 4.35, 4.3, 4.25, 4.2, 4.22, 4.25, 4.28, 4.3, 4.3],
    doLatest: 4.3,
    monitoringRows: [
      { label: "pH", value: "8,31", status: "Optimal" },
      { label: "Suhu", value: "31,2 °C", status: "Optimal" },
      { label: "NH₃", value: "0,064 mg/L", status: "Waspada" },
      { label: "NO₂", value: "0,18 mg/L", status: "Optimal" },
      { label: "NO₃", value: "—", status: "Tidak tersedia" },
      { label: "DO", value: "4,3 mg/L", status: "Waspada" },
      { label: "Salinitas", value: "19,2 ppt", status: "Optimal" },
      { label: "RSSI", value: "-88 dBm", status: "Waspada" },
    ],
    predictionStatus: "Perlu perhatian",
    forecastSummary: { current: "8,31", plus6h: "8,18 ± 0,09", mae: "0,06" },
    recommendationTitle: "Oksigen terlarut mendekati batas bawah",
    recommendationNote: "Pertimbangkan menambah durasi aerasi dan periksa kinerja kincir.",
  },
};

const HOUR_TICKS = ["00:00", "", "02:00", "", "04:00", "", "06:00", "", "08:00", "", "10:00", "", "12:00", "", "14:00"] as const;

const LOGBOOK_CARDS = [
  {
    icon: ClipboardList,
    tone: "amber",
    title: "Logbook siklus",
    desc: "Tebar hingga panen, pemberian pakan, dan biaya.",
    action: "Tambah catatan",
  },
  {
    icon: Calendar,
    tone: "blue",
    title: "Jadwal perawatan",
    desc: "Pengingat perawatan perangkat dan kolam.",
    action: "Atur jadwal",
  },
  {
    icon: SlidersHorizontal,
    tone: "navy",
    title: "Kalibrasi sensor",
    desc: "Faktor skala & offset dengan timestamp penerapan.",
    action: "Kalibrasi",
  },
  {
    icon: Wrench,
    tone: "teal",
    title: "Sikat sensor otomatis",
    desc: "Membersihkan probe; dilindungi jeda pendinginan.",
    action: "Jalankan sikat",
  },
] as const;

const QUICK_MODULE_LINKS = [
  { href: "/fitur/rekomendasi-ai", icon: Sparkles, title: "Rekomendasi & AI" },
  { href: "/fitur/prediksi-peramalan", icon: TrendingUp, title: "Prediksi & Peramalan" },
  { href: "/monitoring/sensor#energi", icon: Leaf, title: "Energi & Karbon" },
] as const;

function buildDoSparkPath(values: readonly number[]): { line: string; area: string } {
  const min = Math.min(...values) - 0.15;
  const max = Math.max(...values) + 0.15;
  const span = Math.max(0.1, max - min);
  const w = 420;
  const h = 44;
  const pts = values.map((v, i) => {
    const x = Number(((i / Math.max(1, values.length - 1)) * w).toFixed(1));
    const y = Number((h - 6 - ((v - min) / span) * (h - 14)).toFixed(1));
    return `${x},${y}`;
  });
  return {
    line: `M${pts.join(" L")}`,
    area: `M${pts.join(" L")} L${w},${h} L0,${h} Z`,
  };
}

export default function FiturPage() {
  const { t, language } = usePreferences();
  const [activeModule, setActiveModule] = useState<ModuleKey>("energi");
  const [stagePond, setStagePond] = useState<PondKey>("a");
  const [aeratorPond, setAeratorPond] = useState<PondKey>("a");

  const stageProfile = DEMO_POND_PROFILES[stagePond];
  const aeratorProfile = DEMO_POND_PROFILES[aeratorPond];
  const activeMeta = MODULE_ITEMS.find((item) => item.id === activeModule) ?? MODULE_ITEMS[5];
  const doSpark = buildDoSparkPath(aeratorProfile.doSeries);

  const fmt = (val: number, dec = 1) =>
    new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(val);

  const handleHeroPillClick = (pill: (typeof HERO_PILLS)[number]) => {
    if ("targetModule" in pill && pill.targetModule) {
      setActiveModule(pill.targetModule);
      document.getElementById("pratinjau-interaktif")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if ("anchor" in pill && pill.anchor) {
      document.getElementById(pill.anchor.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const maxEnergyBar = Math.max(...stageProfile.energy7d.map((item) => item.kwh), 1);

  return (
    <PublicShell>
      {/* 1. Light Hero Card + Blue Wave Module Pill Stage */}
      <section className="public-about-hero-band" aria-labelledby="fitur-title">
        <div className="public-container">
          <div className="public-about-hero-card">
            <div className="public-about-hero-head">
              <nav className="public-about-breadcrumb" aria-label={t("Jejak halaman")}>
                <Link href="/">
                  <Text>Beranda</Text>
                </Link>
                <span aria-hidden="true">›</span>
                <strong>
                  <Text>Fitur</Text>
                </strong>
              </nav>

              <span className="public-eyebrow">
                <Layers size={14} aria-hidden="true" />
                <Text>Fitur EBII</Text>
              </span>

              <h1 id="fitur-title" className="public-about-title">
                <Text>Semua modul,</Text>{" "}
                <span className="public-accent">
                  <Text>satu pengalaman.</Text>
                </span>
              </h1>

              <p className="public-about-lead">
                <Text>
                  Coba modul utama secara interaktif, lalu kenali fitur yang menemani operasional harian petambak dan admin mitra.
                </Text>
              </p>
            </div>

            <div className="public-about-wave-stage public-fitur-wave-stage">
              <svg className="public-about-wave-svg" viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0,36 C280,-8 920,-8 1200,36 L1200,220 L0,220 Z" className="about-wave-1" />
                <path d="M0,62 C320,16 880,16 1200,62 L1200,220 L0,220 Z" className="about-wave-2" />
                <path d="M0,92 C350,42 850,42 1200,92 L1200,220 L0,220 Z" className="about-wave-3" />
              </svg>

              <div className="public-fitur-pill-cloud" role="navigation" aria-label={t("Lompat ke modul fitur")}>
                {HERO_PILLS.map((pill) => {
                  const Icon = pill.icon;
                  const isActive = "targetModule" in pill && pill.targetModule === activeModule;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      className="public-fitur-hero-pill"
                      data-active={isActive ? "true" : undefined}
                      onClick={() => handleHeroPillClick(pill)}
                    >
                      <span className="public-accordion-icon" data-tone={pill.tone} aria-hidden="true">
                        <Icon size={14} />
                      </span>
                      <span>
                        <Text>{pill.label}</Text>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Preview Module Switcher */}
      <section id="pratinjau-interaktif" className="public-section public-about-who-band" aria-labelledby="fitur-preview-title">
        <div className="public-container">
          <div className="public-about-left-heading">
            <span className="public-eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              <Text>Interactive preview</Text>
            </span>
            <h2 id="fitur-preview-title">
              <Text>Pilih modul untuk</Text>{" "}
              <span className="public-accent">
                <Text>mengganti pratinjau.</Text>
              </span>
            </h2>
          </div>

          <div className="public-fitur-preview-grid">
            <div className="public-fitur-selector-col" role="tablist" aria-label={t("Pilih modul pratinjau")}>
              {MODULE_ITEMS.map((item) => {
                const Icon = item.icon;
                const selected = item.id === activeModule;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className="public-fitur-selector-card"
                    onClick={() => setActiveModule(item.id)}
                  >
                    <span className="public-accordion-icon" data-tone={item.tone} aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <div>
                      <strong>
                        <Text>{item.title}</Text>
                      </strong>
                      <span>
                        <Text>{item.desc}</Text>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="public-fitur-stage-card" role="tabpanel" aria-live="polite">
              <div className="public-fitur-stage-head">
                <div>
                  <div className="public-fitur-stage-meta">
                    <span className="public-demo-pill">• SIMULATED DATA</span>
                    <span className="public-fitur-time">
                      <Text>Hari ini · 14:00 WIB</Text>
                    </span>
                  </div>
                  <h3>
                    <Text>{activeMeta.title}</Text>
                  </h3>
                </div>

                <div className="public-preview-pond-select">
                  <span className="public-pond-select-label">
                    <Text>KOLAM DEMO</Text>
                  </span>
                  <details className="public-pond-dropdown">
                    <summary aria-label={t("Pilih kolam demo")}>
                      <span>
                        <Text>{stageProfile.label}</Text>
                      </span>
                      <ChevronDown size={15} aria-hidden="true" />
                    </summary>
                    <div className="public-pond-dropdown-menu" role="group" aria-label={t("Pilih kolam demo")}>
                      {(["a", "b", "c"] as const).map((key) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={stagePond === key}
                          onClick={(event) => {
                            setStagePond(key);
                            event.currentTarget.closest("details")?.removeAttribute("open");
                          }}
                        >
                          <Text>{DEMO_POND_PROFILES[key].label}</Text>
                        </button>
                      ))}
                    </div>
                  </details>
                </div>
              </div>

              <div className="public-fitur-stage-body">
                {activeModule === "energi" && (
                  <div className="public-fitur-energy-stage">
                    <div className="public-fitur-energy-chart">
                      <p className="public-fitur-subhead">
                        <Text>Konsumsi kincir · 7 hari</Text>
                      </p>
                      <div className="public-fitur-7d-bars" aria-label={t("Konsumsi energi 7 hari")}>
                        {stageProfile.energy7d.map((bar, idx) => {
                          const heightPct = Math.round((bar.kwh / (maxEnergyBar * 1.12)) * 100);
                          return (
                            <div className="public-fitur-7d-col" key={bar.day}>
                              <div className="public-fitur-7d-track">
                                <span
                                  className={idx === stageProfile.energy7d.length - 1 ? "is-today" : ""}
                                  style={{ height: `${heightPct}%` }}
                                />
                              </div>
                              <small>
                                <Text>{bar.day}</Text>
                              </small>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="public-fitur-energy-stats">
                      <div className="public-fitur-energy-kpi">
                        <span className="public-accordion-icon" data-tone="amber" aria-hidden="true">
                          <Zap size={16} />
                        </span>
                        <div>
                          <small>
                            <Text>Daya aktif</Text>
                          </small>
                          <strong>
                            {fmt(stageProfile.activePowerW, 0)} <small>W</small>
                          </strong>
                        </div>
                      </div>
                      <div className="public-fitur-energy-kpi">
                        <span className="public-accordion-icon" data-tone="teal" aria-hidden="true">
                          <TrendingUp size={16} />
                        </span>
                        <div>
                          <small>
                            <Text>Total 7 hari</Text>
                          </small>
                          <strong>
                            {fmt(stageProfile.total7dKwh, 1)} <small>kWh</small>
                          </strong>
                        </div>
                      </div>
                      <div className="public-fitur-energy-kpi">
                        <span className="public-accordion-icon" data-tone="cyan" aria-hidden="true">
                          <Leaf size={16} />
                        </span>
                        <div>
                          <small>
                            <Text>Estimasi emisi</Text>
                          </small>
                          <strong>
                            {fmt(stageProfile.emissionKg, 1)} <small>kg CO₂e</small>
                          </strong>
                        </div>
                      </div>
                      <p className="public-fitur-emission-note">
                        <Text>Faktor emisi contoh 0,80 kg CO₂e/kWh</Text>
                      </p>
                    </div>
                  </div>
                )}

                {activeModule === "monitoring" && (
                  <div className="public-fitur-mon-grid">
                    {stageProfile.monitoringRows.map((row) => (
                      <div className="public-fitur-mon-tile" key={row.label}>
                        <span>{row.label}</span>
                        <strong>{row.value}</strong>
                        <small
                          data-state={
                            row.status === "Optimal" ? "ok" : row.status === "Waspada" ? "warn" : "missing"
                          }
                        >
                          <Text>{row.status}</Text>
                        </small>
                      </div>
                    ))}
                  </div>
                )}

                {activeModule === "grafik" && (
                  <div className="public-fitur-mini-chart-wrap">
                    <p className="public-fitur-subhead">
                      <Text>Tren gabungan ternormalisasi · 00:00–14:00 WIB</Text>
                    </p>
                    <svg viewBox="0 0 560 180" className="public-fitur-mini-svg" role="img" aria-label={t("Grafik gabungan simulasi")}>
                      <line x1="20" y1="40" x2="540" y2="40" className="grafik-grid-line" />
                      <line x1="20" y1="90" x2="540" y2="90" className="grafik-grid-line" />
                      <line x1="20" y1="140" x2="540" y2="140" className="grafik-grid-line" />
                      <polyline
                        fill="none"
                        stroke="#0d9488"
                        strokeWidth="2.5"
                        points="20,115 95,102 170,84 245,76 320,90 395,70 470,58 540,52"
                      />
                      <polyline
                        fill="none"
                        stroke="#0d9488"
                        strokeWidth="2.5"
                        points="20,96 95,108 170,112 245,98 320,82 395,62 470,66 540,60"
                      />
                      <polyline
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2.2"
                        strokeDasharray="5 4"
                        points="20,130 95,126 170,118 245,112 320,104 395,94 470,88 540,80"
                      />
                    </svg>
                  </div>
                )}

                {activeModule === "rekomendasi" && (
                  <div className="public-fitur-rec-preview">
                    <div className="public-fitur-rec-box">
                      <span className="public-band-pill">
                        <Text>{stageProfile.predictionStatus === "Optimal" ? "Optimal" : "Waspada"}</Text>
                      </span>
                      <strong>
                        <Text>{stageProfile.recommendationTitle}</Text>
                      </strong>
                      <p>
                        <Text>{stageProfile.recommendationNote}</Text>
                      </p>
                    </div>
                  </div>
                )}

                {activeModule === "prediksi" && (
                  <div className="public-fitur-rec-preview">
                    <div className="public-fitur-rec-box">
                      <span className="public-band-pill">
                        <Text>Status saat ini</Text>
                      </span>
                      <strong>
                        <Text>{stageProfile.predictionStatus}</Text> — <Text>{stageProfile.label}</Text>
                      </strong>
                      <p>
                        <Text>
                          Snapshot dievaluasi dari 7 parameter kualitas air menggunakan ambang batas kolam demo.
                        </Text>
                      </p>
                    </div>
                  </div>
                )}

                {activeModule === "peramalan" && (
                  <div className="public-fitur-mini-chart-wrap">
                    <p className="public-fitur-subhead">
                      <Text>Proyeksi pH +12 jam · Evaluasi MAE</Text> {stageProfile.forecastSummary.mae}
                    </p>
                    <svg viewBox="0 0 560 175" className="public-fitur-mini-svg" role="img" aria-label={t("Peramalan deret waktu simulasi")}>
                      <polygon fill="rgb(59 130 246 / 14%)" points="300,82 380,68 460,54 540,42 540,124 460,112 380,102 300,82" />
                      <line x1="300" y1="20" x2="300" y2="155" stroke="#cbd5e1" strokeDasharray="4 4" />
                      <polyline fill="none" stroke="#0d9488" strokeWidth="2.5" points="20,108 90,114 160,102 230,90 300,82" />
                      <polyline
                        fill="none"
                        stroke="#0d9488"
                        strokeWidth="2.5"
                        strokeDasharray="6 5"
                        points="300,82 380,85 460,83 540,82"
                      />
                    </svg>
                    <p className="public-fitur-emission-note">
                      <Text>Saat ini</Text>: {stageProfile.forecastSummary.current} · +6 <Text>jam</Text>: {stageProfile.forecastSummary.plus6h}
                    </p>
                  </div>
                )}
              </div>

              <div className="public-fitur-stage-foot">
                <p>
                  <Text>Data simulasi untuk pratinjau antarmuka — bukan pembacaan kolam mitra.</Text>
                </p>
                <Link href={activeMeta.href} className="public-fitur-stage-link">
                  <span>
                    <Text>{activeMeta.cta}</Text>
                  </span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Aerator Intelligence */}
      <section id="aerator-intelligence" className="public-section public-section-tinted" aria-labelledby="aerator-intel-title">
        <div className="public-container">
          <div className="public-fitur-aerator-grid">
            <div className="public-fitur-aerator-copy">
              <span className="public-eyebrow">
                <Wind size={14} aria-hidden="true" />
                <Text>Aerator intelligence</Text>
              </span>
              <h2 id="aerator-intel-title">
                <Text>Aerasi yang</Text>{" "}
                <span className="public-accent">
                  <Text>dibaca bersama DO.</Text>
                </span>
              </h2>
              <p>
                <Text>
                  Pada lokasi dengan meter energi dan sensor DO, EBII menampilkan jam operasi kincir berdampingan dengan tren oksigen terlarut dan konsumsi listrik — membantu menyusun jadwal aerasi yang lebih tepat.
                </Text>
              </p>
              <ul className="public-fitur-bullet-list">
                <li>
                  <Text>Profil daya per jam dari meter energi kincir</Text>
                </li>
                <li>
                  <Text>Tren DO pada periode yang sama</Text>
                </li>
                <li>
                  <Text>Kontrol kincir hanya untuk pengguna berwenang</Text>
                </li>
              </ul>
              <span className="public-fitur-dashed-lock">
                <Lock size={14} aria-hidden="true" />
                <Text>Kontrol aerator</Text>
              </span>
            </div>

            <div className="public-fitur-aerator-card">
              <div className="public-fitur-aerator-head">
                <div>
                  <span className="public-pond-select-label">
                    <Text>KOLAM DEMO</Text>
                  </span>
                  <details className="public-pond-dropdown">
                    <summary aria-label={t("Pilih kolam demo")}>
                      <span>
                        <Text>{aeratorProfile.label}</Text>
                      </span>
                      <ChevronDown size={15} aria-hidden="true" />
                    </summary>
                    <div className="public-pond-dropdown-menu" role="group" aria-label={t("Pilih kolam demo")}>
                      {(["a", "b", "c"] as const).map((key) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={aeratorPond === key}
                          onClick={(event) => {
                            setAeratorPond(key);
                            event.currentTarget.closest("details")?.removeAttribute("open");
                          }}
                        >
                          <Text>{DEMO_POND_PROFILES[key].label}</Text>
                        </button>
                      ))}
                    </div>
                  </details>
                </div>
                <span className="public-demo-pill">• DEMO DATA</span>
              </div>

              <p className="public-fitur-subhead">
                <Text>Daya kincir per jam · 00:00–14:00</Text>
              </p>

              <div className="public-fitur-hourly-bars" role="img" aria-label={t("Profil daya kincir per jam")}>
                {aeratorProfile.aeratorHourly.map((pct, idx) => (
                  <div className="public-fitur-hourly-col" key={idx}>
                    <div className="public-fitur-hourly-track">
                      <span style={{ height: `${pct}%` }} />
                    </div>
                    <small>{HOUR_TICKS[idx]}</small>
                  </div>
                ))}
              </div>

              <div className="public-fitur-do-subcard">
                <div className="public-fitur-do-head">
                  <span>
                    <Text>Oksigen terlarut (DO) · 15 jam terakhir</Text>
                  </span>
                  <strong>{fmt(aeratorProfile.doLatest, 1)} mg/L</strong>
                </div>
                <svg viewBox="0 0 420 44" className="public-fitur-do-svg" preserveAspectRatio="none" aria-hidden="true">
                  <path d={doSpark.area} fill="rgb(2 132 199 / 14%)" />
                  <path d={doSpark.line} fill="none" stroke="#008f57" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </div>

              <p className="public-fitur-emission-note">
                <Text>Jam operasi hari ini</Text>: {fmt(aeratorProfile.aeratorHoursToday, 1)} <Text>jam</Text> · <Text>data simulasi</Text>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Kanal untuk Petambak (Simple View & WhatsApp Bot) */}
      <section id="kanal-petambak" className="public-section" aria-labelledby="kanal-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Smartphone size={14} aria-hidden="true" />
              <Text>Kanal untuk petambak</Text>
            </span>
            <h2 id="kanal-title">
              <Text>Informasi sampai ke</Text>{" "}
              <span className="public-accent">
                <Text>tepi kolam.</Text>
              </span>
            </h2>
          </div>

          <div className="public-fitur-channel-grid">
            <article className="public-fitur-channel-card">
              <div className="public-fitur-channel-head">
                <span className="public-accordion-icon" data-tone="blue" aria-hidden="true">
                  <Smartphone size={18} />
                </span>
                <h3>
                  <Text>Simple View</Text>
                </h3>
              </div>
              <p>
                <Text>Tampilan ringkas di browser ponsel — status kolam terbaca tanpa harus membaca grafik.</Text>
              </p>

              <div className="public-fitur-phone-frame" aria-label={t("Ilustrasi Simple View ponsel")}>
                <div className="public-fitur-phone-notch" aria-hidden="true" />
                <div className="public-fitur-phone-screen">
                  <small>
                    <Text>Kolam Demo A</Text>
                  </small>
                  <strong>
                    <Text>Optimal</Text>
                  </strong>
                  <div className="public-fitur-phone-kpis">
                    <div>
                      <span>pH</span>
                      <b>7,92</b>
                    </div>
                    <div>
                      <span>
                        <Text>Suhu</Text>
                      </span>
                      <b>
                        29,4 <small>°C</small>
                      </b>
                    </div>
                    <div>
                      <span>NH₃</span>
                      <b>
                        0,012 <small>mg/L</small>
                      </b>
                    </div>
                    <div>
                      <span>DO</span>
                      <b>
                        5,8 <small>mg/L</small>
                      </b>
                    </div>
                  </div>
                  <p className="public-fitur-phone-foot">
                    <Text>Hari ini · 14:00 WIB · Demo</Text>
                  </p>
                </div>
              </div>
            </article>

            <article className="public-fitur-channel-card">
              <div className="public-fitur-channel-head is-split">
                <div className="public-fitur-channel-title">
                  <span className="public-accordion-icon" data-tone="teal" aria-hidden="true">
                    <MessageCircle size={18} />
                  </span>
                  <h3>
                    <Text>WhatsApp Bot</Text>
                  </h3>
                </div>
                <span className="public-demo-pill">• ILUSTRASI</span>
              </div>
              <p>
                <Text>
                  Peringatan otomatis saat parameter melewati threshold, ringkasan operasional, dan konfirmasi insiden lewat chat.
                </Text>
              </p>

              <div className="public-fitur-chat-box">
                <div className="public-fitur-chat-bubble is-in">
                  <strong>
                    <Text>EBII · Kolam Demo C</Text>
                  </strong>
                  <p>
                    <Text>Status</Text>{" "}
                    <span className="public-fitur-chat-warn">
                      <Text>Perlu perhatian</Text>
                    </span>
                    . DO 4,3 mg/L, NH₃ 0,064 mg/L. <Text>Sensor nitrat tidak melapor.</Text>
                  </p>
                  <time>14:00</time>
                </div>

                <div className="public-fitur-chat-bubble is-out">
                  <p>
                    <Text>Diterima, cek kincir sekarang.</Text>
                  </p>
                  <time>14:02</time>
                </div>

                <div className="public-fitur-chat-bubble is-in">
                  <p>
                    <Text>Insiden dikonfirmasi oleh operator. Ringkasan dikirim ke admin mitra.</Text>
                  </p>
                  <time>14:02</time>
                </div>
              </div>

              <span className="public-fitur-dashed-lock">
                <Lock size={14} aria-hidden="true" />
                <Text>Aktifkan notifikasi</Text>
              </span>
            </article>
          </div>
        </div>
      </section>

      {/* 5. Logbook & Perawatan Perangkat Blue Container */}
      <section id="logbook-perawatan" className="public-section public-section-tight" aria-labelledby="logbook-title">
        <div className="public-container">
          <div className="public-workflow-blue public-fitur-logbook-blue">
            <div className="public-fitur-logbook-head">
              <span className="public-eyebrow public-about-blue-eyebrow">
                <BookOpen size={14} aria-hidden="true" />
                <Text>Logbook &amp; perawatan perangkat</Text>
              </span>
              <h2 id="logbook-title">
                <Text>Catatan budidaya dan perangkat,</Text>{" "}
                <span className="public-fitur-cyan-accent">
                  <Text>rapi di satu tempat.</Text>
                </span>
              </h2>
            </div>

            <div className="public-fitur-logbook-grid">
              {LOGBOOK_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <article className="public-fitur-logbook-card" key={card.title}>
                    <span className="public-accordion-icon" data-tone={card.tone} aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <h3>
                      <Text>{card.title}</Text>
                    </h3>
                    <p>
                      <Text>{card.desc}</Text>
                    </p>
                    <span className="public-fitur-blue-lock">
                      <Lock size={13} aria-hidden="true" />
                      <Text>{card.action}</Text>
                    </span>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Laporan & Ekspor + 3 Quick Module Cards */}
      <section className="public-section" aria-label={t("Laporan dan modul lanjutan")}>
        <div className="public-container">
          <div className="public-fitur-export-row">
            <article className="public-fitur-export-card">
              <span className="public-fitur-export-icon" aria-hidden="true">
                <FileText size={24} />
              </span>
              <div>
                <h2>
                  <Text>Laporan &amp; ekspor</Text>
                </h2>
                <p>
                  <Text>Bandingkan tren lintas rentang waktu dan ekspor data terstruktur dalam CSV, Excel, dan PDF.</Text>
                </p>
                <span className="public-fitur-dashed-lock">
                  <Lock size={14} aria-hidden="true" />
                  <Text>Ekspor</Text>
                </span>
              </div>
            </article>

            <div className="public-fitur-quick-links">
              {QUICK_MODULE_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link href={item.href} className="public-fitur-quick-card" key={item.href}>
                    <Icon size={18} className="public-fitur-quick-icon" aria-hidden="true" />
                    <strong>
                      <Text>{item.title}</Text>
                    </strong>
                    <span>
                      <Text>Buka</Text> <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
