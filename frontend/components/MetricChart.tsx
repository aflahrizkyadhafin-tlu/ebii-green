"use client";
import { useMemo } from "react";
import { ComposedChart, Line, Area, Bar, LabelList, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { METRICS, type Metric, type Reading } from "@/lib/operations-types";
import { chartSeries, metricChartRows } from "@/lib/chart-series";
import { chartExtent, type ChartDomain } from "@/lib/chart-viewport";
import { formatMetricValue } from "@/lib/utils";
import InteractiveChart, { type ChartViewport } from "./InteractiveChart";
import { Text, usePreferences } from "./PreferencesProvider";

const time = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "medium" });
const axis = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const colors = ["#5955d1", "#ba6200", "#00845b"];
export default function MetricChart({ readings, pondId, sourceId, metrics, title, subtitle, view = "history", chartType = "line", extent: sharedExtent, viewport, resetKey = "" }: {
  readings: Reading[]; pondId: string; sourceId: string; metrics: Metric[]; title: string; subtitle?: string;
  view?: "history" | "realtime"; chartType?: "line" | "area" | "bar"; extent?: ChartDomain; viewport?: ChartViewport; resetKey?: string;
}) {
  const { t, theme } = usePreferences();
  const metricKey = metrics.join(",");
  const activeMetrics = useMemo(() => metricKey.split(",") as Metric[], [metricKey]);
  const base = useMemo(() => activeMetrics.flatMap((metric) => chartSeries(readings, pondId, sourceId, metric, view).rows), [readings, pondId, sourceId, activeMetrics, view]);
  const timestamps = base.map((row) => Date.parse(row.timestamp));
  const extent = sharedExtent ?? chartExtent(Math.min(...timestamps), Math.max(...timestamps));
  if (!base.length) return <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-500"><Text>Belum ada pengukuran</Text> · <Text>{title}</Text></div>;
  return <InteractiveChart title={title} subtitle={subtitle} extent={extent} viewport={viewport} resetKey={`${pondId}:${sourceId}:${metrics.join(",")}:${view}:${resetKey}`}>
    {({ domain, showLabels }) => <MetricPlot readings={readings} pondId={pondId} sourceId={sourceId} metrics={activeMetrics}
      domain={domain} showLabels={showLabels} chartType={chartType} view={view} dark={theme === "dark"} t={t} />}
  </InteractiveChart>;
}
function MetricPlot({ readings, pondId, sourceId, metrics, domain, showLabels, chartType, view, dark, t }: {
  readings: Reading[]; pondId: string; sourceId: string; metrics: Metric[]; domain: ChartDomain; showLabels: boolean;
  chartType: "line" | "area" | "bar"; view: "history" | "realtime"; dark: boolean; t: (text: string) => string;
}) {
  const from = domain[0], to = domain[1];
  const rows = useMemo(() => metricChartRows(readings, pondId, sourceId, metrics, view, [from, to]), [readings, pondId, sourceId, metrics, view, from, to]);
  if (!rows.length) return <p className="p-6 text-sm text-slate-500"><Text>Belum ada titik pada rentang zoom ini. Gunakan Reset zoom untuk kembali.</Text></p>;
  return <div className="h-full min-w-0" data-testid="metric-plot" data-metrics={metrics.join(",")} data-visible-points={rows.length}>
    {showLabels && rows.length > 24 && <p className="text-xs text-slate-500"><Text>Perbesar lagi untuk menampilkan label setiap titik.</Text></p>}
    <ResponsiveContainer width="100%" height={showLabels && rows.length > 24 ? "84%" : "92%"} minWidth={0}>
      <ComposedChart data={rows} margin={{ top: 25, right: 24, left: 0, bottom: 8 }}>
        <CartesianGrid stroke={dark ? "#334155" : "#e2e8f0"} strokeDasharray="3 3" />
        <XAxis dataKey="at" type="number" domain={domain} allowDataOverflow tickFormatter={(at) => axis.format(at)} tick={{ fontSize: 10 }} minTickGap={50} />
        <YAxis width={64} tick={{ fontSize: 11 }} tickFormatter={(value) => formatMetricValue(Number(value), metrics[0])} domain={chartType === "bar" ? [(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)] : ["auto", "auto"]} />
        <Tooltip labelFormatter={(at) => `${time.format(Number(at))} WIB`} formatter={(value, name) => {
          const metric = name as Metric;
          return [`${formatMetricValue(Number(value), metric)} ${METRICS[metric]?.unit ?? ""}`, t(METRICS[metric]?.label ?? String(name))];
        }} />
        {metrics.length > 1 && <Legend formatter={(key) => t(METRICS[key as Metric].label)} wrapperStyle={{ fontSize: 11 }} />}
        {metrics.map((metric, index) => {
          const color = dark ? ["#b1adff", "#f8bd65", "#66dbaf"][index % colors.length] : colors[index % colors.length];
          const label = showLabels && rows.length <= 24 ? <LabelList dataKey={metric} position="top" fontSize={11} formatter={(value) => value === null || value === undefined || !Number.isFinite(Number(value)) ? "" : formatMetricValue(Number(value), metric)} /> : undefined;
          return chartType === "bar" ? <Bar key={metric} dataKey={metric} fill={color} maxBarSize={48} isAnimationActive={false}>{label}</Bar>
            : chartType === "area" ? <Area key={metric} type="linear" dataKey={metric} stroke={color} fill={color} fillOpacity={0.15} dot={rows.length < 25} connectNulls={false} isAnimationActive={false}>{label}</Area>
            : <Line key={metric} type="linear" dataKey={metric} stroke={color} strokeWidth={2} dot={rows.length < 25} connectNulls={false} isAnimationActive={false}>{label}</Line>;
        })}
      </ComposedChart>
    </ResponsiveContainer>
    <p className="mt-1 text-xs text-slate-500">{rows.length} <Text>titik pada rentang zoom</Text></p>
  </div>;
}
