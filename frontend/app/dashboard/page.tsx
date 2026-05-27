"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Droplets, Activity, Wifi, Thermometer, Gauge, AlertTriangle,
  Zap, Power, TrendingUp, TrendingDown, Minus, Brain, RefreshCw,
  Leaf, ArrowRight,
} from "lucide-react";
import { getRoleFromStorage, UserRole } from "@/lib/roleAccess";
import { getLatestByPond, SensorReading } from "@/data/mockSensors";
import { getMonitoringPonds, PETAMBAK_DEMO_USER_ID, useManagedPonds } from "@/lib/pondRegistry";
import { getCurrentUserFromStorage } from "@/lib/authSession";
import {
  getAmmoniaStatus, getNitriteStatus, getNitrateStatus, getPhStatus,
  getAlkaliStatus, getAcidStatus, getTemperatureStatus, getSignalStatus,
  getThresholdText, useThresholdRegistry,
} from "@/lib/thresholds";
import type { StatusLevel, ThresholdSettings } from "@/lib/thresholds";
import { getForecastForPond, DayForecast } from "@/data/mockForecast";
import { CARBON_FACTOR_KG_PER_KWH, generateEnergyHistory } from "@/data/mockEnergy";
import SensorCard from "@/components/SensorCard";
import StatusBadge from "@/components/StatusBadge";
import SimpleDashboard from "@/components/SimpleDashboard";
import TrendAnalysis from "@/components/TrendAnalysis";
import { formatNumber } from "@/lib/utils";
import { usePetambakMode } from "@/lib/petambakModeContext";

// ── Realtime helpers ───────────────────────────────────────────────────
function fluctuate(base: number, delta: number, min: number, max: number): number {
  const noise = (Math.random() - 0.5) * 2 * delta;
  return parseFloat(Math.max(min, Math.min(max, base + noise)).toFixed(2));
}

function computeRiskStatus(r: {
  ammonia: number; nitrite: number; nitrate: number;
  ph: number; alkali: number; acid: number; temperature: number;
  signalStrength?: number;
}, settings: ThresholdSettings): "Normal" | "Warning" | "Danger" {
  const levels = [
    getAmmoniaStatus(r.ammonia, settings),
    getNitriteStatus(r.nitrite, settings),
    getNitrateStatus(r.nitrate, settings),
    getPhStatus(r.ph, settings),
    getAlkaliStatus(r.alkali, settings),
    getAcidStatus(r.acid, settings),
    getTemperatureStatus(r.temperature, settings),
    getSignalStatus(r.signalStrength ?? 100, settings),
  ];
  if (levels.includes("Danger") || levels.includes("Poor")) return "Danger";
  if (levels.includes("Warning") || levels.includes("Medium")) return "Warning";
  return "Normal";
}

// ── Forecast card styles ───────────────────────────────────────────────
const RISK_STYLES = {
  Normal:  { card: "bg-emerald-50 border-emerald-200", badge: "bg-emerald-100 text-emerald-700" },
  Warning: { card: "bg-amber-50 border-amber-200",     badge: "bg-amber-100 text-amber-700"     },
  Danger:  { card: "bg-red-50 border-red-200",         badge: "bg-red-100 text-red-700"         },
};

const ENERGY_SNAPSHOT_END = new Date("2026-05-26T08:00:00");

// ── Forecast horizontal strip ──────────────────────────────────────────
function ForecastStrip({ forecast }: { forecast: DayForecast[] }) {
  return (
    <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pb-1">
      {forecast.map((day, i) => {
        const s = RISK_STYLES[day.riskLevel];
        const TrendIcon =
          day.trend === "improving" ? TrendingDown :
          day.trend === "worsening" ? TrendingUp   : Minus;
        const trendColor =
          day.trend === "improving" ? "text-emerald-500" :
          day.trend === "worsening" ? "text-red-500"     : "text-gray-400";
        return (
          <div
            key={i}
            className={`shrink-0 w-40 rounded-xl border p-3 ${s.card} ${
              i === 0 ? "ring-2 ring-teal-400/60 ring-offset-2" : ""
            }`}
          >
            <div className="flex items-start justify-between mb-1">
              <div>
                <p className="text-xs font-bold text-gray-800">{day.day}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{day.date}</p>
              </div>
              <TrendIcon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${trendColor}`} />
            </div>
            <span className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-full mb-2 ${s.badge}`}>
              {day.riskLevel}
            </span>
            <div className="border-t border-black/5 pt-2 mb-1.5">
              <p className="text-sm font-bold text-gray-800 leading-none">
                {day.ammonia} <span className="text-[10px] font-normal text-gray-400">mg/L</span>
              </p>
              <p className="text-[10px] text-gray-400">NH₃ · {day.ammoniaConf}% conf</p>
            </div>
            <p className="text-[10px] text-gray-500 leading-relaxed line-clamp-2">{day.note}</p>
          </div>
        );
      })}
    </div>
  );
}

