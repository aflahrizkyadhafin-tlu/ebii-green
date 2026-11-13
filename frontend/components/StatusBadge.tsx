"use client";

import { Text } from "@/components/PreferencesProvider";
import { StatusLevel } from "@/lib/thresholds";
import { getStatusBg } from "@/lib/utils";

interface StatusBadgeProps {
  status: StatusLevel | string;
  size?: "sm" | "md";
}

export default function StatusBadge({ status, size = "md" }: StatusBadgeProps) {
  const colorClass = getStatusBg(status as StatusLevel);
  const sizeClass = size === "sm" ? "text-xs px-2 py-0.5" : "text-sm px-3 py-1";

  const label =
    status === "Normal" ? "Normal" :
    status === "Warning" ? "Waspada" :
    status === "Danger" ? "Bahaya" :
    status === "Good" ? "Baik" :
    status === "Medium" ? "Sedang" :
    status === "Poor" ? "Lemah" :
    status;

  return (
    <span data-status-badge className={`inline-flex items-center gap-1 rounded-full border font-semibold ${colorClass} ${sizeClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${
        status === "Normal" || status === "Good" ? "bg-emerald-500" :
        status === "Warning" || status === "Medium" ? "bg-amber-500" :
        status === "Danger" || status === "Poor" ? "bg-red-500" :
        "bg-gray-400"
      }`} />
      <Text>{label}</Text>
    </span>
  );
}
