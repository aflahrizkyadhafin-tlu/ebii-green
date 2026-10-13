"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { usePreferences } from "./PreferencesProvider";

export default function EnergySimulationChart({ days }: {
  days: { timestamp: string; kwh: number; baselineKwh: number }[];
}) {
  const { t, theme } = usePreferences();
  const rows = days.map((day) => ({ ...day, date: new Date(day.timestamp).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta", day: "2-digit", month: "short",
  }) }));
  return <div data-testid="energy-simulation-chart" className="h-72 min-w-0">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={rows} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
        <CartesianGrid stroke={theme === "dark" ? "#334155" : "#e2e8f0"} strokeDasharray="3 3" />
        <XAxis dataKey="date" tick={{ fontSize: 10 }} /><YAxis width={45} tick={{ fontSize: 10 }} />
        <Tooltip formatter={(value, name) => [`${Number(value).toLocaleString("id-ID", { maximumFractionDigits: 4 })} kWh`, name]} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="baselineKwh" name={t("Baseline simulasi")} fill="#94a3b8" isAnimationActive={false} />
        <Bar dataKey="kwh" name={t("Konsumsi simulasi")} fill={theme === "dark" ? "#5eead4" : "#0f766e"} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>;
}
