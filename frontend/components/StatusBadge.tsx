"use client";

import { Text } from "@/components/PreferencesProvider";
import { StatusLevel } from "@/lib/thresholds";

interface StatusBadgeProps {
  status: StatusLevel | string;
  size?: "sm" | "md";
}

export default function StatusBadge({ status, size = "md" }: StatusBadgeProps) {
  const tone = status === "Normal" || status === "Good" ? "success" : status === "Warning" || status === "Medium" ? "warning" : status === "Danger" || status === "Poor" ? "danger" : "neutral";
  const sizeClass = size === "sm" ? "" : "text-sm";

  const label =
    status === "Normal" ? "Normal" :
    status === "Warning" ? "Waspada" :
    status === "Danger" ? "Bahaya" :
    status === "Good" ? "Baik" :
    status === "Medium" ? "Sedang" :
    status === "Poor" ? "Lemah" :
    status;

  return (
    <span data-status-badge className={`dashboard-badge dashboard-tone-${tone} ${sizeClass}`}>
      <span className="dashboard-status-dot" />
      <Text>{label}</Text>
    </span>
  );
}
