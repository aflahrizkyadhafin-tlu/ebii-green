"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  Droplets,
  Eye,
  Gauge,
  Leaf,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Waves,
  Wifi,
  Zap,
} from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";

type PreviewKey = "monitoring" | "ai" | "energy";

const DEMO_SCENARIOS = [
  {
    id: "nila-pagi",
    label: "Kolam Nila · Data Demo",
    temp: 28.5,
    ph: 7.4,
    do: 6.2,
    salinity: 0.5,
    ammonia: 0.002,
    nitrate: 15,
    nitrite: 0.01,
    signal: -65,
    energy: 125.5,
    power: 750,
    insight: "Contoh kondisi stabil pada seluruh pembacaan demonstrasi; teruskan pemantauan berkala.",
  },
  {
    id: "vaname-sore",
    label: "Tambak Vaname · Data Demo",
    temp: 29.8,
    ph: 7.9,
    do: 5.4,
    salinity: 18,
    ammonia: 0.018,
    nitrate: 22,
    nitrite: 0.04,
    signal: -71,
    energy: 312.8,
    power: 1480,
    insight: "Simulasi beban sore: pastikan durasi aerator seimbang dan perhatikan pembacaan nitrit.",
  },
] as const;

const TOUR_ITEMS: { key: PreviewKey; title: string; eyebrow: string; desc: string; benefit: string }[] = [
  {
    key: "monitoring",
    eyebrow: "Sensor IoT",
    title: "Monitoring kualitas air",
    desc: "Pantau delapan parameter kualitas air, sinyal dBm, dan status kolam yang dihitung otomatis dari threshold.",
    benefit: "Pembacaan sensor beserta waktu ukur tanpa nilai buatan",
  },
  {
    key: "ai",
    eyebrow: "AI Insight",
    title: "Rekomendasi, prediksi & peramalan",
    desc: "Pisahkan rekomendasi berbasis aturan, estimasi snapshot saat ini, dan proyeksi tren dengan evaluasi MAE.",
    benefit: "Penjelasan transparan untuk keputusan operasional lebih cepat",
  },
  {
    key: "energy",
    eyebrow: "Green System",
    title: "Energi aerator & jejak karbon",
    desc: "Baca daya aktif, tegangan, arus, kWh kumulatif aerator, serta estimasi emisi CO₂e dari meter terpasang.",
    benefit: "Audit pemakaian listrik aerator lebih terarah",
  },
];

const WORKFLOW = [
  { icon: Droplets, title: "Sensor membaca air", desc: "Tujuh parameter air, sinyal dBm, dan enam metrik meter listrik dicatat secara berkala." },
  { icon: Wifi, title: "Data terkirim aman", desc: "Gateway IoT mengirim telemetri lewat MQTT over WSS atau HTTPS dengan proteksi duplikasi." },
  { icon: Brain, title: "AI memberi insight", desc: "Rekomendasi, prediksi snapshot, dan peramalan deret waktu mendukung evaluasi kondisi." },
  { icon: Zap, title: "Tindakan lebih tepat", desc: "Operator menindaklanjuti aerasi, jadwal brush, atau peringatan WhatsApp sesuai threshold." },
];

const TELEMETRY_LIST = [
  { icon: Thermometer, name: "Temp (°C)", desc: "Kondisi termal air kolam" },
  { icon: Gauge, name: "pH", desc: "Keseimbangan asam-basa air" },
  { icon: Waves, name: "DO (mg/L)", desc: "Kadar oksigen terlarut" },
  { icon: Droplets, name: "Salinitas (ppt)", desc: "Kadar garam sesuai komoditas" },
  { icon: Droplets, name: "Amonia (mg/L)", desc: "Pemantauan amonia bebas NH₃" },
  { icon: Activity, name: "Nitrit (mg/L)", desc: "Indikator risiko toksisitas" },
  { icon: Activity, name: "Nitrat (mg/L)", desc: "Akumulasi senyawa nitrifikasi" },
  { icon: Wifi, name: "Signal (dBm)", desc: "Kekuatan RSSI perangkat" },
  { icon: Zap, name: "Meter kumulatif (kWh)", desc: "Total konsumsi listrik aerator" },
  { icon: ShieldCheck, name: "Status & Tegangan", desc: "Evaluasi threshold & kelistrikan" },
];

