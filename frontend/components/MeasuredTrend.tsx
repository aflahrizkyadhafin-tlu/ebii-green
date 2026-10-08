"use client";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import { useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { METRICS } from "@/lib/operations-types";
import type { Snapshot, Metric } from "@/lib/operations-types";
const fmt = (value: number, digits = 2) => value.toLocaleString("id-ID", { maximumFractionDigits: digits });
const time = (value: string) => new Date(value).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }) + " WIB";
const inputStyle = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100";
export default function MeasuredTrend({
  data,
  pondId,
  metric,
  sourceId,
}: {
  data: Snapshot;
  pondId: string;
  metric: Metric;
  sourceId?: string;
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
  return rows.length ? (
    <div>
      {sourceId === undefined && <label className="mb-4 block max-w-sm text-xs font-semibold text-slate-500"><Text>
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
      <div className="h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={rows}>
            <CartesianGrid stroke={theme === "dark" ? "#334155" : "#e2e8f0"} strokeDasharray="3 3" />
            <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={60} />
            <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
            <Tooltip
              formatter={(value) => [
                `${fmt(Number(value))} ${METRICS[metric].unit}`,
                METRICS[metric].label,
              ]}
            />
            <Line
              type="linear"
              dataKey="value"
              stroke={theme === "dark" ? "#5eead4" : "#0f766e"}
              strokeWidth={2}
              dot={rows.length < 25}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-slate-500"><Text>
        Maksimal 200 pembacaan dari satu sumber. Pembacaan manual tidak digabung
        dengan telemetri perangkat.
      </Text></p>
    </div>
  ) : (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-500"><Text>
      Belum ada pengukuran </Text><Text>{METRICS[metric].label}</Text><Text>. Hubungkan perangkat atau
      masukkan hasil ukur manual.
    </Text></div>
  );
}
