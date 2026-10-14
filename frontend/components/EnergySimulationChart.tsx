"use client";
import { BarChart, Bar, LabelList, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import InteractiveChart from "./InteractiveChart";
import { usePreferences } from "./PreferencesProvider";

export default function EnergySimulationChart({ days }: {
  days: { timestamp: string; kwh: number; baselineKwh: number }[];
}) {
  const { t, theme } = usePreferences();
  const rows = days.map((day) => ({ ...day, at: Date.parse(day.timestamp), date: new Date(day.timestamp).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta", day: "2-digit", month: "short",
  }) }));
  return <div data-testid="energy-simulation-chart" className="min-w-0">
    <InteractiveChart title={t("Konsumsi harian — simulasi")} subtitle={t("Simulasi efisien — data buatan")} extent={[rows[0]?.at ?? 0, rows.at(-1)?.at ?? 1]}>
    {({ domain, showLabels }) => <>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={rows.filter((row) => row.at >= domain[0] && row.at <= domain[1])} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
        <CartesianGrid stroke={theme === "dark" ? "#334155" : "#e2e8f0"} strokeDasharray="3 3" />
        <XAxis dataKey="date" tick={{ fontSize: 10 }} /><YAxis width={45} tick={{ fontSize: 10 }} />
        <Tooltip formatter={(value, name) => [`${Number(value).toLocaleString("id-ID", { maximumFractionDigits: 4 })} kWh`, name]} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="baselineKwh" name={t("Baseline simulasi")} fill="#94a3b8" isAnimationActive={false}>{showLabels && <LabelList dataKey="baselineKwh" position="top" fontSize={11} formatter={(value) => Number(value).toFixed(3)} />}</Bar>
        <Bar dataKey="kwh" name={t("Konsumsi simulasi")} fill={theme === "dark" ? "#5eead4" : "#0f766e"} isAnimationActive={false}>{showLabels && <LabelList dataKey="kwh" position="top" fontSize={11} formatter={(value) => Number(value).toFixed(3)} />}</Bar>
      </BarChart>
    </ResponsiveContainer>
    </>}
    </InteractiveChart>
  </div>;
}
