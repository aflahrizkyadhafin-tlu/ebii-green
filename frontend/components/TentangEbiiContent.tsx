"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  Fish,
  KeyRound,
  Leaf,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Waves,
} from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";

const ABOUT_PILLARS = [
  {
    icon: Waves,
    tone: "blue",
    title: "Pemantauan kualitas air",
    description: "pH, suhu, amonia, nitrit, dan nitrat sebagai parameter dasar; DO dan salinitas sesuai instrumen.",
  },
  {
    icon: Brain,
    tone: "navy",
    title: "Analitik & AI",
    description: "Rekomendasi berbasis aturan, prediksi kondisi saat ini, dan peramalan yang dievaluasi dengan MAE.",
  },
  {
    icon: Leaf,
    tone: "teal",
    title: "Efisiensi energi",
    description: "Konsumsi listrik kincir, biaya, dan estimasi CO₂e dipantau per kolam.",
  },
] as const;

const ABOUT_SPECIES = [
  { tone: "blue", title: "Nila (air tawar)", description: "Profil air tawar untuk nila." },
  { tone: "teal", title: "Nila Salin", description: "Nila yang dibudidayakan di air bersalinitas." },
  { tone: "navy", title: "Lele Afrika", description: "Profil lele Afrika di kolam air tawar." },
  { tone: "teal", title: "Udang Vaname (payau)", description: "Udang vaname di tambak air payau." },
] as const;

const ROLE_CARDS = [
  {
    icon: Smartphone,
    image: "/images/farmer-pond-monitoring.webp",
    alt: "Petambak memantau kondisi air kolam melalui ponsel",
    title: "Petambak & operator kolam",
    items: [
      "Simple View di browser ponsel",
      "Dua mode tampilan untuk petambak",
      "Logbook siklus tebar hingga panen, pakan, dan biaya",
      "Peringatan WhatsApp otomatis dan konfirmasi insiden",
    ],
  },
  {
    icon: Users,
    image: "/images/aquaculture-hero.webp",
    alt: "Kolam budidaya dengan aerator yang dipantau terpusat",
    title: "Admin mitra & koordinator teknis",
    items: [
      "Kelola mitra, tambak, dan IoT Logger",
      "Konfigurasi threshold per kolam",
      "Tinjau evaluasi MAE peramalan",
      "Ekspor laporan CSV, Excel, dan PDF",
    ],
  },
] as const;

const SUSTAINABILITY_CARDS = [
  {
    icon: ShieldCheck,
    title: "Tanpa angka buatan",
    description: "Pembacaan hilang ditandai, tidak diisi nol.",
  },
  {
    icon: KeyRound,
    title: "Akses terlindungi",
    description: "Perangkat diautentikasi, transport terenkripsi.",
  },
  {
    icon: Users,
    title: "Peran terpisah",
    description: "Hak admin mitra dan petambak berbeda.",
  },
  {
    icon: Lock,
    title: "Guest terisolasi",
    description: "Mode tamu tidak mengakses data mitra.",
  },
] as const;

const COMMODITY_OPTIONS = [
  "Udang Vaname (payau)",
  "Nila (air tawar)",
  "Nila Salin",
  "Lele Afrika",
] as const;

