"use client";

import { Text } from "@/components/PreferencesProvider";
import { ReactNode } from "react";
import StatusBadge from "./StatusBadge";
import { StatusLevel } from "@/lib/thresholds";

interface SensorCardProps {
  label: string;
  value: string | number;
  unit: string;
  status: StatusLevel | "Belum ada data" | "Data lama" | "Belum ada batas" | "Nilai sementara";
  icon: ReactNode;
  trend?: "up" | "down" | "stable";
  subtitle?: string;
}

export default function SensorCard({ label, value, unit, status, icon, trend, subtitle }: SensorCardProps) {
  const neutral = status === "Belum ada data" || status === "Data lama" || status === "Belum ada batas" || status === "Nilai sementara";
  const borderColor =
    neutral
      ? "border-gray-200 bg-white"
      : status === "Normal" || status === "Good"
      ? "border-emerald-200 bg-gradient-to-br from-white to-emerald-50"
      : status === "Warning" || status === "Medium"
      ? "border-amber-200 bg-gradient-to-br from-white to-amber-50"
      : "border-red-200 bg-gradient-to-br from-white to-red-50";

  const iconBg =
    neutral
      ? "bg-gray-100 text-gray-500"
      : status === "Normal" || status === "Good"
      ? "bg-emerald-100 text-emerald-600"
      : status === "Warning" || status === "Medium"
      ? "bg-amber-100 text-amber-600"
      : "bg-red-100 text-red-600";

  const trendIcon =
    trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  const trendColor =
    trend === "up" ? "text-red-400" : trend === "down" ? "text-blue-400" : "text-gray-400";

  return (
    <div data-testid="sensor-card" className={`rounded-xl border-2 p-4 shadow-sm hover:shadow-md transition-shadow ${borderColor}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className={`p-2 rounded-lg ${iconBg}`}>
          {icon}
        </div>
        <StatusBadge status={status} size="sm" />
      </div>
      <div className="space-y-1">
        <p className="sensor-label text-xs text-gray-500 font-medium uppercase tracking-wide"><Text>{label}</Text></p>
        <div className="flex items-baseline gap-1">
          <span className="sensor-value text-2xl font-bold text-gray-800">{value}</span>
          <span className="text-sm text-gray-500">{unit}</span>
          {trend && (
            <span className={`text-sm font-semibold ml-1 ${trendColor}`}>{trendIcon}</span>
          )}
        </div>
        {subtitle && <p className="text-xs text-gray-400"><Text>{subtitle}</Text></p>}
      </div>
    </div>
  );
}
