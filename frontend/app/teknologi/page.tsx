"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Brain, CheckCircle2, Cpu, Leaf, Radio, ShieldCheck, Wifi, Zap } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { IOT_METER_SPECS, IOT_SENSOR_SPECS } from "@/lib/publicContent";

export default function TeknologiPage() {
  const { t } = usePreferences();

  return (
    <PublicShell>
      <section className="public-subhero public-wave-bg" aria-labelledby="tech-title">
        <div className="public-container public-subhero-inner">
          <div className="public-subhero-copy">
            <span className="public-eyebrow">
              <Cpu size={15} aria-hidden="true" />
              <Text>Teknologi EBII</Text>
            </span>
            <h1 id="tech-title">
              <Text>Telemetri IoT, analitik AI, dan</Text>{" "}
              <span className="public-accent">
                <Text>audit energi yang transparan.</Text>
              </span>
            </h1>
            <p>
              <Text>
                Setiap pembacaan air dan listrik diproses dengan protokol aman 30 detik, validasi anti-duplikasi, kalibrasi terkontrol, serta evaluasi statistik yang dapat diaudit.
              </Text>
            </p>
            <div className="public-actions">
              <Link href="/guest" className="public-button">
                <Text>Lihat Demo Interaktif</Text>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/panduan" className="public-button public-button-outline">
                <Text>Panduan Kualitas Air</Text>
              </Link>
            </div>
          </div>

          <figure className="public-subhero-media">
            <Image
              src="/images/iot-probe-illustration.webp"
              alt={t("Ilustrasi perangkat probe sensor kualitas air dan kotak telemetri IoT EBII")}
              width={1280}
              height={960}
              unoptimized
              loading="eager"
              fetchPriority="high"
            />
          </figure>
        </div>
      </section>

      <section id="spesifikasi" className="public-section" aria-labelledby="specs-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Radio size={15} aria-hidden="true" />
              <Text>Parameter Telemetri</Text>
            </span>
            <h2 id="specs-title">
              <Text>Delapan parameter air &amp;</Text>{" "}
              <span className="public-accent">
                <Text>enam pembacaan meter listrik.</Text>
              </span>
            </h2>
          </div>

          <div className="public-spec-grid">
            <article className="public-spec-card">
              <h3>
                <Text>Sensor Kualitas Air &amp; Sinyal</Text>
              </h3>
              <ul className="public-spec-list">
                {IOT_SENSOR_SPECS.map((spec) => (
                  <li key={spec.name}>
                    <div>
                      <strong>
                        <Text>{spec.name}</Text>
                      </strong>
                      <p>
                        <Text>{spec.detail}</Text>
                      </p>
                    </div>
                    <span>{spec.unit}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="public-spec-card">
              <h3>
                <Text>Meter Kelistrikan Aerator</Text>
              </h3>
              <ul className="public-spec-list">
                {IOT_METER_SPECS.map((spec) => (
                  <li key={spec.name}>
                    <div>
                      <strong>
                        <Text>{spec.name}</Text>
                      </strong>
                      <p>
                        <Text>{spec.detail}</Text>
                      </p>
                    </div>
                    <span>{spec.unit}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="public-section public-section-tinted" aria-labelledby="protocol-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Wifi size={15} aria-hidden="true" />
              <Text>Arsitektur Pengiriman</Text>
            </span>
            <h2 id="protocol-title">
              <Text>Keandalan data dari</Text>{" "}
              <span className="public-accent">
                <Text>tepi kolam hingga basis data.</Text>
              </span>
            </h2>
          </div>

          <div className="public-card-grid-3">
            {[
              {
                icon: Wifi,
                title: "MQTT over WSS & HTTPS",
                desc: "Mendukung penerimaan instan via broker WebSocket terenkripsi (wss://) maupun fallback HTTPS POST (/api/iot/telemetry) setiap 30 detik.",
              },
              {
                icon: ShieldCheck,
                title: "Anti-Duplikasi & Tanpa Rekaan",
                desc: "Pengiriman ulang buffer offline disaring otomatis tanpa menambah riwayat ganda, dan sensor yang gagal baca tetap berstatus Belum ada data.",
              },
              {
                icon: Zap,
                title: "Kalibrasi & Kontrol Brush",
                desc: "Koreksi multiplier dan offset tercatat dengan jejak waktu, dilengkapi perintah pembersih brush yang memiliki interval pengaman.",
              },
            ].map((item) => {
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

      <section id="ai" className="public-section" aria-labelledby="ai-module-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Brain size={15} aria-hidden="true" />
              <Text>Analitik &amp; Kecerdasan Buatan</Text>
            </span>
            <h2 id="ai-module-title">
              <Text>Tiga ruang AI yang terpisah tegas</Text>{" "}
              <span className="public-accent">
                <Text>agar mudah diaudit.</Text>
              </span>
            </h2>
          </div>

          <div className="public-card-grid-3">
            <article className="public-card">
              <h3>
                <Text>Rekomendasi Aturan</Text>
              </h3>
              <p>
                <Text>Memberi panduan tindakan operasional berdasarkan perbandingan langsung pembacaan sensor aktif terhadap threshold kolam.</Text>
              </p>
            </article>
            <article className="public-card">
              <h3>
                <Text>Prediksi Kondisi Terkini</Text>
              </h3>
              <p>
                <Text>Memperkirakan kondisi parameter pada snapshot aktif dengan menyertakan status model secara jujur tanpa angka kepercayaan buatan.</Text>
              </p>
            </article>
            <article className="public-card">
              <h3>
                <Text>Peramalan Time-Series</Text>
              </h3>
              <p>
                <Text>Menghitung proyeksi 30 menit hingga 6 hari ke depan dan mengukur akurasi lewat kesalahan absolut rata-rata (MAE) pada 25% data uji kronologis.</Text>
              </p>
            </article>
          </div>
        </div>
      </section>

      <section id="energi" className="public-section public-section-tinted" aria-labelledby="energy-title">
        <div className="public-container public-split-grid">
          <div className="public-split-copy">
            <span className="public-eyebrow">
              <Leaf size={15} aria-hidden="true" />
              <Text>Efisiensi Energi &amp; Karbon</Text>
            </span>
            <h2 id="energy-title">
              <Text>Aerator Intelligence &amp;</Text>{" "}
              <span className="public-accent">
                <Text>pemantauan CO₂e.</Text>
              </span>
            </h2>
            <p>
              <Text>
                Selain menjaga oksigen terlarut, EBII mengukur perilaku kelistrikan kincir agar pemborosan daya dan gangguan motor terdeteksi sejak awal.
              </Text>
            </p>
          </div>

          <div className="public-spec-card">
            <ul className="public-bullet-list" style={{ marginBlock: 0 }}>
              {[
                "Menghitung selisih kWh meter kumulatif sesuai jam operasi dan jadwal aerasi",
                "Mendeteksi beban berlebih, beban terlampau rendah, atau peralatan menyala di luar jadwal",
                "Menghitung biaya listrik dan estimasi jejak karbon (CO₂e) menggunakan faktor emisi terkonfigurasi",
                "Menampilkan status operasional berbasis data meter nyata tanpa persentase klaim semu",
              ].map((item) => (
                <li key={item}>
                  <CheckCircle2 className="public-check-icon" size={18} aria-hidden="true" />
                  <span>
                    <Text>{item}</Text>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
