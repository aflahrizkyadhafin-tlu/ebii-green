"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Cpu,
  Database,
  KeyRound,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Waves,
} from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { DEMO_PARAMETERS } from "@/lib/publicContent";

const PIPELINE_NODES = [
  { step: "01", icon: Waves, tone: "cyan", title: "Sensor air", subtitle: "Membaca kondisi kolam" },
  { step: "02", icon: Radio, tone: "blue", title: "IoT Logger", subtitle: "Mengirim telemetri" },
  { step: "03", icon: Database, tone: "navy", title: "Server & Database", subtitle: "Menyimpan histori" },
  { step: "04", icon: Cpu, tone: "blue", title: "Rules & AI", subtitle: "Mengolah informasi" },
  { step: "05", icon: Smartphone, tone: "teal", title: "Dashboard & WhatsApp", subtitle: "Mendukung tindakan" },
] as const;

const SYSTEM_LAYERS = [
  {
    step: "01",
    icon: Waves,
    tone: "cyan",
    title: "Sensor air",
    summary: "Membaca kondisi kolam",
    description:
      "Probe terendam membaca parameter dasar pH, suhu, amonia, nitrit, dan nitrat. DO, salinitas, dan meter energi kincir ditambahkan sesuai instrumen yang terpasang.",
    bullets: [
      "5 parameter dasar",
      "DO, salinitas & energi sesuai instrumen",
      "Sikat sensor otomatis menjaga probe tetap bersih",
    ],
  },
  {
    step: "02",
    icon: Radio,
    tone: "blue",
    title: "IoT Logger",
    summary: "Mengirim telemetri",
    description:
      "Logger/gateway mengemas pembacaan dan mengirimkannya setiap 30 detik melalui MQTT over WSS atau HTTPS, lengkap dengan kekuatan sinyal (RSSI).",
    bullets: [
      "Interval kirim tiap 30 detik",
      "Dukungan MQTT over WSS & HTTPS terverifikasi",
      "Menyimpan buffer lokal saat koneksi terputus",
    ],
  },
  {
    step: "03",
    icon: Database,
    tone: "navy",
    title: "Server & Database",
    summary: "Menyimpan histori",
    description:
      "Data diterima, diverifikasi, dan disimpan dengan timestamp pengukuran asli. Payload ganda dari buffer dideduplikasi agar grafik tetap akurat.",
    bullets: [
      "Validasi autentikasi per perangkat terdaftar",
      "Deduplikasi payload otomatis anti-ganda",
      "Timestamp pengukuran asli tersimpan rapi",
    ],
  },
  {
    step: "04",
    icon: Cpu,
    tone: "blue",
    title: "Rules & AI",
    summary: "Mengolah informasi",
    description:
      "Threshold per kolam menentukan status. Tiga ruang analisis menghasilkan rekomendasi, prediksi kondisi saat ini, dan peramalan tren.",
    bullets: [
      "Evaluasi threshold per kolam secara langsung",
      "Pemisahan rekomendasi aturan & prediksi AI",
      "Validasi peramalan memakai metrik MAE kronologis",
    ],
  },
  {
    step: "05",
    icon: Smartphone,
    tone: "teal",
    title: "Dashboard & WhatsApp",
    summary: "Mendukung tindakan",
    description:
      "Dashboard web responsif dan Simple View untuk petambak, ditambah peringatan WhatsApp otomatis serta ringkasan operasional.",
    bullets: [
      "Dashboard detail & Simple View untuk ponsel",
      "Notifikasi peringatan WhatsApp sesuai threshold",
      "Ekspor laporan resmi CSV, Excel, dan PDF",
    ],
  },
] as const;

const SERVER_CARDS = [
  {
    icon: Database,
    tone: "blue",
    featured: false,
    title: "Penyimpanan histori",
    description: "Setiap pembacaan disimpan dengan timestamp pengukuran asli untuk grafik dan laporan.",
  },
  {
    icon: RefreshCw,
    tone: "teal",
    featured: true,
    title: "Deduplikasi & buffer",
    description: "Data dari buffer offline dikirim ulang; payload ganda dibuang otomatis.",
  },
  {
    icon: Cpu,
    tone: "navy",
    featured: false,
    title: "Rules & AI Analytics",
    description: "Threshold per kolam menentukan status; tiga ruang analisis mengolah informasi.",
  },
] as const;

