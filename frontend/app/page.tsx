"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Droplets,
  Fish,
  Gauge,
  MessageCircle,
  Radio,
  ShieldCheck,
  Smartphone,
  Thermometer,
  Waves,
  Wifi,
  Zap,
} from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import {
  APP_SHOWCASE_FEATURES,
  DEMO_PARAMETERS,
  ECOSYSTEM_PILLARS,
  FAQ_ITEMS,
  GUIDE_INSIGHTS,
  MONITORING_STAGES,
  PARAMETER_FILTERS,
  TIMELINE_STEPS,
} from "@/lib/publicContent";
import { SITE_CONFIG } from "@/lib/siteConfig";

const TIMELINE_ICONS = [Radio, Wifi, Brain, MessageCircle];
const STAGE_ICONS = [Activity, BarChart3, Brain, Zap, ClipboardList, MessageCircle];
const PARAMETER_ICONS = {
  temp: Thermometer,
  ph: Gauge,
  do: Waves,
  salinity: Droplets,
  ammonia: Droplets,
  nitrate: Activity,
  nitrite: Activity,
  signal: Wifi,
} as const;

const SPECIES_PILLS = [
  { href: "/panduan#nila-tawar", label: "Nila Tawar" },
  { href: "/panduan#nila-salin", label: "Nila Salin" },
  { href: "/panduan#lele", label: "Lele" },
  { href: "/panduan#vaname-payau", label: "Vaname Payau" },
];

const SHOWCASE_CHARTS: Record<string, { label: string; points: string; yTop: number; yMid: number; yLow: number }> = {
  monitoring: { label: "Contoh tren pH", points: "40,106 104,84 168,96 232,74 296,80 360,64 424,82", yTop: 8, yMid: 7.5, yLow: 7 },
  charts: { label: "Contoh tren oksigen terlarut (DO)", points: "40,94 104,76 168,68 232,82 296,60 360,54 424,66", yTop: 8, yMid: 6.5, yLow: 5 },
  ai: { label: "Contoh proyeksi tren AI", points: "40,104 104,90 168,86 232,70 296,64 360,56 424,52", yTop: 8, yMid: 6.5, yLow: 5 },
  energy: { label: "Contoh beban daya aerator (W)", points: "40,86 104,78 168,76 232,82 296,74 360,72 424,74", yTop: 1500, yMid: 1000, yLow: 500 },
  farmer: { label: "Contoh stabilitas suhu kolam (°C)", points: "40,90 104,84 168,78 232,74 296,76 360,80 424,84", yTop: 32, yMid: 29, yLow: 26 },
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_CONFIG.name,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: SITE_CONFIG.description,
  url: SITE_CONFIG.url,
  publisher: {
    "@type": "Organization",
    name: SITE_CONFIG.company,
  },
  provider: {
    "@type": "Organization",
    name: SITE_CONFIG.company,
  },
  inLanguage: ["en", "id-ID"],
  featureList: [
    "IoT sensor-based water quality monitoring",
    "AI recommendations, snapshot prediction, and forecasting",
    "Aerator energy and carbon footprint analysis",
    "WhatsApp operational alerts",
    "Per-pond threshold management",
  ],
};

