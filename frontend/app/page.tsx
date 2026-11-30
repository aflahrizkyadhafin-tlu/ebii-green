"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Cpu,
  Database,
  Droplets,
  Eye,
  FileSpreadsheet,
  Gauge,
  KeyRound,
  Leaf,
  Lock,
  MessageCircle,
  Radio,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Thermometer,
  TrendingUp,
  Users,
  Waves,
  Wifi,
  Zap,
} from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { CARBON_FACTOR_KG_PER_KWH, generateEnergyHistory } from "@/data/mockEnergy";
import { getPredictionForPond } from "@/data/mockPrediction";
import { MOCK_RECOMMENDATIONS, getRecommendationsForPond } from "@/data/mockRecommendations";
import { PONDS, getHistoryForPond, getLatestByPond } from "@/data/mockSensors";
import {
  DEMO_PARAMETERS,
  ECOSYSTEM_PILLARS,
  FAQ_ITEMS,
  IOT_METER_SPECS,
  MONITORING_STAGES,
  PARAMETER_FILTERS,
} from "@/lib/publicContent";
import { SITE_CONFIG } from "@/lib/siteConfig";

const STAGE_ICONS = [Radio, BarChart3, Brain, Zap, ClipboardList, MessageCircle];
const VALID_RECOMMENDATIONS = MOCK_RECOMMENDATIONS.filter(
  (rec) => !/Alkalinitas|Alkali|Keasaman|\bAcid\b/i.test(rec.detectedProblem),
);
const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: Waves,
    title: "Sensor air",
    description:
      "Probe terendam membaca parameter dasar pH, suhu, amonia, nitrit, dan nitrat. DO, salinitas, dan meter energi kincir ditambahkan sesuai instrumen yang terpasang.",
  },
  {
    step: "02",
    icon: Radio,
    title: "IoT Logger",
    description:
      "Logger/gateway mengemas pembacaan dan mengirimkannya setiap 30 detik melalui MQTT over WSS atau HTTPS, lengkap dengan kekuatan sinyal (RSSI).",
  },
  {
    step: "03",
    icon: Database,
    title: "Server & Database",
    description:
      "Data diterima, diverifikasi, dan disimpan dengan timestamp pengukuran asli. Payload ganda dari buffer dideduplikasi agar grafik tetap akurat.",
  },
  {
    step: "04",
    icon: Cpu,
    title: "Rules & AI",
    description:
      "Threshold per kolam menentukan status. Tiga ruang analisis menghasilkan rekomendasi, prediksi kondisi saat ini, dan peramalan tren.",
  },
  {
    step: "05",
    icon: Smartphone,
    title: "Dashboard & WhatsApp",
    description:
      "Dashboard web responsif dan Simple View untuk petambak, ditambah peringatan WhatsApp otomatis serta ringkasan operasional.",
  },
] as const;

const RELIABILITY_BADGES = [
  { icon: KeyRound, title: "Autentikasi perangkat", desc: "Hanya logger terdaftar yang dapat mengirim data." },
  { icon: Server, title: "Buffer offline", desc: "Data disimpan saat sinyal hilang lalu dikirim ulang." },
  { icon: Database, title: "Deduplikasi payload", desc: "Payload ganda dibuang agar grafik tetap akurat." },
  { icon: ShieldCheck, title: "Tanpa angka buatan", desc: "Pembacaan hilang tetap ditandai tidak tersedia." },
] as const;

const SHOWCASE_MODULES = [
  { id: "monitoring", icon: Radio, tone: "blue", title: "Monitoring Sensor", description: "Parameter dasar, parameter tambahan, dan sinyal perangkat." },
  { id: "charts", icon: BarChart3, tone: "teal", title: "Grafik Gabungan", description: "Bandingkan tren beberapa parameter sekaligus." },
  { id: "ai", icon: Sparkles, tone: "blue", title: "Rekomendasi AI", description: "Saran tindakan dari kondisi dan threshold." },
  { id: "prediction", icon: Gauge, tone: "navy", title: "Prediksi", description: "Estimasi kondisi kolam saat ini." },
  { id: "forecast", icon: TrendingUp, tone: "blue", title: "Peramalan", description: "Proyeksi tren beberapa jam ke depan." },
  { id: "energy", icon: Leaf, tone: "teal", title: "Energi & Karbon", description: "Konsumsi kincir dan estimasi CO₂e." },
] as const;

const TECH_STRIP_PILLS = [
  { icon: Radio, label: "MQTT over WSS" },
  { icon: ShieldCheck, label: "HTTPS Terverifikasi" },
  { icon: Cpu, label: "IoT Logger 30 Detik" },
  { icon: MessageCircle, label: "WhatsApp Bot" },
  { icon: FileSpreadsheet, label: "CSV · Excel · PDF" },
] as const;

const SPARKLINES: Record<string, { stroke: string; fill: string; path: string; area: string }> = {
  temp: {
    stroke: "#d97706",
    fill: "rgb(245 158 11 / 16%)",
    path: "M2 22 C18 14, 34 26, 52 18 C70 10, 86 24, 104 16 C122 8, 138 19, 158 14",
    area: "M2 22 C18 14, 34 26, 52 18 C70 10, 86 24, 104 16 C122 8, 138 19, 158 14 L158 34 L2 34 Z",
  },
  ph: {
    stroke: "#0877A5",
    fill: "rgb(8 119 165 / 15%)",
    path: "M2 20 C22 10, 42 24, 64 15 C84 8, 106 20, 128 14 C140 11, 150 15, 158 12",
    area: "M2 20 C22 10, 42 24, 64 15 C84 8, 106 20, 128 14 C140 11, 150 15, 158 12 L158 34 L2 34 Z",
  },
  do: {
    stroke: "#1587B6",
    fill: "rgb(21 135 182 / 15%)",
    path: "M2 16 C20 22, 38 11, 58 18 C78 24, 96 12, 118 16 C136 20, 148 12, 158 14",
    area: "M2 16 C20 22, 38 11, 58 18 C78 24, 96 12, 118 16 C136 20, 148 12, 158 14 L158 34 L2 34 Z",
  },
  salinity: {
    stroke: "#0f766e",
    fill: "rgb(15 118 110 / 15%)",
    path: "M2 18 C24 16, 44 21, 68 17 C92 14, 114 20, 136 16 C146 15, 152 17, 158 16",
    area: "M2 18 C24 16, 44 21, 68 17 C92 14, 114 20, 136 16 C146 15, 152 17, 158 16 L158 34 L2 34 Z",
  },
  ammonia: {
    stroke: "#dc2626",
    fill: "rgb(220 38 38 / 14%)",
    path: "M2 24 C20 18, 42 25, 66 19 C90 12, 112 22, 136 15 C146 12, 152 16, 158 13",
    area: "M2 24 C20 18, 42 25, 66 19 C90 12, 112 22, 136 15 C146 12, 152 16, 158 13 L158 34 L2 34 Z",
  },
  nitrate: {
    stroke: "#059669",
    fill: "rgb(5 150 105 / 14%)",
    path: "M2 19 C24 12, 46 22, 70 16 C94 10, 118 20, 138 15 C148 13, 153 16, 158 14",
    area: "M2 19 C24 12, 46 22, 70 16 C94 10, 118 20, 138 15 C148 13, 153 16, 158 14 L158 34 L2 34 Z",
  },
  nitrite: {
    stroke: "#0877A5",
    fill: "rgb(8 119 165 / 14%)",
    path: "M2 22 C24 15, 48 24, 72 17 C96 11, 120 21, 140 16 C150 14, 154 17, 158 15",
    area: "M2 22 C24 15, 48 24, 72 17 C96 11, 120 21, 140 16 C150 14, 154 17, 158 15 L158 34 L2 34 Z",
  },
  signal: {
    stroke: "#334155",
    fill: "rgb(51 65 85 / 14%)",
    path: "M2 14 C22 18, 44 10, 68 15 C92 20, 116 11, 138 15 C148 17, 153 13, 158 14",
    area: "M2 14 C22 18, 44 10, 68 15 C92 20, 116 11, 138 15 C148 17, 153 13, 158 14 L158 34 L2 34 Z",
  },
};

