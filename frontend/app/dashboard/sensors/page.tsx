"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Droplets, Activity, Wifi, Thermometer, Gauge,
  TrendingUp, TrendingDown, Minus, Filter, BarChart2, Layers,
  Download, FileText, X,
} from "lucide-react";
import { exportCSV, exportExcel, exportPDF } from "@/lib/exportUtils";
import type { ExportSensorData } from "@/lib/exportUtils";
import {
  LineChart, Line,
  AreaChart, Area,
  BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { getRoleFromStorage, UserRole } from "@/lib/roleAccess";
import { getCurrentUserFromStorage } from "@/lib/authSession";
import { getLatestByPond, generateHistory } from "@/data/mockSensors";
import type { SensorReading } from "@/data/mockSensors";
import { getMonitoringPonds, PETAMBAK_DEMO_USER_ID, useManagedPonds } from "@/lib/pondRegistry";
import {
  getAmmoniaStatus, getNitriteStatus, getNitrateStatus, getPhStatus,
  getAlkaliStatus, getAcidStatus, getTemperatureStatus, getSignalStatus,
  getThresholdReferenceLines, getThresholdText, useThresholdRegistry,
} from "@/lib/thresholds";
import type { StatusLevel, ThresholdSettings } from "@/lib/thresholds";
import StatusBadge from "@/components/StatusBadge";
import TablePagination from "@/components/TablePagination";
import { formatNumber } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────
type SensorKey = "ammonia" | "nitrite" | "nitrate" | "ph" | "alkali" | "acid" | "temperature" | "signalStrength";
type ChartType = "line" | "area" | "bar";
type TimeRange = "1d" | "7d" | "30d" | "custom";

interface SensorConf {
  key: SensorKey;
  label: string;
  unit: string;
  color: string;
  icon: React.ReactNode;
  getStatus: (v: number, settings: ThresholdSettings) => StatusLevel;
}

// ── Sensor definitions ─────────────────────────────────────────────────
const SENSOR_CONFS: SensorConf[] = [
  {
    key: "ammonia", label: "Ammonia (NH₃)", unit: "mg/L", color: "#f59e0b",
    icon: <Droplets className="w-4 h-4" />, getStatus: getAmmoniaStatus,
  },
  {
    key: "nitrite", label: "Nitrite (NO₂)", unit: "mg/L", color: "#ef4444",
    icon: <Activity className="w-4 h-4" />, getStatus: getNitriteStatus,
  },
  {
    key: "nitrate", label: "Nitrate (NO₃)", unit: "mg/L", color: "#8b5cf6",
    icon: <Activity className="w-4 h-4" />, getStatus: getNitrateStatus,
  },
  {
    key: "ph", label: "pH Air", unit: "", color: "#3b82f6",
    icon: <Gauge className="w-4 h-4" />, getStatus: getPhStatus,
  },
  {
    key: "alkali", label: "Alkali", unit: "", color: "#14b8a6",
    icon: <Gauge className="w-4 h-4" />, getStatus: getAlkaliStatus,
  },
  {
    key: "acid", label: "Acid", unit: "", color: "#f97316",
    icon: <Gauge className="w-4 h-4" />, getStatus: getAcidStatus,
  },
  {
    key: "temperature", label: "Suhu Air", unit: "°C", color: "#ec4899",
    icon: <Thermometer className="w-4 h-4" />, getStatus: getTemperatureStatus,
  },
  {
    key: "signalStrength", label: "Sinyal IoT", unit: "%", color: "#22c55e",
    icon: <Wifi className="w-4 h-4" />, getStatus: getSignalStatus,
  },
];

// ── Helpers ────────────────────────────────────────────────────────────
const REF_NOW = new Date("2026-05-26T08:00:00");

function getDateRange(range: TimeRange, customFrom: string, customTo: string): [Date, Date] {
  switch (range) {
    case "1d":     return [new Date(REF_NOW.getTime() -      24 * 3_600_000), REF_NOW];
    case "7d":     return [new Date(REF_NOW.getTime() -  7 * 24 * 3_600_000), REF_NOW];
    case "30d":    return [new Date(REF_NOW.getTime() - 30 * 24 * 3_600_000), REF_NOW];
    case "custom": {
      const f = new Date(customFrom + "T00:00:00");
      const t = new Date(customTo   + "T23:59:59");
      return f <= t ? [f, t] : [t, f];
    }
  }
}

function getIntervalHours(from: Date, to: Date): number {
  const days = (to.getTime() - from.getTime()) / 86_400_000;
  if (days <=  1) return  1;
  if (days <=  7) return  4;
  if (days <= 30) return 24;
  return 48;
}

function fmtLabel(iso: string, intervalHours: number): string {
  const d = new Date(iso);
  if (intervalHours >= 24) return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  if (intervalHours >=  4) return d.toLocaleDateString("id-ID", { weekday: "short" }) + " " +
                                  d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function statusToBadge(s: StatusLevel): "Normal" | "Warning" | "Danger" {
  return s === "Normal" || s === "Good" ? "Normal" : s === "Warning" || s === "Medium" ? "Warning" : "Danger";
}

function statusToColor(s: StatusLevel): string {
  return s === "Normal" || s === "Good" ? "text-emerald-600" : s === "Warning" || s === "Medium" ? "text-amber-600" : "text-red-600";
}

function getReadingRisk(reading: SensorReading, settings: ThresholdSettings): "Normal" | "Warning" | "Danger" {
  const statuses = [
    getAmmoniaStatus(reading.ammonia, settings),
    getNitriteStatus(reading.nitrite, settings),
    getNitrateStatus(reading.nitrate, settings),
    getPhStatus(reading.ph, settings),
    getAlkaliStatus(reading.alkali, settings),
    getAcidStatus(reading.acid, settings),
    getTemperatureStatus(reading.temperature, settings),
    getSignalStatus(reading.signalStrength, settings),
  ];
  if (statuses.includes("Danger") || statuses.includes("Poor")) return "Danger";
  if (statuses.includes("Warning") || statuses.includes("Medium")) return "Warning";
  return "Normal";
}

// ── Chart sub-component ────────────────────────────────────────────────
interface ChartPoint { time: string; value: number }
interface SensorChartProps {
  data: ChartPoint[];
  chartType: ChartType;
  conf: SensorConf;
  refLines: { value: number; color: string }[];
}

function SensorChart({ data, chartType, conf, refLines }: SensorChartProps) {
  const thresholdLines = refLines.map((rl, i) => (
    <ReferenceLine key={i} y={rl.value} stroke={rl.color} strokeDasharray="4 2" strokeWidth={1.5} />
  ));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fmt = (v: any) => [`${formatNumber(Number(v), 2)} ${conf.unit}`, conf.label];
  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
      <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
      <YAxis tick={{ fontSize: 10 }} domain={["auto", "auto"]} width={48} />
      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={fmt} />
      {thresholdLines}
    </>
  );

  if (chartType === "bar") return (
    <BarChart data={data} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
      {axes}
      <Bar dataKey="value" fill={conf.color} radius={[3, 3, 0, 0]} opacity={0.85} maxBarSize={24} />
    </BarChart>
  );
  if (chartType === "area") return (
    <AreaChart data={data} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
      {axes}
      <Area type="monotone" dataKey="value" stroke={conf.color} strokeWidth={2} fill={conf.color} fillOpacity={0.12} dot={false} activeDot={{ r: 4 }} />
    </AreaChart>
  );
  return (
    <LineChart data={data} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
      {axes}
      <Line type="monotone" dataKey="value" stroke={conf.color} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
    </LineChart>
  );
}

// ── Page ───────────────────────────────────────────────────────────────
export default function SensorsPage() {
  const thresholdRegistry = useThresholdRegistry();
  const [role, setRole]               = useState<UserRole>("petambak");
  const [activeUserId, setActiveUserId] = useState("");
  const [selectedPond, setSelectedPond] = useState("pond-001");
  const [selectedSensor, setSelectedSensor] = useState<SensorKey>("ammonia");
  const [chartType, setChartType]     = useState<ChartType>("line");
  const [timeRange, setTimeRange]     = useState<TimeRange>("1d");
  const [customFrom, setCustomFrom]   = useState("2026-05-19");
  const [customTo, setCustomTo]       = useState("2026-05-26");

  // Export state
  const [generating, setGenerating]   = useState<"csv" | "excel" | "pdf" | null>(null);
  const [showPDFModal, setShowPDFModal] = useState(false);
  const [pdfMode, setPdfMode]         = useState<"current" | "all" | "custom">("current");
  const [pdfSelected, setPdfSelected] = useState<Set<SensorKey>>(new Set(SENSOR_CONFS.map((s) => s.key)));

  // Table pagination
  const TABLE_PAGE_SIZE = 15;
  const [tablePage, setTablePage] = useState(1);

  function resetTablePage() {
    setTablePage(1);
  }

  useEffect(() => {
    const r = getRoleFromStorage();
    const currentUser = getCurrentUserFromStorage();
    // The selected role is stored in the browser and cannot be read during SSR.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (r) setRole(r);
    if (r === "petambak") setActiveUserId(currentUser?.id ?? PETAMBAK_DEMO_USER_ID);
  }, []);

  const managedPonds = useManagedPonds();
  const visiblePonds = useMemo(() => getMonitoringPonds(managedPonds, role, activeUserId), [managedPonds, role, activeUserId]);
  const selectedPondData = visiblePonds.find((pond) => pond.id === selectedPond) ?? visiblePonds[0];
  const activeSelectedPond = selectedPondData?.id ?? "";
  const thresholdSettings = activeSelectedPond
    ? thresholdRegistry.byPond[activeSelectedPond] ?? thresholdRegistry.global
    : thresholdRegistry.global;
  const latestByPond = useMemo(() => getLatestByPond(visiblePonds), [visiblePonds]);
  const latestForPond = activeSelectedPond ? latestByPond[activeSelectedPond] : undefined;
  const conf            = SENSOR_CONFS.find((s) => s.key === selectedSensor)!;
  const thresholdText = getThresholdText(selectedSensor, thresholdSettings);
  const refLines = getThresholdReferenceLines(selectedSensor, thresholdSettings).map((line) => ({
    value: line.value,
    color: line.severity === "danger" ? "#ef4444" : "#f59e0b",
  }));
  const selectedPondName = selectedPondData?.name ?? "Tidak ada tambak aktif";

  const [from, to]   = useMemo(() => getDateRange(timeRange, customFrom, customTo), [timeRange, customFrom, customTo]);
  const intervalHours = useMemo(() => getIntervalHours(from, to), [from, to]);

  const rawHistory = useMemo(
    () => selectedPondData ? generateHistory(selectedPondData.id, from, to, intervalHours, selectedPondData) : [],
    [selectedPondData, from, to, intervalHours]
  );

  const chartData = useMemo(
    () => rawHistory.map((r) => ({
      time:  fmtLabel(r.timestamp, intervalHours),
      value: r[selectedSensor] as number,
    })),
    [rawHistory, selectedSensor, intervalHours]
  );

  const stats = useMemo(() => {
    const vals = chartData.map((d) => d.value);
    if (!vals.length) return { current: 0, min: 0, max: 0, avg: 0, trend: "stable" as const };
    const current = vals[vals.length - 1];
    const prev    = vals[vals.length - 2] ?? current;
    const trend   = current > prev + 0.005 ? "up" : current < prev - 0.005 ? "down" : "stable";
    return {
      current,
      min: Math.min(...vals),
      max: Math.max(...vals),
      avg: vals.reduce((a, b) => a + b, 0) / vals.length,
      trend: trend as "up" | "down" | "stable",
    };
  }, [chartData]);

  const currentStatus = conf.getStatus(stats.current, thresholdSettings);
  const TrendIcon =
    stats.trend === "up"   ? TrendingUp   :
    stats.trend === "down" ? TrendingDown : Minus;
  // For most sensors lower = good (ammonia, nitrite, nitrate); signal/temp: higher = good context
  const trendColor =
    selectedSensor === "signalStrength"
      ? (stats.trend === "up" ? "text-emerald-500" : stats.trend === "down" ? "text-red-500" : "text-gray-400")
      : (stats.trend === "down" ? "text-emerald-500" : stats.trend === "up" ? "text-red-500" : "text-gray-400");

  const reversedData    = useMemo(() => [...chartData].reverse(), [chartData]);
  const totalTablePages = Math.max(1, Math.ceil(reversedData.length / TABLE_PAGE_SIZE));
  const pagedRows       = reversedData.slice((tablePage - 1) * TABLE_PAGE_SIZE, tablePage * TABLE_PAGE_SIZE);

  const rangeLabel =
    timeRange === "1d"  ? "24 jam terakhir" :
    timeRange === "7d"  ? "7 hari terakhir" :
    timeRange === "30d" ? "30 hari terakhir" :
    `${customFrom} → ${customTo}`;

  // ── Export helpers ──────────────────────────────────────────────────
  function buildSensorExportData(key: SensorKey): ExportSensorData {
    const sc = SENSOR_CONFS.find((c) => c.key === key)!;
    const data = rawHistory.map((r) => ({
      time:  fmtLabel(r.timestamp, intervalHours),
      value: r[key] as number,
    }));
    const vals = data.map((d) => d.value);
    const len  = vals.length || 1;
    return {
      label:      sc.label,
      unit:       sc.unit,
      thresholds: getThresholdText(key, thresholdSettings),
      stats: {
        current: vals[vals.length - 1] ?? 0,
        min:     vals.length ? Math.min(...vals) : 0,
        max:     vals.length ? Math.max(...vals) : 0,
        avg:     vals.reduce((a, b) => a + b, 0) / len,
      },
      rows: data.map((d) => ({
        time:   d.time,
        value:  d.value,
        status: statusToBadge(sc.getStatus(d.value, thresholdSettings)) as "Normal" | "Warning" | "Danger",
      })),
    };
  }

  const handleCSV = () => {
    setGenerating("csv");
    try {
      exportCSV(
        { label: conf.label, unit: conf.unit, thresholds: thresholdText,
          stats: { min: stats.min, max: stats.max, avg: stats.avg, current: stats.current },
          rows: chartData.map((d) => ({
            time:   d.time,
            value:  d.value,
            status: statusToBadge(conf.getStatus(d.value, thresholdSettings)) as "Normal" | "Warning" | "Danger",
          })),
        },
        selectedPondName,
        rangeLabel,
      );
    } finally {
      setGenerating(null);
    }
  };

  const handleExcel = async () => {
    setGenerating("excel");
    try {
      const allData = SENSOR_CONFS.map((sc) => buildSensorExportData(sc.key));
      await exportExcel(allData, selectedPondName, rangeLabel);
    } finally {
      setGenerating(null);
    }
  };

  const handlePDF = async (keys: SensorKey[]) => {
    setGenerating("pdf");
    try {
      const data = SENSOR_CONFS.filter((sc) => keys.includes(sc.key)).map((sc) => buildSensorExportData(sc.key));
      await exportPDF(data, selectedPondName, rangeLabel);
    } finally {
      setGenerating(null);
      setShowPDFModal(false);
    }
  };

  const pdfSensorKeys: SensorKey[] =
    pdfMode === "current" ? [selectedSensor] :
    pdfMode === "all"     ? SENSOR_CONFS.map((s) => s.key) :
    SENSOR_CONFS.filter((s) => pdfSelected.has(s.key)).map((s) => s.key);

  return (
    <div className="space-y-5">

      {/* ── Pond selector ─────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3 flex items-center gap-3 flex-wrap">
        <Filter className="w-4 h-4 text-gray-400 shrink-0" />
        <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide shrink-0">Tambak:</span>
        {visiblePonds.map((p) => {
          const d   = latestByPond[p.id];
          const settings = thresholdRegistry.byPond[p.id] ?? thresholdRegistry.global;
          const risk = d ? getReadingRisk(d, settings) : "Normal";
          const dot = risk === "Danger" ? "bg-red-500" : risk === "Warning" ? "bg-amber-500" : "bg-emerald-500";
          return (
            <button key={p.id} onClick={() => { setSelectedPond(p.id); resetTablePage(); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeSelectedPond === p.id ? "bg-teal-600 text-white shadow-sm" : "bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-100"
              }`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
              {p.name}
            </button>
          );
        })}
        {visiblePonds.length === 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
            Tidak ada tambak aktif untuk monitoring. Aktifkan tambak dari menu Manajemen Tambak.
          </p>
        )}
      </div>

      {/* ── Sensor selector (8 pills) ─────────────────────────────────── */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
        {SENSOR_CONFS.map((s) => {
          const val      = latestForPond ? (latestForPond[s.key] as number) : 0;
          const st       = s.getStatus(val, thresholdSettings);
          const dot      = st === "Normal" || st === "Good" ? "bg-emerald-500" : st === "Warning" || st === "Medium" ? "bg-amber-500" : "bg-red-500";
          const isActive = selectedSensor === s.key;
          return (
            <button
              key={s.key}
              onClick={() => { setSelectedSensor(s.key); resetTablePage(); }}
              style={isActive ? { borderColor: s.color + "80", backgroundColor: s.color + "10" } : {}}
              className={`shrink-0 flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all whitespace-nowrap ${
                isActive ? "shadow-sm" : "bg-white border-gray-100 text-gray-600 hover:shadow hover:border-gray-200"
              }`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
              <span style={isActive ? { color: s.color } : {}}>{s.label}</span>
              {latestForPond && (
                <span className="text-[11px] font-bold ml-0.5" style={isActive ? { color: s.color } : { color: "#9ca3af" }}>
                  {formatNumber(val, 2)}{s.unit && ` ${s.unit}`}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Stats + Controls row ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Stats card */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-start gap-4 mb-5">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: conf.color + "18" }}>
              <span style={{ color: conf.color }}>{conf.icon}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-sm font-semibold text-gray-700">{conf.label}</span>
                <StatusBadge status={statusToBadge(currentStatus)} size="sm" />
              </div>
              <div className="flex items-end gap-2">
                <span className="text-4xl font-bold text-gray-900">{formatNumber(stats.current, 2)}</span>
                {conf.unit && <span className="text-sm text-gray-400 mb-1">{conf.unit}</span>}
                <TrendIcon className={`w-5 h-5 mb-1.5 ${trendColor}`} />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {([
              { label: "Minimum",    value: stats.min },
              { label: "Maksimum",   value: stats.max },
              { label: "Rata-rata",  value: stats.avg },
            ] as { label: string; value: number }[]).map((s) => {
              const st = conf.getStatus(s.value, thresholdSettings);
              return (
                <div key={s.label} className="bg-gray-50 rounded-xl p-3.5">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold">{s.label}</p>
                  <p className={`text-lg font-bold mt-0.5 ${statusToColor(st)}`}>
                    {formatNumber(s.value, 2)}
                    {conf.unit && <span className="text-xs font-normal text-gray-400 ml-1">{conf.unit}</span>}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Controls card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">

          {/* Chart type */}
          <div>
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-2">Jenis Chart</p>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { key: "line" as ChartType, icon: <TrendingUp className="w-3.5 h-3.5" />, label: "Line" },
                { key: "area" as ChartType, icon: <Layers className="w-3.5 h-3.5" />,     label: "Area" },
                { key: "bar"  as ChartType, icon: <BarChart2 className="w-3.5 h-3.5" />,  label: "Bar"  },
              ]).map((ct) => (
                <button
                  key={ct.key}
                  onClick={() => setChartType(ct.key)}
                  className={`flex flex-col items-center gap-1 py-2.5 rounded-xl text-[11px] font-semibold transition-all ${
                    chartType === ct.key
                      ? "bg-teal-600 text-white shadow-sm"
                      : "bg-gray-50 text-gray-500 hover:bg-gray-100 border border-gray-100"
                  }`}
                >
                  {ct.icon}
                  {ct.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time range */}
          <div>
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-2">Rentang Waktu</p>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                { key: "1d"     as TimeRange, label: "1 Hari"  },
                { key: "7d"     as TimeRange, label: "7 Hari"  },
                { key: "30d"    as TimeRange, label: "30 Hari" },
                { key: "custom" as TimeRange, label: "Kustom"  },
              ]).map((tr) => (
                <button
                  key={tr.key}
                  onClick={() => { setTimeRange(tr.key); resetTablePage(); }}
                  className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                    timeRange === tr.key
                      ? "bg-teal-600 text-white shadow-sm"
                      : "bg-gray-50 text-gray-500 hover:bg-gray-100 border border-gray-100"
                  }`}
                >
                  {tr.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom date inputs */}
          {timeRange === "custom" && (
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide">Dari</label>
                <input
                  type="date" value={customFrom}
                  min="2026-04-26" max={customTo}
                  onChange={(e) => { setCustomFrom(e.target.value); resetTablePage(); }}
                  className="mt-1 w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-300 focus:border-teal-400"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide">Sampai</label>
                <input
                  type="date" value={customTo}
                  min={customFrom} max="2026-05-26"
                  onChange={(e) => { setCustomTo(e.target.value); resetTablePage(); }}
                  className="mt-1 w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-300 focus:border-teal-400"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Main Chart ────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <h3 className="text-sm font-semibold text-gray-800">Grafik {conf.label}</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">{rangeLabel} · {chartData.length} titik data</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="hidden sm:flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: conf.color }} />
                <span className="text-[11px] text-gray-500 font-medium">{conf.label}</span>
              </div>
              {refLines.map((rl, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div className="w-5 border-t-2 border-dashed" style={{ borderColor: rl.color }} />
                  <span className="text-[10px] text-gray-400">{rl.value}{conf.unit}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setShowPDFModal(true)}
              disabled={!!generating}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-sm transition-colors disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              Laporan PDF
            </button>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <SensorChart data={chartData} chartType={chartType} conf={conf} refLines={refLines} />
        </ResponsiveContainer>
      </div>

      {/* ── Data table + Threshold guide ─────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Data table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

          {/* Table header */}
          <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-sm font-semibold text-gray-800">Data Pengukuran — {conf.label}</h3>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {reversedData.length} entri · halaman {tablePage} dari {totalTablePages}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCSV}
                disabled={!!generating}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-100 transition-colors disabled:opacity-50"
              >
                {generating === "csv" ? (
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                ) : <Download className="w-3 h-3" />}
                CSV
              </button>
              <button
                onClick={handleExcel}
                disabled={!!generating}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-100 transition-colors disabled:opacity-50"
              >
                {generating === "excel" ? (
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                ) : <Download className="w-3 h-3" />}
                Excel
              </button>
            </div>
          </div>

          {/* Table body */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-4 py-3 font-medium text-gray-500 w-12">#</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Waktu</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Nilai</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((d, i) => {
                  const st       = conf.getStatus(d.value, thresholdSettings);
                  const globalNo = (tablePage - 1) * TABLE_PAGE_SIZE + i + 1;
                  return (
                    <tr key={i} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-300 font-mono text-[10px]">{globalNo}</td>
                      <td className="px-4 py-3 text-gray-500">{d.time}</td>
                      <td className={`px-4 py-3 text-right font-bold ${statusToColor(st)}`}>
                        {formatNumber(d.value, 2)}{conf.unit && ` ${conf.unit}`}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={statusToBadge(st)} size="sm" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={tablePage}
            pageSize={TABLE_PAGE_SIZE}
            totalItems={reversedData.length}
            onPageChange={setTablePage}
          />
        </div>

        {/* Threshold guide */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">Panduan Threshold</h3>
          <div className="space-y-2.5">
            {[
              { label: "Normal",  value: thresholdText.normal,  bg: "bg-emerald-50 border-emerald-100", title: "text-emerald-600", text: "text-emerald-800" },
              { label: "Warning", value: thresholdText.warning, bg: "bg-amber-50 border-amber-100",     title: "text-amber-600",   text: "text-amber-800"   },
              { label: "Danger",  value: thresholdText.danger,  bg: "bg-red-50 border-red-100",         title: "text-red-600",     text: "text-red-800"     },
            ].map((t) => (
              <div key={t.label} className={`p-3.5 rounded-xl border ${t.bg}`}>
                <p className={`text-[10px] font-bold uppercase tracking-wide mb-1 ${t.title}`}>{t.label}</p>
                <p className={`text-sm font-bold ${t.text}`}>{t.value}</p>
              </div>
            ))}
          </div>

          {/* Reference line legend */}
          <div className="mt-4 p-3.5 bg-gray-50 rounded-xl">
            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-2">Garis Referensi</p>
            <div className="space-y-2">
              {refLines.map((rl, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <div className="w-8 border-t-2 border-dashed shrink-0" style={{ borderColor: rl.color }} />
                  <span className="text-xs text-gray-600 font-medium">
                    {rl.value} {conf.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Point count summary */}
          <div className="mt-3 p-3 bg-teal-50 rounded-xl border border-teal-100">
            <p className="text-[10px] font-semibold text-teal-600 uppercase tracking-wide">Ringkasan Data</p>
            <div className="mt-1.5 space-y-1">
              {(["Normal", "Warning", "Danger"] as const).map((lvl) => {
                const count = chartData.filter((d) => {
                  const s = conf.getStatus(d.value, thresholdSettings);
                  return statusToBadge(s) === lvl;
                }).length;
                const pct = chartData.length ? Math.round((count / chartData.length) * 100) : 0;
                const barColor = lvl === "Normal" ? "bg-emerald-500" : lvl === "Warning" ? "bg-amber-500" : "bg-red-500";
                return (
                  <div key={lvl} className="flex items-center gap-2">
                    <span className="text-[10px] text-gray-500 w-14 shrink-0">{lvl}</span>
                    <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor} rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[10px] text-gray-500 font-medium w-10 text-right shrink-0">{count}x</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── PDF Modal ─────────────────────────────────────────────────── */}
      {showPDFModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-base font-bold text-gray-900">Buat Laporan PDF</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">{selectedPondName} · {rangeLabel}</p>
              </div>
              <button
                onClick={() => setShowPDFModal(false)}
                disabled={!!generating}
                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sensor scope selection */}
            <div className="px-6 py-5 space-y-4">
              <div>
                <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Sensor yang Disertakan</p>
                <div className="space-y-2">
                  {([
                    { mode: "current" as const, label: "Sensor Saat Ini",  desc: `Hanya ${conf.label}` },
                    { mode: "all"     as const, label: "Semua Sensor",     desc: "8 sensor sekaligus dalam satu laporan" },
                    { mode: "custom"  as const, label: "Pilih Manual",     desc: "Tentukan sensor yang ingin dilaporkan" },
                  ]).map((opt) => (
                    <button
                      key={opt.mode}
                      onClick={() => setPdfMode(opt.mode)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                        pdfMode === opt.mode
                          ? "border-teal-400 bg-teal-50"
                          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                        pdfMode === opt.mode ? "border-teal-500" : "border-gray-300"
                      }`}>
                        {pdfMode === opt.mode && <div className="w-2 h-2 bg-teal-500 rounded-full" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800">{opt.label}</p>
                        <p className="text-[11px] text-gray-500 mt-0.5">{opt.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom sensor checkboxes */}
              {pdfMode === "custom" && (
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Pilih Sensor</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPdfSelected(new Set(SENSOR_CONFS.map((s) => s.key)))}
                        className="text-[10px] font-semibold text-teal-600 hover:text-teal-700"
                      >
                        Semua
                      </button>
                      <span className="text-gray-300">·</span>
                      <button
                        onClick={() => setPdfSelected(new Set())}
                        className="text-[10px] font-semibold text-gray-400 hover:text-gray-600"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SENSOR_CONFS.map((sc) => {
                      const checked = pdfSelected.has(sc.key);
                      return (
                        <button
                          key={sc.key}
                          onClick={() => {
                            setPdfSelected((prev) => {
                              const next = new Set(prev);
                              if (checked) next.delete(sc.key); else next.add(sc.key);
                              return next;
                            });
                          }}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-all text-left ${
                            checked
                              ? "border-teal-400 bg-teal-50 text-teal-700"
                              : "border-gray-100 text-gray-600 hover:border-gray-200 hover:bg-gray-50"
                          }`}
                        >
                          <div className={`w-3.5 h-3.5 rounded border-2 shrink-0 flex items-center justify-center ${
                            checked ? "border-teal-500 bg-teal-500" : "border-gray-300"
                          }`}>
                            {checked && (
                              <svg className="w-2 h-2 text-white" fill="none" viewBox="0 0 8 8">
                                <path d="M1 4l2 2 4-4" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            )}
                          </div>
                          <span className="truncate">{sc.label.split(" (")[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                  {pdfSelected.size === 0 && (
                    <p className="text-[11px] text-red-500 mt-2">Pilih minimal satu sensor.</p>
                  )}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-3">
              <p className="text-[11px] text-gray-400">
                {pdfSensorKeys.length} sensor · {chartData.length} titik data
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setShowPDFModal(false)}
                  disabled={!!generating}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  disabled={!!generating || (pdfMode === "custom" && pdfSelected.size === 0)}
                  onClick={() => handlePDF(pdfSensorKeys)}
                  className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {generating === "pdf" ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                      </svg>
                      Membuat PDF...
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4" />
                      Buat Laporan
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
