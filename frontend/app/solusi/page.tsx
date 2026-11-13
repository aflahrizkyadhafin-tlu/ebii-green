"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Brain, CheckCircle2, ClipboardList, MessageCircle, Radio, ShieldCheck, Smartphone, Users, Zap } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";

const FARMER_CAPABILITIES = [
  "Tampilan Sederhana khusus ponsel atau Tampilan Detail untuk analisis penuh",
  "Membaca delapan parameter air, kekuatan sinyal dBm, dan status kolam terbaru",
  "Menerima peringatan otomatis dan menanyakan ringkasan kolam via WhatsApp",
  "Mencatat siklus tebar, pakan harian, kejadian lapangan, dan panen pada logbook",
  "Akses hanya pada kolam dan tambak yang ditetapkan oleh Admin Mitra",
];

const ADMIN_CAPABILITIES = [
  "Mengelola struktur multi-mitra, kolam, perangkat logger IoT, dan akun pengguna",
  "Menentukan threshold peringatan per parameter dan profil kualitas air per kolam",
  "Mengatur koefisien kalibrasi skala dan offset sensor dengan riwayat penerapan",
  "Meninjau rekomendasi AI, peramalan tren, evaluasi MAE, dan anomali beban aerator",
  "Mengekspor laporan historis kualitas air dan konsumsi energi ke CSV, Excel, dan PDF",
];

const HUB_NODES = [
  { icon: Radio, title: "Logger Kolam", desc: "Probe air & meter listrik mencatat pembacaan berkala setiap 30 detik." },
  { icon: Smartphone, title: "Portal Web & Ponsel", desc: "Akses responsif di desktop maupun antarmuka sederhana tepi tambak." },
  { icon: Brain, title: "Analitik & Threshold", desc: "Evaluasi otomatis kondisi air, proyeksi AI, dan penggunaan daya aerator." },
  { icon: MessageCircle, title: "WhatsApp & Logbook", desc: "Peringatan dini, konfirmasi ACK operator, serta catatan operasional terstruktur." },
];

export default function SolusiPage() {
  const { t } = usePreferences();

  return (
    <PublicShell>
      <section className="public-subhero public-wave-bg" aria-labelledby="solusi-title">
        <div className="public-container public-subhero-inner">
          <div className="public-subhero-copy">
            <span className="public-eyebrow">
              <Users size={15} aria-hidden="true" />
              <Text>Solusi Peran EBII</Text>
            </span>
            <h1 id="solusi-title">
              <Text>Dirancang sesuai peran</Text>{" "}
              <span className="public-accent">
                <Text>Petambak dan Admin Mitra.</Text>
              </span>
            </h1>
            <p>
              <Text>
                Operator di tepi kolam membutuhkan tampilan ringkas dan cepat dibaca, sementara koordinator mitra memerlukan kendali perangkat, threshold, serta ekspor laporan lintas tambak.
              </Text>
            </p>
            <div className="public-actions">
              <Link href="/guest" className="public-button">
                <Text>Coba Demo Tamu</Text>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/login" className="public-button public-button-outline">
                <Text>Masuk Dashboard</Text>
              </Link>
            </div>
          </div>

          <figure className="public-subhero-media">
            <Image
              src="/images/farmer-pond-monitoring.webp"
              alt={t("Ilustrasi operator tambak memeriksa data pemantauan air menggunakan ponsel")}
              width={1280}
              height={960}
              unoptimized
              loading="eager"
              fetchPriority="high"
            />
          </figure>
        </div>
      </section>

      <section className="public-section" aria-labelledby="role-compare-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <ShieldCheck size={15} aria-hidden="true" />
              <Text>Pemisahan Hak Akses</Text>
            </span>
            <h2 id="role-compare-title">
              <Text>Alur kerja jelas untuk</Text>{" "}
              <span className="public-accent">
                <Text>setiap tanggung jawab.</Text>
              </span>
            </h2>
          </div>

          <div className="public-spec-grid">
            <article id="petambak" className="public-spec-card">
              <span className="public-eyebrow">
                <Smartphone size={14} aria-hidden="true" />
                <Text>Peran Petambak</Text>
              </span>
              <h3 style={{ marginTop: 14 }}>
                <Text>Ringkas di lapangan, cepat ditindaklanjuti</Text>
              </h3>
              <ul className="public-bullet-list">
                {FARMER_CAPABILITIES.map((item) => (
                  <li key={item}>
                    <CheckCircle2 className="public-check-icon" size={18} aria-hidden="true" />
                    <span>
                      <Text>{item}</Text>
                    </span>
                  </li>
                ))}
              </ul>
            </article>

            <article id="admin" className="public-spec-card">
              <span className="public-eyebrow">
                <ClipboardList size={14} aria-hidden="true" />
                <Text>Peran Admin Mitra</Text>
              </span>
              <h3 style={{ marginTop: 14 }}>
                <Text>Kendali terpusat lintas tambak &amp; logger</Text>
              </h3>
              <ul className="public-bullet-list">
                {ADMIN_CAPABILITIES.map((item) => (
                  <li key={item}>
                    <CheckCircle2 className="public-check-icon" size={18} aria-hidden="true" />
                    <span>
                      <Text>{item}</Text>
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="public-section public-section-tinted" aria-labelledby="hub-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Zap size={15} aria-hidden="true" />
              <Text>Ekosistem Terintegrasi</Text>
            </span>
            <h2 id="hub-title">
              <Text>Empat simpul utama</Text>{" "}
              <span className="public-accent">
                <Text>operasional budidaya.</Text>
              </span>
            </h2>
          </div>

          <div className="public-hub-grid">
            {HUB_NODES.map((node) => {
              const Icon = node.icon;
              return (
                <article className="public-hub-card" key={node.title}>
                  <span className="public-card-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>
                    <Text>{node.title}</Text>
                  </h3>
                  <p>
                    <Text>{node.desc}</Text>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="public-section public-wave-bg" aria-labelledby="solusi-cta-title">
        <div className="public-container public-section-heading" style={{ marginBottom: 0 }}>
          <h2 id="solusi-cta-title">
            <Text>Siap meninjau spesifikasi sensor &amp; panduan kualitas air?</Text>
          </h2>
          <div className="public-actions" style={{ justifyContent: "center" }}>
            <Link href="/teknologi" className="public-button">
              <Text>Spesifikasi Teknologi</Text>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/panduan" className="public-button public-button-outline">
              <Text>Panduan Kualitas Air</Text>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