const ACCESS_TIERS = [
  {
    id: "guest",
    eyebrow: "Mode Tamu",
    audience: "Untuk pengunjung",
    title: "Gratis",
    subtitle: "tanpa akun",
    href: "/guest",
    cta: "Lihat Demo Tamu",
    featured: false,
    included: [
      "Data demo & preview monitoring",
      "Grafik gabungan & filter parameter",
      "Rekomendasi & peramalan simulasi",
      "Informasi teknologi & panduan air",
    ],
    limits: [
      "Tidak menampilkan data kolam nyata",
      "Tanpa pengaturan threshold atau kontrol",
      "Tanpa ekspor laporan operasional",
    ],
  },
  {
    id: "farmer",
    eyebrow: "Petambak",
    audience: "Untuk operator kolam",
    title: "Akun",
    subtitle: "didaftarkan admin mitra",
    href: "/login",
    cta: "Masuk Dashboard",
    featured: true,
    included: [
      "Simple View di ponsel",
      "Status & peringatan WhatsApp",
      "Logbook siklus budidaya",
      "Rekomendasi & peramalan kolam sendiri",
    ],
    limits: [
      "Hanya kolam yang ditugaskan",
      "Tidak mengubah akun atau mitra lain",
      "Akses mengikuti peran terdaftar",
    ],
  },
  {
    id: "admin",
    eyebrow: "Admin Mitra",
    audience: "Untuk koordinator teknis",
    title: "Mitra",
    subtitle: "melalui onboarding",
    href: "/kontak",
    cta: "Ajukan Kemitraan",
    featured: false,
    included: [
      "Kelola mitra, tambak, dan IoT Logger",
      "Threshold & kalibrasi per kolam",
      "Evaluasi MAE peramalan AI",
      "Ekspor CSV, Excel, PDF",
    ],
    limits: [
      "Memerlukan onboarding mitra resmi",
      "Pengubahan data diaudit per akun",
      "Batas kolam diatur sesuai kesepakatan",
    ],
  },
] as const;

const FAQ_CATEGORY_LABELS: Record<string, string> = {
  platform: "UMUM",
  iot: "TEKNOLOGI",
  parameter: "PARAMETER",
  "ai-energi": "AI & ENERGI",
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_CONFIG.name,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: SITE_CONFIG.description,
  url: SITE_CONFIG.url,
  publisher: { "@type": "Organization", name: SITE_CONFIG.company },
  provider: { "@type": "Organization", name: SITE_CONFIG.company },
  inLanguage: ["en", "id-ID"],
  featureList: [
    "IoT sensor-based water quality monitoring",
    "AI recommendations, snapshot prediction, and forecasting",
    "Aerator energy and carbon footprint analysis",
    "WhatsApp operational alerts",
    "Per-pond threshold management",
  ],
};

function formatHourWib(iso: string): string {
  const d = new Date(iso);
  const wibHour = (d.getUTCHours() + 7) % 24;
  return `${String(wibHour).padStart(2, "0")}:00`;
}

