import { StatusLevel } from "./thresholds";

const dashboardDate = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium" });
const dashboardClock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

export function formatDashboardTimestamp(timestamp?: string): string {
  if (!timestamp) return "Belum ada";
  const date = new Date(timestamp);
  return `${dashboardDate.format(date)}, ${dashboardClock.format(date).replace(":", ".")} WIB`;
}

export function formatTimestamp(ts: string): string {
  return new Date(ts).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatNumber(value: number, decimals = 2): string {
  return value.toFixed(decimals);
}

function decimalParts(value: number) {
  const [coefficient, exponent = "0"] = String(value).split("e");
  const [integer, fraction = ""] = coefficient.split(".");
  return { integer: BigInt(integer + fraction), exponent: Number(exponent) - fraction.length };
}

export function calibrateValue(value: number, scale: number, offset: number): number {
  const reading = decimalParts(value), multiplier = decimalParts(scale), correction = decimalParts(offset);
  const productExponent = reading.exponent + multiplier.exponent;
  const exponent = Math.min(productExponent, correction.exponent);
  // Decimal arithmetic prevents binary noise from moving a reading across its threshold.
  const product = reading.integer * multiplier.integer * BigInt(10) ** BigInt(productExponent - exponent);
  const addition = correction.integer * BigInt(10) ** BigInt(correction.exponent - exponent);
  return Number(`${product + addition}e${exponent}`);
}

export function formatMetricValue(
  value: number | null | undefined,
  metric: string,
  decimals = 4,
  locale = "id-ID",
): string {
  if (value === null || value === undefined) return "Belum tersedia";
  const fixed = ["ammonia", "nitrite", "nitrate", "ph", "temperature"].includes(metric);
  return value.toLocaleString(locale, {
    minimumFractionDigits: fixed ? 2 : 0,
    maximumFractionDigits: fixed ? 12 : decimals,
  });
}

export function getStatusColor(status: StatusLevel): string {
  switch (status) {
    case "Normal":
    case "Good":
      return "text-emerald-600";
    case "Warning":
    case "Medium":
      return "text-amber-500";
    case "Danger":
    case "Poor":
      return "text-red-500";
    default:
      return "text-gray-500";
  }
}

export function getStatusBg(status: StatusLevel): string {
  switch (status) {
    case "Normal":
    case "Good":
      return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "Warning":
    case "Medium":
      return "bg-amber-100 text-amber-700 border-amber-200";
    case "Danger":
    case "Poor":
      return "bg-red-100 text-red-700 border-red-200";
    default:
      return "bg-gray-100 text-gray-600 border-gray-200";
  }
}

export function getRiskBg(risk: string): string {
  switch (risk.toLowerCase()) {
    case "normal":
      return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "rendah":
      return "bg-blue-100 text-blue-700 border-blue-200";
    case "sedang":
      return "bg-amber-100 text-amber-700 border-amber-200";
    case "tinggi":
      return "bg-red-100 text-red-700 border-red-200";
    default:
      return "bg-gray-100 text-gray-600 border-gray-200";
  }
}

export function generateTimeLabels(hours = 12): string[] {
  const labels: string[] = [];
  const now = new Date();
  for (let i = hours - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 60 * 60 * 1000);
    labels.push(`${String(d.getHours()).padStart(2, "0")}:00`);
  }
  return labels;
}

export function jitter(base: number, range: number): number {
  return +(base + (Math.random() - 0.5) * range * 2).toFixed(2);
}
