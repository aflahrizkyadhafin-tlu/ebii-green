"use client";

import {
  CheckCircle2, AlertTriangle, XCircle, Droplets, Thermometer,
  Wifi, Gauge, Brain, Layers,
} from "lucide-react";
import { METRICS, DASHBOARD_QUALITY_METRICS, dashboardMetricStatus, latestMetricReading } from "@/lib/operations-types";
import type { Snapshot, Metric } from "@/lib/operations-types";
const formatNumber = (value: number | undefined, decimals = 2) => value === undefined ? "—" : value.toLocaleString("id-ID", { maximumFractionDigits: decimals });

interface SimpleDashboardProps {
  onSwitchToDetail: () => void;
  data: Snapshot;
  pondId: string;
  sourceId: string;
  error?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────

type StatusLevel = "Normal" | "Warning" | "Danger" | "Unknown";

// ── Big Status Banner ──────────────────────────────────────────────────────

function StatusBanner({ status, pondName }: { status: StatusLevel; pondName: string }) {
  const cfg = {
    Normal:  {
      bg: "bg-emerald-500",
      icon: <CheckCircle2 className="w-10 h-10 text-white opacity-90" />,
      headline: "KONDISI TAMBAK AMAN",
      sub: "Lima parameter utama terukur dalam batas tambak. Tetap pantau kondisi lapangan.",
    },
    Warning: {
      bg: "bg-amber-400",
      icon: <AlertTriangle className="w-10 h-10 text-white opacity-90" />,
      headline: "PERLU PERHATIAN",
      sub: "Ada parameter yang mulai mendekati batas. Segera periksa tindakan yang disarankan.",
    },
    Danger:  {
      bg: "bg-red-500",
      icon: <XCircle className="w-10 h-10 text-white opacity-90" />,
      headline: "KONDISI BERBAHAYA",
      sub: "Parameter air melebihi batas aman. Tindakan segera diperlukan untuk melindungi udang.",
    },
    Unknown: { bg: "bg-slate-500", icon: <AlertTriangle className="w-10 h-10 text-white opacity-90" />, headline: "DATA BELUM MENCUKUPI", sub: "Periksa ketersediaan, kesegaran pengukuran, dan batas tambak sebelum menyimpulkan kondisi air." },
  }[status];

  return (
    <div className={`${cfg.bg} rounded-2xl p-6 text-white shadow-lg`}>
      <div className="flex items-center gap-4">
        <div className="shrink-0">{cfg.icon}</div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest opacity-80 mb-1">{pondName}</p>
          <h2 className="text-2xl font-extrabold leading-tight">{cfg.headline}</h2>
          <p className="text-sm opacity-85 mt-1 leading-relaxed">{cfg.sub}</p>
        </div>
      </div>
    </div>
  );
}

// ── Parameter Card ─────────────────────────────────────────────────────────

interface ParamCardProps {
  label: string;
  value: string;
  unit: string;
  status: StatusLevel;
  icon: React.ReactNode;
  normalDesc: string;
}

function ParamCard({ label, value, unit, status, icon, normalDesc }: ParamCardProps) {
  const cfg = {
    Normal:  { ring: "ring-emerald-200", bg: "bg-emerald-50",  dot: "bg-emerald-500", pill: "bg-emerald-100 text-emerald-700", text: "Bagus" },
    Warning: { ring: "ring-amber-200",   bg: "bg-amber-50",    dot: "bg-amber-500",   pill: "bg-amber-100 text-amber-700",     text: "Periksa" },
    Danger:  { ring: "ring-red-200",     bg: "bg-red-50",      dot: "bg-red-500",     pill: "bg-red-100 text-red-700",         text: "Bahaya!" },
    Unknown: { ring: "ring-gray-200", bg: "bg-gray-50", dot: "bg-gray-400", pill: "bg-gray-100 text-gray-600", text: "Periksa data" },
  }[status];

  return (
    <div className={`bg-white rounded-2xl border-2 ${cfg.ring} ring-1 p-5 shadow-sm`}>
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 ${cfg.bg} rounded-xl flex items-center justify-center shrink-0`}>
          {icon}
        </div>
        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${cfg.pill}`}>
          {cfg.text}
        </span>
      </div>
      <p className="text-3xl font-extrabold text-gray-900 leading-none">
        {value}
        {unit && <span className="text-base font-semibold text-gray-400 ml-1">{unit}</span>}
      </p>
      <p className="text-sm font-semibold text-gray-700 mt-1.5">{label}</p>
      <p className="text-[11px] text-gray-400 mt-0.5">{normalDesc}</p>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────

export default function SimpleDashboard({ onSwitchToDetail, data, pondId, sourceId, error }: SimpleDashboardProps) {
  const myPond = data.ponds.find((pond) => pond.id === pondId && pond.monitoringEnabled);
  if (!myPond) return <p className="py-20 text-center text-sm text-gray-400">Belum ada tambak aktif yang ditugaskan.</p>;
  const statusFor = (metric: Metric): StatusLevel => {
    const status = dashboardMetricStatus(data, pondId, sourceId, metric);
    return !error && (status === "Normal" || status === "Danger") ? status : "Unknown";
  };
  const latest = Object.fromEntries(["ammonia", "ph", "temperature", "signalStrength"].map((key) => [key, latestMetricReading(data.readings, pondId, sourceId, key as Metric)?.values[key as Metric]]));
  const ammoniaStatus = statusFor("ammonia"), phStatus = statusFor("ph"), tempStatus = statusFor("temperature"), signalStatus = statusFor("signalStrength");
  const statuses = DASHBOARD_QUALITY_METRICS.map(statusFor);
  const overall = statuses.includes("Danger") ? "Danger" : statuses.every((status) => status === "Normal") ? "Normal" : "Unknown";
  const rule = (metric: Metric) => {
    const range = metric === "ph" ? { min: myPond.phMin, max: myPond.phMax } :
      metric === "temperature" ? { min: myPond.temperatureMin, max: myPond.temperatureMax } : myPond.qualityLimits?.[metric];
    return { normal: range ? `${range.min}–${range.max} ${METRICS[metric].unit}` : "Belum dikonfigurasi" };
  };
  const ammoniaRule = rule("ammonia"), phRule = rule("ph"), temperatureRule = rule("temperature"), signalRule = rule("signalStrength");
  const actionTips = data.alarms.filter((alarm) => alarm.active && alarm.pondId === pondId).map((alarm) => alarm.title);
  if (!actionTips.length) actionTips.push("Belum ada alarm aktif. Periksa kelengkapan pengukuran dan batas tambak sebelum mengambil tindakan.");
  const forecastData = data.aiRuns.filter((run) => run.pondId === pondId && (run.deviceId ?? "manual") === sourceId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error} Data yang tampil adalah snapshot terakhir.</p>}

      {/* Big Status Banner */}
      <StatusBanner status={overall} pondName={myPond.name} />

      {/* 4 Parameter Cards */}
      <div className="grid grid-cols-2 gap-4">
        <ParamCard
          label="Kadar Amonia"
          value={formatNumber(latest.ammonia)}
          unit="mg/L"
          status={ammoniaStatus}
          icon={<Droplets className="w-5 h-5 text-amber-500" />}
          normalDesc={`Batas aman: ${ammoniaRule.normal}`}
        />
        <ParamCard
          label="Keasaman Air (pH)"
          value={formatNumber(latest.ph, 1)}
          unit=""
          status={phStatus}
          icon={<Gauge className="w-5 h-5 text-blue-500" />}
          normalDesc={`Batas aman: ${phRule.normal}`}
        />
        <ParamCard
          label="Suhu Air"
          value={formatNumber(latest.temperature, 1)}
          unit="°C"
          status={tempStatus}
          icon={<Thermometer className="w-5 h-5 text-rose-500" />}
          normalDesc={`Batas aman: ${temperatureRule.normal}`}
        />
        <ParamCard
          label="Sinyal Sensor"
          value={formatNumber(latest.signalStrength, 0)}
          unit="%"
          status={signalStatus}
          icon={<Wifi className="w-5 h-5 text-teal-500" />}
          normalDesc={`Sinyal baik: ${signalRule.normal}`}
        />
      </div>

      {/* Action Tips */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">
            <Brain className="w-5 h-5 text-violet-600" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-800">Yang Perlu Anda Lakukan</h3>
            <p className="text-[11px] text-gray-400">Peringatan berdasarkan pengukuran dan batas tambak</p>
          </div>
        </div>
        <ol className="space-y-2.5">
          {actionTips.map((tip, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="shrink-0 w-6 h-6 bg-teal-600 text-white rounded-full flex items-center justify-center font-bold text-xs">
                {i + 1}
              </span>
              <span className="text-sm text-gray-700 leading-relaxed">{tip}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* 3-Day Forecast */}
      {forecastData.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-bold text-gray-800 mb-3">Prakiraan Kualitas Air</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {forecastData.map((run) => <div key={run.id} className="rounded-xl border p-4 bg-violet-50 border-violet-200">
              <p className="text-xs font-bold text-gray-800">{METRICS[run.metric].label}</p>
              <p className="text-[10px] text-gray-400 mt-1">{run.horizonMinutes} menit ke depan</p>
              <p className="text-sm font-bold text-gray-800 mt-2">{formatNumber(run.predicted)} {METRICS[run.metric].unit}</p>
            </div>)}
          </div>
        </div>
      )}

      {/* Switch to Detail CTA */}
      <button
        onClick={onSwitchToDetail}
        className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl border-2 border-dashed border-gray-200 text-sm font-semibold text-gray-500 hover:border-teal-300 hover:text-teal-700 hover:bg-teal-50 transition-all"
      >
        <Layers className="w-4 h-4" />
        Beralih ke Tampilan Detail
      </button>
    </div>
  );
}
