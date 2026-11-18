"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  ClipboardList,
  FlaskConical,
  Moon,
  Plus,
  Ruler,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Wifi,
  Wrench,
  X,
} from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { GUIDE_PROFILES } from "@/lib/water-quality-guide";

type CommodityId = "vaname-payau" | "nila-tawar" | "nila-salin" | "lele";

interface GuideTableRow {
  id: string;
  dotColor: string;
  name: string;
  optional?: boolean;
  subtitle: string;
  ranges: Record<CommodityId, { optimal: string; warning: string }>;
  howToRead: string;
}

const HERO_JUMPS = [
  { href: "#rutinitas-harian", label: "Rutinitas harian" },
  { href: "#perawatan-perangkat", label: "Perawatan perangkat" },
  { href: "#rentang-parameter", label: "Rentang parameter" },
  { href: "#kalkulator-amonia", label: "Kalkulator amonia" },
  { href: "#faq", label: "FAQ" },
] as const;

const ROUTINE_CARDS = [
  {
    icon: Sunrise,
    tone: "teal",
    period: "SUBUH – PAGI",
    title: "Cek status kolam di Simple View",
    desc: "Perhatikan DO (bila terpasang) yang biasanya terendah menjelang subuh, dan tindak lanjuti peringatan WhatsApp.",
  },
  {
    icon: Sun,
    tone: "amber",
    period: "SIANG",
    title: "Pantau suhu dan pH",
    desc: "Puncak suhu siang memengaruhi nafsu makan; catat pemberian pakan di logbook.",
  },
  {
    icon: Sunset,
    tone: "navy",
    period: "SORE",
    title: "Waspadai amonia bebas",
    desc: "pH sore yang tinggi menaikkan porsi NH₃. Bandingkan dengan tren di grafik gabungan.",
  },
  {
    icon: Moon,
    tone: "blue",
    period: "MALAM",
    title: "Siapkan aerasi",
    desc: "Pastikan kincir siap beroperasi; konsumsi energi tercatat bila meter terpasang.",
  },
] as const;

const MAINTENANCE_STEPS = [
  {
    icon: Wrench,
    tone: "cyan",
    title: "Bersihkan probe",
    desc: "Sikat sensor otomatis membantu; kontrolnya dilindungi jeda pendinginan dan hanya untuk pengguna berwenang.",
  },
  {
    icon: Ruler,
    tone: "navy",
    title: "Catat kalibrasi",
    desc: "Simpan faktor skala dan offset beserta tanggal penerapannya.",
  },
  {
    icon: Wifi,
    tone: "blue",
    title: "Periksa sinyal logger",
    desc: "RSSI yang melemah dapat menandakan antena terhalang atau posisi logger perlu diubah.",
  },
  {
    icon: ClipboardList,
    tone: "amber",
    title: "Isi logbook",
    desc: "Catat tebar, pakan, biaya, dan jadwal perawatan agar mudah ditelusuri.",
  },
] as const;

const COMMODITY_TABS: readonly { id: CommodityId; label: string }[] = [
  { id: "vaname-payau", label: "Udang Vaname (payau)" },
  { id: "nila-tawar", label: "Nila (air tawar)" },
  { id: "nila-salin", label: "Nila Salin" },
  { id: "lele", label: "Lele Afrika" },
];