const ACCESS_INFO = [
  {
    icon: Eye,
    title: "Yang dapat dilihat",
    desc: "Alur sistem, contoh delapan sensor air, meter listrik simulasi, tur fitur AI, dan pratinjau energi.",
  },
  {
    icon: ShieldCheck,
    title: "Data mitra tetap terlindungi",
    desc: "Mode tamu terisolasi sepenuhnya dan tidak membuka data kolam nyata atau log pengguna terdaftar.",
  },
  {
    icon: Lock,
    title: "Aksi operasional perlu akun",
    desc: "Pengubahan threshold, kontrol brush pengaman, logbook budidaya, dan laporan lengkap memerlukan login.",
  },
];

export default function GuestPage() {
  const { t, language } = usePreferences();
  const [scenarioId, setScenarioId] = useState<string>(DEMO_SCENARIOS[0].id);
  const [selectedPreview, setSelectedPreview] = useState<PreviewKey>("monitoring");

  const scenario = DEMO_SCENARIOS.find((item) => item.id === scenarioId) ?? DEMO_SCENARIOS[0];
  const activeTour = TOUR_ITEMS.find((item) => item.key === selectedPreview) ?? TOUR_ITEMS[0];

  const fmt = (value: number, decimals = 2) =>
    new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: Number.isInteger(value) ? 0 : Math.min(decimals, 2),
      maximumFractionDigits: decimals,
    }).format(value);

  const previewSensors = [
    { label: "Temp", value: fmt(scenario.temp, 1), unit: "°C" },
    { label: "pH", value: fmt(scenario.ph, 1), unit: "" },
    { label: "DO", value: fmt(scenario.do, 1), unit: "mg/L" },
    { label: "Salinitas", value: fmt(scenario.salinity, 1), unit: "ppt" },
    { label: "Amonia (NH₃)", value: fmt(scenario.ammonia, 3), unit: "mg/L" },
    { label: "Nitrit (NO₂)", value: fmt(scenario.nitrite, 2), unit: "mg/L" },
    { label: "Signal", value: fmt(scenario.signal, 0), unit: "dBm" },
    { label: "Meter kumulatif", value: fmt(scenario.energy, 1), unit: "kWh" },
  ];

  return (
    <PublicShell>
      {/* Subhero Mode Tamu */}
      <section className="public-subhero public-wave-bg" aria-labelledby="guest-title">
        <div className="public-container public-subhero-inner">
          <div className="public-subhero-copy">
            <span className="public-eyebrow">
              <Eye size={16} aria-hidden="true" />
              <Text>Mode Tamu · Data Demo</Text>
            </span>
            <h1 id="guest-title">
              <Text>Jelajahi sistem pemantauan kolam dalam</Text>{" "}
              <span className="public-accent">
                <Text>simulasi interaktif yang aman.</Text>
              </span>
            </h1>
            <p>
              <Text>
                Lihat bagaimana EBII menampilkan parameter kualitas air, evaluasi AI, serta pelacakan energi aerator. Seluruh nilai di halaman ini berlabel Data Demo tanpa menghubungkan data tambak nyata.
              </Text>
            </p>

            <div className="public-pond-switcher" role="group" aria-label={t("Pilih skenario demo")}>
              {DEMO_SCENARIOS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={scenario.id === item.id}
                  onClick={() => setScenarioId(item.id)}
                >
                  <Text>{item.label}</Text>
                </button>
              ))}
            </div>

            <div className="public-actions">
              <a href="#fitur" className="public-button">
                <Text>Tur Fitur Interaktif</Text>
                <ArrowRight size={17} aria-hidden="true" />
              </a>
              <Link href="/login" className="public-button public-button-outline">
                <Text>Masuk Dashboard</Text>
              </Link>
            </div>

            <div className="public-mini-stats">
              <div className="public-mini-stat">
                <strong>8</strong>
                <span>
                  <Text>Parameter air &amp; RSSI</Text>
                </span>
              </div>
              <div className="public-mini-stat">
                <strong>
                  <Text>30 detik</Text>
                </strong>
                <span>
                  <Text>Interval kirim IoT</Text>
                </span>
              </div>
              <div className="public-mini-stat">
                <strong>3</strong>
                <span>
                  <Text>Ruang analisis AI</Text>
                </span>
              </div>
            </div>
          </div>

          <div className="public-device-frame" aria-live="polite">
            <div className="public-preview-head">
              <strong>
                <Text>Ringkasan Kondisi Air</Text>
              </strong>
              <span>
                <Text>Data Demo</Text>
              </span>
            </div>
            <dl className="public-preview-metrics">
              {previewSensors.slice(0, 6).map((sensor) => (
                <div key={sensor.label}>
                  <dt>
                    <Text>{sensor.label}</Text>
                  </dt>
                  <dd>
                    {sensor.value} {sensor.unit && <small>{sensor.unit}</small>}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="public-note-banner">
              <Brain size={18} aria-hidden="true" />
              <span>
                <Text>{scenario.insight}</Text>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Feature Tour */}
      <section id="fitur" className="public-section public-section-tinted" aria-labelledby="guest-tour-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Sparkles size={15} aria-hidden="true" />
              <Text>Tur Produk Singkat</Text>
            </span>
            <h2 id="guest-tour-title">
              <Text>Pilih modul yang ingin</Text>{" "}
              <span className="public-accent">
                <Text>Anda tinjau lebih dekat.</Text>
              </span>
            </h2>
            <p>
              <Text>Gunakan tab di samping untuk melihat pratinjau sensor, peramalan AI, maupun efisiensi energi.</Text>
            </p>
          </div>

          <div className="public-app-showcase">
            <div className="public-accordion-list">
              {TOUR_ITEMS.map((item) => {
                const isActive = item.key === selectedPreview;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className="public-accordion-btn"
                    aria-expanded={isActive}
                    onClick={() => setSelectedPreview(item.key)}
                  >
                    <div className="public-accordion-row">
                      <span className="public-accordion-title">
                        <Radio size={17} aria-hidden="true" />
                        <Text>{item.title}</Text>
                      </span>
                      <span className="public-accordion-badge">
                        <Text>{item.eyebrow}</Text>
                      </span>
                    </div>
                    <p className="public-accordion-desc">
                      <Text>{item.desc}</Text>
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="public-device-frame" aria-live="polite">
              <div className="public-preview-head">
                <strong>
                  <Text>{activeTour.title}</Text>
                </strong>
                <span>
                  <Text>Data Demo</Text>
                </span>
              </div>

              {selectedPreview === "monitoring" && (
                <dl className="public-preview-metrics">
                  {previewSensors.map((sensor) => (
                    <div key={sensor.label}>
                      <dt>
                        <Text>{sensor.label}</Text>
                      </dt>
                      <dd>
                        {sensor.value} {sensor.unit && <small>{sensor.unit}</small>}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {selectedPreview === "ai" && (
                <div>
                  <dl className="public-preview-metrics">
                    <div>
                      <dt>
                        <Text>Prediksi Snapshot (Amonia)</Text>
                      </dt>
                      <dd>
                        {fmt(scenario.ammonia, 3)} <small>mg/L</small>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Text>Proyeksi Horizon</Text>
                      </dt>
                      <dd>
                        30m – 6h <small>Time-Series</small>
                      </dd>
                    </div>
                  </dl>
                  <div className="public-bars" aria-hidden="true">
                    {[34, 42, 46, 55, 62, 58, 52].map((height, idx) => (
                      <span key={idx} style={{ height: `${height}%` }} />
                    ))}
                  </div>
                  <div className="public-note-banner">
                    <Brain size={18} aria-hidden="true" />
                    <span>
                      <Text>Evaluasi model diukur memakai MAE kronologis pada 25% data uji terbaru terhadap baseline nilai terakhir.</Text>
                    </span>
                  </div>
                </div>
              )}

              {selectedPreview === "energy" && (
                <div>
                  <dl className="public-preview-metrics">
                    <div>
                      <dt>
                        <Text>Daya Aktif Aerator (Demo)</Text>
                      </dt>
                      <dd>
                        {fmt(scenario.power, 0)} <small>W</small>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Text>Meter Kumulatif (Demo)</Text>
                      </dt>
                      <dd>
                        {fmt(scenario.energy, 1)} <small>kWh</small>
                      </dd>
                    </div>
                  </dl>
                  <div className="public-note-banner">
                    <Leaf size={18} aria-hidden="true" />
                    <span>
                      <Text>Estimasi emisi CO₂e dihitung di dashboard aktual dari kWh terukur dikalikan faktor emisi wilayah mitra.</Text>
                    </span>
                  </div>
                </div>
              )}

              <p className="public-disclaimer" style={{ textAlign: "left" }}>
                <Text>{activeTour.benefit}</Text>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section id="alur" className="public-section" aria-labelledby="guest-workflow-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Text>Cara Kerja</Text>
            </span>
            <h2 id="guest-workflow-title">
              <Text>Dari air kolam hingga</Text>{" "}
              <span className="public-accent">
                <Text>keputusan operasional.</Text>
              </span>
            </h2>
          </div>

          <div className="public-timeline-grid">
            {WORKFLOW.map((step, index) => {
              const Icon = step.icon;
              return (
                <article className="public-timeline-card" key={step.title}>
                  <div className="public-timeline-head">
                    <span className="public-timeline-icon" aria-hidden="true">
                      <Icon size={22} />
                    </span>
                    <span className="public-timeline-step" aria-hidden="true">
                      0{index + 1}
                    </span>
                  </div>
                  <h3>
                    <Text>{step.title}</Text>
                  </h3>
                  <p>
                    <Text>{step.desc}</Text>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Monitored Parameters Overview */}
      <section className="public-section public-section-tinted" aria-labelledby="guest-params-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Text>Parameter Terpantau</Text>
            </span>
            <h2 id="guest-params-title">
              <Text>Delapan sensor air, sinyal &amp;</Text>{" "}
              <span className="public-accent">
                <Text>meter energi aerator.</Text>
              </span>
            </h2>
          </div>

          <div className="public-card-grid-3">
            {TELEMETRY_LIST.map((parameter) => {
              const Icon = parameter.icon;
              return (
                <article className="public-card" key={parameter.name}>
                  <span className="public-card-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>
                    <Text>{parameter.name}</Text>
                  </h3>
                  <p>
                    <Text>{parameter.desc}</Text>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guest Safety */}
      <section id="akses" className="public-section" aria-labelledby="guest-safety-title">
        <div className="public-container">
          <div className="public-section-heading">
            <h2 id="guest-safety-title">
              <Text>Mode tamu dibuat nyaman dan aman</Text>
            </h2>
            <p>
              <Text>Jelajahi struktur platform secara bebas tanpa menyentuh data kolam pengguna asli.</Text>
            </p>
          </div>
          <div className="public-card-grid-3">
            {ACCESS_INFO.map((item) => {
              const Icon = item.icon;
              return (
                <article className="public-card" key={item.title}>
                  <span className="public-card-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>
                    <Text>{item.title}</Text>
                  </h3>
                  <p>
                    <Text>{item.desc}</Text>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Wave CTA */}
      <section className="public-section public-wave-bg" aria-labelledby="guest-cta-title">
        <div className="public-container public-section-heading" style={{ marginBottom: 0 }}>
          <span className="public-eyebrow">
            <CheckCircle2 size={15} aria-hidden="true" />
            <Text>Siap menggunakan data Anda?</Text>
          </span>
          <h2 id="guest-cta-title">
            <Text>Masuk untuk membuka dashboard lengkap</Text>
          </h2>
          <p>
            <Text>
              Akses monitoring kolam aktual, peramalan AI, laporan energi &amp; CO₂e, serta pengaturan threshold sesuai peran akun Anda.
            </Text>
          </p>
          <div className="public-actions" style={{ justifyContent: "center" }}>
            <Link href="/login" className="public-button">
              <Text>Masuk Dashboard</Text>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/panduan" className="public-button public-button-outline">
              <Text>Buka Panduan Kualitas Air</Text>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