const POND_COMPONENTS = [
  {
    id: 1,
    num: "1",
    category: "PENGUKURAN",
    tag: "Pengukuran",
    title: "Probe kualitas air",
    description:
      "Probe terendam membaca parameter suhu, pH, amonia, nitrit, nitrat, serta DO dan salinitas sesuai instrumen kolam.",
    x: "33.5%",
    y: "65%",
  },
  {
    id: 2,
    num: "2",
    category: "PERAWATAN",
    tag: "Perawatan",
    title: "Sikat sensor otomatis",
    description:
      "Sikat mekanis membersihkan permukaan sensor secara berkala dengan kontrol interval pengaman.",
    x: "45.5%",
    y: "79%",
  },
  {
    id: 3,
    num: "3",
    category: "KONEKTIVITAS",
    tag: "Konektivitas",
    title: "IoT Logger IP66",
    description:
      "Gateway tahan cuaca yang mengirim telemetri tiap 30 detik dan menyimpan buffer saat offline.",
    x: "10%",
    y: "26%",
  },
  {
    id: 4,
    num: "4",
    category: "ENERGI",
    tag: "Energi",
    title: "Panel meter energi",
    description:
      "Membaca tegangan, arus, daya aktif, faktor daya, frekuensi, dan kWh kumulatif pada sirkuit aerator kolam.",
    x: "80.5%",
    y: "28%",
  },
  {
    id: 5,
    num: "5",
    category: "AERASI",
    tag: "Aerasi",
    title: "Kincir (paddlewheel)",
    description:
      "Aerator permukaan kolam yang kebutuhan dayanya dipantau untuk menjaga DO sekaligus efisiensi energi.",
    x: "66.5%",
    y: "53%",
  },
] as const;

const TELEMETRY_ROWS = [
  { label: "Interval kirim", value: "Setiap 30 detik" },
  { label: "Protokol", value: "MQTT over WSS, atau HTTPS terverifikasi" },
  { label: "Keamanan", value: "Autentikasi perangkat & transport terenkripsi" },
  { label: "Saat offline", value: "Data disimpan di buffer lalu dikirim ulang" },
  { label: "Duplikasi", value: "Payload ganda dideduplikasi otomatis" },
  { label: "Kalibrasi", value: "Skala & offset tersimpan dengan timestamp" },
  { label: "Data hilang", value: "Ditandai tidak tersedia, tidak diisi nol" },
  { label: "Dashboard", value: "Pembaruan MQTT WSS atau polling HTTPS 30 detik" },
] as const;

const paramVal = (id: string, fallback: number) => DEMO_PARAMETERS.find((item) => item.id === id)?.value ?? fallback;
const SAMPLE_PAYLOAD = `{
  "device": "LOGGER-DEMO-01",
  "ts": "2026-01-15T14:00:00+07:00",
  "water": {
    "ph": ${paramVal("ph", 7.4)}, "temp_c": ${paramVal("temp", 28.5)},
    "nh3_mgl": ${paramVal("ammonia", 0.002)}, "no2_mgl": ${paramVal("nitrite", 0.01)},
    "no3_mgl": ${paramVal("nitrate", 15)},
    "do_mgl": ${paramVal("do", 6.2)}, "salinity_ppt": ${paramVal("salinity", 0.5)}
  },
  "rssi_dbm": ${paramVal("signal", -65)},
  "meter": { "v": 221.3, "a": 3.58, "w": 745,
             "pf": 0.94, "hz": 50.0, "kwh": 1286.4 }
}`;