const PARAMETER_ROWS: readonly GuideTableRow[] = [
  {
    id: "ph",
    dotColor: "#4f46e5",
    name: "pH",
    subtitle: "Keseimbangan asam-basa air; ikut menentukan porsi amonia bebas.",
    ranges: {
      "vaname-payau": { optimal: "7,5 – 8,5", warning: "7,0 – 9,0" },
      "nila-tawar": { optimal: "6,5 – 8,5", warning: "6,0 – 9,0" },
      "nila-salin": { optimal: "6,5 – 8,5", warning: "6,0 – 9,0" },
      lele: { optimal: "6,5 – 8,5", warning: "6,0 – 9,0" },
    },
    howToRead: "pH memengaruhi porsi amonia bebas. pH tinggi di sore hari meningkatkan risiko NH₃.",
  },
  {
    id: "temperature",
    dotColor: "#d97706",
    name: "Suhu air",
    subtitle: "Kondisi termal air; memengaruhi metabolisme dan nafsu makan.",
    ranges: {
      "vaname-payau": { optimal: "28,0 – 31,5 °C", warning: "26,0 – 33,0 °C" },
      "nila-tawar": { optimal: "25,0 – 32,0 °C", warning: "23,0 – 34,0 °C" },
      "nila-salin": { optimal: "25,0 – 32,0 °C", warning: "23,0 – 34,0 °C" },
      lele: { optimal: "25,0 – 30,0 °C", warning: "22,0 – 32,0 °C" },
    },
    howToRead: "Suhu tinggi mempercepat metabolisme dan menurunkan kelarutan oksigen. Perhatikan puncak siang.",
  },
  {
    id: "ammonia",
    dotColor: "#dc2626",
    name: "Amonia bebas (NH₃)",
    subtitle: "Bentuk amonia yang paling toksik; naik seiring pH dan suhu.",
    ranges: {
      "vaname-payau": { optimal: "≤ 0,020 mg/L", warning: "≤ 0,050 mg/L" },
      "nila-tawar": { optimal: "≤ 0,020 mg/L", warning: "≤ 0,050 mg/L" },
      "nila-salin": { optimal: "≤ 0,020 mg/L", warning: "≤ 0,050 mg/L" },
      lele: { optimal: "≤ 0,050 mg/L", warning: "≤ 0,100 mg/L" },
    },
    howToRead: "Pantau bersama pH dan suhu. Gunakan kalkulator di bawah untuk memahami porsi NH₃.",
  },
  {
    id: "nitrite",
    dotColor: "#2563eb",
    name: "Nitrit (NO₂)",
    subtitle: "Senyawa antara nitrifikasi; indikator risiko toksisitas.",
    ranges: {
      "vaname-payau": { optimal: "≤ 0,050 mg/L", warning: "≤ 0,080 mg/L" },
      "nila-tawar": { optimal: "≤ 0,100 mg/L", warning: "≤ 0,500 mg/L" },
      "nila-salin": { optimal: "≤ 0,100 mg/L", warning: "≤ 0,500 mg/L" },
      lele: { optimal: "≤ 0,200 mg/L", warning: "≤ 0,500 mg/L" },
    },
    howToRead: "Nitrit yang menumpuk menandakan proses nitrifikasi belum seimbang.",
  },
  {
    id: "nitrate",
    dotColor: "#059669",
    name: "Nitrat (NO₃)",
    subtitle: "Hasil akhir nitrifikasi yang terakumulasi dari waktu ke waktu.",
    ranges: {
      "vaname-payau": { optimal: "≤ 10,0 mg/L", warning: "≤ 14,6 mg/L" },
      "nila-tawar": { optimal: "≤ 50,0 mg/L", warning: "≤ 100,0 mg/L" },
      "nila-salin": { optimal: "≤ 50,0 mg/L", warning: "≤ 100,0 mg/L" },
      lele: { optimal: "≤ 50,0 mg/L", warning: "≤ 100,0 mg/L" },
    },
    howToRead: "Relatif kurang toksik, tetapi akumulasinya mencerminkan beban organik kolam.",
  },
  {
    id: "do",
    dotColor: "#0891b2",
    name: "Oksigen terlarut (DO)",
    optional: true,
    subtitle: "Ketersediaan oksigen; biasanya terendah menjelang subuh.",
    ranges: {
      "vaname-payau": { optimal: "≥ 4,0 mg/L", warning: "≥ 3,0 mg/L" },
      "nila-tawar": { optimal: "≥ 3,0 mg/L", warning: "≥ 2,0 mg/L" },
      "nila-salin": { optimal: "≥ 3,0 mg/L", warning: "≥ 2,0 mg/L" },
      lele: { optimal: "≥ 3,0 mg/L", warning: "≥ 2,0 mg/L" },
    },
    howToRead: "Parameter tambahan. DO umumnya terendah menjelang subuh; aerasi malam membantu.",
  },
  {
    id: "salinity",
    dotColor: "#0284c7",
    name: "Salinitas",
    optional: true,
    subtitle: "Kadar garam terlarut; relevan terutama untuk tambak payau.",
    ranges: {
      "vaname-payau": { optimal: "10,0 – 35,0 ppt", warning: "5,0 – 40,0 ppt" },
      "nila-tawar": { optimal: "≤ 5,0 ppt", warning: "≤ 10,0 ppt" },
      "nila-salin": { optimal: "5,0 – 30,0 ppt", warning: "≤ 35,0 ppt" },
      lele: { optimal: "≤ 3,0 ppt", warning: "≤ 6,0 ppt" },
    },
    howToRead: "Parameter tambahan. Sesuaikan dengan komoditas; waspadai perubahan setelah hujan.",
  },
];