// ── Aerator toggle switch ──────────────────────────────────────────────
function ToggleSwitch({ isOn, onChange, disabled }: { isOn: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={disabled ? undefined : onChange}
      className={`relative w-11 h-6 rounded-full transition-colors duration-300 focus:outline-none ${
        disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
      } ${isOn ? "bg-emerald-500" : "bg-gray-200"}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-300 ${
          isOn ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

// ── Main dashboard ─────────────────────────────────────────────────────
export default function DashboardPage() {
  const { mode: petambakMode, toggle: togglePetambakMode } = usePetambakMode();
  const thresholdRegistry = useThresholdRegistry();
  const [role, setRole]             = useState<UserRole>("petambak");
  const [activeUserId, setActiveUserId] = useState("");
  const [selectedPond, setSelectedPond] = useState("pond-001");
  const [aeratorStates, setAeratorStates] = useState<Record<string, "ON" | "OFF">>({
    "pond-001": "ON", "pond-002": "ON", "pond-003": "ON",
  });
  const [isRealtime, setIsRealtime]   = useState(false);
  const [liveReadings, setLiveReadings] = useState<Record<string, SensorReading> | null>(null);
  const managedPonds = useManagedPonds();
  const visiblePonds = useMemo(() => getMonitoringPonds(managedPonds, role, activeUserId), [managedPonds, role, activeUserId]);

  useEffect(() => {
    const r = getRoleFromStorage();
    const currentUser = getCurrentUserFromStorage();
    // The stored login role is browser-only and must be synchronized after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (r) setRole(r);
    if (r === "petambak") setActiveUserId(currentUser?.id ?? PETAMBAK_DEMO_USER_ID);
    const saved = localStorage.getItem("ebii_aerators");
    // Aerator control state is persisted outside React in browser storage.
    if (saved) { try { setAeratorStates(JSON.parse(saved)); } catch {} }
  }, []);

  // ── Realtime interval: fluctuate around the static baseline ──────────
  useEffect(() => {
    if (!isRealtime) {
      // Clear previous live samples when the user explicitly disables live mode.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLiveReadings(null);
      return;
    }
    const base = getLatestByPond(visiblePonds);
    const tick = () => {
      setLiveReadings(() => {
        const next: Record<string, SensorReading> = {};
        for (const [id, r] of Object.entries(base)) {
          const ammonia      = fluctuate(r.ammonia, 0.06, 0.0, 3.0);
          const nitrite      = fluctuate(r.nitrite, 0.02, 0.0, 1.5);
          const nitrate      = fluctuate(r.nitrate, 1.0,  0.0, 60);
          const ph           = fluctuate(r.ph,      0.08, 5.0, 10.0);
          const alkali       = fluctuate(r.alkali,  0.07, 5.0, 11.0);
          const acid         = fluctuate(r.acid,    0.07, 5.0, 9.0);
          const temperature  = fluctuate(r.temperature, 0.2, 18, 40);
          const signalStrength = Math.round(fluctuate(r.signalStrength, 4, 20, 100));
          const settings = thresholdRegistry.byPond[id] ?? thresholdRegistry.global;
          const riskStatus   = computeRiskStatus({ ammonia, nitrite, nitrate, ph, alkali, acid, temperature, signalStrength }, settings);
          next[id] = { ...r, ammonia, nitrite, nitrate, ph, alkali, acid, temperature, signalStrength, riskStatus };
        }
        return next;
      });
    };
    tick();
    const interval = setInterval(tick, 2000);
    return () => clearInterval(interval);
  }, [isRealtime, thresholdRegistry, visiblePonds]);

  const selectedPondInfo = visiblePonds.find((pond) => pond.id === selectedPond) ?? visiblePonds[0];
  const activeSelectedPond = selectedPondInfo?.id ?? "";
  const selectedThresholdSettings = activeSelectedPond
    ? thresholdRegistry.byPond[activeSelectedPond] ?? thresholdRegistry.global
    : thresholdRegistry.global;
  const latestByPond     = getLatestByPond(visiblePonds);
  const sourceReadings: Record<string, SensorReading> = isRealtime && liveReadings ? liveReadings : latestByPond;
  const currentReadings = Object.fromEntries(Object.entries(sourceReadings).map(([id, reading]) => [
    id,
    { ...reading, riskStatus: computeRiskStatus(reading, thresholdRegistry.byPond[id] ?? thresholdRegistry.global) },
  ])) as Record<string, SensorReading>;
  const latest           = activeSelectedPond ? currentReadings[activeSelectedPond] : undefined;
  const forecastData     = selectedPondInfo ? getForecastForPond(activeSelectedPond, selectedPondInfo)?.forecast ?? [] : [];
  const energyRows = useMemo(() => {
    const from = new Date(ENERGY_SNAPSHOT_END.getTime() - 24 * 3_600_000);
    return generateEnergyHistory(visiblePonds, from, ENERGY_SNAPSHOT_END, 1);
  }, [visiblePonds]);
  const energySummary = useMemo(() => {
    const conventional = energyRows.reduce((total, row) => total + row.conventionalKwh, 0);
    const optimized = energyRows.reduce((total, row) => total + row.optimizedKwh, 0);
    const saving = conventional - optimized;
    const carbon = saving * CARBON_FACTOR_KG_PER_KWH;
    const aeratorHours = energyRows.reduce((total, row) => total + row.aeratorHours, 0);
    const byPond = visiblePonds.map((pond) => {
      const rows = energyRows.filter((row) => row.pondId === pond.id);
      const baseline = rows.reduce((total, row) => total + row.conventionalKwh, 0);
      const usage = rows.reduce((total, row) => total + row.optimizedKwh, 0);
      const saved = baseline - usage;
      return {
        id: pond.id,
        name: pond.name,
        usage,
        carbon: saved * CARBON_FACTOR_KG_PER_KWH,
        savingPct: baseline ? (saved / baseline) * 100 : 0,
      };
    });
    return {
      optimized,
      saving,
      carbon,
      aeratorHours,
      savingPct: conventional ? (saving / conventional) * 100 : 0,
      byPond,
    };
  }, [energyRows, visiblePonds]);

  const allLatest    = Object.values(currentReadings);
  const avgPh        = allLatest.length ? allLatest.reduce((a, r) => a + r.ph, 0) / allLatest.length : 0;
  const avgPhStatus  = getPhStatus(avgPh, thresholdRegistry.global);
  const phThresholdText = getThresholdText("ph", thresholdRegistry.global);
  const dangerCount  = allLatest.filter((r) => r.riskStatus === "Danger").length;
  const warningCount = allLatest.filter((r) => r.riskStatus === "Warning").length;

  const alerts = allLatest.flatMap((reading) => {
    const settings = thresholdRegistry.byPond[reading.pondId] ?? thresholdRegistry.global;
    return ([
    { label: "NH3", value: reading.ammonia, unit: "mg/L", status: getAmmoniaStatus(reading.ammonia, settings), decimals: 2 },
    { label: "NO2", value: reading.nitrite, unit: "mg/L", status: getNitriteStatus(reading.nitrite, settings), decimals: 2 },
    { label: "NO3", value: reading.nitrate, unit: "mg/L", status: getNitrateStatus(reading.nitrate, settings), decimals: 1 },
    { label: "pH", value: reading.ph, unit: "", status: getPhStatus(reading.ph, settings), decimals: 1 },
    { label: "Alkali", value: reading.alkali, unit: "", status: getAlkaliStatus(reading.alkali, settings), decimals: 1 },
    { label: "Acid", value: reading.acid, unit: "", status: getAcidStatus(reading.acid, settings), decimals: 1 },
    { label: "Suhu", value: reading.temperature, unit: "°C", status: getTemperatureStatus(reading.temperature, settings), decimals: 1 },
    { label: "Sinyal", value: reading.signalStrength, unit: "%", status: getSignalStatus(reading.signalStrength, settings), decimals: 0 },
  ] as { label: string; value: number; unit: string; status: StatusLevel; decimals: number }[])
    .filter((item) => item.status !== "Normal" && item.status !== "Good")
    .map((item) => ({
      msg: `${reading.pondName}: ${item.label} ${formatNumber(item.value, item.decimals)}${item.unit ? ` ${item.unit}` : ""}`,
      level: item.status === "Danger" || item.status === "Poor" ? "danger" as const : "warning" as const,
    }));
  });

  const toggleAerator = (pondId: string) => {
    const next = {
      ...aeratorStates,
      [pondId]: (aeratorStates[pondId] ?? "ON") === "ON" ? "OFF" : "ON",
    } as Record<string, "ON" | "OFF">;
    setAeratorStates(next);
    localStorage.setItem("ebii_aerators", JSON.stringify(next));
  };

  // Petambak in simple mode → render the plain-language single-page view
  if (role === "petambak" && petambakMode === "simple") {
    return <SimpleDashboard onSwitchToDetail={togglePetambakMode} userId={activeUserId} />;
  }

  return (
    <div className="space-y-5">

      {/* ── Admin KPI Cards ──────────────────────────────────────────── */}
      {role === "admin" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Tambak Aktif",  value: visiblePonds.length,   sub: `dari ${managedPonds.length} tambak terdaftar`,
              icon: <Droplets className="w-5 h-5 text-teal-600" />,   iconBg: "bg-teal-50",
              badge: "Semua Online",  badgeColor: "text-teal-600 bg-teal-50 border-teal-100",
            },
            {
              label: "Total Sensor",  value: visiblePonds.length * 8, sub: "8 sensor per tambak aktif",
              icon: <Activity className="w-5 h-5 text-blue-600" />,   iconBg: "bg-blue-50",
              badge: "Aktif",         badgeColor: "text-blue-600 bg-blue-50 border-blue-100",
            },
            {
              label: "Rata-rata pH",  value: formatNumber(avgPh, 1), sub: `normal ${phThresholdText.normal}`,
              icon: <Gauge className="w-5 h-5 text-indigo-600" />,    iconBg: "bg-indigo-50",
              badge: avgPhStatus === "Normal" ? "Normal" : "Cek",
              badgeColor: avgPhStatus === "Normal"
                ? "text-emerald-600 bg-emerald-50 border-emerald-100"
                : "text-amber-600 bg-amber-50 border-amber-100",
            },
            {
              label: "Status Alert",  value: alerts.length,          sub: alerts.length > 0 ? "alert aktif" : "semua normal",
              icon: <AlertTriangle className={`w-5 h-5 ${alerts.length > 0 ? "text-red-500" : "text-emerald-500"}`} />,
              iconBg: alerts.length > 0 ? "bg-red-50" : "bg-emerald-50",
              badge: dangerCount > 0 ? `${dangerCount} Bahaya` : warningCount > 0 ? `${warningCount} Warning` : "Aman",
              badgeColor: dangerCount > 0
                ? "text-red-600 bg-red-50 border-red-100"
                : warningCount > 0
                ? "text-amber-600 bg-amber-50 border-amber-100"
                : "text-emerald-600 bg-emerald-50 border-emerald-100",
            },
          ].map((card) => (
            <div key={card.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-start justify-between mb-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.iconBg}`}>{card.icon}</div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${card.badgeColor}`}>{card.badge}</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{card.value}</p>
              <p className="text-xs font-medium text-gray-600 mt-0.5">{card.label}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">{card.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Pond Selector + Realtime Toggle ──────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3 flex items-center gap-3 flex-wrap">
        <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide shrink-0">Tambak:</span>
        {visiblePonds.map((pond) => {
          const data = currentReadings[pond.id];
          const dot  = data?.riskStatus === "Danger" ? "bg-red-500" : data?.riskStatus === "Warning" ? "bg-amber-500" : "bg-emerald-500";
          return (
            <button
              key={pond.id}
              onClick={() => setSelectedPond(pond.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeSelectedPond === pond.id
                  ? "bg-teal-600 text-white shadow-sm"
                  : "bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-100"
              }`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${dot} ${isRealtime ? "animate-pulse" : ""}`} />
              {pond.name}
            </button>
          );
        })}
        {visiblePonds.length === 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
            Belum ada tambak aktif untuk dashboard monitoring.
          </p>
        )}
        {latest && (
          <StatusBadge status={latest.riskStatus === "Normal" ? "Normal" : latest.riskStatus === "Warning" ? "Warning" : "Danger"} size="sm" />
        )}

        {/* Realtime toggle button */}
        <button
          onClick={() => setIsRealtime((v) => !v)}
          className={`ml-auto flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all border shrink-0 ${
            isRealtime
              ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-100"
              : "bg-gray-50 text-gray-600 border-gray-200 hover:border-teal-300 hover:text-teal-600"
          }`}
        >
          {isRealtime
            ? <><span className="w-2 h-2 bg-white rounded-full animate-pulse" /><span>Live</span></>
            : <><RefreshCw className="w-3.5 h-3.5" /><span>Realtime</span></>
          }
        </button>
      </div>

      {/* ── Main Grid ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Left: sensors + forecast + charts */}
        <div className="lg:col-span-2 space-y-5">

          {/* 8 Sensor Cards */}
          {latest && (
            <div className="space-y-3">
              {isRealtime && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shrink-0" />
                  <span className="text-xs font-semibold text-emerald-700">Mode Realtime Aktif</span>
                  <span className="text-[11px] text-emerald-600 hidden sm:block">— data diperbarui setiap 2 detik</span>
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <SensorCard label="Ammonia (NH₃)" value={formatNumber(latest.ammonia)}         unit="mg/L" status={getAmmoniaStatus(latest.ammonia, selectedThresholdSettings)}         icon={<Droplets className="w-4 h-4" />} />
                <SensorCard label="Nitrite (NO₂)"  value={formatNumber(latest.nitrite)}         unit="mg/L" status={getNitriteStatus(latest.nitrite, selectedThresholdSettings)}         icon={<Activity className="w-4 h-4" />} />
                <SensorCard label="Nitrate (NO₃)"  value={formatNumber(latest.nitrate, 1)}      unit="mg/L" status={getNitrateStatus(latest.nitrate, selectedThresholdSettings)}         icon={<Activity className="w-4 h-4" />} />
                <SensorCard label="pH Air"          value={formatNumber(latest.ph, 1)}           unit=""     status={getPhStatus(latest.ph, selectedThresholdSettings)}                   icon={<Gauge className="w-4 h-4" />} />
                <SensorCard label="Alkali"          value={formatNumber(latest.alkali, 1)}       unit=""     status={getAlkaliStatus(latest.alkali, selectedThresholdSettings)}           icon={<Gauge className="w-4 h-4" />} />
                <SensorCard label="Acid"            value={formatNumber(latest.acid, 1)}         unit=""     status={getAcidStatus(latest.acid, selectedThresholdSettings)}               icon={<Gauge className="w-4 h-4" />} />
                <SensorCard label="Suhu"            value={formatNumber(latest.temperature, 1)} unit="°C"   status={getTemperatureStatus(latest.temperature, selectedThresholdSettings)} icon={<Thermometer className="w-4 h-4" />} />
                <SensorCard label="Sinyal IoT"      value={latest.signalStrength}               unit="%"    status={getSignalStatus(latest.signalStrength, selectedThresholdSettings)}   icon={<Wifi className="w-4 h-4" />} />
              </div>
            </div>
          )}

          {/* AI 6-Day Forecast */}
          {forecastData.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">
                  <Brain className="w-5 h-5 text-violet-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-800">Forecast AI - 6 Hari ke Depan</h3>
                  <p className="text-[11px] text-gray-400">Model time-series berbasis urutan sensor historis</p>
                </div>
              </div>
              <ForecastStrip forecast={forecastData} />
            </div>
          )}

          {/* Energy and carbon overview fills the admin operational canvas. */}
          {role === "admin" && (
            <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Leaf className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-800">Energi &amp; Karbon - 24 Jam Terakhir</h3>
                    <p className="text-[11px] text-gray-400">Ringkasan seluruh tambak aktif untuk monitoring</p>
                  </div>
                </div>
                <Link
                  href="/dashboard/energy"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                  Lihat laporan detail
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
                {[
                  {
                    label: "Konsumsi AI",
                    value: `${formatNumber(energySummary.optimized, 1)} kWh`,
                    detail: "setelah optimasi",
                    icon: <Zap className="h-4 w-4" />,
                    theme: "bg-teal-50 text-teal-700",
                  },
                  {
                    label: "Energi Dihemat",
                    value: `${formatNumber(energySummary.saving, 1)} kWh`,
                    detail: `${formatNumber(energySummary.savingPct, 1)}% reduksi`,
                    icon: <TrendingDown className="h-4 w-4" />,
                    theme: "bg-emerald-50 text-emerald-700",
                  },
                  {
                    label: "CO2 Dicegah",
                    value: `${formatNumber(energySummary.carbon, 1)} kg`,
                    detail: "jejak karbon",
                    icon: <Leaf className="h-4 w-4" />,
                    theme: "bg-green-50 text-green-700",
                  },
                  {
                    label: "Operasi Aerator",
                    value: `${formatNumber(energySummary.aeratorHours, 1)} jam`,
                    detail: "durasi aktif",
                    icon: <Power className="h-4 w-4" />,
                    theme: "bg-amber-50 text-amber-700",
                  },
                ].map((metric) => (
                  <div key={metric.label} className="rounded-xl border border-gray-100 bg-gray-50/50 p-3">
                    <div className={`mb-2 flex h-8 w-8 items-center justify-center rounded-lg ${metric.theme}`}>{metric.icon}</div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{metric.label}</p>
                    <p className="mt-1 text-base font-bold text-gray-800">{metric.value}</p>
                    <p className="text-[10px] text-gray-400">{metric.detail}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 border-t border-gray-100 px-5 py-4 xl:grid-cols-[1.3fr_0.8fr]">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Efisiensi Per Tambak</p>
                    <span className="text-[10px] text-gray-400">{visiblePonds.length} tambak aktif</span>
                  </div>
                  <div className="space-y-3">
                    {energySummary.byPond.map((pond) => (
                      <div key={pond.id}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px]">
                          <p className="truncate font-semibold text-gray-700">{pond.name}</p>
                          <p className="shrink-0 text-gray-500">
                            <span className="font-bold text-emerald-600">{formatNumber(pond.savingPct, 1)}%</span>
                            {" "}hemat | {formatNumber(pond.carbon, 1)} kg CO2
                          </p>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                          <div
                            className="h-full rounded-full bg-linear-to-r from-teal-500 to-emerald-400"
                            style={{ width: `${Math.min(100, (pond.savingPct / 50) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                    {energySummary.byPond.length === 0 && (
                      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-700">
                        Aktifkan tambak untuk menampilkan ringkasan energi dan karbon.
                      </p>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-linear-to-br from-emerald-50 to-teal-50 p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">Dampak Lingkungan</p>
                  <p className="mt-2 text-2xl font-bold text-emerald-800">
                    {formatNumber(energySummary.carbon, 1)}
                    <span className="ml-1 text-sm font-semibold">kg CO2</span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-700">
                    Emisi yang dicegah melalui optimasi energi aerator pada tambak aktif.
                  </p>
                  <div className="mt-3 rounded-lg bg-white/70 p-2.5 text-[10px] text-emerald-700">
                    Faktor perhitungan: {CARBON_FACTOR_KG_PER_KWH} kg CO2 per kWh energi yang dihemat.
                  </div>
                </div>
              </div>
            </section>
          )}

        </div>

        {/* Right: controls + alerts + summary */}
        <div className="space-y-5">

          {/* Aerator Control */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-teal-50 rounded-lg flex items-center justify-center">
                <Power className="w-4 h-4 text-teal-600" />
              </div>
              <h3 className="text-sm font-semibold text-gray-800">Kontrol Aerator</h3>
            </div>
            <div className="space-y-2.5">
              {visiblePonds.map((pond) => {
                const isOn     = (aeratorStates[pond.id] ?? "ON") === "ON";
                const pondData = currentReadings[pond.id];
                return (
                  <div key={pond.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-gray-700 truncate">{pond.name}</p>
                      <p className={`text-[11px] font-medium mt-0.5 ${isOn ? "text-emerald-600" : "text-gray-400"}`}>
                        {isOn ? "Beroperasi" : "Nonaktif"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {pondData && (
                        <StatusBadge
                          status={pondData.riskStatus === "Normal" ? "Normal" : pondData.riskStatus === "Warning" ? "Warning" : "Danger"}
                          size="sm"
                        />
                      )}
                      <ToggleSwitch isOn={isOn} onChange={() => toggleAerator(pond.id)} disabled={role !== "admin"} />
                    </div>
                  </div>
                );
              })}
              {role !== "admin" && (
                <p className="text-[11px] text-gray-400 text-center pt-1">Kontrol aerator hanya untuk Admin</p>
              )}
            </div>
          </div>

          {/* System Alerts */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${alerts.length > 0 ? "bg-amber-50" : "bg-emerald-50"}`}>
                  <AlertTriangle className={`w-4 h-4 ${alerts.length > 0 ? "text-amber-500" : "text-emerald-500"}`} />
                </div>
                <h3 className="text-sm font-semibold text-gray-800">Alert Sistem</h3>
              </div>
              {alerts.length > 0 && (
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-600 ${isRealtime ? "animate-pulse" : ""}`}>
                  {alerts.length}
                </span>
              )}
            </div>
            <div className="space-y-2">
              {alerts.length === 0 ? (
                <div className="py-4 text-center">
                  <div className="w-9 h-9 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Zap className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-xs font-semibold text-emerald-700">Semua Parameter Normal</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">Tidak ada alert aktif</p>
                </div>
              ) : (
                alerts.slice(0, 6).map((alert, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-2 p-2.5 rounded-lg text-xs border ${
                      alert.level === "danger"
                        ? "bg-red-50 text-red-700 border-red-100"
                        : "bg-amber-50 text-amber-700 border-amber-100"
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{alert.msg}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* All Ponds Status (admin only) */}
          {role === "admin" && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-gray-800 mb-4">Ringkasan Semua Tambak</h3>
              <div className="space-y-2.5">
                {visiblePonds.map((pond) => {
                  const data     = currentReadings[pond.id];
                  const tomorrow = getForecastForPond(pond.id, pond)?.forecast[1];
                  return (
                    <div key={pond.id} className="p-3 bg-gray-50 rounded-xl">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-xs font-semibold text-gray-700">{pond.name}</p>
                        {data && (
                          <StatusBadge
                            status={data.riskStatus === "Normal" ? "Normal" : data.riskStatus === "Warning" ? "Warning" : "Danger"}
                            size="sm"
                          />
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400">{pond.owner}</p>
                      {tomorrow && (
                        <p className="text-[10px] text-gray-400 mt-1">
                          Forecast besok:{" "}
                          <span className={`font-semibold ${
                            tomorrow.riskLevel === "Normal"  ? "text-emerald-600" :
                            tomorrow.riskLevel === "Warning" ? "text-amber-600"   : "text-red-600"
                          }`}>
                            {tomorrow.riskLevel}
                          </span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick AI Tips (petambak only) */}
          {role === "petambak" && (
            <div className="bg-linear-to-br from-violet-50 to-teal-50 rounded-2xl border border-violet-100 p-5">
              <div className="flex items-center gap-2 mb-3">
                <Brain className="w-4 h-4 text-violet-600" />
                <h3 className="text-sm font-semibold text-violet-800">Rekomendasi AI</h3>
              </div>
              <ul className="space-y-2">
                {[
                  "Pertahankan aerasi saat ini untuk kualitas optimal",
                  "Pantau amonia setiap 3 jam di sore hari",
                  "Periksa nilai Alkali & Acid secara mingguan",
                  "Kurangi pakan jika pH meningkat drastis",
                ].map((tip, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs text-violet-700">
                    <span className="shrink-0 w-4 h-4 bg-violet-200 text-violet-800 rounded-full flex items-center justify-center font-bold text-[9px]">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* ── Trend Analysis ───────────────────────────────────────────── */}
      {activeSelectedPond && (
        <TrendAnalysis pondId={activeSelectedPond} pondInfo={selectedPondInfo} />
      )}
    </div>
  );
}
