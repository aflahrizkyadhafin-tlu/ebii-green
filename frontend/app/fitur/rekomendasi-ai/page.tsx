"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Gauge, Lock, Sparkles, TrendingUp } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";

type PondKey = "a" | "b" | "c";
type SeverityType = "waspada" | "kritis" | "hilang";
type FilterKey = "all" | SeverityType;

interface RecItem {
  id: string;
  severity: SeverityType;
  badge: string;
  param: string;
  title: string;
  reason: string;
  advice: string;
}

interface PondAiData {
  id: PondKey;
  label: string;
  doReading: string;
  ruleResult: string;
  ruleSummary: string;
  recommendations: RecItem[];
}

const AI_POND_DATA: Record<PondKey, PondAiData> = {
  a: {
    id: "a",
    label: "Kolam Demo A",
    doReading: "5,8",
    ruleResult: "Optimal",
    ruleSummary: "Semua pembacaan masih dalam batas contoh — lanjutkan pemantauan rutin.",
    recommendations: [],
  },
  b: {
    id: "b",
    label: "Kolam Demo B",
    doReading: "4,8",
    ruleResult: "Waspada",
    ruleSummary: "Saran: kurangi pakan sementara dan pantau kondisi aerator.",
    recommendations: [
      {
        id: "rec-b-1",
        severity: "waspada",
        badge: "Waspada",
        param: "NH₃",
        title: "Peningkatan Amonia Terpantau",
        reason: "NH₃ 0,034 mg/L pada pH 7,45 dengan tren meningkat sejak 5 jam terakhir.",
        advice: "Pantau amonia setiap 3 jam, kurangi pakan 10–15%, dan pastikan aerator berjalan optimal.",
      },
    ],
  },
  c: {
    id: "c",
    label: "Kolam Demo C",
    doReading: "4,3",
    ruleResult: "Waspada",
    ruleSummary: "Saran: tambah durasi aerasi dan periksa kinerja kincir.",
    recommendations: [
      {
        id: "rec-c-1",
        severity: "waspada",
        badge: "Waspada",
        param: "DO",
        title: "Oksigen terlarut mendekati batas bawah",
        reason: "DO 4,3 mg/L dengan tren 24 jam menurun.",
        advice: "Pertimbangkan menambah durasi aerasi dan periksa kinerja kincir.",
      },
      {
        id: "rec-c-2",
        severity: "waspada",
        badge: "Waspada",
        param: "NH₃",
        title: "Amonia bebas meningkat",
        reason: "NH₃ 0,064 mg/L pada pH 8,31 dan suhu 31,2 °C.",
        advice: "Evaluasi jumlah pakan dan jadwalkan pengecekan kualitas air lanjutan.",
      },
      {
        id: "rec-c-3",
        severity: "hilang",
        badge: "Tidak tersedia",
        param: "NO₃",
        title: "Sensor nitrat tidak melaporkan data",
        reason: "Tidak ada pembacaan nitrat pada periode ini.",
        advice: "Periksa koneksi dan kebersihan probe. Nilai tidak diisi otomatis.",
      },
      {
        id: "rec-c-4",
        severity: "kritis",
        badge: "Kritis",
        param: "RSSI",
        title: "Sinyal IoT Logger lemah",
        reason: "RSSI -88 dBm.",
        advice: "Periksa posisi antena atau penghalang di sekitar logger.",
      },
    ],
  },
};

const FILTER_OPTIONS: readonly { key: FilterKey; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "waspada", label: "Waspada" },
  { key: "kritis", label: "Kritis" },
  { key: "hilang", label: "Data hilang" },
];