const PANDUAN_FAQS = [
  {
    id: "sensors",
    category: "TEKNOLOGI",
    question: "Apakah semua sensor selalu terpasang di setiap kolam?",
    answer:
      "Tidak selalu. Parameter dasar meliputi pH, suhu, amonia, nitrit, dan nitrat. DO, salinitas, RSSI, dan meter energi ditampilkan sesuai instrumen yang terpasang di lokasi. Instrumen yang tidak terpasang ditandai, bukan diisi angka.",
  },
  {
    id: "missing",
    category: "TEKNOLOGI",
    question: "Apa yang terjadi jika sensor gagal melaporkan data?",
    answer:
      "Pembacaan yang hilang ditandai sebagai Tidak tersedia dan tidak pernah diisi dengan nol atau angka buatan agar keputusan budidaya dan riwayat grafik tetap jujur.",
  },
  {
    id: "brush",
    category: "TEKNOLOGI",
    question: "Apa fungsi sikat sensor otomatis?",
    answer:
      "Sikat mekanis membantu membersihkan endapan atau lumut pada permukaan probe agar pembacaan stabil. Aksi pemicu dilindungi jeda pendinginan dan hanya tersedia bagi pengguna berwenang.",
  },
  {
    id: "ai-diff",
    category: "AI & DATA",
    question: "Apa beda rekomendasi, prediksi, dan peramalan?",
    answer:
      "Rekomendasi memberi saran tindakan berdasarkan aturan threshold, prediksi menilai status kolam pada snapshot terbaru, sedangkan peramalan memproyeksikan arah nilai beberapa jam ke depan lengkap dengan rentang ketidakpastian.",
  },
  {
    id: "guest",
    category: "AKSES",
    question: "Apa saja yang tidak bisa dilakukan di Guest Mode?",
    answer:
      "Guest Mode hanya menampilkan data simulasi tanpa kontrol kincir, kalibrasi, ekspor laporan resmi, atau pengelolaan mitra, tambak, dan threshold.",
  },
  {
    id: "carbon",
    category: "ENERGI",
    question: "Bagaimana estimasi emisi karbon dihitung?",
    answer:
      "Energi listrik kincir (kWh) dikalikan faktor emisi jaringan contoh untuk menampilkan perkiraan jejak karbon (kg CO₂e) per periode.",
  },
] as const;

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export default function PanduanPage() {
  const { t, language } = usePreferences();
  const [chosenCommodity, setChosenCommodity] = useState<CommodityId | null>(null);
  const [query, setQuery] = useState("");
  const [tanInput, setTanInput] = useState("0.5");
  const [phInput, setPhInput] = useState("8.0");
  const [tempInput, setTempInput] = useState("29");
  const [openFaqId, setOpenFaqId] = useState<string>("sensors");

  const urlHash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.replace(/^#/, ""),
    () => "",
  );

  const selectedCommodity: CommodityId =
    chosenCommodity ??
    (GUIDE_PROFILES.some((item) => item.id === urlHash) ? (urlHash as CommodityId) : "lele");

  const filteredParams = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PARAMETER_ROWS;
    return PARAMETER_ROWS.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q) ||
        row.howToRead.toLowerCase().includes(q),
    );
  }, [query]);

  const nh3Calc = useMemo(() => {
    const tan = Math.max(0, Number.parseFloat(tanInput.replace(",", ".")) || 0);
    const ph = Math.min(14, Math.max(0, Number.parseFloat(phInput.replace(",", ".")) || 0));
    const temp = Math.min(45, Math.max(0, Number.parseFloat(tempInput.replace(",", ".")) || 0));
    // Emerson et al. (1975): pKa = 0.09018 + 2729.92 / (T + 273.15)
    const pKa = 0.09018 + 2729.92 / (temp + 273.15);
    const fraction = 1 / (1 + 10 ** (pKa - ph));
    const nh3N = tan * fraction;
    const nh3Molecular = nh3N * (17.0305 / 14.0067);
    return {
      pct: fraction * 100,
      nh3N,
      nh3Molecular,
      meterPct: Math.min(100, Math.max(4, fraction * 320)),
    };
  }, [phInput, tanInput, tempInput]);

  const fmt = (val: number, dec = 2) =>
    new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(val);

  return (
    <PublicShell>
      {/* 1. Hero Card + 5 Section Anchor Pills */}
      <section className="public-about-hero-band" aria-labelledby="panduan-title">
        <div className="public-container">
          <div className="public-about-hero-card">
            <div className="public-about-hero-head">
              <nav className="public-about-breadcrumb" aria-label={t("Jejak halaman")}>
                <Link href="/">
                  <Text>Beranda</Text>
                </Link>
                <span aria-hidden="true">›</span>
                <strong>
                  <Text>Panduan</Text>
                </strong>
              </nav>

              <span className="public-eyebrow">
                <BookOpen size={14} aria-hidden="true" />
                <Text>Panduan operasional</Text>
              </span>

              <h1 id="panduan-title" className="public-about-title">
                <Text>Panduan praktis untuk</Text>{" "}
                <span className="public-accent">
                  <Text>tepi kolam.</Text>
                </span>
              </h1>

              <p className="public-about-lead">
                <Text>
                  Rutinitas harian, perawatan perangkat, rentang parameter per komoditas, kalkulator amonia bebas, dan jawaban atas pertanyaan yang sering diajukan.
                </Text>
              </p>
            </div>

            <div className="public-about-wave-stage public-panduan-wave-stage">
              <svg className="public-about-wave-svg" viewBox="0 0 1200 180" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0,30 C280,-8 920,-8 1200,30 L1200,180 L0,180 Z" className="about-wave-1" />
                <path d="M0,56 C320,14 880,14 1200,56 L1200,180 L0,180 Z" className="about-wave-2" />
                <path d="M0,84 C350,38 850,38 1200,84 L1200,180 L0,180 Z" className="about-wave-3" />
              </svg>

              <div className="public-panduan-jump-row">
                {HERO_JUMPS.map((jump) => (
                  <a key={jump.href} href={jump.href} className="public-panduan-jump-pill">
                    <Text>{jump.label}</Text>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Rutinitas Harian Petambak */}
      <section id="rutinitas-harian" className="public-section public-about-who-band" aria-labelledby="routine-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Sun size={14} aria-hidden="true" />
              <Text>Rutinitas harian petambak</Text>
            </span>
            <h2 id="routine-title">
              <Text>Empat momen penting</Text>{" "}
              <span className="public-accent">
                <Text>dalam sehari.</Text>
              </span>
            </h2>
          </div>

          <div className="public-panduan-routine-wrap">
            <div className="public-panduan-routine-line" aria-hidden="true" />
            <div className="public-panduan-routine-grid">
              {ROUTINE_CARDS.map((step) => {
                const Icon = step.icon;
                return (
                  <div className="public-panduan-routine-col" key={step.period}>
                    <span className="public-panduan-routine-icon" data-tone={step.tone} aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <article className="public-panduan-routine-card">
                      <small>
                        <Text>{step.period}</Text>
                      </small>
                      <h3>
                        <Text>{step.title}</Text>
                      </h3>
                      <p>
                        <Text>{step.desc}</Text>
                      </p>
                    </article>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Perawatan Perangkat */}
      <section id="perawatan-perangkat" className="public-section public-section-tinted" aria-labelledby="care-title">
        <div className="public-container">
          <div className="public-panduan-care-grid">
            <figure className="public-panduan-photo-card">
              <Image
                src="/images/iot-probe-illustration.webp"
                alt={t("Ilustrasi probe sensor dan logger perangkat kualitas air EBII")}
                width={960}
                height={720}
                unoptimized
                loading="eager"
              />
              <figcaption>
                <Text>Foto ilustratif</Text>
              </figcaption>
            </figure>

            <div className="public-panduan-care-right">
              <span className="public-eyebrow">
                <Wrench size={14} aria-hidden="true" />
                <Text>Perawatan perangkat</Text>
              </span>
              <h2 id="care-title">
                <Text>Perangkat terawat, data lebih andal.</Text>
              </h2>

              <div className="public-panduan-care-list">
                {MAINTENANCE_STEPS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <article className="public-panduan-care-item" key={item.title}>
                      <span className="public-accordion-icon" data-tone={item.tone} aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <div>
                        <h3>
                          <Text>{item.title}</Text>
                        </h3>
                        <p>
                          <Text>{item.desc}</Text>
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Rentang Parameter per Komoditas */}
      <section id="rentang-parameter" className="public-section" aria-labelledby="range-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <FlaskConical size={14} aria-hidden="true" />
              <Text>Rentang parameter per komoditas</Text>
            </span>
            <h2 id="range-title">
              <Text>Nilai acuan</Text>{" "}
              <span className="public-accent">
                <Text>di balik status kolam.</Text>
              </span>
            </h2>
          </div>

          <div className="public-panduan-table-toolbar">
            <div className="public-mon-pill-group" role="group" aria-label={t("Pilih profil komoditas")}>
              {COMMODITY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  id={tab.id}
                  type="button"
                  aria-pressed={selectedCommodity === tab.id}
                  onClick={() => setChosenCommodity(tab.id)}
                >
                  <Text>{tab.label}</Text>
                </button>
              ))}
            </div>

            <label className="public-panduan-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("Cari parameter, mis. nitrit")}
                aria-label={t("Cari parameter")}
              />
            </label>
          </div>

          <div className="public-panduan-table-card">
            <div className="public-mon-table-wrap">
              <table className="public-panduan-param-table">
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
                      <Text>CARA MEMBACA</Text>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredParams.map((row) => {
                    const range = row.ranges[selectedCommodity];
                    return (
                      <tr key={row.id}>
                        <td>
                          <div className="public-panduan-param-name">
                            <span className="public-panduan-dot" style={{ background: row.dotColor }} aria-hidden="true" />
                            <strong>
                              <Text>{row.name}</Text>
                            </strong>
                            {row.optional && (
                              <span className="public-panduan-opt-badge">
                                <Text>tambahan</Text>
                              </span>
                            )}
                          </div>
                          <p className="public-panduan-param-sub">
                            <Text>{row.subtitle}</Text>
                          </p>
                        </td>
                        <td className="is-opt">{range.optimal}</td>
                        <td className="is-warn">{range.warning}</td>
                        <td>
                          <Text>{row.howToRead}</Text>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="public-panduan-footnote">
            <BookOpen size={14} aria-hidden="true" />
            <span>
              <Text>
                Rentang di atas adalah ringkasan ilustratif untuk Guest Mode. Panduan lengkap di dashboard EBII membandingkan pita Ideal, Normal, Waspada, dan Kritis dengan rujukan SRAC, KKP, FAO, BSIP, dan Permen KP 75/2016.
              </Text>
            </span>
          </p>
        </div>
      </section>

      {/* 5. Kalkulator Amonia Bebas (Blue Container) */}
      <section id="kalkulator-amonia" className="public-section public-section-tight" aria-labelledby="calc-title">
        <div className="public-container">
          <div className="public-workflow-blue public-panduan-calc-blue">
            <div className="public-panduan-calc-copy">
              <span className="public-eyebrow public-about-blue-eyebrow">
                <FlaskConical size={14} aria-hidden="true" />
                <Text>Amonia bebas (NH₃)</Text>
              </span>
              <h2 id="calc-title">
                <Text>Mengapa pH dan suhu</Text>{" "}
                <span className="public-fitur-cyan-accent">
                  <Text>mengubah toksisitas.</Text>
                </span>
              </h2>
              <p>
                <Text>
                  Amonia di air berada dalam dua bentuk: ion amonium (NH₄⁺) yang relatif aman dan amonia bebas (NH₃) yang toksik. Jumlah keduanya disebut Total Ammonia Nitrogen (TAN).
                </Text>
              </p>
              <p>
                <Text>
                  Saat pH dan suhu naik, porsi NH₃ meningkat — sehingga TAN yang sama bisa berisiko berbeda pada pagi dan sore hari.
                </Text>
              </p>
              <p>
                <Text>
                  Perhatikan basis satuan: NH₃-N dinyatakan sebagai nitrogen, sedangkan NH₃ sebagai molekul utuh (≈ 1,216 × NH₃-N).
                </Text>
              </p>
            </div>

            <div className="public-panduan-calc-card">
              <div className="public-panduan-calc-head">
                <span className="public-accordion-icon" data-tone="cyan" aria-hidden="true">
                  <Calculator size={18} />
                </span>
                <div>
                  <h3>
                    <Text>Kalkulator amonia bebas</Text>
                  </h3>
                  <p>
                    <Text>Alat edukasi · persamaan Emerson dkk. (1975)</Text>
                  </p>
                </div>
              </div>

              <div className="public-panduan-calc-inputs">
                <label>
                  <span>TAN (mg/L N)</span>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={tanInput}
                    onChange={(event) => setTanInput(event.target.value)}
                  />
                </label>
                <label>
                  <span>pH</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="14"
                    value={phInput}
                    onChange={(event) => setPhInput(event.target.value)}
                  />
                </label>
                <label>
                  <span>
                    <Text>Suhu (°C)</Text>
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="45"
                    value={tempInput}
                    onChange={(event) => setTempInput(event.target.value)}
                  />
                </label>
              </div>

              <div className="public-panduan-calc-outputs">
                <div>
                  <span>
                    <Text>Porsi NH₃</Text>
                  </span>
                  <strong>{fmt(nh3Calc.pct, 2)}%</strong>
                </div>
                <div>
                  <span>NH₃-N</span>
                  <strong>{fmt(nh3Calc.nh3N, 3)}</strong>
                </div>
                <div>
                  <span>NH₃</span>
                  <strong>{fmt(nh3Calc.nh3Molecular, 3)}</strong>
                </div>
              </div>

              <p className="public-panduan-calc-unit">
                <Text>NH₃-N dan NH₃ dalam mg/L.</Text>
              </p>

              <div className="public-panduan-calc-bar" aria-hidden="true">
                <span style={{ width: `${nh3Calc.meterPct}%` }} />
              </div>

              <p className="public-panduan-calc-tip">
                <Text>Coba naikkan pH dari 7,5 ke 8,5 — porsi NH₃ meningkat beberapa kali lipat.</Text>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ Split Layout */}
      <section id="faq" className="public-section" aria-labelledby="panduan-faq-title">
        <div className="public-container">
          <div className="public-panduan-faq-grid">
            <div className="public-panduan-faq-left">
              <span className="public-eyebrow">
                <Sparkles size={14} aria-hidden="true" />
                <Text>FAQ</Text>
              </span>
              <h2 id="panduan-faq-title">
                <Text>Pertanyaan yang sering diajukan.</Text>
              </h2>
              <p>
                <Text>Ringkasan jawaban seputar sensor, data, dan akses.</Text>
              </p>
              <div className="public-panduan-faq-actions">
                <Link href="/faq" className="public-button">
                  <span>
                    <Text>Semua FAQ</Text>
                  </span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link href="/monitoring/sensor" className="public-button public-button-outline">
                  <Text>Coba monitoring</Text>
                </Link>
              </div>
            </div>

            <div className="public-panduan-faq-list">
              {PANDUAN_FAQS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <article className={`public-panduan-faq-item ${isOpen ? "is-open" : ""}`} key={item.id}>
                    <button
                      type="button"
                      className="public-panduan-faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? "" : item.id)}
                    >
                      <div>
                        <small>
                          <Text>{item.category}</Text>
                        </small>
                        <strong>
                          <Text>{item.question}</Text>
                        </strong>
                      </div>
                      <span className="public-panduan-faq-toggle" aria-hidden="true">
                        {isOpen ? <X size={15} /> : <Plus size={15} />}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="public-panduan-faq-answer">
                        <Text>{item.answer}</Text>
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          <div className="public-panduan-bottom-links">
            <Link href="/teknologi">
              <span>
                <Text>Arsitektur teknologi</Text>
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/tentang">
              <span>
                <Text>Tentang EBII</Text>
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