export default function LandingPage() {
  const { t, language } = usePreferences();
  const [heroPondId, setHeroPondId] = useState(PONDS[0].id);
  const [monitorPondId, setMonitorPondId] = useState(PONDS[0].id);
  const [energyPondId, setEnergyPondId] = useState(PONDS[2].id);
  const [showcasePondId, setShowcasePondId] = useState(PONDS[0].id);
  const [filter, setFilter] = useState("all");
  const [activeAppId, setActiveAppId] = useState<string>(SHOWCASE_MODULES[0].id);
  const [accessTab, setAccessTab] = useState<"included" | "limits">("included");

  const number = (value: number, decimals?: number) =>
    new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: decimals ?? (value < 0 || Number.isInteger(value) ? 0 : 2),
      maximumFractionDigits: decimals ?? 3,
    }).format(value);

  const latestByPond = useMemo(() => getLatestByPond(PONDS), []);
  const activeHeroPond = PONDS.find((pond) => pond.id === heroPondId) ?? PONDS[0];
  const activeHeroReading = latestByPond[activeHeroPond.id];
  const heroHistory = useMemo(() => getHistoryForPond(activeHeroPond.id), [activeHeroPond.id]);
  const heroRec =
    getRecommendationsForPond(activeHeroPond.id).find(
      (rec) => !/Alkalinitas|Alkali|Keasaman|\bAcid\b/i.test(rec.detectedProblem),
    ) ?? VALID_RECOMMENDATIONS[0];
  const signalDemoParam = DEMO_PARAMETERS.find((param) => param.id === "signal") ?? DEMO_PARAMETERS[7];

  const activeMonitorPond = PONDS.find((pond) => pond.id === monitorPondId) ?? PONDS[0];
  const monitorHistory = useMemo(() => getHistoryForPond(activeMonitorPond.id).slice(-7), [activeMonitorPond.id]);
  const monitorAvgTemp = useMemo(() => {
    if (!monitorHistory.length) return 0;
    return monitorHistory.reduce((sum, item) => sum + item.temperature, 0) / monitorHistory.length;
  }, [monitorHistory]);

  const activeEnergyPond = PONDS.find((pond) => pond.id === energyPondId) ?? PONDS[2];
  const energyRows = useMemo(
    () =>
      generateEnergyHistory(
        [activeEnergyPond],
        new Date("2026-05-15T00:00:00Z"),
        new Date("2026-05-27T00:00:00Z"),
        24,
      ),
    [activeEnergyPond],
  );
  const totalEnergyKwh = useMemo(
    () => energyRows.reduce((sum, row) => sum + row.optimizedKwh, 0),
    [energyRows],
  );
  const totalEnergyCo2 = totalEnergyKwh * CARBON_FACTOR_KG_PER_KWH;

  const sevenDayPondAEnergy = useMemo(() => {
    const rows = generateEnergyHistory(
      [PONDS[0]],
      new Date("2026-05-19T00:00:00Z"),
      new Date("2026-05-26T00:00:00Z"),
      24,
    );
    const totalKwh = rows.reduce((sum, row) => sum + row.optimizedKwh, 0);
    const avgWatts = Math.round((totalKwh / (7 * 24)) * 1000);
    const co2Kg = totalKwh * CARBON_FACTOR_KG_PER_KWH;
    return { totalKwh, avgWatts, co2Kg };
  }, []);

  const aiHistory = useMemo(() => getHistoryForPond("pond-003").slice(-6), []);
  const aiPrediction = useMemo(() => getPredictionForPond("pond-003"), []);
  const aiPhPred = aiPrediction?.sensors.find((sensor) => sensor.sensorKey === "ph");

  const aiChartCoords = useMemo(() => {
    const histVals = aiHistory.map((item) => item.ph);
    const predVals = aiPhPred ? aiPhPred.points.map((point) => point.value) : [];
    const allVals = [...histVals, ...predVals];
    const minVal = allVals.length ? Math.min(...allVals) - 0.15 : 7.4;
    const maxVal = allVals.length ? Math.max(...allVals) + 0.15 : 8.4;
    const span = Math.max(0.2, maxVal - minVal);
    const toY = (val: number) => Number((145 - ((val - minVal) / span) * 115).toFixed(1));
    const totalCols = Math.max(1, histVals.length + predVals.length - 1);
    const toX = (idx: number) => Number((44 + (idx / totalCols) * 370).toFixed(1));
    const histPoints = histVals.map((v, i) => `${toX(i)},${toY(v)}`).join(" ");
    const lastHistX = toX(Math.max(0, histVals.length - 1));
    const lastHistY = toY(histVals[histVals.length - 1] ?? 8.0);
    const predPoints = predVals.length
      ? [`${lastHistX},${lastHistY}`, ...predVals.map((v, i) => `${toX(histVals.length + i)},${toY(v)}`)].join(" ")
      : "";
    const bandTop = predVals.map((v, i) => `${toX(histVals.length + i)},${Math.max(18, toY(v) - 10 - i * 3)}`);
    const bandBottom = [...predVals]
      .map((v, i) => `${toX(histVals.length + i)},${Math.min(144, toY(v) + 10 + i * 3)}`)
      .reverse();
    const bandPolygon = predVals.length
      ? [`${lastHistX},${lastHistY}`, ...bandTop, ...bandBottom].join(" ")
      : "";
    return {
      minVal,
      midVal: minVal + span / 2,
      maxVal,
      histPoints,
      predPoints,
      bandPolygon,
      dividerX: lastHistX,
    };
  }, [aiHistory, aiPhPred]);

  const activeShowcasePond = PONDS.find((pond) => pond.id === showcasePondId) ?? PONDS[0];
  const showcaseReading = latestByPond[activeShowcasePond.id];
  const activeModule = SHOWCASE_MODULES.find((item) => item.id === activeAppId) ?? SHOWCASE_MODULES[0];
  const showcaseParameters = useMemo(() => {
    const filtered = DEMO_PARAMETERS.filter((parameter) => filter === "all" || parameter.group === filter);
    if (activeShowcasePond.id === PONDS[0].id) {
      return filtered.map((parameter) => ({
        ...parameter,
        status: parameter.id === "signal" ? "Sinyal kuat" : "Optimal",
      }));
    }
    return filtered.map((parameter) => {
      let value = parameter.value;
      let isWarn = false;
      if (parameter.id === "temp") {
        value = showcaseReading.temperature;
        isWarn = value < 26 || value > 32;
      } else if (parameter.id === "ph") {
        value = showcaseReading.ph;
        isWarn = value < 6.8 || value > 8.2;
      } else if (parameter.id === "ammonia") {
        value = showcaseReading.ammonia;
        isWarn = value > 0.05;
      } else if (parameter.id === "nitrate") {
        value = showcaseReading.nitrate;
        isWarn = value > 20;
      } else if (parameter.id === "nitrite") {
        value = showcaseReading.nitrite;
        isWarn = value > 0.2;
      } else if (parameter.id === "signal") {
        value = showcaseReading.signalStrength >= 75 ? -65 : showcaseReading.signalStrength >= 60 ? -74 : -84;
        isWarn = value < -75;
      }
      return {
        ...parameter,
        value,
        status: parameter.id === "signal" ? (isWarn ? "Waspada" : "Sinyal kuat") : isWarn ? "Waspada" : "Optimal",
      };
    });
  }, [filter, activeShowcasePond.id, showcaseReading]);

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }}
      />

      {/* 1. Royal Blue Hero + Interactive Dashboard Preview + Tech Strip */}
      <section className="public-hero-section" aria-labelledby="hero-title">
        <div className="public-hero-blue">
          <div className="public-container public-hero-blue-inner">
            <div className="public-hero-copy public-hero-centered">
              <div className="public-hero-badge">
                <span className="public-hero-badge-pill">Guest Mode</span>
                <span>
                  <Text>Pantau kolam dengan data simulasi</Text>
                </span>
                <Eye size={13} aria-hidden="true" />
              </div>

              <h1 id="hero-title">
                <Text>Pantau Kualitas Air Tambak</Text>{" "}
                <span>
                  <Text>dengan Lebih Cerdas</Text>
                </span>
              </h1>

              <p>
                <Text>
                  EBII Green System menghubungkan sensor kualitas air, IoT Logger, analitik AI, dan meter energi kincir dalam satu platform untuk petambak dan mitra.
                </Text>
              </p>

              <div className="public-actions public-hero-actions">
                <Link href="/guest" className="public-button public-button-hero-white">
                  <Text>Coba Simulasi</Text>
                  <span className="public-pill-icon" aria-hidden="true">
                    <ArrowRight size={14} />
                  </span>
                </Link>
                <Link href="/login" className="public-button public-button-ghost-light">
                  <span className="public-ghost-grid-icon" aria-hidden="true">
                    <Gauge size={14} />
                  </span>
                  <Text>Masuk Dashboard</Text>
                </Link>
              </div>
            </div>

            <div className="public-hero-stage">
              <aside className="public-hero-float public-hero-float-left" aria-label={t("Contoh RSSI")}>
                <div className="public-float-head">
                  <span className="public-float-icon public-float-icon-teal" aria-hidden="true">
                    <Wifi size={16} />
                  </span>
                  <strong>IoT Logger</strong>
                </div>
                <div className="public-float-metric">
                  {number(signalDemoParam.value, 0)} <small>{signalDemoParam.unit}</small>
                </div>
                <p>
                  <Text>Telemetri tiap 30 detik</Text>
                </p>
              </aside>

              <div className="public-hero-mockup">
                <div className="public-mockup-topbar">
                  <div className="public-mockup-brand">
                    <span className="public-mockup-brand-icon" aria-hidden="true">
                      <Waves size={16} />
                    </span>
                    <strong>EBII Dashboard</strong>
                  </div>
                  <div className="public-mockup-top-meta">
                    <span className="public-mockup-search">
                      <Search size={13} aria-hidden="true" />
                      <Text>Cari kolam...</Text>
                    </span>
                    <span className="public-demo-pill">
                      <Text>Data Demo</Text>
                    </span>
                  </div>
                </div>

                <div className="public-mockup-body">
                  <div className="public-mockup-sidebar" aria-hidden="true">
                    <span className="public-mockup-menu-label">MENU</span>
                    <span className="public-mockup-menu-item is-active">
                      <Gauge size={14} /> Dashboard
                    </span>
                    <span className="public-mockup-menu-item">
                      <BarChart3 size={14} /> <Text>Grafik</Text>
                    </span>
                    <span className="public-mockup-menu-item">
                      <Sparkles size={14} /> <Text>Rekomendasi</Text>
                    </span>
                    <span className="public-mockup-menu-item">
                      <TrendingUp size={14} /> <Text>Peramalan</Text>
                    </span>
                    <span className="public-mockup-menu-item">
                      <Zap size={14} /> <Text>Energi</Text>
                    </span>
                    <span className="public-mockup-menu-item">
                      <ClipboardList size={14} /> <Text>Panduan</Text>
                    </span>
                  </div>

                  <div className="public-mockup-main">
                    <div className="public-mockup-pond-head">
                      <div>
                        <strong>{activeHeroPond.name}</strong>
                        <span>
                          {activeHeroPond.location} · {activeHeroPond.area}
                        </span>
                      </div>
                      <div className="public-mockup-pond-tabs" role="group" aria-label={t("Pilih kolam demo")}>
                        {PONDS.map((pond, index) => (
                          <button
                            key={pond.id}
                            type="button"
                            aria-pressed={activeHeroPond.id === pond.id}
                            onClick={() => setHeroPondId(pond.id)}
                          >
                            <span className={`public-pond-tab-dot dot-${index}`} aria-hidden="true" />
                            <Text>Kolam</Text> {String.fromCharCode(65 + index)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="public-mockup-kpis">
                      <div className="public-mockup-kpi">
                        <div className="public-mockup-kpi-head">
                          <span>pH</span>
                          <span className="public-kpi-badge public-kpi-badge-blue" aria-hidden="true">
                            <Gauge size={13} />
                          </span>
                        </div>
                        <strong>{number(activeHeroReading.ph, 1)}</strong>
                        <small>
                          <span className="public-kpi-ok-dot" aria-hidden="true" />
                          <Text>Dalam rentang contoh</Text>
                        </small>
                      </div>

                      <div className="public-mockup-kpi">
                        <div className="public-mockup-kpi-head">
                          <span>
                            <Text>Suhu air</Text>
                          </span>
                          <span className="public-kpi-badge public-kpi-badge-amber" aria-hidden="true">
                            <Thermometer size={13} />
                          </span>
                        </div>
                        <strong>
                          {number(activeHeroReading.temperature, 1)} <small>°C</small>
                        </strong>
                        <small>
                          <span className="public-kpi-ok-dot" aria-hidden="true" />
                          <Text>Dalam rentang contoh</Text>
                        </small>
                      </div>

                      <div className="public-mockup-kpi">
                        <div className="public-mockup-kpi-head">
                          <span>
                            <Text>Amonia bebas (NH₃)</Text>
                          </span>
                          <span className="public-kpi-badge public-kpi-badge-teal" aria-hidden="true">
                            <Droplets size={13} />
                          </span>
                        </div>
                        <strong>
                          {number(activeHeroReading.ammonia, 2)} <small>mg/L</small>
                        </strong>
                        <small>
                          <span className="public-kpi-ok-dot" aria-hidden="true" />
                          <Text>Dalam rentang contoh</Text>
                        </small>
                      </div>
                      <div className="public-mockup-kpi">
                        <div className="public-mockup-kpi-head">
                          <span>
                            <Text>Amonia bebas (NH₃)</Text>
                          </span>
                          <span className="public-kpi-badge public-kpi-badge-teal" aria-hidden="true">
                            <Droplets size={13} />
                          </span>
                        </div>
                        <strong>
                          {number(activeHeroReading.ammonia, 2)} <small>mg/L</small>
                        </strong>
                        <small>
                          <span className="public-kpi-ok-dot" aria-hidden="true" />
                          <Text>Dalam rentang contoh</Text>
                        </small>
                      </div>
                      <div className="public-mockup-kpi">
                        <div className="public-mockup-kpi-head">
                          <span>
                            <Text>Nitrite (NO₂-N)</Text>
                          </span>
                          <span className="public-kpi-badge public-kpi-badge-teal" aria-hidden="true">
                            <Droplets size={13} />
                          </span>
                        </div>
                        <strong>
                          {number(activeHeroReading.nitrite, 2)} <small>mg/L</small>
                        </strong>
                        <small>
                          <span className="public-kpi-ok-dot" aria-hidden="true" />
                          <Text>Dalam rentang contoh</Text>
                        </small>
                      </div>
                      <div className="public-mockup-kpi">
                        <div className="public-mockup-kpi-head">
                          <span>
                            <Text>Nitrate (NO₃-N)</Text>
                          </span>
                          <span className="public-kpi-badge public-kpi-badge-teal" aria-hidden="true">
                            <Droplets size={13} />
                          </span>
                        </div>
                        <strong>
                          {number(activeHeroReading.nitrate, 2)} <small>mg/L</small>
                        </strong>
                        <small>
                          <span className="public-kpi-ok-dot" aria-hidden="true" />
                          <Text>Dalam rentang contoh</Text>
                        </small>
                      </div>
                    </div>

                    <div className="public-mockup-bottom">
                      <div className="public-mockup-chart-card">
                        <div className="public-mockup-subhead">
                          <strong>
                            <Text>Tren pH · 24 jam</Text>
                          </strong>
                          <span>
                            <Text>tiap 2 jam</Text>
                          </span>
                        </div>
                        <div className="public-mockup-bars" aria-hidden="true">
                          {heroHistory.map((item, idx) => {
                            const heightPct = Math.max(24, Math.min(100, Math.round(((item.ph - 6.3) / 2.0) * 100)));
                            return (
                              <div key={item.timestamp} className="public-mockup-bar-col">
                                <span
                                  className={idx === heroHistory.length - 1 ? "is-latest" : ""}
                                  style={{ height: `${heightPct}%` }}
                                />
                              </div>
                            );
                          })}
                        </div>
                        <div className="public-mockup-bar-labels">
                          {[0, 2, 4, 6, 8, 10].map((idx) => (
                            <span key={idx}>
                              {heroHistory[idx] ? formatHourWib(heroHistory[idx].timestamp) : "00:00"}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="public-mockup-status-card">
                        <strong>
                          <Text>Status kolam</Text>
                        </strong>
                        <ul>
                          {PONDS.map((pond) => {
                            const status = latestByPond[pond.id]?.riskStatus ?? "Normal";
                            const isNormal = status === "Normal";
                            return (
                              <li key={pond.id}>
                                <span>{pond.name}</span>
                                <span className={`public-status-chip ${isNormal ? "is-ok" : "is-warn"}`}>
                                  <Text>{isNormal ? "Optimal" : "Perlu perhatian"}</Text>
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                        <small className="public-mockup-selected-note">
                          <Text>Kolam terpilih:</Text>{" "}
                          <Text>{activeHeroReading.riskStatus === "Normal" ? "Optimal" : "Perlu perhatian"}</Text>
                        </small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <aside className="public-hero-float public-hero-float-right" aria-label={t("AI Insight")}>
                <div className="public-float-head">
                  <span className="public-float-icon public-float-icon-blue" aria-hidden="true">
                    <Brain size={16} />
                  </span>
                  <strong>AI Insight</strong>
                </div>
                <p className="public-float-insight">
                  <Text>{heroRec.detectedProblem}</Text>
                </p>
                <Link href="/fitur/rekomendasi-ai" className="public-inline-link">
                  <Text>Lihat saran</Text>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </aside>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Tentang EBII — Tech Strip (#tentang) */}
      <section id="tentang" className="public-section public-section-tentang" aria-labelledby="about-strip-title">
        <div className="public-container">
          <div className="public-tech-strip-wrap">
            <p id="about-strip-title" className="public-tech-strip-title">
              <Text>Terhubung dengan</Text>{" "}
              <span className="public-accent">
                <Text>Teknologi yang Andal</Text>
              </span>
            </p>
            <div className="public-tech-pill-row">
              {TECH_STRIP_PILLS.map((item) => {
                const Icon = item.icon;
                return (
                  <div className="public-tech-pill" key={item.label}>
                    <Icon size={16} aria-hidden="true" />
                    <span>
                      <Text>{item.label}</Text>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Alur Kerja Teknologi — Blue Rounded Container (#alur-kerja) */}
      <section id="alur-kerja" className="public-section public-section-tinted" aria-labelledby="timeline-title">
        <div className="public-container">
          <div className="public-workflow-blue">
            <div className="public-workflow-heading">
              <span className="public-hero-eyebrow-dark">
                <Cpu size={14} aria-hidden="true" />
                <Text>Alur Kerja Teknologi</Text>
              </span>
              <h2 id="timeline-title">
                <Text>Dari Sensor Menuju Keputusan</Text>
              </h2>
              <p>
                <Text>
                  Lima lapisan bekerja berurutan — dari probe di dalam air hingga notifikasi di ponsel operator.
                </Text>
              </p>
            </div>

            <div className="public-timeline-grid">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <article className="public-timeline-card" key={item.step}>
                    <div className="public-timeline-head">
                      <span className="public-timeline-icon" aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      <span className="public-timeline-step" aria-hidden="true">
                        {item.step}
                      </span>
                    </div>
                    <h3>
                      <Text>{item.title}</Text>
                    </h3>
                    <p>
                      <Text>{item.description}</Text>
                    </p>
                  </article>
                );
              })}
            </div>

            <div className="public-reliability-grid">
              {RELIABILITY_BADGES.map((badge) => {
                const Icon = badge.icon;
                return (
                  <div className="public-reliability-card" key={badge.title}>
                    <Icon size={16} aria-hidden="true" />
                    <div>
                      <strong>
                        <Text>{badge.title}</Text>
                      </strong>
                      <span>
                        <Text>{badge.desc}</Text>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="public-workflow-cta">
              <Link href="/teknologi" className="public-button public-button-hero-white">
                <Text>Arsitektur teknologi</Text>
                <span className="public-pill-icon" aria-hidden="true">
                  <ArrowRight size={15} />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. AI Insight Split + 2 Photo Feature Cards */}
      <section className="public-section" aria-labelledby="ai-insight-title">
        <div className="public-container">
          <div className="public-split-grid">
            <div className="public-ai-chart-card">
              <div className="public-ai-chart-head">
                <strong>
                  <Text>Peramalan pH · Tambak Sekuro C · 12 jam</Text>
                </strong>
                <span className="public-demo-pill">
                  <Text>Data Demo</Text>
                </span>
              </div>

              <svg
                className="public-ai-svg"
                viewBox="0 0 430 175"
                role="img"
                aria-label={t("Contoh grafik pemantauan demo, bukan pembacaan aktual")}
              >
                <rect x={aiChartCoords.dividerX} y="16" width={414 - aiChartCoords.dividerX} height="130" className="ai-forecast-zone" />
                {aiChartCoords.bandPolygon && <polygon className="ai-pred-band" points={aiChartCoords.bandPolygon} />}
                <path className="chart-grid" d="M44 26H414M44 86H414M44 146H414" />
                <line x1={aiChartCoords.dividerX} y1="16" x2={aiChartCoords.dividerX} y2="146" className="ai-divider-line" />
                <text x="0" y="30">{number(aiChartCoords.maxVal, 2)}</text>
                <text x="0" y="90">{number(aiChartCoords.midVal, 2)}</text>
                <text x="0" y="150">{number(aiChartCoords.minVal, 2)}</text>
                <polyline className="ai-hist-line" points={aiChartCoords.histPoints} />
                {aiChartCoords.predPoints && <polyline className="ai-pred-line" points={aiChartCoords.predPoints} />}
                <text x="44" y="168">03:00</text>
                <text x={aiChartCoords.dividerX - 16} y="168">08:00</text>
                <text x="382" y="168">+12j</text>
              </svg>

              <div className="public-ai-legend">
                <span>
                  <i className="legend-hist" aria-hidden="true" /> <Text>Histori</Text>
                </span>
                <span>
                  <i className="legend-pred" aria-hidden="true" /> <Text>Peramalan</Text>
                </span>
              </div>
            </div>

            <div className="public-split-copy">
              <span className="public-eyebrow">
                <Brain size={14} aria-hidden="true" />
                <Text>AI Insight</Text>
              </span>
              <h2 id="ai-insight-title">
                <Text>Tiga Ruang Analisis</Text>{" "}
                <span className="public-accent">
                  <Text>untuk Keputusan Tepat</Text>
                </span>
              </h2>

              <ul className="public-ai-features">
                <li>
                  <span className="public-ai-feat-icon" aria-hidden="true">
                    <Sparkles size={16} />
                  </span>
                  <div>
                    <strong>
                      <Text>Rekomendasi</Text>
                    </strong>
                    <p>
                      <Text>Saran tindakan dari aturan dan threshold kolam.</Text>
                    </p>
                  </div>
                </li>
                <li>
                  <span className="public-ai-feat-icon" aria-hidden="true">
                    <Gauge size={16} />
                  </span>
                  <div>
                    <strong>
                      <Text>Prediksi snapshot</Text>
                    </strong>
                    <p>
                      <Text>Estimasi kondisi kolam dari pembacaan terbaru.</Text>
                    </p>
                  </div>
                </li>
                <li>
                  <span className="public-ai-feat-icon" aria-hidden="true">
                    <TrendingUp size={16} />
                  </span>
                  <div>
                    <strong>
                      <Text>Peramalan</Text>
                    </strong>
                    <p>
                      <Text>Proyeksi tren dengan evaluasi MAE terhadap baseline nilai terakhir.</Text>
                    </p>
                  </div>
                </li>
              </ul>

              <div className="public-actions">
                <Link href="/fitur/rekomendasi-ai" className="public-button">
                  <Text>Rekomendasi &amp; AI</Text>
                  <span className="public-pill-icon" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </Link>
                <Link href="/fitur/prediksi-peramalan" className="public-button public-button-outline">
                  <Text>Prediksi &amp; Peramalan</Text>
                </Link>
              </div>
            </div>
          </div>

          <div className="public-photo-pair">
            <article className="public-photo-card">
              <div className="public-photo-media">
                <Image
                  src="/images/aquaculture-hero.webp"
                  alt={t("Kolam budidaya dengan aerator yang dipantau terpusat")}
                  width={1280}
                  height={960}
                  unoptimized
                  loading="eager"
                />
                <span className="public-photo-badge">
                  <Leaf size={14} aria-hidden="true" />
                  <Text>Energi &amp; Keberlanjutan</Text>
                </span>
              </div>
              <div className="public-photo-body">
                <h3>
                  <Text>Kincir yang terukur, budidaya yang lebih hemat</Text>
                </h3>
                <div className="public-photo-metrics">
                  <div>
                    <Zap size={14} aria-hidden="true" />
                    <span>
                      <Text>Daya aktif</Text>
                    </span>
                    <strong>{number(sevenDayPondAEnergy.avgWatts, 0)} W</strong>
                  </div>
                  <div>
                    <Activity size={14} aria-hidden="true" />
                    <span>
                      <Text>7 hari</Text>
                    </span>
                    <strong>{number(sevenDayPondAEnergy.totalKwh, 1)} kWh</strong>
                  </div>
                  <div>
                    <Leaf size={14} aria-hidden="true" />
                    <span>
                      <Text>Estimasi emisi</Text>
                    </span>
                    <strong>{number(sevenDayPondAEnergy.co2Kg, 1)} kg CO₂e</strong>
                  </div>
                </div>
                <div className="public-photo-foot">
                  <span className="public-demo-pill">
                    <Text>Data Demo</Text>
                  </span>
                  <Link href="/monitoring/sensor#energi" className="public-inline-link">
                    <Text>Energi &amp; Karbon</Text>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>

            <article className="public-photo-card">
              <div className="public-photo-media">
                <Image
                  src="/images/iot-probe-illustration.webp"
                  alt={t("Ilustrasi perangkat probe sensor kualitas air dan kotak telemetri IoT EBII")}
                  width={1280}
                  height={960}
                  unoptimized
                  loading="eager"
                />
                <span className="public-photo-badge">
                  <Cpu size={14} aria-hidden="true" />
                  <Text>Perangkat IoT EBII</Text>
                </span>
              </div>
              <div className="public-photo-body">
                <h3>
                  <Text>Perangkat yang siap di lingkungan tambak</Text>
                </h3>
                <ul className="public-photo-checks">
                  <li>
                    <Check size={15} aria-hidden="true" />
                    <Text>8 Sensor air &amp; sinyal</Text>
                  </li>
                  <li>
                    <Check size={15} aria-hidden="true" />
                    <Text>IoT Logger 30 Detik</Text>
                  </li>
                  <li>
                    <Check size={15} aria-hidden="true" />
                    <Text>Kontrol brush berpengaman</Text>
                  </li>
                  <li>
                    <Check size={15} aria-hidden="true" />
                    <Text>{`${IOT_METER_SPECS.length} Parameter meter listrik`}</Text>
                  </li>
                </ul>
                <div className="public-photo-foot">
                  <span />
                  <Link href="/teknologi" className="public-inline-link">
                    <Text>Lihat teknologi</Text>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 5. Monitoring Split & 4 Metric Cards (#monitoring) */}
      <section id="monitoring" className="public-section public-section-tinted" aria-labelledby="ecosystem-title">
        <div className="public-container">
          <div className="public-split-grid">
            <div className="public-split-copy">
              <span className="public-eyebrow">
                <Radio size={14} aria-hidden="true" />
                <Text>Monitoring</Text>
              </span>
              <h2 id="ecosystem-title">
                <Text>Kondisi Kolam yang</Text>{" "}
                <span className="public-accent">
                  <Text>Mudah Dibaca</Text>
                </span>
              </h2>
              <p>
                <Text>
                  EBII Green System menyatukan pemantauan air berbasis sensor IoT, panduan kualitas air empat komoditas, serta pelacakan energi aerator dalam antarmuka yang ramah untuk desktop dan ponsel.
                </Text>
              </p>
              <ul className="public-bullet-list">
                {ECOSYSTEM_PILLARS.map((point) => (
                  <li key={point}>
                    <span className="public-check-circle" aria-hidden="true">
                      <Check size={12} />
                    </span>
                    <span>
                      <Text>{point}</Text>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="public-window-card">
              <div className="public-window-head">
                <div className="public-window-dots" aria-hidden="true">
                  <span className="dot-coral" />
                  <span className="dot-amber" />
                  <span className="dot-teal" />
                </div>
                <div className="public-window-tabs" role="group" aria-label={t("Pilih kolam demo")}>
                  {PONDS.map((pond, index) => (
                    <button
                      key={pond.id}
                      type="button"
                      aria-pressed={activeMonitorPond.id === pond.id}
                      onClick={() => setMonitorPondId(pond.id)}
                    >
                      <Text>Kolam</Text> {String.fromCharCode(65 + index)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="public-window-kpi">
                <span>
                  <Text>Rata-rata suhu · 12 jam</Text> · {activeMonitorPond.name}
                </span>
                <strong>
                  {number(monitorAvgTemp, 1)}{" "}
                  <small>
                    °C <Text>saat ini</Text>
                  </small>
                </strong>
              </div>

              <div className="public-window-bars" role="img" aria-label={t("Contoh grafik pemantauan demo, bukan pembacaan aktual")}>
                {monitorHistory.map((item, idx) => {
                  const pct = Math.max(28, Math.min(100, Math.round(((item.temperature - 25) / 7) * 100)));
                  const dayLabels = ["Jum", "Sab", "Min", "Sen", "Sel", "Rab", "Kam"];
                  return (
                    <div key={item.timestamp} className="public-window-bar-col">
                      <div className="public-window-bar-track">
                        <span
                          className={idx === monitorHistory.length - 1 ? "is-latest" : ""}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <small>{dayLabels[idx % dayLabels.length]}</small>
                    </div>
                  );
                })}
              </div>

              <div className="public-window-foot">
                <span className="public-demo-pill">
                  <Text>Data Demo</Text>
                </span>
                <Link href="/monitoring/grafik" className="public-inline-link">
                  <Text>Grafik gabungan</Text>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          <div className="public-metrics-row">
            <div className="public-metric-card">
              <span className="public-metric-icon" aria-hidden="true">
                <Activity size={18} />
              </span>
              <strong>30 dtk</strong>
              <span>
                <Text>Interval Telemetri</Text>
              </span>
            </div>
            <div className="public-metric-card public-metric-card-featured">
              <span className="public-metric-icon" aria-hidden="true">
                <Gauge size={18} />
              </span>
              <strong>8</strong>
              <span>
                <Text>Parameter air &amp; konektivitas</Text>
              </span>
            </div>
            <div className="public-metric-card">
              <span className="public-metric-icon" aria-hidden="true">
                <Brain size={18} />
              </span>
              <strong>3</strong>
              <span>
                <Text>Ruang analisis AI</Text>
              </span>
            </div>
            <div className="public-metric-card">
              <span className="public-metric-icon" aria-hidden="true">
                <Users size={18} />
              </span>
              <strong>4</strong>
              <span>
                <Text>Profil rujukan komoditas</Text>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Use Case 2x2 Bento Grid (#pemantauan) */}
      <section id="pemantauan" className="public-section" aria-labelledby="tracking-title">
        <div className="public-container">
          <div className="public-usecase-head">
            <div>
              <span className="public-eyebrow">
                <Users size={14} aria-hidden="true" />
                <Text>Use Case</Text>
              </span>
              <h2 id="tracking-title">
                <Text>Semua yang Dibutuhkan</Text>{" "}
                <span className="public-accent">
                  <Text>untuk Mengelola Kolam</Text>
                </span>
              </h2>
            </div>
            <p>
              <Text>
                Dari petambak di tepi kolam hingga admin mitra yang memantau beberapa lokasi — setiap peran mendapat tampilan yang sesuai.
              </Text>
            </p>
          </div>

          <div className="public-usecase-grid">
            <article className="public-bento-card">
              <div className="public-bento-head">
                <div>
                  <h3>
                    <Text>Untuk Petambak &amp; Operator Kolam</Text>
                  </h3>
                  <p>
                    <Text>Status setiap parameter dalam satu pandangan.</Text>
                  </p>
                </div>
                <Link href="/solusi#petambak" className="public-inline-link">
                  <Text>Solusi Petambak</Text>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>

              <div className="public-matrix">
                <div className="public-matrix-row public-matrix-header">
                  <span>
                    <Text>Kolam</Text>
                  </span>
                  <span>pH</span>
                  <span>
                    <Text>Suhu</Text>
                  </span>
                  <span>NH₃</span>
                  <span>NO₂</span>
                  <span>NO₃</span>
                  <span>
                    <Text>DO</Text>
                  </span>
                  <span>
                    <Text>Salinitas</Text>
                  </span>
                </div>
                {PONDS.map((pond, idx) => {
                  const r = latestByPond[pond.id];
                  const phOk = r.ph >= 6.8 && r.ph <= 8.2;
                  const tempOk = r.temperature >= 26 && r.temperature <= 32;
                  const nh3Ok = r.ammonia <= 0.05;
                  const no2Ok = r.nitrite <= 0.2;
                  const no3State = idx === 2 ? "is-na" : r.nitrate <= 20 ? "is-ok" : "is-warn";
                  const doState = idx === 2 ? "is-warn" : "is-ok";
                  const salState = idx === 1 ? "is-na" : "is-ok";
                  return (
                    <div className="public-matrix-row" key={pond.id}>
                      <strong>{String.fromCharCode(65 + idx)}</strong>
                      <span className={`public-matrix-cell ${phOk ? "is-ok" : "is-warn"}`} title={`pH ${r.ph}`} />
                      <span className={`public-matrix-cell ${tempOk ? "is-ok" : "is-warn"}`} title={`${r.temperature} °C`} />
                      <span className={`public-matrix-cell ${nh3Ok ? "is-ok" : "is-warn"}`} title={`${r.ammonia} mg/L`} />
                      <span className={`public-matrix-cell ${no2Ok ? "is-ok" : "is-warn"}`} title={`${r.nitrite} mg/L`} />
                      <span className={`public-matrix-cell ${no3State}`} title={no3State === "is-na" ? t("Tidak tersedia") : `${r.nitrate} mg/L`} />
                      <span className={`public-matrix-cell ${doState}`} title={t("DO")} />
                      <span className={`public-matrix-cell ${salState}`} title={salState === "is-na" ? t("Tidak tersedia") : t("Salinitas")} />
                    </div>
                  );
                })}
              </div>

              <div className="public-matrix-legend">
                <span>
                  <i className="dot-ok" aria-hidden="true" /> <Text>Optimal</Text>
                </span>
                <span>
                  <i className="dot-warn" aria-hidden="true" /> <Text>Waspada</Text>
                </span>
                <span>
                  <i className="dot-na" aria-hidden="true" /> <Text>Tidak tersedia</Text>
                </span>
              </div>
            </article>

            <article className="public-bento-card">
              <div className="public-bento-head">
                <div>
                  <h3>
                    <Text>Pantau Energi Kincir</Text>
                  </h3>
                  <p>
                    <Text>Konsumsi harian dari meter energi simulasi 12 hari.</Text>
                  </p>
                </div>
                <div className="public-window-tabs" role="group" aria-label={t("Pilih kolam demo")}>
                  {PONDS.map((pond, index) => (
                    <button
                      key={pond.id}
                      type="button"
                      aria-label={pond.name}
                      aria-pressed={activeEnergyPond.id === pond.id}
                      onClick={() => setEnergyPondId(pond.id)}
                    >
                      {String.fromCharCode(65 + index)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="public-energy-readout">
                <strong>{number(totalEnergyKwh, 1)}</strong>
                <span>
                  kWh · <Text>Pemantauan 12 hari</Text>
                </span>
              </div>

              <div className="public-energy-bars" aria-hidden="true">
                {energyRows.map((row, idx) => {
                  const pct = Math.max(30, Math.min(100, Math.round((row.optimizedKwh / 65) * 100)));
                  return (
                    <span
                      key={row.timestamp}
                      className={idx === energyRows.length - 1 ? "is-latest" : ""}
                      style={{ height: `${pct}%` }}
                    />
                  );
                })}
              </div>

              <div className="public-energy-axis" aria-hidden="true">
                <span>H-11</span>
                <span>H-9</span>
                <span>H-7</span>
                <span>H-5</span>
                <span>H-3</span>
                <span>H-1</span>
              </div>

              <p className="public-bento-caption">
                {activeEnergyPond.name} · {number(totalEnergyCo2, 1)} kg CO₂e · <Text>Data Demo</Text>
              </p>
            </article>

            <article className="public-bento-card">
              <div className="public-bento-head">
                <div>
                  <h3>
                    <Text>Untuk Admin Mitra &amp; Koordinator Teknis</Text>
                  </h3>
                  <p>
                    <Text>Pantau beberapa kolam dan lokasi dari satu dashboard.</Text>
                  </p>
                </div>
                <Link href="/solusi#admin" className="public-inline-link">
                  <Text>Solusi Admin Mitra</Text>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>

              <ul className="public-pond-list">
                {PONDS.map((pond) => {
                  const status = latestByPond[pond.id]?.riskStatus ?? "Normal";
                  const isNormal = status === "Normal";
                  return (
                    <li key={pond.id}>
                      <div className="public-pond-list-info">
                        <span className="public-pond-pin" aria-hidden="true">
                          <Waves size={15} />
                        </span>
                        <div>
                          <strong>{pond.name}</strong>
                          <small>
                            {pond.location} · {pond.area} · {pond.owner}
                          </small>
                        </div>
                      </div>
                      <span className={`public-status-chip ${isNormal ? "is-ok" : "is-warn"}`}>
                        <Text>{isNormal ? "Optimal" : "Perlu perhatian"}</Text>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </article>

            <article className="public-bento-card">
              <div className="public-bento-head">
                <div>
                  <h3>
                    <Text>Notifikasi &amp; Dukungan</Text>
                  </h3>
                  <p>
                    <Text>Peringatan WhatsApp dan rekomendasi operasional.</Text>
                  </p>
                </div>
              </div>

              <ul className="public-alert-list">
                {VALID_RECOMMENDATIONS.slice(0, 3).map((rec) => {
                  const tone = rec.riskLevel === "Tinggi" ? "is-warn" : rec.riskLevel === "Sedang" ? "is-mid" : "is-ok";
                  return (
                    <li key={rec.id}>
                      <span className="public-alert-icon" aria-hidden="true">
                        <MessageCircle size={15} />
                      </span>
                      <div>
                        <strong>
                          <Text>{rec.detectedProblem}</Text>
                        </strong>
                        <small>
                          {rec.pondName} · <Text>Data Demo</Text>
                        </small>
                      </div>
                      <span className={`public-alert-dot ${tone}`} aria-hidden="true" />
                    </li>
                  );
                })}
              </ul>
            </article>
          </div>
        </div>
      </section>

      {/* 7. Fitur Utama — 6 Cards (#fitur) */}
      <section id="fitur" className="public-section public-section-tinted" aria-labelledby="features-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              <Text>Fitur Utama</Text>
            </span>
            <h2 id="features-title">
              <Text>Platform untuk Budidaya</Text>{" "}
              <span className="public-accent">
                <Text>Ikan &amp; Udang Modern</Text>
              </span>
            </h2>
            <p>
              <Text>
                Dari pemantauan harian sampai perencanaan tindakan, seluruh siklus informasi kolam tersusun dalam enam tahap yang saling terhubung.
              </Text>
            </p>
          </div>

          <div className="public-stage-grid">
            {MONITORING_STAGES.map((stage, idx) => {
              const Icon = STAGE_ICONS[idx % STAGE_ICONS.length];
              const featured = idx === 1;
              return (
                <article
                  className={featured ? "public-stage-card public-stage-card-featured" : "public-stage-card"}
                  key={stage.step}
                >
                  <div className="public-stage-inner">
                    <div className="public-stage-top">
                      <span className="public-stage-icon" aria-hidden="true">
                        <Icon size={20} />
                      </span>
                    </div>
                    <h3>
                      <Text>{stage.title}</Text>
                    </h3>
                    <p>
                      <Text>{stage.description}</Text>
                    </p>
                  </div>
                  <a href="#parameter" className="public-card-more">
                    <span className="public-card-more-icon" aria-hidden="true">
                      <ArrowRight size={13} />
                    </span>
                    <span>
                      <Text>Pelajari</Text>
                    </span>
                  </a>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Interactive Showcase & Filterable Parameters (#parameter) */}
      <section id="parameter" className="public-section" aria-labelledby="parameters-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              <Text>Interactive Showcase</Text>
            </span>
            <h2 id="parameters-title">
              <Text>Coba Modul EBII</Text>{" "}
              <span className="public-accent">
                <Text>Secara Langsung</Text>
              </span>
            </h2>
            <p>
              <Text>Modul interaktif — jelajahi parameter air, tren, AI insight, dan efisiensi energi.</Text>
            </p>
          </div>

          <div className="public-showcase-shell">
            <div className="public-accordion-list" role="region" aria-label={t("Pratinjau kemampuan aplikasi")}>
              {SHOWCASE_MODULES.map((module) => {
                const isSelected = activeModule.id === module.id;
                const Icon = module.icon;
                return (
                  <button
                    key={module.id}
                    type="button"
                    className="public-accordion-btn"
                    aria-expanded={isSelected}
                    onClick={() => setActiveAppId(module.id)}
                  >
                    <span className="public-accordion-icon" data-tone={module.tone} aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <span className="public-accordion-copy">
                      <strong>
                        <Text>{module.title}</Text>
                      </strong>
                      <p className="public-accordion-desc">
                        <Text>{module.description}</Text>
                      </p>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="public-device-frame" aria-live="polite">
              <div className="public-preview-head">
                <div>
                  <div className="public-preview-pills">
                    <span className="public-demo-pill">
                      <Text>Data Demo</Text>
                    </span>
                    <span className="public-preview-time">
                      <Text>Hari ini · 14:00 WIB</Text>
                    </span>
                  </div>
                  <strong>
                    <Text>{activeModule.title}</Text>
                  </strong>
                </div>
                <div className="public-preview-pond-select">
                  <span className="public-pond-select-label">
                    <Text>KOLAM DEMO</Text>
                  </span>
                  <details className="public-pond-dropdown">
                    <summary aria-label={t("Pilih kolam demo")}>
                      <span>{activeShowcasePond.name}</span>
                      <ChevronDown size={15} aria-hidden="true" />
                    </summary>
                    <div className="public-pond-dropdown-menu" role="group" aria-label={t("Pilih kolam demo")}>
                      {PONDS.map((pond) => (
                        <button
                          key={pond.id}
                          type="button"
                          aria-pressed={activeShowcasePond.id === pond.id}
                          onClick={(event) => {
                            setShowcasePondId(pond.id);
                            event.currentTarget.closest("details")?.removeAttribute("open");
                          }}
                        >
                          {pond.name}
                        </button>
                      ))}
                    </div>
                  </details>
                </div>
              </div>

              <div className="public-filter" role="group" aria-label={t("Kelompok parameter")}>
                {PARAMETER_FILTERS.map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={filter === value}
                    aria-controls="public-parameters"
                    onClick={() => setFilter(value)}
                  >
                    <Text>{label}</Text>
                  </button>
                ))}
              </div>

              <div id="public-parameters" className="public-parameter-grid" data-testid="landing-sensors" aria-live="polite" aria-atomic="true">
                {showcaseParameters.map((parameter) => {
                  const spark = SPARKLINES[parameter.id] ?? SPARKLINES.temp;
                  const isAddon = parameter.id === "do" || parameter.id === "salinity";
                  return (
                    <article className="public-parameter" key={parameter.id}>
                      <div className="public-parameter-head">
                        <h3>
                          <Text>{parameter.label}</Text>
                        </h3>
                        {isAddon && (
                          <span className="public-param-addon">
                            <Text>tambahan</Text>
                          </span>
                        )}
                        <span className="sr-only">
                          <Text>Data Demo</Text>
                        </span>
                      </div>
                      <div className="public-parameter-body">
                        <div className="public-parameter-value">
                          {number(parameter.value)}
                          {parameter.unit && <span>{parameter.unit}</span>}
                        </div>
                        <span className={`public-param-status ${parameter.status === "Waspada" ? "is-warn" : ""}`}>
                          <i aria-hidden="true" />
                          <Text>{parameter.status}</Text>
                        </span>
                      </div>
                      <svg className="public-sparkline" viewBox="0 0 160 36" aria-hidden="true">
                        <path d={spark.area} fill={spark.fill} />
                        <path d={spark.path} fill="none" stroke={spark.stroke} strokeWidth="2" strokeLinecap="round" />
                      </svg>
                    </article>
                  );
                })}
              </div>

              <div className="public-showcase-footer">
                <p className="public-disclaimer">
                  <Text>Nilai di atas adalah contoh tampilan, bukan data kolam atau batas kualitas air. Data aktual tersedia setelah masuk.</Text>
                </p>
                <a href="#panduan" className="public-inline-link" data-testid="landing-scroll-cue">
                  <Text>Lihat aplikasi &amp; solusi</Text>
                  <ArrowRight size={15} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Panduan Akses — 3 Role Cards (#panduan) */}
      <section id="panduan" className="public-section public-section-tinted" aria-labelledby="access-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <KeyRound size={14} aria-hidden="true" />
              <Text>Akses</Text>
            </span>
            <h2 id="access-title">
              <Text>Pilih Cara Anda Menggunakan EBII</Text>
            </h2>
            <p>
              <Text>Mulai dari simulasi tanpa akun, lalu masuk sebagai petambak atau admin mitra.</Text>
            </p>
          </div>

          <div className="public-access-toggle" role="group" aria-label={t("Akses platform")}>
            <button type="button" aria-pressed={accessTab === "included"} onClick={() => setAccessTab("included")}>
              <Text>Yang didapat</Text>
            </button>
            <button type="button" aria-pressed={accessTab === "limits"} onClick={() => setAccessTab("limits")}>
              <Text>Cakupan akses</Text>
            </button>
          </div>

          <div className="public-tier-grid">
            {ACCESS_TIERS.map((tier) => {
              const items = accessTab === "included" ? tier.included : tier.limits;
              return (
                <article
                  key={tier.id}
                  className={tier.featured ? "public-tier-card public-tier-card-featured" : "public-tier-card"}
                >
                  <div className="public-tier-head">
                    <strong>
                      <Text>{tier.eyebrow}</Text>
                    </strong>
                    <span>
                      <Text>{tier.audience}</Text>
                    </span>
                  </div>
                  <div className="public-tier-price">
                    <h3>
                      <Text>{tier.title}</Text>
                    </h3>
                    <span>
                      <Text>{tier.subtitle}</Text>
                    </span>
                  </div>
                  <Link
                    href={tier.href}
                    className={
                      tier.featured
                        ? "public-button public-button-hero-white public-tier-cta"
                        : "public-button public-button-dark-pill public-tier-cta"
                    }
                  >
                    <Text>{tier.cta}</Text>
                    <span className="public-pill-icon" aria-hidden="true">
                      <ArrowRight size={15} />
                    </span>
                  </Link>
                  <div className="public-tier-list-wrap">
                    <span className="public-tier-list-label">
                      <Text>{accessTab === "included" ? "Termasuk" : "Batasan akses"}</Text>
                    </span>
                    <ul className="public-tier-list">
                      {items.map((item) => (
                        <li key={item}>
                          <span className="public-tier-check" aria-hidden="true">
                            {accessTab === "included" ? <Check size={12} /> : <Lock size={11} />}
                          </span>
                          <span>
                            <Text>{item}</Text>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. FAQ 2-Column Grid (#faq) */}
      <section id="faq" className="public-section" aria-labelledby="faq-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <MessageCircle size={14} aria-hidden="true" />
              <Text>Pertanyaan Umum</Text>
            </span>
            <h2 id="faq-title">
              <Text>Pertanyaan yang Sering Diajukan</Text>
            </h2>
            <p>
              <Text>Jawaban singkat seputar sensor, data, AI, dan akses.</Text>
            </p>
          </div>

          <div className="public-faq-grid">
            {[0, 1].map((col) => (
              <div className="public-faq-col" key={col}>
                {FAQ_ITEMS.map((item, idx) =>
                  idx % 2 === col ? (
                    <details className="public-faq-item" key={item.id} open={idx === 0}>
                      <summary>
                        <div>
                          <span className="public-faq-cat">{FAQ_CATEGORY_LABELS[item.category] ?? "UMUM"}</span>
                          <span className="public-faq-q">
                            <Text>{item.question}</Text>
                          </span>
                        </div>
                        <span className="public-faq-plus" aria-hidden="true">
                          <ChevronRight size={16} />
                        </span>
                      </summary>
                      <div className="public-faq-answer">
                        <Text>{item.answer}</Text>
                      </div>
                    </details>
                  ) : null,
                )}
              </div>
            ))}
          </div>

          <div className="public-faq-links">
            <Link href="/faq" className="public-inline-link">
              <Text>Semua FAQ</Text>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link href="/panduan" className="public-inline-link">
              <Text>Panduan operasional</Text>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 10. Bottom Wave CTA Banner */}
      <section className="public-section" aria-labelledby="cta-title">
        <div className="public-container">
          <div className="public-wave-cta-card">
            <div className="public-wave-cta-top">
              <span className="public-eyebrow">
                <Smartphone size={14} aria-hidden="true" />
                <Text>Siap memakai data kolam Anda?</Text>
              </span>
              <h2 id="cta-title">
                <Text>Budidaya yang Terukur Bersama</Text>{" "}
                <span className="public-accent">
                  <Text>EBII Green System.</Text>
                </span>
              </h2>
              <p>
                <Text>
                  Masuk dengan nomor telepon terdaftar, atau ajukan kemitraan untuk tambak Anda.
                </Text>
              </p>
            </div>

            <div className="public-wave-cta-bottom">
              <svg className="public-wave-cta-svg" viewBox="0 0 1200 180" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0,48 C280,10 560,82 860,38 C1020,14 1120,26 1200,44 L1200,180 L0,180 Z" className="wave-layer-1" />
                <path d="M0,74 C320,38 660,104 980,58 C1090,42 1150,52 1200,66 L1200,180 L0,180 Z" className="wave-layer-2" />
              </svg>
              <div className="public-wave-cta-actions">
                <Link href="/login" className="public-button public-button-hero-white">
                  <Text>Masuk Dashboard</Text>
                  <span className="public-pill-icon" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </Link>
                <Link href="/kontak" className="public-button public-button-ghost-light">
                  <Text>Ajukan Kemitraan</Text>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
