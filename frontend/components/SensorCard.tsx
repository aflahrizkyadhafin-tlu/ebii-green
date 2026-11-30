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
      ? "dashboard-tone-primary"
      : status === "Normal" || status === "Good"
      ? "dashboard-tone-success"
      : status === "Warning" || status === "Medium"
      ? "dashboard-tone-warning"
      : "dashboard-tone-danger";

  const trendIcon =
    trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  const trendColor =
    trend === "up" ? "text-red-400" : trend === "down" ? "text-emerald-400" : "text-gray-400";

  return (
    <div data-testid="sensor-card" className="dashboard-card dashboard-sensor">
      <div className="sensor-card-head mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`dashboard-icon-tile ${tone}`} aria-hidden="true">
            {icon}
          </span>
          <p className="sensor-label truncate"><Text>{label}</Text></p>
        </div>
        <StatusBadge status={status} size="sm" />
      </div>
      <div className="space-y-1">
        <div className="flex items-baseline gap-1.5">
          <span className="sensor-value text-2xl font-bold text-[var(--dashboard-heading)]">{value}</span>
          <span className="sensor-unit text-sm font-medium text-[var(--dashboard-text)]">{unit}</span>
          {trend && (
            <span className={`text-sm font-semibold ml-1 ${trendColor}`}>{trendIcon}</span>
          )}
        </div>
        {subtitle && <p className="sensor-subtitle text-xs text-[var(--dashboard-text-muted)]"><Text>{subtitle}</Text></p>}
      </div>
    </div>
  );
}
