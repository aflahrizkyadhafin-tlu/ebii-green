"use client";
import { ComposedChart, Line, ReferenceLine, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Text, usePreferences } from "./PreferencesProvider";
import { METRICS } from "@/lib/operations-types";
import type { Metric } from "@/lib/operations-types";
import type { AnalysisPoint } from "@/lib/sensor-analysis";

export default function ForecastChart({ history, points, metric, limits }: {
  history: AnalysisPoint[]; points: AnalysisPoint[]; metric: Metric;
  limits?: { min: number; max: number };
}) {
  const { t, theme } = usePreferences();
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
      <span className="text-teal-700"><Text>Terukur</Text></span>
      <span className="text-amber-700"><Text>Proyeksi</Text></span>
      {limits && <span className="text-slate-500"><Text>Batas</Text> {limits.min}–{limits.max} {METRICS[metric].unit}</span>}
    </p>
    <div className="h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={data} margin={{ top: 16, right: 20, left: 0, bottom: 8 }}>
          <CartesianGrid stroke={theme === "dark" ? "#334155" : "#e2e8f0"} strokeDasharray="3 3" />
          <XAxis dataKey="at" type="number" domain={["dataMin", "dataMax"]} tickFormatter={clock} tick={{ fontSize: 10 }} minTickGap={35} />
          <YAxis domain={["auto", "auto"]} width={65} tick={{ fontSize: 10 }} />
          <Tooltip labelFormatter={(value) => `${clock(Number(value))} WIB`} formatter={(value, name) => [
            `${Number(value).toLocaleString("id-ID", { maximumFractionDigits: 4 })} ${METRICS[metric].unit}`,
            name === "measured" ? t("Terukur") : t("Proyeksi"),
          ]} />
          {limits && <ReferenceLine y={limits.min} stroke="#ef4444" strokeDasharray="4 4" ifOverflow="extendDomain" />}
          {limits && <ReferenceLine y={limits.max} stroke="#ef4444" strokeDasharray="4 4" ifOverflow="extendDomain" />}
          <Line dataKey="measured" stroke={theme === "dark" ? "#5eead4" : "#0f766e"} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line dataKey="projected" stroke="#d97706" strokeDasharray="6 3" dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    <p className="mt-2 text-xs text-slate-500"><Text>Garis putus-putus merupakan proyeksi. Waktu ditampilkan dalam WIB.</Text></p>
  </div>;
}
