"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Database, Lock, ShieldCheck, Waves } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { EBII_VALUES } from "@/lib/publicContent";

export default function TentangPage() {
  const { t } = usePreferences();

  return (
    <PublicShell>
      <section className="public-subhero public-wave-bg" aria-labelledby="about-title">
        <div className="public-container public-subhero-inner">
          <div className="public-subhero-copy">
            <span className="public-eyebrow">
              <Waves size={15} aria-hidden="true" />
              <Text>Tentang EBII Green System</Text>
            </span>
            <h1 id="about-title">
              <Text>Menghubungkan data kolam hingga</Text>{" "}
              <span className="public-accent">
                <Text>keputusan budidaya berkelanjutan.</Text>
              </span>
            </h1>
            <p>
              <Text>
                EBII Green System adalah bagian dari PT Sivia Teknologi Indonesia yang menghadirkan pemantauan kualitas air dan kelistrikan aerator berbasis data nyata—tanpa angka sintetis—agar mitra dan petambak mengambil tindakan lebih dini.
              </Text>
            </p>
            <div className="public-actions">
              <Link href="/solusi" className="public-button">
                <Text>Lihat Solusi Peran</Text>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/kontak" className="public-button public-button-outline">
                <Text>Panduan Onboarding</Text>
              </Link>
            </div>
          </div>

          <figure className="public-subhero-media">
            <Image
              src="/images/aquaculture-hero.webp"
              alt={t("Ilustrasi kolam budidaya dengan aerator dan lingkungan tropis")}
              width={1280}
              height={960}
              unoptimized
              loading="eager"
              fetchPriority="high"
            />
          </figure>
        </div>
      </section>

      <section className="public-section" aria-labelledby="values-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <ShieldCheck size={15} aria-hidden="true" />
              <Text>Prinsip Kerja Sistem</Text>
            </span>
            <h2 id="values-title">
              <Text>Enam pilar T-A-N-G-G-U</Text>{" "}
              <span className="public-accent">
                <Text>di balik EBII.</Text>
              </span>
            </h2>
          </div>

          <div className="public-values-grid">
            {EBII_VALUES.map((val) => (
              <article className="public-value-card" key={val.title}>
                <span className="public-value-letter" aria-hidden="true">
                  {val.code}
                </span>
                <h3>
                  <Text>{val.title}</Text>
                </h3>
                <span className="public-value-sub">
                  <Text>{val.subtitle}</Text>
                </span>
                <p>
                  <Text>{val.description}</Text>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="public-section public-section-tinted" aria-labelledby="security-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Lock size={15} aria-hidden="true" />
              <Text>Keamanan &amp; Tata Kelola Data</Text>
            </span>
            <h2 id="security-title">
              <Text>Pemisahan tegas antara</Text>{" "}
              <span className="public-accent">
                <Text>mode publik dan operasional.</Text>
              </span>
            </h2>
          </div>

          <div className="public-spec-grid">
            <article className="public-spec-card">
              <h3>
                <Text>Integritas Pembacaan Sensor</Text>
              </h3>
              <ul className="public-bullet-list" style={{ marginBottom: 0 }}>
                {[
                  "Kegagalan pembacaan tetap ditampilkan sebagai Belum ada data tanpa angka pengganti",
                  "Waktu pengukuran sensor dijaga tetap presisi memakai penanda waktu perekaman aktual",
                  "Evaluasi model peramalan diukur dengan MAE kronologis terhadap baseline yang jelas",
                ].map((item) => (
                  <li key={item}>
                    <CheckCircle2 className="public-check-icon" size={18} aria-hidden="true" />
                    <span>
                      <Text>{item}</Text>
                    </span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="public-spec-card">
              <h3>
                <Text>Keamanan Sesi &amp; Hak Akses</Text>
              </h3>
              <ul className="public-bullet-list" style={{ marginBottom: 0 }}>
                {[
                  "Otentikasi terverifikasi database menggunakan sesi HttpOnly terproteksi",
                  "Setiap akun hanya mengakses tambak, kolam, dan perangkat dalam cakupannya",
                  "Halaman Mode Tamu terisolasi penuh memakai contoh bernotasi Data Demo",
                ].map((item) => (
                  <li key={item}>
                    <Database className="public-check-icon" size={18} aria-hidden="true" />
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
    </PublicShell>
  );
}
