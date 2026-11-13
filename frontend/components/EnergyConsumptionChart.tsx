"use client";
import { BarChart, Bar, LabelList, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { EnergyBucket } from "@/lib/graph-analysis";
import type { ChartDomain } from "@/lib/chart-viewport";
import InteractiveChart, { type ChartViewport } from "./InteractiveChart";
import { Text, usePreferences } from "./PreferencesProvider";

const date = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });
const tick = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", hour: "2-digit" });
export default function EnergyConsumptionChart({ buckets, period, extent, viewport, subtitle }: {
  buckets: EnergyBucket[]; period: "hour" | "day"; extent: ChartDomain; viewport: ChartViewport; subtitle: string;
}) {
  const { t, theme } = usePreferences();
  const step = period === "hour" ? 3600000 : 86400000;
  const rows = buckets.map((bucket) => ({ ...bucket, x: (Math.max(bucket.at, extent[0]) + Math.min(bucket.at + step, extent[1])) / 2 }));
  if (!rows.length) return <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500"><Text>Perlu sedikitnya dua pembacaan meter dalam periode ini untuk menghitung pemakaian.</Text></p>;
  return <InteractiveChart title={period === "hour" ? "Pemakaian energi per jam" : "Pemakaian energi per hari"} subtitle={subtitle} extent={extent} viewport={viewport} resetKey={period}>
    {({ domain, showLabels }) => <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={rows.filter((row) => row.x >= domain[0] && row.x <= domain[1])} margin={{ top: 25, right: 24, left: 0, bottom: 8 }}>
        <CartesianGrid stroke={theme === "dark" ? "#334155" : "#e2e8f0"} strokeDasharray="3 3" />
        <XAxis dataKey="x" type="number" domain={domain} allowDataOverflow tickFormatter={(at) => tick.format(at)} tick={{ fontSize: 10 }} minTickGap={45} />
        <YAxis width={60} tick={{ fontSize: 11 }} unit=" kWh" />
        <Tooltip labelFormatter={(_value, payload) => payload?.[0]?.payload ? `${date.format(payload[0].payload.at)} WIB` : ""}
          formatter={(value, _name, item) => [`${Number(value).toLocaleString("id-ID", { maximumFractionDigits: 6 })} kWh · ${t(item.payload.estimated ? "Alokasi waktu estimasi" : "Interval tercatat")}`, t("Pemakaian energi")]} />
        <Bar dataKey="kwh" fill={theme === "dark" ? "#b1adff" : "#5955d1"} maxBarSize={48} isAnimationActive={false}>
          {showLabels && rows.filter((row) => row.x >= domain[0] && row.x <= domain[1]).length <= 24 && <LabelList dataKey="kwh" position="top" fontSize={10} formatter={(value) => Number(value).toLocaleString("id-ID", { maximumFractionDigits: 4 })} />}
        </Bar>
      </BarChart>
    </ResponsiveContainer>}
  </InteractiveChart>;
}
