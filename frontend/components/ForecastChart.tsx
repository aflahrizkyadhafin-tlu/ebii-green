"use client";
import { ComposedChart, Line, LabelList, ReferenceLine, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Text, usePreferences } from "./PreferencesProvider";
import { METRICS } from "@/lib/operations-types";
import type { Metric } from "@/lib/operations-types";
import InteractiveChart from "./InteractiveChart";
import type { AnalysisPoint } from "@/lib/sensor-analysis";
import { formatMetricValue } from "@/lib/utils";

export default function ForecastChart({ history, points, metric, limits, resetKey = "", descriptor, observedLabel = "Terukur", projectedLabel = "Proyeksi" }: {
  history: AnalysisPoint[]; points: AnalysisPoint[]; metric: Metric;
  limits?: { min: number; max: number }; resetKey?: string;
  descriptor?: { key?: string; label: string; unit: string }; observedLabel?: string; projectedLabel?: string;
}) {
  const { t, theme } = usePreferences();
  const details = descriptor ?? METRICS[metric];
  const displayMetric = descriptor?.key ?? metric;
  const rows = new Map<number, { at: number; measured?: number; projected?: number }>();
  for (const point of history.slice(-60)) {
    const at = Date.parse(point.timestamp); rows.set(at, { at, measured: point.value });
  }
  for (const point of points) {
    const at = Date.parse(point.timestamp); rows.set(at, { ...rows.get(at), at, projected: point.value });
  }
  const data = [...rows.values()].sort((a, b) => a.at - b.at);
  const clock = (at: number) => new Date(at).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
  return <div data-testid="forecast-chart" data-metric={metric}>
    <p className="mb-3 flex flex-wrap gap-4 text-xs font-semibold">
      <span className="dashboard-text-primary"><Text>{observedLabel}</Text></span>
      <span className="text-amber-700"><Text>{projectedLabel}</Text></span>
      {limits && <span className="text-slate-500"><Text>Batas</Text> {limits.min}–{limits.max} {details.unit}</span>}
    </p>
    <InteractiveChart title={`${t("Peramalan")} · ${t(details.label)} (${details.unit || t("tanpa satuan")})`}
      extent={[data[0]?.at ?? 0, data.at(-1)?.at ?? 1]} resetKey={`${metric}:${resetKey}`} height={300}>
      {({ domain, showLabels }) => <>

      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={data.filter((row) => row.at >= domain[0] && row.at <= domain[1])} margin={{ top: 16, right: 20, left: 0, bottom: 8 }}>
          <CartesianGrid stroke={theme === "dark" ? "#334155" : "#e2e8f0"} strokeDasharray="3 3" />
          <XAxis dataKey="at" type="number" domain={domain} allowDataOverflow tickFormatter={clock} tick={{ fontSize: 10 }} minTickGap={35} />
          <YAxis domain={["auto", "auto"]} width={65} tick={{ fontSize: 10 }} tickFormatter={(value) => formatMetricValue(Number(value), displayMetric)} />
          <Tooltip labelFormatter={(value) => `${clock(Number(value))} WIB`} formatter={(value, name) => [
            `${formatMetricValue(Number(value), displayMetric, 5)} ${details.unit}`,
            name === "measured" ? t(observedLabel) : t(projectedLabel),
          ]} />
          {limits && <ReferenceLine y={limits.min} stroke="#ef4444" strokeDasharray="4 4" ifOverflow="extendDomain" />}
          {limits && <ReferenceLine y={limits.max} stroke="#ef4444" strokeDasharray="4 4" ifOverflow="extendDomain" />}
          <Line dataKey="measured" stroke={theme === "dark" ? "#b1adff" : "#5955d1"} dot={false} connectNulls={false} isAnimationActive={false}>{showLabels && data.filter((row) => row.at >= domain[0] && row.at <= domain[1] && row.measured !== undefined).length <= 24 && <LabelList dataKey="measured" position="top" fontSize={10} formatter={(value) => value === undefined ? "" : formatMetricValue(Number(value), displayMetric)} />}</Line>
          <Line dataKey="projected" stroke="#d97706" strokeDasharray="6 3" dot={{ r: 3 }} connectNulls={false} isAnimationActive={false}>{showLabels && <LabelList dataKey="projected" position="top" fontSize={10} formatter={(value) => value === undefined ? "" : formatMetricValue(Number(value), displayMetric)} />}</Line>
        </ComposedChart>
      </ResponsiveContainer>
      </>}
    </InteractiveChart>
    <p className="mt-2 text-xs text-slate-500"><Text>Garis putus-putus merupakan proyeksi. Waktu ditampilkan dalam WIB.</Text></p>
  </div>;
}
