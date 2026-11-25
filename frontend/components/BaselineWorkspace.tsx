"use client";

import { useState } from "react";
import { BarChart3, Download, ExternalLink } from "lucide-react";
import ForecastChart from "./ForecastChart";
import DashboardSelect from "./DashboardSelect";
import { Text, usePreferences } from "./PreferencesProvider";
import type { BaselineMetric, BaselineReport } from "@/lib/ai-baseline";
import { formatMetricValue } from "@/lib/utils";

const panel = "dashboard-card";
const heading = "px-3 py-2 text-left font-semibold";
const cell = "whitespace-nowrap px-3 py-2.5 tabular-nums";

export default function BaselineWorkspace({ report }: { report: BaselineReport }) {
  const { t, language } = usePreferences();
  const [pond, setPond] = useState(report.ponds[0]);
  const [horizon, setHorizon] = useState(String(report.horizons.includes(60) ? 60 : report.horizons[0]));
  const [metric, setMetric] = useState<BaselineMetric>(report.metrics.find((item) => item.key === "ph")?.key ?? report.metrics[0].key);
  const [view, setView] = useState<"forecast" | "test">("forecast");

  const descriptor = report.metrics.find((item) => item.key === metric)!;
  const model = report.models[metric][horizon];
  const forecast = model.ponds[pond];
  const score = forecast.test;
  const locale = language === "en" ? "en-GB" : "id-ID";
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 5 });
  const percent = new Intl.NumberFormat(language === "en" ? "en-GB" : "id-ID", { maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(language === "en" ? "en-GB" : "id-ID", {
    timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short",
  });
  const time = (timestamp: string) => `${date.format(new Date(timestamp))} WIB`;
  const range = `${formatMetricValue(forecast.lower, metric, 5, locale)} – ${formatMetricValue(forecast.upper, metric, 5, locale)} ${descriptor.unit}`;
  const history = view === "forecast" ? forecast.history : forecast.comparison.map((point) => ({ timestamp: point.timestamp, value: point.observed }));
  const points = view === "forecast" ? [
    { timestamp: forecast.origin, value: forecast.observed },
    { timestamp: forecast.at, value: forecast.value },
  ] : forecast.comparison.map((point) => ({ timestamp: point.timestamp, value: point.predicted }));

  return <div className="mx-auto w-full max-w-[1600px] space-y-5" data-testid="baseline-workspace" data-run-id={report.runId}>
    <header className="dashboard-workspace-head dashboard-blue-card flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="dashboard-blue-icon" aria-hidden="true">
          <BarChart3 className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-white sm:text-2xl"><Text>Baseline Model</Text></h1>
          <p className="mt-1 text-xs text-emerald-100 sm:text-sm"><Text>Dataset sintetis nila dan hasil peramalan model.</Text></p>
        </div>
      </div>
      <a href="/api/ai-baseline/dataset" className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#007548] shadow-xs transition hover:bg-emerald-50">
        <Download size={15} aria-hidden="true" /> <Text>Unduh dataset</Text>
      </a>
    </header>

    <section className={`${panel} dashboard-profile-accent`} aria-label={t("Dataset baseline")}>
      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div><dt className="text-xs font-semibold text-slate-600"><Text>Jenis data</Text></dt><dd className="mt-1 font-semibold text-slate-900"><Text>Simulasi nila</Text></dd></div>
        <div><dt className="text-xs font-semibold text-slate-600"><Text>Observasi</Text></dt><dd className="mt-1 font-semibold text-slate-900">{number.format(report.source.rows)} <Text>baris</Text> · {report.ponds.length} <Text>kolam virtual</Text></dd></div>
        <div><dt className="text-xs font-semibold text-slate-600"><Text>Pengamatan terakhir</Text></dt><dd className="mt-1 text-sm font-semibold text-slate-900">{time(report.source.end)}</dd></div>
        <div><dt className="text-xs font-semibold text-slate-600"><Text>Pelatihan selesai</Text></dt><dd className="mt-1 text-sm font-semibold text-slate-900">{time(report.trainedAt)}</dd></div>
      </dl>
      <p className="mt-3 text-sm text-slate-600"><Text>Hasil ini berlaku untuk dataset simulasi. Validasi pada pengukuran lapangan diperlukan sebelum penggunaan operasional.</Text></p>
      <a href={report.source.url} target="_blank" rel="noreferrer" className="dashboard-link mt-2 inline-flex min-h-9 items-center gap-1.5 text-sm underline">
        <Text>Sumber Google Sheets</Text><ExternalLink size={14} aria-hidden="true" />
      </a>
    </section>

    <section className={panel} aria-labelledby="baseline-forecast-title">
      <h2 id="baseline-forecast-title" className="text-lg font-semibold text-slate-900"><Text>Peramalan baseline</Text></h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="space-y-1 text-sm font-semibold text-slate-700">
          <span><Text>Kolam simulasi</Text></span>
          <DashboardSelect
            ariaLabel={t("Kolam simulasi")}
            value={pond}
            onChange={setPond}
            options={report.ponds.map((id) => ({ value: id, label: id }))}
          />
        </div>
        <div className="space-y-1 text-sm font-semibold text-slate-700">
          <span><Text>Horizon peramalan</Text></span>
          <DashboardSelect
            ariaLabel={t("Horizon peramalan")}
            value={horizon}
            onChange={setHorizon}
            options={report.horizons.map((minutes) => ({
              value: String(minutes),
              label: `${minutes} ${t("menit")}`,
            }))}
          />
        </div>
        <div className="space-y-1 text-sm font-semibold text-slate-700">
          <span><Text>Parameter</Text></span>
          <DashboardSelect
            ariaLabel={t("Parameter")}
            value={metric}
            onChange={(nextValue) => setMetric(nextValue as BaselineMetric)}
            options={report.metrics.map((item) => ({
              value: item.key,
              label: t(item.label),
            }))}
          />
        </div>
      </div>
      <div className="dashboard-panel dashboard-primary-panel mt-4 grid gap-4 sm:grid-cols-3" aria-live="polite">
        <div><p className="dashboard-text-primary text-xs font-semibold"><Text>Ramalan model</Text></p><p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{formatMetricValue(forecast.value, metric, 5, locale)} <span className="text-sm font-medium">{descriptor.unit}</span></p><p className="mt-1 text-xs text-slate-600">{time(forecast.at)}</p></div>
        <div><p className="dashboard-text-primary text-xs font-semibold"><Text>Observasi terakhir</Text></p><p className="mt-1 font-semibold text-slate-900">{formatMetricValue(forecast.observed, metric, 5, locale)} {descriptor.unit}</p><p className="mt-1 text-xs text-slate-600">{time(forecast.origin)}</p></div>
        <div><p className="dashboard-text-primary text-xs font-semibold"><Text>Rentang galat validasi</Text></p><p className="mt-1 font-semibold text-slate-900">{range}</p><p className="mt-1 text-xs text-slate-600">{t("Cakupan pada data uji")} {percent.format(score.coverage)}%</p></div>
      </div>
      <p className="mt-3 text-sm text-slate-600">{model.algorithm} · {number.format(model.trainSamples)} {t("pasangan latih")} · {number.format(model.validationSamples)} {t("pasangan validasi")}</p>
      <div className="dashboard-tabs my-4">
        {([ ["forecast", "Ramalan akhir dataset"], ["test", "Perbandingan data uji"] ] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className="dashboard-button"><Text>{label}</Text></button>
        ))}
      </div>
      {view === "test" && <p className="mb-3 text-xs text-slate-600">{forecast.comparison.length} <Text>pasangan uji terakhir</Text></p>}
      <ForecastChart history={history} points={points} metric={metric === "ammoniaUnionized" ? "ammonia" : metric}
        descriptor={descriptor} observedLabel="Observasi simulasi" projectedLabel="Hasil model" resetKey={`${pond}:${metric}:${horizon}:${view}`} />
    </section>

    <section className={panel} aria-labelledby="baseline-scores-title">
      <h2 id="baseline-scores-title" className="text-lg font-semibold text-slate-900"><Text>Hasil per parameter</Text></h2>
      <p className="mt-1 text-sm text-slate-600">{pond} · {horizon} {t("menit")} · {t("periode uji")}
        {" "}{time(report.source.splits.test.start)} – {time(report.source.splits.test.end)}</p>
      <div className="dashboard-table-scroll mt-3" tabIndex={0} role="region" aria-label={t("Tabel galat per parameter")}>
        <table className="dashboard-table min-w-[840px]">
          <thead className="bg-slate-100 text-xs text-slate-700"><tr>{["Parameter", "Ramalan model", "MAE", "RMSE", "MAE pembanding", "Perbaikan MAE", "Pasangan uji", "Algoritma"].map((name) => <th key={name} scope="col" className={heading}><Text>{name}</Text></th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{report.metrics.map((item) => {
            const run = report.models[item.key][horizon];
            const prediction = run.ponds[pond];
            const result = prediction.test;
            return <tr key={item.key} aria-selected={metric === item.key}>
              <th scope="row" className={cell}><button type="button" aria-pressed={metric === item.key} onClick={() => setMetric(item.key)} className="dashboard-link-button text-left underline">{t(item.label)}{item.unit && <span className="ml-1 text-xs font-normal text-slate-600">({item.unit})</span>}</button></th>
              <td className={`${cell} font-semibold`}>{formatMetricValue(prediction.value, item.key, 5, locale)}</td>
              <td className={cell}>{number.format(result.mae)}</td>
              <td className={cell}>{number.format(result.rmse)}</td>
              <td className={cell}>{number.format(result.baselineMae)}</td>
              <td className={cell}>{result.skill === null ? "—" : `${percent.format(result.skill)}%`}</td>
              <td className={cell}>{number.format(result.samples)}</td>
              <td className={cell}>{run.algorithm}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-slate-600"><Text>Galat ditampilkan dalam satuan parameter. Pembanding memakai nilai terakhir, atau daya terakhir dikalikan horizon untuk meter kWh. Perbaikan MAE negatif berarti pembanding lebih baik.</Text></p>
      <details className="dashboard-disclosure mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-800"><Text>Metode evaluasi</Text></summary>
        <div className="mt-2 space-y-2 text-sm text-slate-600">
          <p><Text>Ridge dan Histogram Gradient Boosting dilatih per parameter dan horizon. MAE validasi menentukan model yang dipakai. Fitur memakai riwayat hingga waktu asal dan setiap target berada dalam kolam, siklus, serta bagian waktu yang sama.</Text></p>
          <p><Text>Rentang memakai persentil ke-90 galat absolut validasi. Cakupan adalah persentase observasi uji yang berada di dalam rentang tersebut.</Text></p>
          <p><Text>Frekuensi dan faktor daya dievaluasi pada pasangan dengan pembacaan tersedia. Meter kumulatif diramal melalui penambahan energi selama horizon.</Text></p>
        </div>
      </details>
    </section>

    <details className={panel}>
      <summary className="cursor-pointer font-semibold text-slate-900"><Text>Pratinjau dan pembagian dataset</Text></summary>
      <div className="mt-3 space-y-2 text-sm text-slate-700">
        <p>{time(report.source.start)} – {time(report.source.end)} · {report.source.columns} {t("kolom")} · {report.source.cadenceMinutes} {t("menit")} · {report.runId}</p>
        <p><Text>Baris berkualitas OK</Text> {number.format(report.source.quality.OK)} / {number.format(report.source.rows)}</p>
        <dl className="grid gap-3 sm:grid-cols-3">{([ ["train", "Latih"], ["validation", "Validasi"], ["test", "Uji"] ] as const).map(([key, title]) => {
          const split = report.source.splits[key];
          return <div key={key}><dt className="font-semibold">{t(title)} · {number.format(split.rows)} {t("baris")}</dt><dd className="mt-1 text-xs text-slate-600">{time(split.start)} – {time(split.end)}</dd></div>;
        })}</dl>
      </div>
      <div className="dashboard-table-scroll mt-4" tabIndex={0} role="region" aria-label={t("Contoh baris dataset") }>
        <table className="dashboard-table min-w-[710px]">
          <thead className="bg-slate-100 text-xs"><tr>{["Waktu", "Kolam simulasi", "Siklus", "Suhu (°C)", "pH", "DO (mg/L)", "Kualitas data", "Status"].map((name) => <th key={name} scope="col" className={heading}><Text>{name}</Text></th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{report.preview.map((row) => <tr key={`${row.pond}:${row.timestamp}`}>
            {[time(row.timestamp), row.pond, row.cycle, row.temperature ? formatMetricValue(Number(row.temperature), "temperature", 5, locale) : "—", row.ph ? formatMetricValue(Number(row.ph), "ph", 5, locale) : "—", row.do, row.quality, row.status].map((value, index) => <td key={index} className={cell}>{value ?? "—"}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </details>
  </div>;
}
