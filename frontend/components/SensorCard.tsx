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
  const tone =
    neutral
      ? "dashboard-tone-neutral"
      : status === "Normal" || status === "Good"
      ? "dashboard-tone-success"
      : status === "Warning" || status === "Medium"
      ? "dashboard-tone-warning"
      : "dashboard-tone-danger";

  const trendIcon =
    trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  const trendColor =
    trend === "up" ? "text-red-400" : trend === "down" ? "text-blue-400" : "text-gray-400";

  return (
    <div data-testid="sensor-card" className="dashboard-card dashboard-sensor">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className={`dashboard-icon-tile ${tone}`}>
          {icon}
        </div>
        <StatusBadge status={status} size="sm" />
      </div>
      <div className="space-y-1">
        <p className="sensor-label"><Text>{label}</Text></p>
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
