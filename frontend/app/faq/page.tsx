"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, HelpCircle, Search } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { FAQ_ITEMS, type FaqItem } from "@/lib/publicContent";

const EXTRA_FAQS: FaqItem[] = [
  {
    id: "faq-whatsapp",
    category: "platform",
    question: "Bagaimana notifikasi peringatan WhatsApp bekerja?",
    answer: "Nomor WhatsApp terdaftar dapat menerima peringatan saat parameter melewati threshold kolam, membalas konfirmasi ACK, serta meminta ringkasan kondisi kolam terbaru.",
  },
  {
    id: "faq-simple-view",
    category: "platform",
    question: "Apa perbedaan Tampilan Sederhana dan Tampilan Detail bagi Petambak?",
    answer: "Tampilan Sederhana dirancang ringkas untuk browser ponsel di tepi tambak dengan tombol navigasi besar dan ringkasan inti, sedangkan Tampilan Detail membuka grafik riwayat, AI, dan logbook lengkap.",
  },
];

const ALL_FAQS: FaqItem[] = [...FAQ_ITEMS, ...EXTRA_FAQS];

const CATEGORIES: readonly [string, string][] = [
  ["all", "Semua topik"],
  ["platform", "Platform & Akses"],
  ["iot", "IoT & Telemetri"],
  ["parameter", "Parameter Air"],
  ["ai-energi", "AI & Energi"],
];

export default function FaqPage() {
  const { t } = usePreferences();
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const items = ALL_FAQS.filter((item) => {
    const matchCategory = category === "all" || item.category === category;
    if (!matchCategory) return false;
    if (!needle) return true;
    return (
      item.question.toLowerCase().includes(needle) ||
      item.answer.toLowerCase().includes(needle) ||
      t(item.question).toLowerCase().includes(needle) ||
      t(item.answer).toLowerCase().includes(needle)
    );
  });

  return (
    <PublicShell>
      <section className="public-subhero public-wave-bg" aria-labelledby="faq-page-title">
        <div className="public-container public-section-heading" style={{ marginBottom: 0 }}>
          <span className="public-eyebrow">
            <HelpCircle size={15} aria-hidden="true" />
            <Text>Pusat Bantuan EBII</Text>
          </span>
          <h1 id="faq-page-title">
            <Text>Pertanyaan yang sering</Text>{" "}
            <span className="public-accent">
              <Text>diajukan pengguna.</Text>
            </span>
          </h1>
          <p>
            <Text>
              Temukan penjelasan teknis seputar perangkat logger, evaluasi AI, kelistrikan aerator, hingga tata cara akses dashboard.
            </Text>
          </p>

          <div style={{ maxWidth: 460, margin: "26px auto 0", textAlign: "left" }}>
            <label htmlFor="faq-search" style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
              <Text>Cari topik pertanyaan</Text>
            </label>
            <div className="public-input-wrap">
              <Search aria-hidden="true" />
              <input
                id="faq-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("Contoh: MQTT, sensor, MAE, WhatsApp...")}
                className="public-input"
                style={{ paddingRight: 18 }}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="public-section" aria-labelledby="faq-list-title">
        <div className="public-container">
          <h2 id="faq-list-title" style={{ textAlign: "center", marginBottom: 24 }}>
            <Text>Daftar Tanya Jawab</Text>
          </h2>

          <div className="public-filter" role="group" aria-label={t("Kategori pertanyaan")}>
            {CATEGORIES.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}>
                <Text>{label}</Text>
              </button>
            ))}
          </div>

          {items.length > 0 ? (
            <div className="public-faq-list">
              {items.map((item) => (
                <details className="public-faq-item" key={item.id}>
                  <summary>
                    <span>
                      <Text>{item.question}</Text>
                    </span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <div className="public-faq-answer">
                    <Text>{item.answer}</Text>
                  </div>
                </details>
              ))}
            </div>
          ) : (
            <p className="public-disclaimer">
              <Text>Belum ada pertanyaan yang cocok dengan kata kunci pencarian Anda.</Text>
            </p>
          )}

          <div className="public-actions" style={{ justifyContent: "center" }}>
            <Link href="/kontak" className="public-button">
              <Text>Persiapan Onboarding Mitra</Text>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/guest" className="public-button public-button-outline">
              <Text>Lihat Demo Tamu</Text>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
