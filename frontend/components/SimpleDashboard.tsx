"use client";

import {
  CheckCircle2, AlertTriangle, XCircle, Droplets, Thermometer,
  Wifi, Gauge, TrendingDown, TrendingUp, Minus, Brain, Layers,
} from "lucide-react";
import { getLatestByPond } from "@/data/mockSensors";
import { useManagedPonds } from "@/lib/pondRegistry";
import { getForecastForPond, DayForecast } from "@/data/mockForecast";
import {
  getAmmoniaStatus, getPhStatus, getTemperatureStatus, getSignalStatus,
  getThresholdText, useThresholdSettings,
} from "@/lib/thresholds";
import type { StatusLevel as SensorStatus } from "@/lib/thresholds";
import { formatNumber } from "@/lib/utils";

interface SimpleDashboardProps {
  onSwitchToDetail: () => void;
  userId: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────

type StatusLevel = "Normal" | "Warning" | "Danger";

function simpleStatus(status: SensorStatus): StatusLevel {
  if (status === "Normal" || status === "Good") return "Normal";
  if (status === "Warning" || status === "Medium") return "Warning";
  return "Danger";
}

function deriveOverall(statuses: StatusLevel[]): StatusLevel {
  if (statuses.includes("Danger"))  return "Danger";
  if (statuses.includes("Warning")) return "Warning";
  return "Normal";
}

// ── Big Status Banner ──────────────────────────────────────────────────────

function StatusBanner({ status, pondName }: { status: StatusLevel; pondName: string }) {
  const cfg = {
    Normal:  {
      bg: "bg-emerald-500",
      icon: <CheckCircle2 className="w-10 h-10 text-white opacity-90" />,
      headline: "KONDISI TAMBAK AMAN",
      sub: "Semua parameter air dalam batas normal. Udang Anda dalam kondisi baik.",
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

// ── Action Tips ────────────────────────────────────────────────────────────

function buildActionTips(
  ammoniaStatus: StatusLevel,
  phStatus: StatusLevel,
  tempStatus: StatusLevel,
  signalStatus: StatusLevel,
  overall: StatusLevel,
): string[] {
  if (overall === "Normal") {
    return [
      "Pertahankan jadwal pemberian pakan seperti biasa.",
      "Pastikan aerator tetap menyala sepanjang malam.",
      "Pantau air pagi dan sore untuk memastikan kondisi stabil.",
      "Periksa jaring dan peralatan tambak secara rutin.",
    ];
  }

  const tips: string[] = [];

  if (ammoniaStatus === "Danger") {
    tips.push("⚠ Kurangi pakan 30–40% sekarang juga untuk menurunkan amonia.");
    tips.push("Lakukan penggantian air 15–20% dari volume tambak hari ini.");
    tips.push("Nyalakan semua aerator tambahan yang tersedia.");
  } else if (ammoniaStatus === "Warning") {
    tips.push("Kurangi pakan 10–15% sebagai langkah pencegahan.");
    tips.push("Pastikan aerator berjalan optimal siang dan malam.");
  }

  if (phStatus === "Warning" || phStatus === "Danger") {
    tips.push("Periksa keasaman air secara manual dan tambahkan kapur jika perlu.");
  }

  if (tempStatus === "Warning" || tempStatus === "Danger") {
    tips.push("Tambah sirkulasi air untuk membantu menurunkan suhu tambak.");
  }

  if (signalStatus === "Warning" || signalStatus === "Danger") {
    tips.push("Periksa antena sensor IoT — sinyal lemah dapat menyebabkan data tidak akurat.");
  }

  if (tips.length === 0) {
    tips.push("Pantau kondisi air lebih sering hari ini (setiap 3 jam).");
    tips.push("Hubungi petugas jika ada perubahan mendadak pada warna atau bau air.");
  }

  return tips.slice(0, 5);
}

// ── 3-Day Forecast Strip ──────────────────────────────────────────────────

function SimpleForecastStrip({ forecast }: { forecast: DayForecast[] }) {
  const days = forecast.slice(0, 3);

  return (
    <div className="grid grid-cols-3 gap-3">
      {days.map((day, i) => {
        const TrendIcon =
          day.trend === "improving" ? TrendingDown :
          day.trend === "worsening" ? TrendingUp   : Minus;
        const statusCfg = {
          Normal:  { bg: "bg-emerald-50 border-emerald-200", badge: "bg-emerald-100 text-emerald-700", label: "Aman" },
          Warning: { bg: "bg-amber-50 border-amber-200",     badge: "bg-amber-100 text-amber-700",     label: "Waspada" },
          Danger:  { bg: "bg-red-50 border-red-200",         badge: "bg-red-100 text-red-700",         label: "Bahaya" },
        }[day.riskLevel];

        const trendColor =
          day.trend === "improving" ? "text-emerald-500" :
          day.trend === "worsening" ? "text-red-500"     : "text-gray-400";

        return (
          <div
            key={i}
            className={`rounded-xl border p-4 ${statusCfg.bg} ${
              i === 0 ? "ring-2 ring-teal-400/50 ring-offset-1" : ""
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div>
                <p className="text-xs font-bold text-gray-800">{day.day}</p>
                <p className="text-[10px] text-gray-400">{day.date}</p>
              </div>
              <TrendIcon className={`w-4 h-4 shrink-0 ${trendColor}`} />
            </div>
            <span className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full ${statusCfg.badge}`}>
              {statusCfg.label}
            </span>
            <p className="text-sm font-bold text-gray-800 mt-2 leading-none">
              NH₃ {day.ammonia}
              <span className="text-[10px] font-normal text-gray-400 ml-1">mg/L</span>
            </p>
            <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed line-clamp-2">{day.note}</p>
          </div>
        );
      })}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────

export default function SimpleDashboard({ onSwitchToDetail, userId }: SimpleDashboardProps) {
  const managedPonds  = useManagedPonds();
  const myPond        = managedPonds.find((pond) => pond.userId === userId && pond.monitoringEnabled);
  const thresholdSettings = useThresholdSettings(myPond?.id);
  const visiblePonds  = myPond ? [myPond] : [];
  const latestByPond  = getLatestByPond(visiblePonds);
  const latest        = myPond ? latestByPond[myPond.id] : undefined;
  const forecastData  = myPond ? getForecastForPond(myPond.id, myPond)?.forecast ?? [] : [];

  const ammoniaStatus  = latest ? simpleStatus(getAmmoniaStatus(latest.ammonia, thresholdSettings)) : "Normal";
  const phStatus       = latest ? simpleStatus(getPhStatus(latest.ph, thresholdSettings)) : "Normal";
  const tempStatus     = latest ? simpleStatus(getTemperatureStatus(latest.temperature, thresholdSettings)) : "Normal";
  const signalStatus   = latest ? simpleStatus(getSignalStatus(latest.signalStrength, thresholdSettings)) : "Normal";
  const overall        = deriveOverall([ammoniaStatus, phStatus, tempStatus, signalStatus]);
  const ammoniaRule = getThresholdText("ammonia", thresholdSettings);
  const phRule = getThresholdText("ph", thresholdSettings);
  const temperatureRule = getThresholdText("temperature", thresholdSettings);
  const signalRule = getThresholdText("signalStrength", thresholdSettings);

  const actionTips = buildActionTips(ammoniaStatus, phStatus, tempStatus, signalStatus, overall);

  if (!latest || !myPond) {
    return (
      <div className="flex items-center justify-center py-20 text-gray-400 text-sm">
        Memuat data tambak…
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">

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
          value={String(latest.signalStrength)}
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
            <p className="text-[11px] text-gray-400">Saran dari sistem AI berdasarkan kondisi saat ini</p>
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
      {forecastData.length >= 3 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-bold text-gray-800 mb-3">Prakiraan 3 Hari ke Depan</h3>
          <SimpleForecastStrip forecast={forecastData} />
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