export default function TentangEbiiContent({ asPage = false }: { asPage?: boolean }) {
  const { t } = usePreferences();
  const [fullName, setFullName] = useState("");
  const [organization, setOrganization] = useState("");
  const [phone, setPhone] = useState("");
  const [pondCount, setPondCount] = useState("");
  const [commodity, setCommodity] = useState<string>(COMMODITY_OPTIONS[0]);
  const [message, setMessage] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [validated, setValidated] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!event.currentTarget.checkValidity()) {
      event.currentTarget.reportValidity();
      return;
    }
    setValidated(true);
  };

  return (
    <div className={asPage ? "public-about-root is-page" : "public-about-root"}>
      {/* 1. Light Hero Card + Wave Stage with 3 Photos */}
      <div className={asPage ? "public-section public-about-hero-band" : "public-about-hero-band"}>
        <div className="public-container">
          <div className="public-about-hero-card">
            <div className="public-about-hero-head">
              <nav className="public-about-breadcrumb" aria-label={t("Jejak halaman")}>
                <Link href="/">
                  <Text>Beranda</Text>
                </Link>
                <span aria-hidden="true">›</span>
                <strong>
                  <Text>Tentang EBII</Text>
                </strong>
              </nav>

              <span className="public-eyebrow">
                <Leaf size={14} aria-hidden="true" />
                <Text>Tentang EBII Green System</Text>
              </span>

              {asPage ? (
                <h1 id="about-title" className="public-about-title">
                  <Text>Teknologi yang</Text>{" "}
                  <span className="public-accent">
                    <Text>memahami kolam.</Text>
                  </span>
                </h1>
              ) : (
                <h2 id="about-title" className="public-about-title">
                  <Text>Teknologi yang</Text>{" "}
                  <span className="public-accent">
                    <Text>memahami kolam.</Text>
                  </span>
                </h2>
              )}

              <p className="public-about-lead">
                <Text>
                  Ekosistem budidaya ikan dan udang yang menyatukan pemantauan kualitas air berbasis IoT, analitik AI, dan efisiensi energi kincir.
                </Text>
              </p>
            </div>

            <div className="public-about-wave-stage">
              <svg
                className="public-about-wave-svg"
                viewBox="0 0 1200 320"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M0,36 C280,-8 920,-8 1200,36 L1200,320 L0,320 Z" className="about-wave-1" />
                <path d="M0,62 C320,16 880,16 1200,62 L1200,320 L0,320 Z" className="about-wave-2" />
                <path d="M0,92 C350,42 850,42 1200,92 L1200,320 L0,320 Z" className="about-wave-3" />
              </svg>

              <div className="public-about-trio">
                <figure className="public-about-trio-item">
                  <Image
                    src="/images/farmer-pond-monitoring.webp"
                    alt={t("Petambak memantau kondisi air kolam melalui ponsel")}
                    width={640}
                    height={480}
                    unoptimized
                    loading="eager"
                  />
                  <figcaption className="public-about-trio-caption">
                    <span className="public-about-trio-tag"><Text>Lapangan Petambak</Text></span>
                    <strong><Text>Pantau Kolam dari Ponsel</Text></strong>
                    <span><Text>Cek pH, suhu, dan status kincir langsung di tepi tambak.</Text></span>
                  </figcaption>
                </figure>
                <figure className="public-about-trio-item is-center">
                  <Image
                    src="/images/aquaculture-hero.webp"
                    alt={t("Kolam budidaya dengan aerator yang dipantau terpusat")}
                    width={720}
                    height={720}
                    unoptimized
                    loading="eager"
                    fetchPriority={asPage ? "high" : undefined}
                  />
                  <figcaption className="public-about-trio-caption">
                    <span className="public-about-trio-tag"><Text>Aerator & Sensor Terpusat</Text></span>
                    <strong><Text>Kontrol Kualitas Air 24/7</Text></strong>
                    <span><Text>Telemetri real-time dan efisiensi energi kincir kolam.</Text></span>
                  </figcaption>
                </figure>
                <figure className="public-about-trio-item">
                  <Image
                    src="/images/hero-aquaculture-dark.webp"
                    alt={t("Lanskap tambak budidaya perairan")}
                    width={640}
                    height={480}
                    unoptimized
                    loading="eager"
                  />
                  <figcaption className="public-about-trio-caption">
                    <span className="public-about-trio-tag"><Text>Kesehatan Biota</Text></span>
                    <strong><Text>Budidaya Udang & Ikan Sehat</Text></strong>
                    <span><Text>Deteksi dini amonia & oksigen untuk cegah stres biota.</Text></span>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Siapa Kami — Split + 3 Horizontal Pillar Cards */}
      <div className="public-section public-about-who-band">
        <div className="public-container">
          <div className="public-split-grid">
            <div className="public-split-copy">
              <span className="public-eyebrow">
                <Sparkles size={14} aria-hidden="true" />
                <Text>Siapa kami</Text>
              </span>
              <h2>
                <span className="public-accent">
                  <Text>Lebih terukur</Text>
                </span>
                <Text>, dari probe hingga laporan.</Text>
              </h2>
              <p>
                <Text>
                  EBII Green System adalah bagian dari PT Sivia Teknologi Indonesia. Platform ini dirancang untuk petambak dan mitra yang ingin memahami kondisi kolam secara berkala tanpa bergantung pada pengecekan manual saja.
                </Text>
              </p>
            </div>

            <div className="public-about-pillar-stack">
              {ABOUT_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <article className="public-about-pillar-card" key={item.title}>
                    <span className="public-accordion-icon" data-tone={item.tone} aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <div>
                      <h3>
                        <Text>{item.title}</Text>
                      </h3>
                      <p>
                        <Text>{item.description}</Text>
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Profil Komoditas — 4 Species Cards */}
      <div className="public-section public-section-tinted">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Fish size={14} aria-hidden="true" />
              <Text>Profil komoditas</Text>
            </span>
            <h2>
              <Text>Empat komoditas,</Text>{" "}
              <span className="public-accent">
                <Text>satu cara membaca air.</Text>
              </span>
            </h2>
          </div>

          <div className="public-about-species-grid">
            {ABOUT_SPECIES.map((item) => (
              <article className="public-about-species-card" key={item.title}>
                <span className="public-accordion-icon" data-tone={item.tone} aria-hidden="true">
                  <Fish size={20} />
                </span>
                <h3>
                  <Text>{item.title}</Text>
                </h3>
                <p>
                  <Text>{item.description}</Text>
                </p>
              </article>
            ))}
          </div>

          <div className="public-about-species-cta">
            <Link href="/panduan" className="public-button public-button-outline">
              <Text>Lihat rentang per komoditas</Text>
              <span className="public-card-more-icon" aria-hidden="true">
                <ArrowRight size={13} />
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* 4. Peran Pengguna — 2 Large Role Cards */}
      <div className="public-section">
        <div className="public-container">
          <div className="public-about-left-heading">
            <span className="public-eyebrow">
              <Users size={14} aria-hidden="true" />
              <Text>Peran pengguna</Text>
            </span>
            <h2>
              <Text>Dua peran, akses yang dipisahkan dengan jelas.</Text>
            </h2>
          </div>

          <div className="public-photo-pair">
            {ROLE_CARDS.map((role) => {
              const Icon = role.icon;
              return (
                <article className="public-photo-card" key={role.title}>
                  <div className="public-photo-media">
                    <Image
                      src={role.image}
                      alt={t(role.alt)}
                      width={1280}
                      height={720}
                      unoptimized
                      loading="eager"
                    />
                  </div>
                  <div className="public-photo-body">
                    <div className="public-about-role-head">
                      <span className="public-accordion-icon" data-tone="blue" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <h3>
                        <Text>{role.title}</Text>
                      </h3>
                    </div>
                    <ul className="public-about-role-list">
                      {role.items.map((bullet) => (
                        <li key={bullet}>
                          <CheckCircle2 size={16} aria-hidden="true" />
                          <span>
                            <Text>{bullet}</Text>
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
      </div>

      {/* 5. Budidaya Berkelanjutan — Blue Rounded Split Container */}
      <div className="public-section public-section-tinted">
        <div className="public-container">
          <div className="public-workflow-blue public-about-sustain-blue">
            <figure className="public-about-sustain-photo">
              <Image
                src="/images/hero-aquaculture-dark.webp"
                alt={t("Aerator bekerja menjaga kualitas air kolam")}
                width={960}
                height={720}
                unoptimized
                loading="eager"
              />
            </figure>

            <div className="public-about-sustain-copy">
              <span className="public-hero-eyebrow-dark">
                <Leaf size={14} aria-hidden="true" />
                <Text>Budidaya berkelanjutan</Text>
              </span>
              <h2>
                <Text>Air yang terjaga,</Text>{" "}
                <span className="public-cyan-accent">
                  <Text>energi yang tercatat.</Text>
                </span>
              </h2>
              <p>
                <Text>
                  Keberlanjutan dimulai dari data yang jujur: kondisi air yang terpantau, aerasi yang tepat waktu, dan konsumsi listrik yang terukur sehingga estimasi jejak karbon kincir bisa dihitung.
                </Text>
              </p>

              <div className="public-about-sustain-grid">
                {SUSTAINABILITY_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div className="public-about-sustain-card" key={card.title}>
                      <Icon size={18} aria-hidden="true" />
                      <h3>
                        <Text>{card.title}</Text>
                      </h3>
                      <p>
                        <Text>{card.description}</Text>
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 6. Kemitraan — Partnership Onboarding Form */}
      <div id="kemitraan" className="public-section">
        <div className="public-container">
          <div className="public-about-partner-grid">
            <div className="public-about-partner-copy">
              <span className="public-eyebrow">
                <ShieldCheck size={14} aria-hidden="true" />
                <Text>Kemitraan</Text>
              </span>
              <h2>
                <Text>Ingin memakai EBII di tambak Anda?</Text>
              </h2>
              <p>
                <Text>
                  Ceritakan sedikit tentang lokasi budidaya Anda. Akses dashboard diberikan oleh admin mitra setelah onboarding.
                </Text>
              </p>
              <div className="public-about-notice">
                <strong>
                  <Text>Catatan pratinjau:</Text>
                </strong>{" "}
                <Text>
                  formulir ini memvalidasi isian di perangkat Anda, tetapi belum terhubung ke server sehingga data tidak dikirim.
                </Text>
              </div>
            </div>

            <form className="public-about-form-card" onSubmit={handleSubmit}>
              <div className="public-about-form-row">
                <label>
                  <span>
                    <Text>Nama lengkap</Text>
                  </span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      setValidated(false);
                    }}
                    placeholder={t("Nama Anda")}
                  />
                </label>
                <label>
                  <span>
                    <Text>Usaha / organisasi</Text>
                  </span>
                  <input
                    type="text"
                    required
                    value={organization}
                    onChange={(event) => {
                      setOrganization(event.target.value);
                      setValidated(false);
                    }}
                    placeholder={t("Nama tambak atau kelompok")}
                  />
                </label>
              </div>

              <div className="public-about-form-row">
                <label>
                  <span>
                    <Text>Nomor telepon</Text>
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      setValidated(false);
                    }}
                    placeholder="0812 3456 7890"
                  />
                </label>
                <label>
                  <span>
                    <Text>Jumlah kolam</Text>
                  </span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pondCount}
                    onChange={(event) => {
                      setPondCount(event.target.value);
                      setValidated(false);
                    }}
                    placeholder={t("mis. 6")}
                  />
                </label>
              </div>

              <div className="public-about-form-field">
                <span className="public-pond-select-label">
                  <Text>KOMODITAS UTAMA</Text>
                </span>
                <details className="public-pond-dropdown public-commodity-dropdown">
                  <summary aria-label={t("Pilih komoditas")}>
                    <span>
                      <Text>{commodity}</Text>
                    </span>
                    <ChevronDown size={15} aria-hidden="true" />
                  </summary>
                  <div className="public-pond-dropdown-menu" role="group" aria-label={t("Pilih komoditas")}>
                    {COMMODITY_OPTIONS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={commodity === option}
                        onClick={(event) => {
                          setCommodity(option);
                          setValidated(false);
                          event.currentTarget.closest("details")?.removeAttribute("open");
                        }}
                      >
                        <Text>{option}</Text>
                      </button>
                    ))}
                  </div>
                </details>
              </div>

              <label className="public-about-form-field">
                <span>
                  <Text>Pesan</Text> <small>(<Text>opsional</Text>)</small>
                </span>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    setValidated(false);
                  }}
                  placeholder={t("Kebutuhan pemantauan Anda")}
                />
                <span className="public-about-char-count">{message.length}/500</span>
              </label>

              <label className="public-about-checkbox">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(event) => {
                    setAgreed(event.target.checked);
                    setValidated(false);
                  }}
                  required
                />
                <span>
                  <Text>Saya bersedia dihubungi terkait kemitraan EBII Green System.</Text>
                </span>
              </label>

              <button type="submit" className="public-button public-about-submit">
                <Text>Validasi &amp; kirim</Text>
              </button>

              {validated && (
                <p className="public-about-form-ok" role="status">
                  <Text>Isian valid — mode pratinjau tidak mengirim data ke server.</Text>
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
