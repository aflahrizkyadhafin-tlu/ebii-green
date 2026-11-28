"use client";

import Link from "next/link";
import { Globe } from "lucide-react";
import BrandLogo from "./BrandLogo";
import { Text } from "./PreferencesProvider";

const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
const siteHost = rawSiteUrl && /^https:\/\/[^/\s?#]+$/.test(rawSiteUrl) ? rawSiteUrl.slice(8) : "ebii.sivia.id";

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
              {siteHost}
            </span>
          </div>

          <div className="public-footer-col">
            <h2>
              <Text>Platform</Text>
            </h2>
            <Link href="/tentang">
              <Text>Tentang EBII</Text>
            </Link>
            <Link href="/fitur">
              <Text>Jelajah Fitur</Text>
            </Link>
            <Link href="/monitoring/sensor">
              <Text>Monitoring Demo</Text>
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
            <Link href="/fitur/rekomendasi-ai">
              <Text>Rekomendasi &amp; AI</Text>
            </Link>
            <Link href="/fitur/prediksi-peramalan">
              <Text>Prediksi &amp; Peramalan</Text>
            </Link>
            <Link href="/teknologi#energi">
              <Text>Aerator &amp; Jejak Karbon</Text>
            </Link>
          </div>

          <div className="public-footer-col">
            <h2>
              <Text>Panduan</Text>
            </h2>
            <Link href="/panduan">
              <Text>Panduan Kualitas Air</Text>
            </Link>
            <Link href="/monitoring/grafik">
              <Text>Grafik &amp; Parameter</Text>
            </Link>
            <Link href="/faq">
              <Text>Pertanyaan Umum (FAQ)</Text>
            </Link>
            <Link href="/kontak">
              <Text>Onboarding Mitra</Text>
            </Link>
          </div>
        </div>

        <div className="public-footer-bottom">
          <p>
            © {new Date().getFullYear()} EBII Green System · PT Sivia Teknologi Indonesia ·{" "}
            <Text>Pemantauan kualitas air dan efisiensi energi budidaya perairan.</Text>
          </p>
          <p>
            <Text>Guest Mode menggunakan data simulasi. Foto bersifat ilustratif.</Text>
          </p>
        </div>
      </div>
    </footer>
  );
}