export default function TeknologiPage() {
  const { t } = usePreferences();
  const [activeLayerStep, setActiveLayerStep] = useState<string>("01");
  const [activeComponentId, setActiveComponentId] = useState<number>(3);

  const activeLayer = SYSTEM_LAYERS.find((layer) => layer.step === activeLayerStep) ?? SYSTEM_LAYERS[0];
  const activeComponent = POND_COMPONENTS.find((comp) => comp.id === activeComponentId) ?? POND_COMPONENTS[2];
  const ActiveLayerIcon = activeLayer.icon;

  return (
    <PublicShell>
      {/* 1. Hero Card + 5-Node Pipeline Bar */}
      <section className="public-about-hero-band" aria-labelledby="tech-title">
        <div className="public-container">
          <div className="public-about-hero-card">
            <div className="public-about-hero-head">
              <nav className="public-about-breadcrumb" aria-label={t("Jejak halaman")}>
                <Link href="/">
                  <Text>Beranda</Text>
                </Link>
                <span aria-hidden="true">›</span>
                <strong>
                  <Text>Teknologi</Text>
                </strong>
              </nav>

              <span className="public-eyebrow">
                <Cpu size={14} aria-hidden="true" />
                <Text>Arsitektur EBII</Text>
              </span>

              <h1 id="tech-title" className="public-about-title">
                <Text>Dari probe ke laporan,</Text>{" "}
                <span className="public-accent">
                  <Text>setiap lapisan transparan.</Text>
                </span>
              </h1>

              <p className="public-about-lead">
                <Text>
                  Sensor, IoT Logger, server, analitik, dan kanal notifikasi bekerja berlapis. Setiap angka bisa ditelusuri ke sumbernya.
                </Text>
              </p>
            </div>

            <div className="public-about-wave-stage public-tech-wave-stage">
              <svg className="public-about-wave-svg" viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0,36 C280,-8 920,-8 1200,36 L1200,220 L0,220 Z" className="about-wave-1" />
                <path d="M0,62 C320,16 880,16 1200,62 L1200,220 L0,220 Z" className="about-wave-2" />
                <path d="M0,92 C350,42 850,42 1200,92 L1200,220 L0,220 Z" className="about-wave-3" />
              </svg>

              <div className="public-tech-pipeline-bar" role="list" aria-label={t("Lapisan sistem")}>
                {PIPELINE_NODES.map((node, idx) => {
                  const Icon = node.icon;
                  return (
                    <div className="public-tech-pipeline-item" key={node.step} role="listitem">
                      <span className="public-accordion-icon" data-tone={node.tone} aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <span>
                        <Text>{node.title}</Text>
                      </span>
                      {idx < PIPELINE_NODES.length - 1 && (
                        <span className="public-tech-pipeline-link" aria-hidden="true" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Lapisan Sistem — Interactive 5-Layer Explorer */}
      <section className="public-section public-about-who-band" aria-labelledby="layers-title">
        <div className="public-container">
          <div className="public-tech-layer-grid">
            <div className="public-tech-layer-left">
              <span className="public-eyebrow">
                <Cpu size={14} aria-hidden="true" />
                <Text>Lapisan sistem</Text>
              </span>
              <h2 id="layers-title">
                <Text>Lima lapisan, satu arah data.</Text>
              </h2>
              <p className="public-tech-layer-sub">
                <Text>Pilih lapisan untuk melihat perannya.</Text>
              </p>

              <article className="public-tech-layer-detail" aria-live="polite">
                <div className="public-tech-layer-detail-head">
                  <span className="public-accordion-icon" data-tone={activeLayer.tone} aria-hidden="true">
                    <ActiveLayerIcon size={20} />
                  </span>
                  <div>
                    <span className="public-tech-layer-kicker">
                      <Text>LAPISAN</Text> {activeLayer.step}
                    </span>
                    <h3>
                      <Text>{activeLayer.title}</Text>
                    </h3>
                  </div>
                </div>
                <p>
                  <Text>{activeLayer.description}</Text>
                </p>
                <ul className="public-tech-layer-checks">
                  {activeLayer.bullets.map((bullet) => (
                    <li key={bullet}>
                      <Check size={15} aria-hidden="true" />
                      <span>
                        <Text>{bullet}</Text>
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            </div>

            <div className="public-tech-layer-steps" role="group" aria-label={t("Lapisan sistem")}>
              {SYSTEM_LAYERS.map((layer, idx) => {
                const Icon = layer.icon;
                const active = layer.step === activeLayer.step;
                return (
                  <button
                    key={layer.step}
                    type="button"
                    className="public-tech-step-btn"
                    aria-pressed={active}
                    style={{ "--step-index": idx } as React.CSSProperties}
                    onClick={() => setActiveLayerStep(layer.step)}
                  >
                    <span className="public-accordion-icon" data-tone={layer.tone} aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span>
                      <small>{layer.step}</small>
                      <strong>
                        <Text>{layer.title}</Text>
                      </strong>
                      <span>
                        <Text>{layer.summary}</Text>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Server, Database & Analitik */}
      <section id="ai" className="public-section public-section-tinted" aria-labelledby="server-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Database size={14} aria-hidden="true" />
              <Text>Server, database &amp; analitik</Text>
            </span>
            <h2 id="server-title">
              <Text>Data yang rapi</Text>{" "}
              <span className="public-accent">
                <Text>sebelum dianalisis.</Text>
              </span>
            </h2>
          </div>

          <div className="public-tech-server-grid">
            {SERVER_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className={card.featured ? "public-tech-server-card is-featured" : "public-tech-server-card"}
                >
                  <span className="public-accordion-icon" data-tone={card.tone} aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>
                    <Text>{card.title}</Text>
                  </h3>
                  <p>
                    <Text>{card.description}</Text>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Perangkat di Kolam — Interactive Hardware Schematic */}
      <section id="energi" className="public-section" aria-labelledby="schematic-title">
        <div className="public-container">
          <div className="public-workflow-blue public-tech-schematic-blue">
            <div className="public-workflow-heading">
              <span className="public-hero-eyebrow-dark">
                <Sparkles size={14} aria-hidden="true" />
                <Text>Perangkat di kolam</Text>
              </span>
              <h2 id="schematic-title">
                <Text>Kenali setiap</Text>{" "}
                <span className="public-cyan-accent">
                  <Text>komponen.</Text>
                </span>
              </h2>
              <p>
                <Text>Klik titik bernomor pada skema atau pilih dari daftar.</Text>
              </p>
            </div>

            <div className="public-tech-schematic-grid">
              <div className="public-tech-schematic-stage">
                <span className="public-tech-schematic-badge">
                  <Text>Skema ilustratif</Text>
                </span>

                <svg viewBox="0 0 640 430" className="public-tech-schematic-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="pond-water-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0956b3" />
                      <stop offset="100%" stopColor="#042962" />
                    </linearGradient>
                  </defs>
                  <path d="M0,188 Q160,174 320,188 T640,188 L640,430 L0,430 Z" fill="url(#pond-water-grad)" />
                  <path d="M0,188 Q160,174 320,188 T640,188" fill="none" stroke="#3da0ff" strokeWidth="3" strokeOpacity="0.55" />
                  <polygon points="0,164 56,164 76,430 0,430" fill="#032659" />
                  <rect x="64" y="138" width="12" height="250" rx="5" fill="#7aa6db" opacity="0.65" />
                  <line x1="88" y1="74" x2="88" y2="48" stroke="#bae6fd" strokeWidth="3" strokeLinecap="round" />
                  <path d="M98,64 Q108,58 106,46" fill="none" stroke="#bae6fd" strokeWidth="2.5" strokeLinecap="round" />
                  <path d="M106,68 Q120,60 118,40" fill="none" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
                  <rect x="34" y="72" width="70" height="66" rx="14" fill="#ffffff" />
                  <circle cx="54" cy="96" r="5" fill="#22c55e" />
                  <circle cx="68" cy="96" r="5" fill="#0ea5e9" />
                  <path d="M74,138 L210,280" fill="none" stroke="#22c55e" strokeWidth="3" strokeDasharray="7 6" />
                  <rect x="206" y="252" width="16" height="90" rx="8" fill="#cbd5e1" />
                  <circle cx="214" cy="316" r="4" fill="#0ea5e9" />
                  <circle cx="214" cy="330" r="4" fill="#0ea5e9" />
                  <rect x="234" y="330" width="84" height="10" rx="5" fill="#facc15" />

                  <rect x="528" y="64" width="66" height="86" rx="14" fill="#ffffff" />
                  <rect x="541" y="78" width="40" height="22" rx="5" fill="#0f172a" />
                  <text x="561" y="93" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontFamily="monospace">kWh</text>
                  <circle cx="548" cy="118" r="4" fill="#ef4444" />
                  <circle cx="574" cy="118" r="4" fill="#22c55e" />
                  <path d="M562,150 L562,196 L484,196" fill="none" stroke="#facc15" strokeWidth="4" strokeLinejoin="round" />

                  <rect x="358" y="206" width="134" height="22" rx="10" fill="#ffffff" />
                  <rect x="380" y="182" width="90" height="26" rx="10" fill="#e2e8f0" />
                  <ellipse cx="372" cy="222" rx="22" ry="9" fill="#94a3b8" />
                  <ellipse cx="478" cy="222" rx="22" ry="9" fill="#94a3b8" />
                </svg>

                {POND_COMPONENTS.map((comp) => (
                  <button
                    key={comp.id}
                    type="button"
                    className="public-tech-hotspot"
                    aria-pressed={activeComponent.id === comp.id}
                    aria-label={`${comp.num}. ${t(comp.title)}`}
                    style={{ left: comp.x, top: comp.y }}
                    onClick={() => setActiveComponentId(comp.id)}
                  >
                    {comp.num}
                  </button>
                ))}
              </div>

              <div className="public-tech-component-panel">
                <div className="public-tech-component-list" role="group" aria-label={t("Perangkat di kolam")}>
                  {POND_COMPONENTS.map((comp) => (
                    <button
                      key={comp.id}
                      type="button"
                      className="public-tech-component-btn"
                      aria-pressed={activeComponent.id === comp.id}
                      onClick={() => setActiveComponentId(comp.id)}
                    >
                      <span className="public-tech-comp-num">{comp.num}</span>
                      <strong>
                        <Text>{comp.title}</Text>
                      </strong>
                      <small>
                        <Text>{comp.tag}</Text>
                      </small>
                    </button>
                  ))}
                </div>

                <article className="public-tech-component-detail" aria-live="polite">
                  <span className="public-tech-comp-kicker">
                    <Text>{activeComponent.category}</Text>
                  </span>
                  <h3>
                    <Text>{activeComponent.title}</Text>
                  </h3>
                  <p>
                    <Text>{activeComponent.description}</Text>
                  </p>
                </article>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Telemetri & Keamanan + Sample JSON Terminal */}
      <section className="public-section public-section-tinted" aria-labelledby="telemetry-title">
        <div className="public-container">
          <div className="public-tech-telemetry-grid">
            <div className="public-tech-telemetry-left">
              <span className="public-eyebrow">
                <ShieldCheck size={14} aria-hidden="true" />
                <Text>Telemetri &amp; keamanan</Text>
              </span>
              <h2 id="telemetry-title">
                <Text>Andal saat sinyal tambak tidak selalu stabil.</Text>
              </h2>

              <div className="public-tech-spec-table">
                {TELEMETRY_ROWS.map((row) => (
                  <div className="public-tech-spec-row" key={row.label}>
                    <span>
                      <Text>{row.label}</Text>
                    </span>
                    <strong>
                      <Text>{row.value}</Text>
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="public-tech-telemetry-right">
              <div className="public-tech-terminal">
                <div className="public-tech-terminal-head">
                  <div className="public-window-dots" aria-hidden="true">
                    <span className="dot-coral" />
                    <span className="dot-amber" />
                    <span className="dot-teal" />
                  </div>
                  <span className="public-tech-terminal-label">
                    <Lock size={12} aria-hidden="true" />
                    <Text>ilustrasi payload · demo</Text>
                  </span>
                </div>
                <pre>{SAMPLE_PAYLOAD}</pre>
              </div>

              <p className="public-tech-terminal-caption">
                <Text>
                  Struktur ilustratif — bukan skema resmi API EBII. Nilai berasal dari dataset simulasi Kolam Demo A.
                </Text>
              </p>

              <div className="public-tech-security-row">
                <div className="public-tech-security-card">
                  <KeyRound size={16} aria-hidden="true" />
                  <strong>
                    <Text>Perangkat terautentikasi</Text>
                  </strong>
                </div>
                <div className="public-tech-security-card">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <strong>
                    <Text>Guest terisolasi dari data mitra</Text>
                  </strong>
                </div>
              </div>

              <div className="public-tech-telemetry-actions">
                <Link href="/guest" className="public-button">
                  <Text>Lihat hasilnya di monitoring</Text>
                  <span className="public-pill-icon" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </Link>
                <Link href="/faq" className="public-inline-link">
                  <Text>FAQ teknologi</Text>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