export default function RekomendasiAiPage() {
  const { t } = usePreferences();
  const [pondKey, setPondKey] = useState<PondKey>("c");
  const [filter, setFilter] = useState<FilterKey>("all");

  const activePond = AI_POND_DATA[pondKey];

  const visibleRecs = useMemo(() => {
    if (filter === "all") return activePond.recommendations;
    return activePond.recommendations.filter((item) => item.severity === filter);
  }, [activePond.recommendations, filter]);

  return (
    <PublicShell>
      {/* 1. Hero Card + 3 Workspace Cards */}
      <section className="public-about-hero-band" aria-labelledby="ai-title">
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
                  <Text>Rekomendasi &amp; AI</Text>
                </strong>
              </nav>

              <span className="public-eyebrow">
                <Sparkles size={14} aria-hidden="true" />
                <Text>Analitik</Text>
              </span>

              <h1 id="ai-title" className="public-about-title">
                <Text>Dari angka menjadi</Text>{" "}
                <span className="public-accent">
                  <Text>saran yang bisa dijalankan.</Text>
                </span>
              </h1>

              <p className="public-about-lead">
                <Text>
                  EBII memisahkan analisis ke dalam tiga ruang kerja. Halaman ini membahas rekomendasi — saran tindakan dari kondisi kolam dan threshold yang dikonfigurasi.
                </Text>
              </p>
            </div>

            <div className="public-about-wave-stage public-ai-wave-stage">
              <svg className="public-about-wave-svg" viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0,36 C280,-8 920,-8 1200,36 L1200,220 L0,220 Z" className="about-wave-1" />
                <path d="M0,62 C320,16 880,16 1200,62 L1200,220 L0,220 Z" className="about-wave-2" />
                <path d="M0,92 C350,42 850,42 1200,92 L1200,220 L0,220 Z" className="about-wave-3" />
              </svg>

              <div className="public-ai-workspace-grid">
                <div className="public-ai-workspace-card is-current">
                  <span className="public-accordion-icon" data-tone="blue" aria-hidden="true">
                    <Sparkles size={18} />
                  </span>
                  <div className="public-ai-workspace-text">
                    <strong>
                      <Text>Rekomendasi</Text>
                    </strong>
                    <span>
                      <Text>Apa yang sebaiknya dilakukan</Text>
                    </span>
                  </div>
                  <em className="public-ai-here-tag">
                    <Text>di sini</Text>
                  </em>
                </div>

                <Link href="/fitur/prediksi-peramalan" className="public-ai-workspace-card">
                  <span className="public-accordion-icon" data-tone="navy" aria-hidden="true">
                    <Gauge size={18} />
                  </span>
                  <div className="public-ai-workspace-text">
                    <strong>
                      <Text>Prediksi snapshot</Text>
                    </strong>
                    <span>
                      <Text>Bagaimana kondisi saat ini</Text>
                    </span>
                  </div>
                  <ArrowRight size={15} className="public-ai-arrow" aria-hidden="true" />
                </Link>

                <Link href="/fitur/prediksi-peramalan#peramalan" className="public-ai-workspace-card">
                  <span className="public-accordion-icon" data-tone="teal" aria-hidden="true">
                    <TrendingUp size={18} />
                  </span>
                  <div className="public-ai-workspace-text">
                    <strong>
                      <Text>Peramalan</Text>
                    </strong>
                    <span>
                      <Text>Ke mana arah trennya</Text>
                    </span>
                  </div>
                  <ArrowRight size={15} className="public-ai-arrow" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Traceable Rule Explanation */}
      <section className="public-section public-about-who-band" aria-labelledby="ai-trace-title">
        <div className="public-container">
          <div className="public-about-left-heading">
            <span className="public-eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              <Text>Cara rekomendasi dibentuk</Text>
            </span>
            <h2 id="ai-trace-title">
              <Text>Kondisi → aturan →</Text>{" "}
              <span className="public-accent">
                <Text>saran.</Text>
              </span>
            </h2>
            <p>
              <Text>
                Setiap saran bisa ditelusuri ke pembacaan dan batas yang memicunya. Contoh memakai DO dari kolam yang dipilih.
              </Text>
            </p>
          </div>

          <div className="public-ai-trace-grid">
            <article className="public-ai-trace-card">
              <span className="public-ai-trace-step">
                <Text>1 · KONDISI TERBACA</Text>
              </span>
              <div className="public-ai-trace-val">
                <strong>{activePond.doReading}</strong> <small>mg/L</small>
              </div>
              <p>
                DO <Text>{activePond.label}</Text>
              </p>
            </article>

            <article className="public-ai-trace-card">
              <span className="public-ai-trace-step">
                <Text>2 · ATURAN THRESHOLD</Text>
              </span>
              <code className="public-ai-rule-code">
                jika DO &lt; 5,0 → waspada
                <br />
                jika DO &lt; 4,0 → kritis
              </code>
              <p>
                <Text>Batas contoh untuk simulasi</Text>
              </p>
            </article>

            <article className="public-ai-trace-card is-result">
              <span className="public-ai-trace-step">
                <Text>3 · HASIL</Text>
              </span>
              <strong className="public-ai-result-title">
                <Text>{activePond.ruleResult}</Text>
              </strong>
              <p>
                <Text>{activePond.ruleSummary}</Text>
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 3. Workspace Recommendation List + Pond Summary Sidebar */}
      <section className="public-section public-section-tinted" aria-labelledby="ai-workspace-title">
        <div className="public-container">
          <div className="public-about-left-heading">
            <span className="public-eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              <Text>Ruang kerja rekomendasi</Text>
            </span>
            <h2 id="ai-workspace-title">
              <Text>Saran untuk</Text> <Text>{activePond.label}</Text>
            </h2>
          </div>

          <div className="public-ai-toolbar">
            <div>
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
                        setFilter("all");
                        event.currentTarget.closest("details")?.removeAttribute("open");
                      }}
                    >
                      <Text>{AI_POND_DATA[key].label}</Text>
                    </button>
                  ))}
                </div>
              </details>
            </div>

            <div className="public-mon-pill-group" role="group" aria-label={t("Filter status rekomendasi")}>
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={filter === opt.key}
                  onClick={() => setFilter(opt.key)}
                >
                  <Text>{opt.label}</Text>
                  {opt.key === "all" ? ` (${activePond.recommendations.length})` : ""}
                </button>
              ))}
            </div>
          </div>

          <div className="public-ai-main-grid">
            <div className="public-ai-rec-list">
              {visibleRecs.length > 0 ? (
                visibleRecs.map((item) => (
                  <article className={`public-ai-rec-card is-${item.severity}`} key={item.id}>
                    <div className="public-ai-rec-head">
                      <h3>
                        <Text>{item.title}</Text>
                      </h3>
                      <span className={`public-ai-status-pill is-${item.severity}`}>
                        • <Text>{item.badge}</Text>
                      </span>
                      <span className="public-ai-param-pill">{item.param}</span>
                    </div>
                    <p className="public-ai-rec-reason">
                      <strong>
                        <Text>Alasan</Text> ·
                      </strong>{" "}
                      <Text>{item.reason}</Text>
                    </p>
                    <p className="public-ai-rec-advice">
                      <strong>
                        <Text>Saran</Text> ·
                      </strong>{" "}
                      <Text>{item.advice}</Text>
                    </p>
                  </article>
                ))
              ) : (
                <div className="public-ai-rec-card is-empty">
                  <h3>
                    <Text>Tidak ada rekomendasi aktif pada filter ini</Text>
                  </h3>
                  <p className="public-ai-rec-reason">
                    <Text>
                      Seluruh parameter yang terpantau untuk kategori ini berada dalam rentang contoh. Pilih kolam atau filter lain untuk melihat simulasi saran.
                    </Text>
                  </p>
                </div>
              )}
            </div>

            <aside className="public-ai-sidebar">
              <div className="public-ai-summary-card">
                <div className="public-ai-summary-head">
                  <h3>
                    <Text>Ringkasan kolam</Text>
                  </h3>
                  <span className="public-demo-pill">• DEMO DATA</span>
                </div>

                <div className="public-ai-summary-rows">
                  {(["a", "b", "c"] as const).map((key) => {
                    const p = AI_POND_DATA[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={pondKey === key}
                        onClick={() => {
                          setPondKey(key);
                          setFilter("all");
                        }}
                      >
                        <span>
                          <Text>{p.label}</Text>
                        </span>
                        <small>
                          {p.recommendations.length} <Text>saran</Text>
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="public-ai-operator-card">
                <span className="public-accordion-icon" data-tone="blue" aria-hidden="true">
                  <Sparkles size={17} />
                </span>
                <h3>
                  <Text>AI mendukung, operator memutuskan.</Text>
                </h3>
                <p>
                  <Text>
                    Rekomendasi membantu memprioritaskan perhatian. Tindakan tetap dijalankan oleh pengguna berwenang.
                  </Text>
                </p>
                <span className="public-fitur-dashed-lock">
                  <Lock size={14} aria-hidden="true" />
                  <Text>Tandai selesai</Text>
                </span>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 4. Bottom Next Step CTA */}
      <section className="public-section" aria-label={t("Langkah analitik berikutnya")}>
        <div className="public-container">
          <div className="public-ai-next-row">
            <div>
              <h2>
                <Text>Ingin tahu kondisi berikutnya?</Text>
              </h2>
              <p>
                <Text>Prediksi snapshot dan peramalan tren dijelaskan di halaman tersendiri.</Text>
              </p>
            </div>
            <Link href="/fitur/prediksi-peramalan" className="public-button">
              <span>
                <Text>Prediksi &amp; Peramalan</Text>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
