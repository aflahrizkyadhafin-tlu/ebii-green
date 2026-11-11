"use client";

import { useState } from "react";
import Link from "next/link";
import { GUIDE_PARAMETERS, GUIDE_PROFILES, GUIDE_SOURCES, TECHNICAL_GUIDE, formatGuideBand, guideBands, type GuideParameter, type GuideRule } from "@/lib/water-quality-guide";
import { nitrogenValues } from "@/lib/nitrogen";
import { Text, usePreferences } from "./PreferencesProvider";

const categories = ["Ideal", "Normal", "Waspada", "Bahaya"];
const categoryStyles = ["text-teal-800 bg-teal-50", "text-slate-800 bg-slate-100", "text-amber-900 bg-amber-50", "text-red-800 bg-red-50"];
const sectionStyle = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5";
const cell = "px-3 py-3 align-top";

function Sources({ ids }: { ids: string[] }) {
  return <ul className="mt-2 space-y-1">{ids.map(id => <li key={id}><a href={GUIDE_SOURCES[id].url} target="_blank" rel="noreferrer" className="break-words text-xs font-semibold text-teal-800 underline underline-offset-2">{GUIDE_SOURCES[id].title}</a></li>)}</ul>;
}

export default function WaterQualityGuide() {
  const { t, language } = usePreferences();
  const [selected, setSelected] = useState(GUIDE_PROFILES[0].id);
  const [basis, setBasis] = useState("nitrogen");
  const profile = GUIDE_PROFILES.find(item => item.id === selected)!;
  const locale = language === "en" ? "en-GB" : "id-ID";
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 8 });
  const bounds = (rule: GuideRule, domain: readonly [number, number], factor = 1) => guideBands(rule, domain)
    .map(bands => bands.map(band => formatGuideBand(band, factor, locale)).join(` ${t("atau")} `) || "—");
  const parameters = (Object.keys(GUIDE_PARAMETERS) as GuideParameter[]).map(key => {
    const parameter = GUIDE_PARAMETERS[key], rule = profile.rules[key];
    let label = parameter.label, unit = parameter.unit, factor = 1;
    if (key === "ammonia" && basis === "nitrogen") { label = "Amonia tak terionisasi (NH₃-N)"; unit = "mg N/L"; factor = 14 / 17; }
    if (key === "nitrite" && basis === "compound") { label = "Nitrit (NO₂)"; unit = "mg NO₂/L"; factor = 46 / 14; }
    if (key === "nitrate" && basis === "compound") { label = "Nitrat (NO₃)"; unit = "mg NO₃/L"; factor = 62 / 14; }
    return { key, parameter, rule, label, unit, values: bounds(rule, parameter.domain, factor) };
  });
  const examplePh = profile.exampleSalinity >= 5 ? [7.8, 8, 8.3] : [7, 7.5, 8];

  return <div data-testid="water-quality-guide" data-profile={profile.id} data-basis={basis} className="mx-auto max-w-7xl space-y-5">
    <header>
      <h1 className="text-2xl font-bold text-slate-900"><Text>Panduan Kualitas Air</Text></h1>
      <p className="mt-2 text-sm text-slate-600"><Text>Rentang rujukan dan kategori tindak lanjut untuk pembesaran ikan dan udang.</Text></p>
    </header>
    <section className={sectionStyle} aria-label={t("Pilih komoditas budidaya")}>
      <label className="block text-sm font-semibold text-slate-700"><Text>Komoditas budidaya</Text>
        <select value={selected} onChange={event => setSelected(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 sm:max-w-lg">
          {GUIDE_PROFILES.map(item => <option key={item.id} value={item.id}>{t(item.name)}</option>)}
        </select>
      </label>
      <div className="mt-4 border-l-4 border-teal-600 pl-3" aria-live="polite">
        <h2 className="text-lg font-bold text-slate-900">{t(profile.name)}</h2>
        <p className="mt-1 text-sm text-slate-700">{t(profile.species)} · {t(profile.scope)}</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{t(profile.note)}</p>
      </div>
    </section>
    <section className={sectionStyle}>
      <h2 className="font-bold text-slate-900"><Text>Cara membaca kategori</Text></h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600"><Text>Kategori berikut merupakan interpretasi operasional EBII berdasarkan rentang pada rujukan. Angka sumber dan cakupannya tersedia pada penjelasan setiap parameter. Penyesuaian mempertimbangkan strain, ukuran, kepadatan, aklimatisasi, dan sistem budidaya.</Text></p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
        "Sasaran pemeliharaan dengan ruang aman operasional.", "Masih dalam pita pemeliharaan yang dipilih.",
        "Perlu pengukuran ulang dan evaluasi penyebab penyimpangan.", "Melewati pita pemantauan profil. Prioritaskan pemeriksaan dan tindak lanjut petugas.",
      ].map((description, index) => <div key={description} className={`rounded-xl p-3 ${categoryStyles[index]}`}><dt className="text-sm font-bold">{t(categories[index])}</dt><dd className="mt-1 text-xs leading-relaxed">{t(description)}</dd></div>)}</dl>
      <p className="mt-3 text-xs text-slate-600"><Text>x adalah nilai parameter pada satuan yang ditampilkan. Batas dengan ≤ atau ≥ mencakup angka tersebut. Kategori mempunyai rentang yang terpisah.</Text></p>
      <p className="mt-2 text-xs text-slate-600"><Text>Status dashboard mengikuti threshold kolam yang ditetapkan admin. Panduan ini menjadi rujukan saat meninjau threshold bersama petugas.</Text> <Link href="/dashboard/settings" className="font-semibold text-teal-800 underline"><Text>Lihat threshold kolam</Text></Link></p>
    </section>

    <section className={sectionStyle} aria-labelledby="water-guide-limits">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 id="water-guide-limits" className="text-lg font-bold text-slate-900"><Text>Batas per parameter air</Text></h2><p className="mt-1 text-xs text-slate-500">{t(profile.scope)}</p></div>
        <label className="text-xs font-semibold text-slate-700"><Text>Basis satuan nitrogen</Text>
          <select value={basis} onChange={event => setBasis(event.target.value)} className="mt-1 block min-h-11 max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="nitrogen">{t("Sebagai nitrogen (mg N/L)")}</option><option value="compound">{t("Sebagai NH₃, NO₂, NO₃")}</option>
          </select>
        </label>
      </div>
      <p className="mt-3 text-xs text-slate-600"><Text>Konversi satuan ditampilkan hingga delapan desimal. Gunakan bentuk kimia pada alat atau hasil laboratorium saat mencocokkan nilai.</Text></p>
      <div className="mt-4 hidden overflow-x-auto md:block" tabIndex={0} role="region" aria-label={t("Tabel batas kualitas air")}>
        <table className="w-full min-w-[820px] text-left text-sm text-slate-800">
          <thead className="bg-slate-50 text-xs"><tr><th scope="col" className={cell}><Text>Parameter dan satuan</Text></th>{categories.map((name, index) => <th key={name} scope="col" className={`${cell} ${categoryStyles[index]}`}>{t(name)}</th>)}</tr></thead>
          <tbody>{parameters.map(row => <tr key={row.key} data-parameter={row.key} className="border-b border-slate-200">
            <th scope="row" className={`${cell} min-w-40 font-semibold`}>{t(row.label)}<span className="mt-1 block text-xs font-normal text-slate-500">{row.unit}</span></th>
            {row.values.map((value, index) => <td key={index} className={`${cell} min-w-36 tabular-nums`}>{value}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <div className="mt-4 space-y-3 md:hidden">{parameters.map(row => <article key={row.key} data-parameter={row.key} className="rounded-xl border border-slate-200 p-3">
        <h3 className="font-bold text-slate-800">{t(row.label)} <span className="text-xs font-normal text-slate-500">({row.unit})</span></h3>
        <dl className="mt-3 grid grid-cols-2 gap-2">{row.values.map((value, index) => <div key={index} className={`min-w-0 rounded-lg p-2 ${categoryStyles[index]}`}><dt className="text-xs font-semibold">{t(categories[index])}</dt><dd className="mt-1 break-words text-sm tabular-nums">{value}</dd></div>)}</dl>
      </article>)}</div>
      <div className="mt-5 space-y-2">{parameters.map(row => <details key={row.key} className="rounded-xl border border-slate-200 p-3">
        <summary className="cursor-pointer text-sm font-semibold text-slate-800">{t("Penjelasan")} · {t(row.label)}</summary>
        <div className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600"><p>{t(row.parameter.note)}</p><p>{t(row.parameter.action)}</p><p><strong className="text-slate-700"><Text>Acuan rujukan</Text></strong> · {t(row.rule.reference)}</p></div>
        <Sources ids={row.rule.sources} />
      </details>)}</div>
    </section>

    <section className={sectionStyle} aria-labelledby="guide-tan-title">
      <h2 id="guide-tan-title" className="text-lg font-bold text-slate-900"><Text>TAN dan amonia tak terionisasi</Text></h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600"><Text>TAN = NH₃-N + NH₄-N. Fraksi NH₃ berubah mengikuti pH, suhu, dan salinitas. Batas TAN di bawah dihitung dari batas NH₃ pada profil terpilih menggunakan kesetimbangan amonia.</Text></p>
      <p className="mt-3 text-sm font-semibold text-teal-800">{t("Contoh pada suhu")} 28 °C · {t("Salinitas")} {profile.exampleSalinity} ppt · TAN (mg N/L)</p>
      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200" tabIndex={0} role="region" aria-label={t("Contoh batas TAN")}>
        <table className="w-full min-w-[740px] text-left text-sm text-slate-800"><thead className="bg-slate-50"><tr><th scope="col" className={cell}>pH</th>{categories.map(name => <th key={name} scope="col" className={cell}>{t(name)}</th>)}</tr></thead>
          <tbody>{examplePh.map(ph => {
            const factor = nitrogenValues({ values: { ammonia: 1, temperature: 28, ph, salinity: profile.exampleSalinity }, nitrogen: { ammoniaForm: "nh3" } }).tan!;
            return <tr key={ph} className="border-t border-slate-200"><th scope="row" className={cell}>{number(ph)}</th>{bounds(profile.rules.ammonia, GUIDE_PARAMETERS.ammonia.domain, factor).map((value, index) => <td key={index} className={cell}>{value}</td>)}</tr>;
          })}</tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-600"><Text>Contoh ini memakai kondisi yang tercantum pada judul tabel. Penilaian kolam menggunakan pH, suhu, salinitas, serta bentuk amonia dari sampel yang sama.</Text></p>
      <Sources ids={["ammonia"]} />
    </section>

    <section className={sectionStyle}>
      <h2 className="text-lg font-bold text-slate-900"><Text>Panduan perangkat dan kelistrikan</Text></h2>
      <p className="mt-2 text-sm text-slate-600"><Text>Acuan teknis berlaku untuk semua komoditas. Arus, daya, dan energi memakai kapasitas alat serta kebutuhan aerasi yang terverifikasi.</Text></p>
      <div className="mt-4 space-y-2">{TECHNICAL_GUIDE.map(row => <details key={row.key} data-technical-parameter={row.key} className="rounded-xl border border-slate-200 p-3">
        <summary className="cursor-pointer text-sm font-semibold text-slate-800">{t(row.label)} <span className="text-xs font-normal text-slate-500">({row.unit})</span></summary>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">{row.categories.map((value, index) => <div key={index} className={`min-w-0 rounded-lg p-3 ${categoryStyles[index]}`}><dt className="text-xs font-bold">{t(categories[index])}</dt><dd className="mt-1 break-words text-sm">{t(value)}</dd></div>)}</dl>
        <p className="mt-3 text-xs leading-relaxed text-slate-600">{t(row.note)}</p><Sources ids={row.sources} />
      </details>)}</div>
      <p className="mt-4 text-xs text-slate-500"><Text>Versi panduan</Text> · EBII 2026-11-12 · <Text>Cakupan pembesaran</Text></p>
    </section>
  </div>;
}
