"use client";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import { useMemo, useState } from "react";
import MetricChart from "./MetricChart";
import { METRICS } from "@/lib/operations-types";
import type { Snapshot, Metric } from "@/lib/operations-types";
import { chartSeries } from "@/lib/chart-series";
const inputStyle = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100";
export type MeasuredChartType = "line" | "area" | "bar";
export default function MeasuredTrend({
  data,
  pondId,
  metric,
  sourceId,
  chartType = "line",
  view = "realtime",
  resetKey = "",
}: {
  data: Snapshot;
  pondId: string;
  metric: Metric;
  sourceId?: string;
  chartType?: MeasuredChartType;
  view?: "realtime" | "history";
  resetKey?: string;
}) {
  const { t } = usePreferences();
  const [selectedSource, setSelectedSource] = useState("");
  const available = useMemo(() => data.readings.filter(
    (r) => r.pondId === pondId && r.values[metric] !== undefined &&
      (sourceId === undefined || (r.deviceId ?? "manual") === sourceId),
  ), [data.readings, pondId, metric, sourceId]);
  const sources = useMemo(() => [...new Set(available.map((r) => r.deviceId ?? "manual"))], [available]);
  const source = sourceId ?? (sources.includes(selectedSource) ? selectedSource : sources[0]);
  const series = useMemo(() => chartSeries(available, pondId, source, metric, view), [available, pondId, source, metric, view]);
  const rows = series.rows;
  return (
    <div data-testid="measured-trend" data-chart-type={chartType} data-metric={metric} data-source-id={source} data-point-count={rows.length}
      data-view={view} data-raw-count={series.rawCount} data-first-at={series.rows[0]?.timestamp} data-last-at={series.rows.at(-1)?.timestamp}>
      {sourceId === undefined && sources.length > 0 && <label className="mb-4 block max-w-sm text-xs font-semibold text-slate-500"><Text>
        Sumber grafik · </Text><Text>{METRICS[metric].label}</Text>
        <select
          className={`${inputStyle} mt-1`}
          aria-label={`${t("Sumber grafik ·")} ${METRICS[metric].label}`}
          value={source}
          onChange={(event) => setSelectedSource(event.target.value)}
        >
          {sources.map((id) => (
            <option key={id} value={id}>
              {id === "manual"
                ? t("Pengukuran manual")
                : (data.devices.find((d) => d.id === id)?.name ?? id)}
            </option>
          ))}
        </select>
      </label>}
      {rows.length ? <><MetricChart readings={available} pondId={pondId} sourceId={source} metrics={[metric]} view={view} chartType={chartType} resetKey={resetKey}
        title={`${t(METRICS[metric].label)} (${METRICS[metric].unit || t("tanpa satuan")})`}
        subtitle={source === "manual" ? t("Pengukuran manual") : data.devices.find((device) => device.id === source)?.name ?? source} />
      <p className="mt-2 text-xs text-slate-500"><Text>
        {view === "history" ? "Grafik mencakup seluruh periode dengan maksimal 400 titik asli yang mempertahankan minimum dan maksimum. Tabel dan ekspor tetap memuat semua pembacaan." : "Mode realtime menampilkan maksimal 200 pembacaan terbaru dari sumber yang dipilih."}
      </Text> <Text>Jumlah pembacaan</Text>: {series.rawCount}.</p></> : (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-500"><Text>
          Belum ada pengukuran </Text><Text>{METRICS[metric].label}</Text><Text>. Hubungkan perangkat atau
          masukkan hasil ukur manual.
        </Text></div>
      )}
    </div>
  );
}
