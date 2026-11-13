"use client";

import Link from "next/link";
import { Globe } from "lucide-react";
import BrandLogo from "./BrandLogo";
import { Text } from "./PreferencesProvider";

export default function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-container">
        <div className="public-footer-grid">
          <div>
            <BrandLogo className="public-logo" />
            <p className="public-footer-desc">
              <Text>
                Ekosistem budidaya ikan dan udang berbasis pemantauan kualitas air real-time, analitik AI, serta efisiensi energi aerator.
              </Text>
            </p>
            <p className="public-footer-company">
              <Text>EBII Green System adalah bagian dari PT Sivia Teknologi Indonesia.</Text>
            </p>
            <span className="public-footer-domain">
              <Globe size={14} aria-hidden="true" />
              ebii.sivia.id
            </span>
          </div>

          <div className="public-footer-col">
            <h2>
              <Text>Platform</Text>
            </h2>
            <Link href="/solusi">
              <Text>Solusi Petambak &amp; Mitra</Text>
            </Link>
            <Link href="/guest">
              <Text>Demo Tamu</Text>
            </Link>
            <Link href="/login">
              <Text>Masuk Dashboard</Text>
            </Link>
          </div>

          <div className="public-footer-col">
            <h2>
              <Text>Teknologi</Text>
            </h2>
            <Link href="/teknologi">
              <Text>Sensor IoT &amp; Logger</Text>
            </Link>
            <Link href="/teknologi#ai">
              <Text>Prediksi &amp; Peramalan AI</Text>
            </Link>
            <Link href="/teknologi#energi">
              <Text>Aerator &amp; Jejak Karbon</Text>
            </Link>
          </div>

          <div className="public-footer-col">
            <h2>
              <Text>Panduan &amp; Bantuan</Text>
            </h2>
            <Link href="/panduan">
              <Text>Panduan Kualitas Air</Text>
            </Link>
            <Link href="/tentang">
              <Text>Tentang EBII</Text>
            </Link>
            <Link href="/faq">
              <Text>Pertanyaan Umum (FAQ)</Text>
            </Link>
          </div>

          <div className="public-footer-col">
            <h2>
              <Text>Akses &amp; Kanal</Text>
            </h2>
            <Link href="/kontak">
              <Text>Onboarding Mitra</Text>
            </Link>
            <p>
              <Text>
                Telemetri: MQTT over WSS &amp; HTTPS 30 detik. Notifikasi peringatan &amp; ringkasan operasional via WhatsApp.
              </Text>
            </p>
          </div>
        </div>

        <div className="public-footer-bottom">
          <p>
            © {new Date().getFullYear()} EBII Green System · PT Sivia Teknologi Indonesia ·{" "}
            <Text>Pemantauan kualitas air dan efisiensi energi budidaya perairan.</Text>
          </p>
          <p>
            <Text>Akses operasional tersedia khusus untuk akun mitra dan petambak terdaftar.</Text>
          </p>
        </div>
      </div>
    </footer>
  );
}
