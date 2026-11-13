"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowRight, Brain, CheckCircle2, ClipboardList, Droplets, Fish, Gauge, MessageCircle, Radio, ShieldCheck, SlidersHorizontal, Smartphone, Thermometer, Waves, Wifi, Zap } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import BrandLogo from "@/components/BrandLogo";
import PublicHeader from "@/components/PublicHeader";
import { SITE_CONFIG } from "@/lib/siteConfig";
import "./public-pages.css";

const FEATURES = [
  { icon: Activity, title: "Monitoring sensor", description: "Lihat pembacaan, waktu pengukuran, dan riwayat kualitas air pada kolam yang terhubung." },
  { icon: Brain, title: "Rekomendasi & peramalan", description: "Tinjau rekomendasi tindakan, prediksi saat ini, peramalan, dan hasil evaluasi model." },
  { icon: Zap, title: "Energi & karbon", description: "Baca konsumsi listrik peralatan dan estimasi emisi berdasarkan konfigurasi operasional." },
  { icon: MessageCircle, title: "Informasi lewat WhatsApp", description: "Terima peringatan dan tanyakan kondisi kolam melalui nomor yang sudah terdaftar." },
  { icon: SlidersHorizontal, title: "Threshold per kolam", description: "Gunakan batas parameter sesuai komoditas dan panduan kualitas air sebagai rujukan." },
  { icon: ClipboardList, title: "Catatan operasional", description: "Simpan logbook budidaya, tindak lanjut kejadian, biaya, dan jadwal perawatan alat." },
];

const PARAMETERS = [
  { label: "Suhu air", value: 28.5, unit: "°C", group: "water", icon: Thermometer, description: "Pantau perubahan kondisi termal air." },
  { label: "pH", value: 7.4, unit: "", group: "water", icon: Gauge, description: "Amati keseimbangan pH sepanjang waktu." },
  { label: "DO", value: 6.2, unit: "mg/L", group: "water", icon: Waves, description: "Ikuti kadar oksigen terlarut di kolam." },
  { label: "Salinitas", value: 0.5, unit: "ppt", group: "water", icon: Droplets, description: "Cocokkan kadar garam dengan komoditas." },
  { label: "Amonia (NH₃)", value: 0.002, unit: "mg/L", group: "nitrogen", icon: Droplets, description: "Perhatikan amonia bebas dan perubahan nilainya." },
  { label: "Nitrat (NO₃)", value: 15, unit: "mg/L", group: "nitrogen", icon: Activity, description: "Lihat tren nitrat bersama senyawa nitrogen lain." },
  { label: "Nitrit (NO₂)", value: 0.01, unit: "mg/L", group: "nitrogen", icon: Activity, description: "Pantau nitrit untuk meninjau kondisi air." },
  { label: "Signal", value: -65, unit: "dBm", group: "connection", icon: Wifi, description: "Periksa kekuatan sinyal koneksi perangkat." },
];
const FILTERS = [["all", "Semua parameter"], ["water", "Kondisi air"], ["nitrogen", "Senyawa nitrogen"], ["connection", "Konektivitas"]];

const STRUCTURED_DATA = {
  "@context": "https://schema.org", "@type": "SoftwareApplication", name: SITE_CONFIG.name,
  applicationCategory: "BusinessApplication", operatingSystem: "Web", description: SITE_CONFIG.description,
  url: SITE_CONFIG.url, inLanguage: ["id-ID", "en"],
  featureList: ["Monitoring kualitas air berbasis sensor IoT", "Rekomendasi, prediksi, dan peramalan", "Analisis energi dan karbon", "Peringatan WhatsApp", "Manajemen threshold per kolam"],
};

