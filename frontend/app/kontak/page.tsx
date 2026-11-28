"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardCheck, ShieldCheck } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";

const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
const siteHost = rawSiteUrl && /^https:\/\/[^/\s?#]+$/.test(rawSiteUrl) ? rawSiteUrl.slice(8) : "ebii.sivia.id";

const PREP_ITEMS = [
  {
    id: "ponds",
    title: "Daftar kolam, luas, dan komoditas budidaya",
    detail: "Tentukan nama kolam serta profil komoditas awal (Nila Tawar, Nila Salin, Lele, atau Vaname Payau).",
  },
  {
    id: "device",
    title: "Titik penempatan probe & koneksi jaringan tambak",
    detail: "Pastikan lokasi kotak telemetri menjangkau Wi-Fi lokal atau sinyal seluler untuk kirim data setiap 30 detik.",
  },
  {
    id: "power",
    title: "Spesifikasi panel aerator & meter kelistrikan",
    detail: "Catat tegangan nominal (Un), arus kerja kincir, serta jadwal operasional normal untuk deteksi anomali.",
  },
  {
    id: "users",
    title: "Nomor HP aktif untuk login dan peringatan WhatsApp",
    detail: "Pisahkan daftar operator kolam (Petambak) dan pengelola penuh (Admin Mitra) sebelum registrasi akun.",
  },
] as const;

export default function KontakPage() {
  const { t } = usePreferences();
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  return (
    <PublicShell>
      <section className="public-subhero public-wave-bg" aria-labelledby="kontak-title">
        <div className="public-container public-subhero-inner">
          <div className="public-subhero-copy">
            <span className="public-eyebrow">
              <ClipboardCheck size={15} aria-hidden="true" />
              <Text>Onboarding Mitra EBII</Text>
            </span>
            <h1 id="kontak-title">
              <Text>Siapkan tambak Anda untuk</Text>{" "}
              <span className="public-accent">
                <Text>pemantauan terhubung.</Text>
              </span>
            </h1>
            <p>
              <Text>
                Pendaftaran akun pengguna dan pairing perangkat logger dilakukan langsung oleh Admin Mitra atau koordinator proyek Anda tanpa formulir publik terbuka, sehingga isolasi data setiap tambak tetap terjaga.
              </Text>
            </p>
            <div className="public-actions">
              <Link href="/login" className="public-button">
                <Text>Masuk Dashboard</Text>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/guest" className="public-button public-button-outline">
                <Text>Jelajahi Demo Tamu</Text>
              </Link>
            </div>
          </div>

          <figure className="public-subhero-media">
            <Image
              src="/images/farmer-pond-monitoring.webp"
              alt={t("Petambak memeriksa kondisi kolam melalui perangkat seluler")}
              width={1280}
              height={960}
              unoptimized
              loading="eager"
              fetchPriority="high"
            />
          </figure>
        </div>
      </section>

      <section className="public-section" aria-labelledby="prep-title">
        <div className="public-container public-split-grid">
          <div className="public-split-copy">
            <span className="public-eyebrow">
              <ShieldCheck size={15} aria-hidden="true" />
              <Text>Checklist Persiapan</Text>
            </span>
            <h2 id="prep-title">
              <Text>Empat hal yang perlu</Text>{" "}
              <span className="public-accent">
                <Text>disiapkan sebelum aktivasi.</Text>
              </span>
            </h2>
            <p>
              <Text>
                Gunakan daftar periksa interaktif di samping untuk memverifikasi kelengkapan data kolam bersama tim teknis atau admin mitra Anda.
              </Text>
            </p>
            <div className="public-note-banner">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>
                {checkedIds.length} / {PREP_ITEMS.length} · <Text>poin kesiapan ditandai selesai</Text>
              </span>
            </div>
            <ul className="public-bullet-list">
              {[
                `Endpoint telemetri: HTTPS POST /api/iot/telemetry dan wss://${siteHost}/mqtt`,
                "Rujukan awal threshold dapat disesuaikan dari Panduan Kualitas Air EBII",
                "Akses operasional selalu menggunakan otentikasi nomor HP terdaftar dan password",
              ].map((line) => (
                <li key={line}>
                  <CheckCircle2 className="public-check-icon" size={18} aria-hidden="true" />
                  <span>
                    <Text>{line}</Text>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="public-spec-card">
            <h3>
              <Text>Daftar Periksa Kesiapan Tambak</Text>
            </h3>
            <div style={{ display: "grid", gap: 12 }}>
              {PREP_ITEMS.map((item) => {
                const isChecked = checkedIds.includes(item.id);
                return (
                  <label key={item.id} className="public-check-item">
                    <input type="checkbox" checked={isChecked} onChange={() => toggleItem(item.id)} />
                    <div>
                      <strong>
                        <Text>{item.title}</Text>
                      </strong>
                      <span>
                        <Text>{item.detail}</Text>
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
