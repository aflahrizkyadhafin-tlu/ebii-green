"use client";

import { useMemo, useState } from "react";
import {
  ComposedChart, Line, Area, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import type { TooltipContentProps } from "recharts";
import {
  TrendingUp, TrendingDown, Minus, BarChart2, LineChart as LineIcon,
  AreaChart as AreaIcon, Eye, EyeOff, Calendar,
} from "lucide-react";
import { generateHistory, getHistoryForPond, SensorReading } from "@/data/mockSensors";
import type { PondInfo } from "@/data/mockSensors";
import {
  getAmmoniaStatus, getNitriteStatus, getNitrateStatus, getPhStatus,
  getAlkaliStatus, getAcidStatus, getTemperatureStatus, getSignalStatus,
  getThresholdReferenceLines, useThresholdSettings,
} from "@/lib/thresholds";
import type { ThresholdSettings } from "@/lib/thresholds";
import { formatNumber } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────

type SensorKey = "ammonia" | "nitrite" | "nitrate" | "ph" | "alkali" | "acid" | "temperature" | "signalStrength";
type DateRange  = "12h" | "24h" | "3d" | "7d" | "custom";
type ChartType  = "line" | "area" | "bar";

interface SensorConfig {
  key: SensorKey;
  label: string;
  fullLabel: string;
  unit: string;
  color: string;
  decimals: number;
  domain?: [number | "auto", number | "auto"];
  higherIsBetter: boolean | null; // null = range-based (no simple direction)
  getStatus: (v: number, settings: ThresholdSettings) => string;
}

interface ThreshLine {
  y: number;
  color: string;
  label: string;
  dash: boolean;
}

// ── Sensor Configs ─────────────────────────────────────────────────────────

const SENSOR_CONFIGS: SensorConfig[] = [
  {
    key: "ammonia", label: "NH₃", fullLabel: "Ammonia (NH₃)", unit: "mg/L",
    color: "#f59e0b", decimals: 2, higherIsBetter: false,
    getStatus: getAmmoniaStatus,
  },
  {
    key: "nitrite", label: "NO₂", fullLabel: "Nitrite (NO₂)", unit: "mg/L",
    color: "#ef4444", decimals: 2, higherIsBetter: false,
    getStatus: getNitriteStatus,
  },
  {
    key: "nitrate", label: "NO₃", fullLabel: "Nitrate (NO₃)", unit: "mg/L",
    color: "#8b5cf6", decimals: 1, higherIsBetter: false,
    getStatus: getNitrateStatus,
  },
  {
    key: "ph", label: "pH", fullLabel: "pH Air", unit: "",
    color: "#3b82f6", decimals: 1, domain: [5.5, 9.5], higherIsBetter: null,
    getStatus: getPhStatus,
  },
  {
    key: "alkali", label: "Alkali", fullLabel: "Alkalinitas", unit: "",
    color: "#14b8a6", decimals: 1, domain: [5.0, 11.0], higherIsBetter: null,
    getStatus: getAlkaliStatus,
  },
  {
    key: "acid", label: "Acid", fullLabel: "Keasaman (Acid)", unit: "",
    color: "#f97316", decimals: 1, domain: [5.0, 9.5], higherIsBetter: null,
    getStatus: getAcidStatus,
  },
  {
    key: "temperature", label: "Suhu", fullLabel: "Suhu Air", unit: "°C",
    color: "#ec4899", decimals: 1, domain: [20, 38], higherIsBetter: null,
    getStatus: getTemperatureStatus,
  },
  {
    key: "signalStrength", label: "Sinyal", fullLabel: "Kekuatan Sinyal IoT", unit: "%",
    color: "#06b6d4", decimals: 0, domain: [0, 105], higherIsBetter: true,
    getStatus: getSignalStatus,
  },
];

// ── Threshold reference lines ───────────────────────────────────────────────

function getThresholdLines(key: SensorKey, settings: ThresholdSettings): ThreshLine[] {
  return getThresholdReferenceLines(key, settings).map((line) => ({
    y: line.value,
    color: line.severity === "danger" ? "#ef4444" : key === "signalStrength" ? "#10b981" : "#f59e0b",
    label: `${line.label} (${line.value}${key === "temperature" ? "°C" : key === "signalStrength" ? "%" : ""})`,
    dash: line.severity === "danger",
  }));
}

// ── Data loading ───────────────────────────────────────────────────────────

const NOW = new Date("2026-05-26T08:00:00");

function loadReadings(
  pondId: string,
  pondInfo: PondInfo | undefined,
  range: DateRange,
  customFrom: string,
  customTo: string,
): SensorReading[] {
  if (!pondId || !pondInfo) return [];

  if (range === "12h") return getHistoryForPond(pondId, pondInfo);

  if (range === "custom") {
    const fromD = new Date(customFrom + "T00:00:00");
    const toD   = new Date(customTo   + "T23:59:59");
    if (isNaN(fromD.getTime()) || isNaN(toD.getTime()) || fromD >= toD) return [];
    const hours = (toD.getTime() - fromD.getTime()) / 3_600_000;
    const interval = hours <= 48 ? 1 : hours <= 168 ? 3 : hours <= 720 ? 12 : 24;
    return generateHistory(pondId, fromD, toD, interval, pondInfo);
  }

  const hoursMap: Record<string, number> = { "24h": 24, "3d": 72, "7d": 168 };
  const intMap:   Record<string, number> = { "24h":  1, "3d":  3, "7d":   6 };
  const totalHours = hoursMap[range];
  const interval   = intMap[range];
  const from = new Date(NOW.getTime() - totalHours * 3_600_000);
  return generateHistory(pondId, from, NOW, interval, pondInfo);
}

// ── Time formatting ────────────────────────────────────────────────────────

function formatTime(iso: string, range: DateRange): string {
  const d = new Date(iso);
  if (range === "12h" || range === "24h") {
    return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  }
  if (range === "3d" || range === "custom") {
    const date = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
    const time = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    return `${date} ${time}`;
  }
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

// ── Custom Tooltip ─────────────────────────────────────────────────────────

function ChartTooltip({
  active, payload, label, sensor, settings,
}: Partial<TooltipContentProps<number, string>> & {
  sensor: SensorConfig;
  settings: ThresholdSettings;
}) {
  if (!active || !payload?.length) return null;
  const val    = Number(payload[0].value);
  const status = sensor.getStatus(val, settings);
  const pill   =
    status === "Danger"  || status === "Poor"   ? "bg-red-50 text-red-600 border-red-200" :
    status === "Warning" || status === "Medium"  ? "bg-amber-50 text-amber-600 border-amber-200" :
                                                   "bg-emerald-50 text-emerald-600 border-emerald-200";
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3.5 py-2.5 min-w-36">
      <p className="text-[10px] text-gray-400 mb-1.5 truncate max-w-40">{label}</p>
      <p className="text-base font-extrabold text-gray-900 leading-none">
        {formatNumber(val, sensor.decimals)}
        {sensor.unit && <span className="text-xs font-normal text-gray-400 ml-1">{sensor.unit}</span>}
      </p>
      <span className={`inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${pill}`}>
        {status}
      </span>
    </div>
  );
}

// ── Stat Card ──────────────────────────────────────────────────────────────

function StatCard({
  label, value, unit, highlight = false,
}: {
  label: string; value: string; unit?: string; highlight?: boolean;
}) {
  return (
    <div className={`rounded-xl p-3 border text-center ${
      highlight ? "bg-teal-50 border-teal-200" : "bg-gray-50 border-gray-100"
    }`}>
      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wide mb-1">{label}</p>
      <p className={`text-base font-extrabold leading-none ${highlight ? "text-teal-700" : "text-gray-800"}`}>
        {value}
      </p>
      {unit && <p className="text-[10px] text-gray-400 mt-0.5">{unit}</p>}
    </div>
  );
}

// ── Range label buttons ────────────────────────────────────────────────────

const RANGE_LABELS: { key: DateRange; label: string }[] = [
  { key: "12h",    label: "12 Jam" },
  { key: "24h",    label: "24 Jam" },
  { key: "3d",     label: "3 Hari" },
  { key: "7d",     label: "7 Hari" },
  { key: "custom", label: "Custom" },
];

const CHART_TYPE_OPTS: { type: ChartType; icon: React.ReactNode; label: string }[] = [
  { type: "line", icon: <LineIcon className="w-3 h-3" />,  label: "Garis" },
  { type: "area", icon: <AreaIcon className="w-3 h-3" />,  label: "Area" },
  { type: "bar",  icon: <BarChart2 className="w-3 h-3" />, label: "Batang" },
];

// ── Main Component ─────────────────────────────────────────────────────────

interface Props {
  pondId:   string;
  pondInfo: PondInfo | undefined;
}

export default function TrendAnalysis({ pondId, pondInfo }: Props) {
  const thresholdSettings = useThresholdSettings(pondId);
  const [selectedSensor,  setSelectedSensor]  = useState<SensorKey>("ammonia");
  const [dateRange,       setDateRange]       = useState<DateRange>("12h");
  const [chartType,       setChartType]       = useState<ChartType>("line");
  const [showThresholds,  setShowThresholds]  = useState(true);
  const [customFrom,      setCustomFrom]      = useState("2026-05-20");
  const [customTo,        setCustomTo]        = useState("2026-05-26");

  const sensor = SENSOR_CONFIGS.find((s) => s.key === selectedSensor)!;

  const readings = useMemo(
    () => loadReadings(pondId, pondInfo, dateRange, customFrom, customTo),
    [pondId, pondInfo, dateRange, customFrom, customTo],
  );

  const chartData = useMemo(
    () => readings.map((r) => ({
      time:  formatTime(r.timestamp, dateRange),
      value: r[selectedSensor] as number,
    })),
    [readings, selectedSensor, dateRange],
  );

  const stats = useMemo(() => {
    if (!chartData.length) return null;
    const values  = chartData.map((d) => d.value);
    const current = values[values.length - 1];
    const min     = Math.min(...values);
    const max     = Math.max(...values);
    const avg     = values.reduce((a, b) => a + b, 0) / values.length;

    const half         = Math.floor(values.length / 2);
    const firstHalf    = values.slice(0, half);
    const secondHalf   = values.slice(half);
    const firstAvg     = firstHalf.length  ? firstHalf.reduce((a, b)  => a + b, 0) / firstHalf.length  : avg;
    const secondAvg    = secondHalf.length ? secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length : avg;
    const diff         = secondAvg - firstAvg;
    const zone         = avg * 0.015;
    const trend: "up" | "down" | "stable" = diff > zone ? "up" : diff < -zone ? "down" : "stable";

    return { current, min, max, avg, trend };
  }, [chartData]);

  const thresholdLines = useMemo(() => getThresholdLines(selectedSensor, thresholdSettings), [selectedSensor, thresholdSettings]);
  const showDots       = chartData.length <= 30;
  const xInterval      = chartData.length > 48 ? "preserveStartEnd" : chartData.length > 24 ? 3 : 0;

  // Trend colour direction
  const trendColor = useMemo(() => {
    if (!stats || stats.trend === "stable") return "text-gray-400";
    if (sensor.higherIsBetter === null) return "text-gray-500";
    const goingUp = stats.trend === "up";
    const good    = sensor.higherIsBetter ? goingUp : !goingUp;
    return good ? "text-emerald-500" : "text-red-500";
  }, [stats, sensor]);

  // Current status style
  const currentStatus = stats ? sensor.getStatus(stats.current, thresholdSettings) : "Normal";
  const statusPill    =
    currentStatus === "Danger"  || currentStatus === "Poor"   ? "bg-red-50 text-red-600 border-red-200" :
    currentStatus === "Warning" || currentStatus === "Medium"  ? "bg-amber-50 text-amber-600 border-amber-200" :
                                                                 "bg-emerald-50 text-emerald-600 border-emerald-200";

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="px-5 pt-5 pb-4 border-b border-gray-50 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-gray-800">Analisis Tren Sensor</h3>
          {pondInfo && <p className="text-[11px] text-gray-400 mt-0.5">{pondInfo.name}</p>}
        </div>
        {stats && (
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${statusPill}`}>
              {currentStatus}
            </span>
            <span className="text-xl font-extrabold text-gray-900">
              {formatNumber(stats.current, sensor.decimals)}
              <span className="text-xs font-normal text-gray-400 ml-1">{sensor.unit}</span>
            </span>
          </div>
        )}
      </div>

      {/* ── Sensor tabs ─────────────────────────────────────────────── */}
      <div className="px-5 pt-4 pb-1">
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Pilih Sensor</p>
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide pb-1">
          {SENSOR_CONFIGS.map((s) => {
            const active = selectedSensor === s.key;
            return (
              <button
                key={s.key}
                onClick={() => setSelectedSensor(s.key)}
                className={`shrink-0 flex flex-col items-center px-3 py-2 rounded-xl text-xs font-bold border min-w-14 ${
                  active ? "text-white shadow-sm" : "bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200"
                }`}
                style={active ? { backgroundColor: s.color, borderColor: s.color } : undefined}
              >
                <span className="font-extrabold">{s.label}</span>
                <span className="text-[9px] font-medium mt-0.5 opacity-80">{s.unit || "—"}</span>
              </button>
            );
          })}
        </div>
        {/* Full sensor label */}
        <p className="text-xs font-semibold text-gray-600 mt-2">
          {sensor.fullLabel}
          {sensor.unit && <span className="text-gray-400 ml-1">({sensor.unit})</span>}
        </p>
      </div>

      {/* ── Controls bar ────────────────────────────────────────────── */}
      <div className="px-5 py-3 border-t border-gray-50 flex flex-wrap items-center gap-2">
        {/* Date range */}
        <div className="flex items-center bg-gray-50 border border-gray-100 rounded-xl p-0.5">
          {RANGE_LABELS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setDateRange(key)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                dateRange === key
                  ? "bg-white text-gray-800 shadow-sm border border-gray-200"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Chart type */}
        <div className="flex items-center bg-gray-50 border border-gray-100 rounded-xl p-0.5">
          {CHART_TYPE_OPTS.map(({ type, icon, label }) => (
            <button
              key={type}
              onClick={() => setChartType(type)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                chartType === type
                  ? "bg-white text-gray-800 shadow-sm border border-gray-200"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        {/* Threshold toggle */}
        <button
          onClick={() => setShowThresholds((v) => !v)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all ${
            showThresholds
              ? "bg-violet-50 text-violet-700 border-violet-200"
              : "bg-gray-50 text-gray-400 border-gray-100 hover:border-gray-200"
          }`}
        >
          {showThresholds ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          Ambang Batas
        </button>

        {/* Data count badge */}
        {chartData.length > 0 && (
          <span className="ml-auto text-[11px] text-gray-400 font-medium shrink-0">
            {chartData.length} titik data
          </span>
        )}
      </div>

      {/* ── Custom date inputs ───────────────────────────────────────── */}
      {dateRange === "custom" && (
        <div className="px-5 pb-3 flex items-center gap-2 flex-wrap bg-gray-50/50 py-2.5 border-t border-gray-50">
          <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <span className="text-xs text-gray-500 font-medium">Dari</span>
          <input
            type="date"
            value={customFrom}
            max={customTo}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700 focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent bg-white"
          />
          <span className="text-xs text-gray-400">s/d</span>
          <input
            type="date"
            value={customTo}
            min={customFrom}
            max="2026-05-26"
            onChange={(e) => setCustomTo(e.target.value)}
            className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700 focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent bg-white"
          />
        </div>
      )}

      {/* ── Stats row ───────────────────────────────────────────────── */}
      {stats && (
        <div className="px-5 pb-3 pt-1 grid grid-cols-5 gap-2">
          <StatCard
            label="Terkini"
            value={formatNumber(stats.current, sensor.decimals)}
            unit={sensor.unit || undefined}
            highlight
          />
          <StatCard
            label="Terendah"
            value={formatNumber(stats.min, sensor.decimals)}
            unit={sensor.unit || undefined}
          />
          <StatCard
            label="Tertinggi"
            value={formatNumber(stats.max, sensor.decimals)}
            unit={sensor.unit || undefined}
          />
          <StatCard
            label="Rata-rata"
            value={formatNumber(stats.avg, sensor.decimals)}
            unit={sensor.unit || undefined}
          />
          {/* Trend card */}
          <div className="rounded-xl p-3 border bg-gray-50 border-gray-100 text-center flex flex-col items-center justify-center">
            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">Tren</p>
            {stats.trend === "up" ? (
              <>
                <TrendingUp className={`w-4 h-4 ${trendColor}`} />
                <span className={`text-xs font-bold mt-0.5 ${trendColor}`}>Naik</span>
              </>
            ) : stats.trend === "down" ? (
              <>
                <TrendingDown className={`w-4 h-4 ${trendColor}`} />
                <span className={`text-xs font-bold mt-0.5 ${trendColor}`}>Turun</span>
              </>
            ) : (
              <>
                <Minus className="w-4 h-4 text-gray-400" />
                <span className="text-xs font-bold mt-0.5 text-gray-400">Stabil</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Chart ───────────────────────────────────────────────────── */}
      <div className="px-4 pb-5">
        {chartData.length === 0 ? (
          <div className="h-52 flex items-center justify-center text-gray-400 text-sm">
            Pilih rentang tanggal yang valid
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={chartData} margin={{ top: 6, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 9, fill: "#9ca3af" }}
                interval={xInterval}
                tickLine={false}
                axisLine={{ stroke: "#f0f0f0" }}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#9ca3af" }}
                domain={sensor.domain ?? ["auto", "auto"]}
                tickLine={false}
                axisLine={false}
                width={42}
                tickFormatter={(v) =>
                  formatNumber(v, sensor.decimals > 0 ? 1 : 0)
                }
              />
              <Tooltip content={<ChartTooltip sensor={sensor} settings={thresholdSettings} />} />

              {/* Threshold reference lines */}
              {showThresholds &&
                thresholdLines.map((tl, i) => (
                  <ReferenceLine
                    key={i}
                    y={tl.y}
                    stroke={tl.color}
                    strokeDasharray={tl.dash ? "5 4" : "0"}
                    strokeWidth={1.5}
                    label={{
                      value: tl.label,
                      position: "insideTopRight",
                      fontSize: 9,
                      fill: tl.color,
                      fontWeight: 600,
                    }}
                  />
                ))}

              {/* Data series — conditionally one of Line / Area / Bar */}
              {chartType === "line" && (
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={sensor.color}
                  strokeWidth={2.5}
                  dot={showDots ? { r: 2.5, fill: sensor.color, strokeWidth: 0 } : false}
                  activeDot={{ r: 5, fill: sensor.color, stroke: "#fff", strokeWidth: 2 }}
                  name={sensor.fullLabel}
                />
              )}
              {chartType === "area" && (
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={sensor.color}
                  fill={sensor.color + "28"}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 5, fill: sensor.color, stroke: "#fff", strokeWidth: 2 }}
                  name={sensor.fullLabel}
                />
              )}
              {chartType === "bar" && (
                <Bar
                  dataKey="value"
                  fill={sensor.color + "cc"}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                  name={sensor.fullLabel}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Threshold legend ────────────────────────────────────────── */}
      {showThresholds && thresholdLines.length > 0 && (
        <div className="px-5 pb-4 pt-1 border-t border-gray-50 flex flex-wrap gap-x-4 gap-y-2">
          {thresholdLines.map((tl, i) => (
            <div key={i} className="flex items-center gap-1.5">
              {tl.dash ? (
                <svg width="20" height="4" viewBox="0 0 20 4" className="shrink-0">
                  <line
                    x1="0" y1="2" x2="20" y2="2"
                    stroke={tl.color} strokeWidth="2" strokeDasharray="4 3"
                  />
                </svg>
              ) : (
                <span
                  className="inline-block w-5 h-0.5 rounded-full shrink-0"
                  style={{ backgroundColor: tl.color }}
                />
              )}
              <span className="text-[10px] text-gray-500 font-medium">{tl.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