export default function LandingPage() {
  const { t, language } = usePreferences();
  const [filter, setFilter] = useState("all");
  const [activeAppId, setActiveAppId] = useState(APP_SHOWCASE_FEATURES[0].id);

  const number = (value: number) =>
    new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: value < 0 || Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 3,
    }).format(value);

  const parameters = DEMO_PARAMETERS.filter((parameter) => filter === "all" || parameter.group === filter);
  const activeFeature = APP_SHOWCASE_FEATURES.find((item) => item.id === activeAppId) ?? APP_SHOWCASE_FEATURES[0];
  const activeChart = SHOWCASE_CHARTS[activeFeature.id] ?? SHOWCASE_CHARTS.monitoring;

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }}
      />

      {/* 1. Dark Atmospheric Hero */}
      <section className="public-hero-dark" aria-labelledby="hero-title">
        <div className="public-hero-backdrop" aria-hidden="true">
          <Image
            src="/images/hero-aquaculture-dark.webp"
            alt=""
            width={1600}
            height={900}
            unoptimized
            loading="eager"
            fetchPriority="high"
          />
          <div className="public-hero-scrim" />
        </div>

        <div className="public-container public-hero-dark-inner">
          <div className="public-hero-copy public-hero-dark-copy">
            <div className="public-hero-eyebrow-dark">
              <Fish size={17} aria-hidden="true" />
              <Text>Pemantauan budidaya</Text>
            </div>
            <h1 id="hero-title">
              <Text>Kondisi kolam,</Text>
              <span>
                <Text>lebih mudah dipantau.</Text>
              </span>
            </h1>
            <p>
              <Text>
                Pantau kualitas air, konsumsi energi aerator, dan sinyal perangkat dari satu ekosistem digital agar keputusan di kolam lebih cepat dan terukur.
              </Text>
            </p>
            <div className="public-actions">
              <Link href="/login" className="public-button">
                <Text>Masuk Dashboard</Text>
                <span className="public-pill-icon" aria-hidden="true">
                  <ArrowRight size={15} />
                </span>
              </Link>
              <Link href="/guest" className="public-button public-button-ghost-light">
                <Text>Lihat Demo Tamu</Text>
              </Link>
            </div>
            <dl className="public-hero-facts">
              <div>
                <dt>8</dt>
                <dd>
                  <Text>Parameter air &amp; konektivitas</Text>
                </dd>
              </div>
              <div>
                <dt>6</dt>
                <dd>
                  <Text>Pembacaan meter listrik</Text>
                </dd>
              </div>
              <div>
                <dt>3</dt>
                <dd>
                  <Text>Ruang analisis AI</Text>
                </dd>
              </div>
            </dl>
            <a href="#alur-kerja" className="public-hero-scroll-cue">
              <ChevronDown size={16} aria-hidden="true" />
              <Text>Jelajahi alur kerja ekosistem EBII</Text>
            </a>
          </div>
          <div aria-hidden="true" />
        </div>
      </section>

      {/* 2. 4-Step Connected Flow Timeline */}
      <section id="alur-kerja" className="public-section public-wave-bg" aria-labelledby="timeline-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Text>Alur Terhubung</Text>
            </span>
            <h2 id="timeline-title">
              <Text>Dari pembacaan air hingga</Text>{" "}
              <span className="public-accent">
                <Text>tindakan lapangan.</Text>
              </span>
            </h2>
            <p>
              <Text>
                Setiap data sensor dan kincir listrik melewati alur perekaman, verifikasi, analisis AI, hingga notifikasi operator.
              </Text>
            </p>
          </div>

          <div className="public-timeline-grid">
            {TIMELINE_STEPS.map((item, idx) => {
              const Icon = TIMELINE_ICONS[idx % TIMELINE_ICONS.length];
              return (
                <article className="public-timeline-card" key={item.step}>
                  <div className="public-timeline-head">
                    <span className="public-timeline-icon" aria-hidden="true">
                      <Icon size={24} />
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
        </div>
      </section>

      {/* 3. Ecosystem Split & Aquaculture Collage */}
      <section className="public-section public-radial-glow public-net-pattern" aria-labelledby="ecosystem-title">
        <div className="public-container public-split-grid">
          <div className="public-split-copy">
            <span className="public-eyebrow">
              <Text>Ekosistem EBII</Text>
            </span>
            <h2 id="ecosystem-title">
              <Text>Satu platform untuk</Text>{" "}
              <span className="public-accent">
                <Text>budidaya lebih terukur.</Text>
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
                  <span className="public-amber-dot" aria-hidden="true" />
                  <span>
                    <Text>{point}</Text>
                  </span>
                </li>
              ))}
            </ul>
            <div className="public-species-strip" aria-label={t("Profil komoditas pada panduan air")}>
              {SPECIES_PILLS.map((species) => (
                <Link key={species.href} href={species.href} className="public-species-pill">
                  <Fish size={15} aria-hidden="true" />
                  <Text>{species.label}</Text>
                </Link>
              ))}
            </div>
            <div className="public-actions">
              <Link href="/solusi" className="public-button">
                <Text>Pelajari solusi peran</Text>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="public-collage">
            <figure className="public-collage-main">
              <Image
                src="/images/aquaculture-hero.webp"
                alt={t("Ilustrasi kolam budidaya dengan aerator dan lingkungan tropis")}
                width={1280}
                height={960}
                unoptimized
                loading="eager"
              />
            </figure>
            <figure className="public-collage-tile">
              <Image
                src="/images/farmer-pond-monitoring.webp"
                alt={t("Ilustrasi operator tambak memeriksa data pemantauan air menggunakan ponsel")}
                width={1280}
                height={960}
                unoptimized
                loading="eager"
              />
            </figure>
            <div className="public-collage-stat">
              <span>
                <Text>Interval Telemetri</Text>
              </span>
              <strong>
                <Text>30 detik</Text>
              </strong>
              <p>
                <Text>Dukungan MQTT over WSS real-time maupun HTTPS terverifikasi dengan proteksi duplikasi.</Text>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 6 Monitoring Stages (#fitur) */}
      <section id="fitur" className="public-section public-section-tinted" aria-labelledby="features-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Text>Fitur</Text>
            </span>
            <h2 id="features-title">
              <Text>Satu tempat untuk</Text>{" "}
              <span className="public-accent">
                <Text>merawat budidaya.</Text>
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
              return (
                <article className="public-stage-card" key={stage.step}>
                  <div className="public-stage-top">
                    <span className="public-stage-icon" aria-hidden="true">
                      <Icon size={22} />
                    </span>
                    <span className="public-stage-badge">
                      <Text>{stage.tag}</Text>
                    </span>
                  </div>
                  <h3>
                    <Text>{stage.title}</Text>
                  </h3>
                  <p>
                    <Text>{stage.description}</Text>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Interactive Filterable Parameters (#parameter) */}
      <section id="parameter" className="public-section" aria-labelledby="parameters-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Text>Parameter</Text>
            </span>
            <h2 id="parameters-title">
              <Text>Kenali perubahan</Text>{" "}
              <span className="public-accent">
                <Text>di setiap pengukuran.</Text>
              </span>
            </h2>
            <p>
              <Text>Kondisi air, senyawa nitrogen, dan konektivitas perangkat membantu Anda membaca keadaan kolam.</Text>
            </p>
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
            {parameters.map((parameter) => {
              const Icon = PARAMETER_ICONS[parameter.id as keyof typeof PARAMETER_ICONS] ?? Activity;
              return (
                <article className="public-parameter" key={parameter.id}>
                  <div className="public-parameter-head">
                    <Icon size={22} aria-hidden="true" />
                    <span>
                      <Text>Data Demo</Text>
                    </span>
                  </div>
                  <div className="public-parameter-body">
                    <h3>
                      <Text>{parameter.label}</Text>
                    </h3>
                    <div className="public-parameter-value">
                      {number(parameter.value)}
                      {parameter.unit && <span>{parameter.unit}</span>}
                    </div>
                    <p>
                      <Text>{parameter.description}</Text>
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="public-disclaimer">
            <Text>Nilai di atas adalah contoh tampilan, bukan data kolam atau batas kualitas air. Data aktual tersedia setelah masuk.</Text>
          </p>

          <div className="public-actions" style={{ justifyContent: "center" }}>
            <a href="#pemantauan" className="public-button public-button-outline" data-testid="landing-scroll-cue">
              <Text>Lihat aplikasi &amp; solusi</Text>
              <ArrowDown size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* 6. Dual Role Solutions & Interactive App Showcase (#pemantauan) */}
      <section id="pemantauan" className="public-section public-section-tinted" aria-labelledby="tracking-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Text>Pemantauan &amp; Solusi</Text>
            </span>
            <h2 id="tracking-title">
              <Text>Lihat kondisinya.</Text>{" "}
              <span className="public-accent">
                <Text>Pahami perubahannya.</Text>
              </span>
            </h2>
            <p>
              <Text>
                Antarmuka dirancang terpisah sesuai kebutuhan operator kolam di tepi tambak maupun admin mitra pengelola multi-lokasi.
              </Text>
            </p>
          </div>

          <div className="public-dual-cards">
            <article className="public-solution-card">
              <div className="public-solution-media">
                <Image
                  src="/images/farmer-pond-monitoring.webp"
                  alt={t("Petambak memeriksa kondisi tambak lewat aplikasi EBII")}
                  width={1280}
                  height={960}
                  unoptimized
                  loading="eager"
                />
              </div>
              <div className="public-solution-body">
                <h3>
                  <Text>Untuk Petambak &amp; Operator Kolam</Text>
                </h3>
                <p>
                  <Text>
                    Baca status kolam secara instan di browser ponsel melalui Tampilan Sederhana, catat logbook panen, dan terima notifikasi WhatsApp otomatis.
                  </Text>
                </p>
                <Link href="/solusi#petambak" className="public-button public-button-outline">
                  <Text>Solusi Petambak</Text>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </article>

            <article className="public-solution-card">
              <div className="public-solution-media">
                <Image
                  src="/images/aquaculture-hero.webp"
                  alt={t("Kolam budidaya dengan aerator yang dipantau terpusat")}
                  width={1280}
                  height={960}
                  unoptimized
                  loading="eager"
                />
              </div>
              <div className="public-solution-body">
                <h3>
                  <Text>Untuk Admin Mitra &amp; Koordinator Teknis</Text>
                </h3>
                <p>
                  <Text>
                    Kelola banyak mitra, tambak, dan logger IoT, atur threshold per kolam, tinjau evaluasi model AI, serta ekspor laporan lengkap CSV, Excel, dan PDF.
                  </Text>
                </p>
                <Link href="/solusi#admin" className="public-button public-button-outline">
                  <Text>Solusi Admin Mitra</Text>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </article>
          </div>

          <div className="public-app-showcase">
            <div className="public-accordion-list" role="region" aria-label={t("Pratinjau kemampuan aplikasi")}>
              {APP_SHOWCASE_FEATURES.map((feature) => {
                const isSelected = activeFeature.id === feature.id;
                return (
                  <button
                    key={feature.id}
                    type="button"
                    className="public-accordion-btn"
                    aria-expanded={isSelected}
                    onClick={() => setActiveAppId(feature.id)}
                  >
                    <div className="public-accordion-row">
                      <span className="public-accordion-title">
                        <Smartphone size={18} aria-hidden="true" />
                        <Text>{feature.title}</Text>
                      </span>
                      <span className="public-accordion-badge">
                        <Text>{feature.badge}</Text>
                      </span>
                    </div>
                    {isSelected && (
                      <p className="public-accordion-desc">
                        <Text>{feature.description}</Text>
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="public-device-frame" aria-live="polite">
              <div className="public-preview-head">
                <strong>
                  <Text>{activeFeature.title}</Text>
                </strong>
                <span>
                  <Text>Data Demo</Text>
                </span>
              </div>
              <dl className="public-preview-metrics">
                {DEMO_PARAMETERS.slice(0, 4).map((parameter) => (
                  <div key={parameter.id}>
                    <dt>
                      <Text>{parameter.label}</Text>
                    </dt>
                    <dd>
                      {number(parameter.value)} <small>{parameter.unit}</small>
                    </dd>
                  </div>
                ))}
              </dl>
              <figure className="public-preview-chart">
                <p>
                  <Text>{activeChart.label}</Text>
                </p>
                <svg viewBox="0 0 440 170" role="img" aria-label={t("Contoh grafik pemantauan demo, bukan pembacaan aktual")}>
                  <path className="chart-grid" d="M40 20H425M40 75H425M40 130H425" />
                  <text x="0" y="25">
                    {number(activeChart.yTop)}
                  </text>
                  <text x="0" y="80">
                    {number(activeChart.yMid)}
                  </text>
                  <text x="0" y="135">
                    {number(activeChart.yLow)}
                  </text>
                  <polyline className="chart-line" points={activeChart.points} />
                  <text x="40" y="160">
                    06:00
                  </text>
                  <text x="213" y="160">
                    12:00
                  </text>
                  <text x="392" y="160">
                    18:00
                  </text>
                </svg>
              </figure>
              <ul className="public-preview-highlights">
                {activeFeature.highlights.map((highlight) => (
                  <li key={highlight}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>
                      <Text>{highlight}</Text>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="public-actions">
                <Link href="/guest" className="public-button">
                  <Text>Buka demo interaktif lengkap</Text>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. IoT Probe & Meter Technology Showcase */}
      <section className="public-section" aria-labelledby="iot-tech-title">
        <div className="public-container public-split-grid">
          <div className="public-tech-visual">
            <Image
              src="/images/iot-probe-illustration.webp"
              alt={t("Ilustrasi perangkat probe sensor kualitas air dan kotak telemetri IoT EBII")}
              width={1280}
              height={960}
              unoptimized
              loading="eager"
            />
            <div className="public-tech-strip">
              <div>
                <strong>8</strong>
                <span>
                  <Text>Sensor air &amp; sinyal</Text>
                </span>
              </div>
              <div>
                <strong>6</strong>
                <span>
                  <Text>Parameter meter listrik</Text>
                </span>
              </div>
              <div>
                <strong>WSS / HTTPS</strong>
                <span>
                  <Text>Koneksi terenkripsi</Text>
                </span>
              </div>
            </div>
          </div>

          <div className="public-split-copy">
            <span className="public-eyebrow">
              <Text>Perangkat IoT EBII</Text>
            </span>
            <h2 id="iot-tech-title">
              <Text>Sensor cerdas &amp; meter energi dalam</Text>{" "}
              <span className="public-accent">
                <Text>satu perangkat terhubung.</Text>
              </span>
            </h2>
            <p>
              <Text>
                Logger IoT EBII mengirim telemetri kualitas air dan beban listrik kincir secara konsisten setiap 30 detik dengan penyimpanan buffer dan verifikasi identitas perangkat.
              </Text>
            </p>
            <ul className="public-bullet-list">
              {[
                "Kalibrasi skala dan offset sensor tersimpan dengan audit waktu penerapan",
                "Pembacaan kosong tetap tercatat sebagai Belum ada data tanpa angka rekaan",
                "Antrean duplikat payload ditangani otomatis agar grafik riwayat tetap bersih",
                "Kontrol brush pembersih sensor dilengkapi batas pengaman interval operasi",
              ].map((item) => (
                <li key={item}>
                  <CheckCircle2 className="public-check-icon" size={19} aria-hidden="true" />
                  <span>
                    <Text>{item}</Text>
                  </span>
                </li>
              ))}
            </ul>
            <div className="public-actions">
              <Link href="/teknologi" className="public-button">
                <Text>Lihat spesifikasi teknologi</Text>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Full-Bleed System Scope Banner */}
      <section className="public-banner-dark" aria-labelledby="scope-title">
        <Image src="/images/hero-aquaculture-dark.webp" alt="" width={1600} height={900} aria-hidden="true" unoptimized loading="eager" />
        <div className="public-container public-banner-dark-inner">
          <div>
            <h2 id="scope-title">
              <Text>Arsitektur transparan dari kolam hingga laporan mitra</Text>
            </h2>
            <p>
              <Text>
                Seluruh angka metrik operasional berasal langsung dari sensor dan meter terpasang tanpa fabrikasi atau klaim statistik buatan.
              </Text>
            </p>
          </div>
          <div className="public-banner-stats">
            <div className="public-banner-stat">
              <strong>8</strong>
              <span>
                <Text>Parameter kualitas air &amp; RSSI</Text>
              </span>
            </div>
            <div className="public-banner-stat">
              <strong>6</strong>
              <span>
                <Text>Metrik kelistrikan aerator</Text>
              </span>
            </div>
            <div className="public-banner-stat">
              <strong>4</strong>
              <span>
                <Text>Profil rujukan komoditas</Text>
              </span>
            </div>
            <div className="public-banner-stat">
              <strong>2</strong>
              <span>
                <Text>Mode tampilan Petambak</Text>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Knowledge Insights, Compact FAQ & Bottom Wave CTA */}
      <section className="public-section" aria-labelledby="insights-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Text>Wawasan Budidaya</Text>
            </span>
            <h2 id="insights-title">
              <Text>Panduan dan</Text>{" "}
              <span className="public-accent">
                <Text>referensi operasional.</Text>
              </span>
            </h2>
            <p>
              <Text>
                Pelajari rujukan ilmiah kualitas air, dasar perhitungan senyawa nitrogen, serta protokol teknis di balik platform EBII.
              </Text>
            </p>
          </div>

          <div className="public-insight-grid">
            {GUIDE_INSIGHTS.map((card) => (
              <article className="public-insight-card" key={card.title}>
                <span className="public-insight-cat">
                  <Text>{card.category}</Text>
                </span>
                <h3>
                  <Text>{card.title}</Text>
                </h3>
                <p>
                  <Text>{card.summary}</Text>
                </p>
                <Link href={card.href} className="public-button public-button-outline">
                  <Text>Baca selengkapnya</Text>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="public-section public-section-tinted" aria-labelledby="faq-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Text>Pertanyaan Umum</Text>
            </span>
            <h2 id="faq-title">
              <Text>Hal yang sering ditanyakan</Text>
            </h2>
          </div>

          <div className="public-faq-list">
            {FAQ_ITEMS.slice(0, 4).map((item) => (
              <details className="public-faq-item" key={item.id}>
                <summary>
                  <span>
                    <Text>{item.question}</Text>
                  </span>
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <div className="public-faq-answer">
                  <Text>{item.answer}</Text>
                </div>
              </details>
            ))}
          </div>

          <div className="public-actions" style={{ justifyContent: "center" }}>
            <Link href="/faq" className="public-button public-button-outline">
              <Text>Lihat seluruh pertanyaan umum</Text>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="public-section public-wave-bg" aria-labelledby="cta-title">
        <div className="public-container public-cta-box">
          <div className="public-split-copy">
            <span className="public-eyebrow">
              <ShieldCheck size={16} aria-hidden="true" />
              <Text>Mulai Sekarang</Text>
            </span>
            <h2 id="cta-title">
              <Text>Kolam lebih terukur bersama</Text>{" "}
              <span className="public-accent">
                <Text>EBII Green System.</Text>
              </span>
            </h2>
            <p>
              <Text>
                Masuk dengan nomor HP terdaftar untuk mengelola kolam Anda, atau jelajahi Demo Tamu untuk melihat simulasi antarmuka secara langsung.
              </Text>
            </p>
            <div className="public-actions">
              <Link href="/login" className="public-button">
                <Text>Masuk Dashboard</Text>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/guest" className="public-button public-button-outline">
                <Text>Lihat Demo Tamu</Text>
              </Link>
              <Link href="/kontak" className="public-button public-button-outline">
                <Text>Hubungi Tim Mitra</Text>
              </Link>
            </div>
          </div>
          <figure className="public-cta-media">
            <Image
              src="/images/farmer-pond-monitoring.webp"
              alt={t("Petambak menggunakan EBII Green System di area tambak")}
              width={1280}
              height={960}
              unoptimized
              loading="eager"
            />
          </figure>
        </div>
      </section>
    </PublicShell>
  );
}
