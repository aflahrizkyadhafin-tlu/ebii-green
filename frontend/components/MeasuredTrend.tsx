"use client";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import { useState } from "react";
import { ComposedChart, Line, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { METRICS } from "@/lib/operations-types";
import type { Snapshot, Metric } from "@/lib/operations-types";
const fmt = (value: number, digits = 2) => value.toLocaleString("id-ID", { maximumFractionDigits: digits });
const time = (value: string) => new Date(value).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "medium" }) + " WIB";
const inputStyle = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100";
export type MeasuredChartType = "line" | "area" | "bar";
export default function MeasuredTrend({
  data,
  pondId,
  metric,
  sourceId,
  chartType = "line",
}: {
  data: Snapshot;
  pondId: string;
  metric: Metric;
  sourceId?: string;
  chartType?: MeasuredChartType;
}) {
  const { t, theme } = usePreferences();
  const [selectedSource, setSelectedSource] = useState("");
  const available = data.readings.filter(
    (r) => r.pondId === pondId && r.values[metric] !== undefined &&
      (sourceId === undefined || (r.deviceId ?? "manual") === sourceId),
  );
  const sources = [...new Set(available.map((r) => r.deviceId ?? "manual"))];
  const source = sourceId ?? (sources.includes(selectedSource) ? selectedSource : sources[0]);
  const rows = data.readings
    .filter(
      (r) =>
        r.pondId === pondId &&
        r.values[metric] !== undefined &&
        (r.deviceId ?? "manual") === source,
    )
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .slice(-200)
    .map((r) => ({ time: time(r.timestamp), value: r.values[metric] }));
  const color = theme === "dark" ? "#5eead4" : "#0f766e";
  return (
    <div data-testid="measured-trend" data-chart-type={chartType} data-metric={metric} data-source-id={source} data-point-count={rows.length}>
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
      {rows.length ? <><div className="h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={rows} margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
            <CartesianGrid stroke={theme === "dark" ? "#334155" : "#e2e8f0"} strokeDasharray="3 3" />
            <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={60} />
            <YAxis tick={{ fontSize: 11 }} width={64} domain={chartType === "bar" ? [(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)] : ["auto", "auto"]} />
            <Tooltip
              formatter={(value) => [
                `${fmt(Number(value))} ${METRICS[metric].unit}`,
                t(METRICS[metric].label),
              ]}
            />
            {chartType === "line" && <Line
              type="linear"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              dot={rows.length < 25}
              connectNulls={false}
              isAnimationActive={false}
            />}
            {chartType === "area" && <Area type="linear" dataKey="value" stroke={color} fill={color} fillOpacity={0.16} strokeWidth={2} dot={rows.length < 25} connectNulls={false} baseValue="dataMin" isAnimationActive={false} />}
            {chartType === "bar" && <Bar dataKey="value" fill={color} maxBarSize={48} radius={[3, 3, 0, 0]} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-slate-500"><Text>
        Maksimal 200 pembacaan dari satu sumber. Pembacaan manual tidak digabung
        dengan telemetri perangkat.
      </Text></p></> : (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-500"><Text>
          Belum ada pengukuran </Text><Text>{METRICS[metric].label}</Text><Text>. Hubungkan perangkat atau
          masukkan hasil ukur manual.
        </Text></div>
      )}
    </div>
  );
}