export default function LandingPage() {
  const { t, language } = usePreferences();
  const [filter, setFilter] = useState("all");
  const number = (value: number) => new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", { minimumFractionDigits: value < 0 ? 0 : 2, maximumFractionDigits: 3 }).format(value);
  const parameters = PARAMETERS.filter(parameter => filter === "all" || parameter.group === filter);

  return <div className="ebii-public">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }} />
    <PublicHeader />
    <main id="konten">
      <section className="public-container public-hero" aria-labelledby="hero-title">
        <div className="public-hero-copy">
          <div className="public-eyebrow"><Fish size={18} aria-hidden="true" /><Text>Pemantauan budidaya</Text></div>
          <h1 id="hero-title"><Text>Kondisi kolam,</Text><span className="public-accent"><Text>lebih mudah dipantau.</Text></span></h1>
          <p><Text>Pantau kualitas air, energi, dan kondisi peralatan dalam satu tempat. Kenali perubahan lebih awal dan tentukan langkah berikutnya berdasarkan data.</Text></p>
          <div className="public-actions">
            <Link href="/login" className="public-button"><Text>Masuk Dashboard</Text><ArrowRight size={18} aria-hidden="true" /></Link>
            <Link href="/guest" className="public-button public-button-outline"><Text>Lihat Demo Tamu</Text></Link>
          </div>
          <dl className="public-facts">
            <div><dt>8</dt><dd><Text>Parameter air & konektivitas</Text></dd></div>
            <div><dt>6</dt><dd><Text>Pembacaan meter listrik</Text></dd></div>
            <div><dt>3</dt><dd><Text>Ruang analisis AI</Text></dd></div>
          </dl>
        </div>
        <figure className="public-hero-media">
          <div className="public-photo">
            <Image src="/images/aquaculture-hero.webp" alt={t("Ilustrasi kolam budidaya dengan aerator dan lingkungan tropis")} width={1280} height={960} sizes="(max-width: 699px) 100vw, 50vw" loading="eager" fetchPriority="high" />
            <figcaption className="public-photo-caption"><span><Waves size={18} aria-hidden="true" /><Text>Ilustrasi budidaya</Text></span><span>EBII Green System</span></figcaption>
          </div>
          <div className="public-media-note"><Radio size={30} aria-hidden="true" /><div><strong><Text>Dari sensor hingga keputusan</Text></strong><p><Text>Pemantauan, analisis, dan tindak lanjut</Text></p></div></div>
        </figure>
      </section>

      <section id="fitur" className="public-section public-section-tinted" aria-labelledby="features-title">
        <div className="public-container">
          <div className="public-section-heading"><span className="public-eyebrow"><Text>Fitur</Text></span><h2 id="features-title"><Text>Satu tempat untuk</Text>{" "}<span className="public-accent"><Text>merawat budidaya.</Text></span></h2><p><Text>Dari pemantauan harian sampai perencanaan tindakan, informasi kolam tersusun dalam satu alur.</Text></p></div>
          <div className="public-feature-grid">{FEATURES.map(({ icon: Icon, title, description }) => <article className="public-feature" key={title}><Icon aria-hidden="true" /><h3><Text>{title}</Text></h3><p><Text>{description}</Text></p></article>)}</div>
        </div>
      </section>

      <section id="parameter" className="public-section" aria-labelledby="parameters-title">
        <div className="public-container">
          <div className="public-section-heading"><span className="public-eyebrow"><Text>Parameter</Text></span><h2 id="parameters-title"><Text>Kenali perubahan</Text>{" "}<span className="public-accent"><Text>di setiap pengukuran.</Text></span></h2><p><Text>Kondisi air, senyawa nitrogen, dan konektivitas perangkat membantu Anda membaca keadaan kolam.</Text></p></div>
          <div className="public-filter" role="group" aria-label={t("Kelompok parameter")}>
            {FILTERS.map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} aria-controls="public-parameters" onClick={() => setFilter(value)}><Text>{label}</Text></button>)}
          </div>
          <div id="public-parameters" className="public-parameter-grid" data-testid="landing-sensors" aria-live="polite" aria-atomic="true">
            {parameters.map(({ label, value, unit, icon: Icon, description }) => <article className="public-parameter" key={label}>
              <div className="public-parameter-head"><Icon size={24} aria-hidden="true" /><span><Text>Data Demo</Text></span></div>
              <div className="public-parameter-body"><h3><Text>{label}</Text></h3><div className="public-parameter-value">{number(value)}<span>{unit}</span></div><p><Text>{description}</Text></p></div>
            </article>)}
          </div>
          <p className="public-disclaimer"><Text>Nilai di atas adalah contoh tampilan, bukan data kolam atau batas kualitas air. Data aktual tersedia setelah masuk.</Text></p>
        </div>
      </section>

      <section id="pemantauan" className="public-section public-section-tinted" aria-labelledby="tracking-title">
        <div className="public-container public-tracking">
          <div className="public-tracking-copy">
            <span className="public-eyebrow"><Text>Pemantauan</Text></span><h2 id="tracking-title"><Text>Lihat kondisinya.</Text>{" "}<span className="public-accent"><Text>Pahami perubahannya.</Text></span></h2>
            <p><Text>Ringkasan terbaru dan grafik riwayat membantu Anda meninjau kondisi kolam sebelum menentukan tindakan.</Text></p>
            <ul className="public-checklist">{["Lihat nilai sensor beserta waktu pengukurannya.", "Bandingkan grafik berdasarkan periode yang dipilih.", "Tinjau rekomendasi dan hasil evaluasi model AI.", "Terima peringatan WhatsApp sesuai pengaturan akun."].map(text => <li key={text}><CheckCircle2 size={18} aria-hidden="true" /><Text>{text}</Text></li>)}</ul>
            <Link href="/guest" className="public-button"><Text>Jelajahi demo</Text></Link>
          </div>
          <div className="public-preview">
            <div className="public-preview-head"><strong><Text>Ringkasan kualitas air</Text></strong><span><Text>Data Demo</Text></span></div>
            <dl className="public-preview-metrics">{PARAMETERS.slice(0, 4).map(parameter => <div key={parameter.label}><dt><Text>{parameter.label}</Text></dt><dd>{number(parameter.value)} <small>{parameter.unit}</small></dd></div>)}</dl>
            <figure className="public-preview-chart">
              <p><Text>Contoh tren pH</Text></p>
              <svg viewBox="0 0 440 170" role="img" aria-label={t("Contoh grafik pH, bukan pembacaan aktual")}>
                <path className="chart-grid" d="M40 20H425M40 75H425M40 130H425" /><text x="0" y="25">{number(8)}</text><text x="0" y="80">{number(7.5)}</text><text x="0" y="135">{number(7)}</text>
                <polyline className="chart-line" points="40,108 104,86 168,97 232,75 296,81 360,64 424,86" />
                <text x="40" y="160">06:00</text><text x="213" y="160">12:00</text><text x="392" y="160">18:00</text>
              </svg>
            </figure>
            <p className="public-disclaimer"><Text>Contoh antarmuka pemantauan.</Text></p>
          </div>
        </div>
      </section>

      <section className="public-section" aria-labelledby="access-title">
        <div className="public-container public-access">
          <div className="public-access-copy"><span className="public-eyebrow"><Smartphone size={18} aria-hidden="true" /><Text>Akses dari ponsel</Text></span><h2 id="access-title"><Text>Kolam tetap dalam</Text>{" "}<span className="public-accent"><Text>jangkauan Anda.</Text></span></h2><p><Text>Buka EBII melalui browser ponsel atau komputer. Petambak dapat memilih tampilan sederhana untuk melihat informasi utama dengan lebih mudah.</Text></p><div className="public-actions"><Link href="/login" className="public-button"><Text>Masuk Dashboard</Text></Link><Link href="/guest" className="public-button public-button-outline"><Text>Lihat Demo Tamu</Text></Link></div></div>
          <div>
            <div className="public-phone" aria-hidden="true"><div className="public-phone-notch" /><div className="public-phone-brand"><Fish size={22} />EBII Green System</div><p><Text>Kolam Anda</Text></p><div className="public-phone-card"><span><Text>Ringkasan kualitas air</Text></span><strong><Text>Contoh tampilan</Text></strong></div><div className="public-phone-row"><span>pH</span><strong>{number(7.4)}</strong></div><div className="public-phone-row"><span>DO</span><strong>{number(6.2)} mg/L</strong></div><div className="public-phone-row"><span><Text>Suhu air</Text></span><strong>{number(28.5)} °C</strong></div><div className="public-phone-bottom"><Text>Sensor · Analisis · Riwayat</Text></div></div>
            <p className="public-disclaimer"><Text>Ilustrasi tampilan ponsel</Text></p>
          </div>
        </div>
      </section>
    </main>
    <footer className="public-footer">
      <div className="public-container">
        <div className="public-footer-grid"><div><Link href="/" aria-label={t("EBII Green System · Beranda")}><BrandLogo tone="dark" className="public-logo" /></Link><p><Text>Pemantauan kualitas air, energi, dan operasional untuk budidaya yang lebih terarah.</Text></p></div><div><h2><Text>Jelajahi EBII</Text></h2><a href="#fitur"><Text>Fitur</Text></a><a href="#parameter"><Text>Parameter</Text></a><a href="#pemantauan"><Text>Pemantauan</Text></a></div><div><h2><Text>Akses platform</Text></h2><Link href="/login"><Text>Masuk Dashboard</Text></Link><Link href="/guest"><Text>Lihat Demo Tamu</Text></Link></div></div>
        <div className="public-footer-bottom"><span>© {new Date().getFullYear()} EBII Green System</span><span><ShieldCheck size={14} className="inline mr-1" aria-hidden="true" /><Text>Akses data sesuai akun terdaftar</Text></span></div>
      </div>
    </footer>
  </div>;
}
