"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ExternalLink, Fish, Info, Leaf } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import {
  formatGuideBand,
  GUIDE_PARAMETERS,
  GUIDE_PROFILES,
  GUIDE_SOURCES,
  TECHNICAL_GUIDE,
  guideBands,
  type GuideParameter,
} from "@/lib/water-quality-guide";

const PARAM_KEYS: GuideParameter[] = ["temperature", "ph", "do", "salinity", "ammonia", "nitrite", "nitrate"];

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export default function PanduanPage() {
  const { t, language } = usePreferences();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const urlHash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.replace(/^#/, ""),
    () => ""
  );

  const selectedProfileId =
    chosenId ?? (GUIDE_PROFILES.some((item) => item.id === urlHash) ? urlHash : GUIDE_PROFILES[0].id);

  const profile = GUIDE_PROFILES.find((item) => item.id === selectedProfileId) ?? GUIDE_PROFILES[0];
  const locale = language === "id" ? "id-ID" : "en-US";
  const formatBands = (bands: ReturnType<typeof guideBands>[number]) =>
    bands.length ? bands.map((band) => formatGuideBand(band, 1, locale)).join(" / ") : "—";

  return (
    <PublicShell>
      <section className="public-subhero public-wave-bg" aria-labelledby="panduan-title">
        <div className="public-container public-section-heading" style={{ marginBottom: 0 }}>
          <span className="public-eyebrow">
            <BookOpen size={15} aria-hidden="true" />
            <Text>Panduan Kualitas Air &amp; Komoditas</Text>
          </span>
          <h1 id="panduan-title">
            <Text>Rujukan kualitas air berdasarkan</Text>{" "}
            <span className="public-accent">
              <Text>literatur budidaya.</Text>
            </span>
          </h1>
          <p>
            <Text>
              Bandingkan pita pemantauan Ideal, Normal, Waspada, dan Kritis untuk empat komoditas utama. Panduan ini bersifat rujukan edukasi dan operasional; alarm dashboard tetap mengikuti threshold per kolam yang diatur admin.
            </Text>
          </p>

          <div className="public-filter" style={{ marginTop: 28, marginBottom: 0 }} role="group" aria-label={t("Pilih profil komoditas")}>
            {GUIDE_PROFILES.map((item) => (
              <button
                key={item.id}
                id={item.id}
                type="button"
                aria-pressed={profile.id === item.id}
                onClick={() => setChosenId(item.id)}
              >
                <Fish size={15} aria-hidden="true" style={{ display: "inline", marginRight: 6, verticalAlign: "-2px" }} />
                <Text>{item.name}</Text>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="public-section" aria-labelledby="profile-detail-title">
        <div className="public-container">
          <div className="public-spec-card" style={{ marginBottom: 28 }}>
            <div className="public-preview-head" style={{ marginBottom: 10 }}>
              <h2 id="profile-detail-title" style={{ fontSize: "1.5rem" }}>
                <Text>{profile.name}</Text> · <em style={{ fontWeight: 500 }}>{profile.species}</em>
              </h2>
              <span className="public-band-pill">
                <Text>{profile.scope}</Text>
              </span>
            </div>
            <p>
              <Text>{profile.note}</Text>
            </p>
          </div>

          <div className="public-guide-table-wrap">
            <table className="public-guide-table">
              <thead>
                <tr>
                  <th>
                    <Text>Parameter</Text>
                  </th>
                  <th>
                    <Text>Ideal</Text>
                  </th>
                  <th>
                    <Text>Normal</Text>
                  </th>
                  <th>
                    <Text>Waspada</Text>
                  </th>
                  <th>
                    <Text>Kritis</Text>
                  </th>
                  <th>
                    <Text>Catatan &amp; Rujukan</Text>
                  </th>
                </tr>
              </thead>
              <tbody>
                {PARAM_KEYS.map((key) => {
                  const meta = GUIDE_PARAMETERS[key];
                  const rule = profile.rules[key];
                  const bands = guideBands(rule, meta.domain);
                  return (
                    <tr key={key}>
                      <td>
                        <strong>
                          <Text>{meta.label}</Text>
                        </strong>
                        <div>
                          <small>{meta.unit}</small>
                        </div>
                      </td>
                      <td>
                        <span className="public-band-pill">{formatBands(bands[0])}</span>
                      </td>
                      <td>{formatBands(bands[1])}</td>
                      <td>{formatBands(bands[2])}</td>
                      <td>{formatBands(bands[3])}</td>
                      <td>
                        <p style={{ marginBottom: 6 }}>
                          <Text>{rule.reference}</Text>
                        </p>
                        <small>
                          <Text>{meta.action}</Text>
                        </small>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="public-section public-section-tinted" aria-labelledby="tech-guide-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Leaf size={15} aria-hidden="true" />
              <Text>Parameter Teknis &amp; Aerator</Text>
            </span>
            <h2 id="tech-guide-title">
              <Text>Rujukan sinyal perangkat &amp;</Text>{" "}
              <span className="public-accent">
                <Text>kelistrikan aerator.</Text>
              </span>
            </h2>
          </div>

          <div className="public-guide-table-wrap">
            <table className="public-guide-table">
              <thead>
                <tr>
                  <th>
                    <Text>Parameter</Text>
                  </th>
                  <th>
                    <Text>Ideal</Text>
                  </th>
                  <th>
                    <Text>Normal</Text>
                  </th>
                  <th>
                    <Text>Waspada</Text>
                  </th>
                  <th>
                    <Text>Kritis</Text>
                  </th>
                  <th>
                    <Text>Keterangan Operasional</Text>
                  </th>
                </tr>
              </thead>
              <tbody>
                {TECHNICAL_GUIDE.map((item) => (
                  <tr key={item.key}>
                    <td>
                      <strong>
                        <Text>{item.label}</Text>
                      </strong>
                      <div>
                        <small>{item.unit}</small>
                      </div>
                    </td>
                    <td>
                      <Text>{item.categories[0]}</Text>
                    </td>
                    <td>
                      <Text>{item.categories[1]}</Text>
                    </td>
                    <td>
                      <Text>{item.categories[2]}</Text>
                    </td>
                    <td>
                      <Text>{item.categories[3]}</Text>
                    </td>
                    <td>
                      <Text>{item.note}</Text>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="public-section" aria-labelledby="sources-title">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">
              <Info size={15} aria-hidden="true" />
              <Text>Daftar Pustaka Rujukan</Text>
            </span>
            <h2 id="sources-title">
              <Text>Sumber resmi panduan</Text>{" "}
              <span className="public-accent">
                <Text>EBII Green System.</Text>
              </span>
            </h2>
          </div>

          <ul className="public-source-list">
            {Object.entries(GUIDE_SOURCES).map(([key, source]) => (
              <li key={key}>
                <a href={source.url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <span>
                    <Text>{source.title}</Text>
                  </span>
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>

          <div className="public-actions" style={{ justifyContent: "center" }}>
            <Link href="/guest" className="public-button">
              <Text>Coba Simulasi Parameter di Demo Tamu</Text>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
