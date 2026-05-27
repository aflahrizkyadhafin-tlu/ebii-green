"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Brain, AlertTriangle, CheckCircle, Filter, Info, Zap,
  TrendingUp, TrendingDown, Minus, ChevronRight,
  Clock, CalendarDays, Target, Cpu, Shield,
  Droplets, Thermometer, Wifi, Gauge, Activity,
} from "lucide-react";
import {
  AreaChart, Area, CartesianGrid, ReferenceLine, XAxis, YAxis, Tooltip,
  ResponsiveContainer,
} from "recharts";
import { getRoleFromStorage, UserRole } from "@/lib/roleAccess";
import { getCurrentUserFromStorage } from "@/lib/authSession";
import { MOCK_RECOMMENDATIONS, RiskLevel } from "@/data/mockRecommendations";
import { getForecastForPond, getForecastsForPonds, getSystemForecastSummary } from "@/data/mockForecast";
import type { DayForecast } from "@/data/mockForecast";
import { getPredictionForPond } from "@/data/mockPrediction";
import type { SensorPred, PredStatus, PredTrend } from "@/data/mockPrediction";
import { getMonitoringPonds, PETAMBAK_DEMO_USER_ID, useManagedPonds } from "@/lib/pondRegistry";
import type { ManagedPond } from "@/lib/pondRegistry";
import RecommendationCard from "@/components/RecommendationCard";
import TablePagination from "@/components/TablePagination";

// ── Types ──────────────────────────────────────────────────────────────────
type ActiveTab = "rekomendasi" | "prediksi" | "peramalan";
type ForecastInterval = 30 | 60 | 120 | 180 | 240 | 360 | 720;

interface IntervalForecastPoint {
  hoursAhead: number;
  label: string;
  value: number;
  confidence: number;
  status: PredStatus;
}

const AI_MODULES: {
  key: ActiveTab;
  href: string;
  title: string;
  label: string;
  horizon: string;
  output: string;
  purpose: string;
  icon: React.ReactNode;
}[] = [
  {
    key: "rekomendasi",
    href: "/dashboard/ai-recommendation",
    title: "Rekomendasi Tindakan AI",
    label: "Rekomendasi",
    horizon: "Kondisi saat ini",
    output: "Urutan tindakan operasional",
    purpose: "Menentukan tindakan segera dari masalah sensor yang sudah terdeteksi.",
    icon: <Brain className="w-4 h-4" />,
  },
  {
    key: "prediksi",
    href: "/dashboard/ai-prediction",
    title: "Prediksi Nilai Saat Ini",
    label: "Prediksi",
    horizon: "Snapshot saat ini",
    output: "Nilai / status hasil inferensi",
    purpose: "Mengestimasi nilai atau kelas kondisi pada satu observasi aktif tanpa urutan waktu.",
    icon: <Target className="w-4 h-4" />,
  },
  {
    key: "peramalan",
    href: "/dashboard/ai-forecast",
    title: "Forecast Time-Series AI",
    label: "Peramalan",
    horizon: "12 jam hingga 6 hari",
    output: "Proyeksi nilai dan risiko masa depan",
    purpose: "Meramalkan kondisi mendatang dari urutan data historis dan pola waktu.",
    icon: <CalendarDays className="w-4 h-4" />,
  },
];

// ── Helpers ────────────────────────────────────────────────────────────────
function statusColor(s: PredStatus | string) {
  return s === "Danger" ? "text-red-600" : s === "Warning" ? "text-amber-600" : "text-emerald-600";
}
function statusBg(s: PredStatus | string) {
  return s === "Danger" ? "bg-red-50 border-red-100 text-red-700"
       : s === "Warning" ? "bg-amber-50 border-amber-100 text-amber-700"
       : "bg-emerald-50 border-emerald-100 text-emerald-700";
}
function statusDot(s: PredStatus | string) {
  return s === "Danger" ? "bg-red-500" : s === "Warning" ? "bg-amber-500" : "bg-emerald-500";
}
function trendLabel(t: PredTrend) {
  return t === "improving" ? "Membaik" : t === "worsening" ? "Memburuk" : "Stabil";
}
function trendBadge(t: PredTrend) {
  const base = "text-[10px] font-semibold px-2 py-0.5 rounded-full border";
  return t === "improving" ? `${base} bg-emerald-50 border-emerald-200 text-emerald-700`
       : t === "worsening" ? `${base} bg-red-50 border-red-200 text-red-700`
       : `${base} bg-gray-50 border-gray-200 text-gray-600`;
}

// Sensor icon map
const SENSOR_ICON: Record<string, React.ReactNode> = {
  ammonia:       <Droplets className="w-3.5 h-3.5" />,
  nitrite:       <Activity className="w-3.5 h-3.5" />,
  nitrate:       <Activity className="w-3.5 h-3.5" />,
  ph:            <Gauge className="w-3.5 h-3.5" />,
  alkali:        <Gauge className="w-3.5 h-3.5" />,
  acid:          <Gauge className="w-3.5 h-3.5" />,
  temperature:   <Thermometer className="w-3.5 h-3.5" />,
  signalStrength:<Wifi className="w-3.5 h-3.5" />,
};

// Forecast sensor display config
const FORECAST_SENSORS = [
  { key: "ammonia",     label: "Ammonia",    unit: "mg/L", color: "#f59e0b" },
  { key: "ph",          label: "pH",         unit: "",     color: "#3b82f6" },
  { key: "temperature", label: "Suhu",       unit: "°C",   color: "#ec4899" },
  { key: "nitrate",     label: "Nitrate",    unit: "mg/L", color: "#8b5cf6" },
  { key: "alkali",      label: "Alkali",     unit: "",     color: "#14b8a6" },
  { key: "acid",        label: "Acid",       unit: "",     color: "#f97316" },
];

const FORECAST_INTERVALS: { value: ForecastInterval; label: string }[] = [
  { value: 30,  label: "30 Menit" },
  { value: 60,  label: "1 Jam" },
  { value: 120, label: "2 Jam" },
  { value: 180, label: "3 Jam" },
  { value: 240, label: "4 Jam" },
  { value: 360, label: "6 Jam" },
  { value: 720, label: "12 Jam" },
];

function formatForecastTime(minutesAhead: number): string {
  if (minutesAhead === 0) return "Saat ini";
  const hours = Math.floor(minutesAhead / 60);
  const minutes = minutesAhead % 60;
  if (hours === 0) return `+${minutes}m`;
  if (minutes === 0) return `+${hours}j`;
  return `+${hours}j ${minutes}m`;
}

function buildIntervalForecast(pred: SensorPred, interval: ForecastInterval): IntervalForecastPoint[] {
  const anchors = [
    { hoursAhead: 0, value: pred.currentValue, confidence: 100, status: pred.currentStatus },
    ...pred.points,
  ];

  return Array.from({ length: 720 / interval + 1 }, (_, index) => {
    const minutesAhead = index * interval;
    const hoursAhead = minutesAhead / 60;
    const nextIndex = anchors.findIndex((point) => point.hoursAhead >= hoursAhead);
    const next = anchors[nextIndex];
    const previous = anchors[Math.max(0, nextIndex - 1)];
    const distance = next.hoursAhead - previous.hoursAhead;
    const ratio = distance === 0 ? 0 : (hoursAhead - previous.hoursAhead) / distance;
    const isAnchor = next.hoursAhead === hoursAhead;

    return {
      hoursAhead,
      label: formatForecastTime(minutesAhead),
      value: Number((previous.value + (next.value - previous.value) * ratio).toFixed(2)),
      confidence: Math.round(previous.confidence + (next.confidence - previous.confidence) * ratio),
      status: isAnchor ? next.status : previous.status,
    };
  });
}

// ── Sub-components ────────────────────────────────────────────────────────

// Pond selector pill row
function PondSelector({
  ponds, selected, onChange,
}: { ponds: ManagedPond[]; selected: string; onChange: (id: string) => void }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide shrink-0">Tambak:</span>
      {ponds.map((p) => (
        <button
          key={p.id}
          onClick={() => onChange(p.id)}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            selected === p.id
              ? "bg-teal-600 text-white shadow-sm"
              : "bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-100"
          }`}
        >
          {p.name}
        </button>
      ))}
      {ponds.length === 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
          Tidak ada tambak aktif untuk analisis AI.
        </p>
      )}
    </div>
  );
}

function ModelConceptTable({ focus }: { focus: "prediksi" | "peramalan" }) {
  const [page, setPage] = useState(1);
  const pageSize = 3;
  const rows = [
    { label: "Ketergantungan Waktu", prediction: "Tidak terikat urutan waktu (time-independent)", forecast: "Sangat terikat waktu (time-dependent)" },
    { label: "Sifat Baris Data", prediction: "Baris observasi dapat diacak (independent rows)", forecast: "Harus kronologis dan berurutan (time-series)" },
    { label: "Keluaran EBII", prediction: "Nilai / status tambak pada snapshot saat ini", forecast: "Nilai sensor dan risiko pada waktu mendatang" },
    { label: "Algoritma Umum", prediction: "Linear Regression, Random Forest, XGBoost", forecast: "ARIMA, Prophet, LSTM (RNN)" },
    { label: "Pertanyaan Inti", prediction: "\"Berapa nilai atau status kondisi pada observasi ini?\"", forecast: "\"Berapa nilai variabel X pada waktu Y nanti?\"" },
  ];
  const activePage = Math.min(page, Math.ceil(rows.length / pageSize));
  const pagedRows = rows.slice((activePage - 1) * pageSize, activePage * pageSize);

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-5 py-4">
        <h3 className="text-sm font-semibold text-gray-800">Konteks Teknis Model Machine Learning</h3>
        <p className="mt-1 text-xs text-gray-500">
          Pada EBII, Prediction dan Forecasting adalah dua tugas model berbeda meskipun keduanya menghasilkan estimasi.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-xs">
          <thead>
            <tr className="bg-gray-50">
              <th className="px-5 py-3 text-left font-semibold text-gray-500">Pembeda</th>
              <th className={`px-5 py-3 text-left font-semibold ${focus === "prediksi" ? "text-teal-700" : "text-gray-500"}`}>Prediksi (Prediction)</th>
              <th className={`px-5 py-3 text-left font-semibold ${focus === "peramalan" ? "text-indigo-700" : "text-gray-500"}`}>Peramalan (Forecasting)</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr key={row.label} className="border-t border-gray-50 align-top">
                <td className="px-5 py-3 font-semibold text-gray-600">{row.label}</td>
                <td className={`px-5 py-3 leading-relaxed ${focus === "prediksi" ? "bg-teal-50/40 text-teal-800" : "text-gray-600"}`}>{row.prediction}</td>
                <td className={`px-5 py-3 leading-relaxed ${focus === "peramalan" ? "bg-indigo-50/50 text-indigo-800" : "text-gray-600"}`}>{row.forecast}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TablePagination page={activePage} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} />
    </section>
  );
}

// A prediction here is one model output for the active observation (t0).
function CurrentPredictionCard({ pred }: { pred: SensorPred }) {
  const icon = SENSOR_ICON[pred.sensorKey] ?? <Activity className="h-3.5 w-3.5" />;

  return (
    <div className={`rounded-2xl border bg-white p-4 shadow-sm transition-all hover:shadow-md ${
      pred.currentStatus === "Danger" ? "border-red-100"
      : pred.currentStatus === "Warning" ? "border-amber-100"
      : "border-gray-100"
    }`}>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: pred.color + "18", color: pred.color }}>
            {icon}
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-700">{pred.sensorLabel}</p>
            <p className="text-[10px] text-gray-400">Target model saat ini</p>
          </div>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBg(pred.currentStatus)}`}>
          {pred.currentStatus}
        </span>
      </div>
      <div className="rounded-xl bg-gray-50 p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Nilai Terestimasi (t0)</p>
        <p className={`mt-1 text-2xl font-bold ${statusColor(pred.currentStatus)}`}>
          {pred.currentValue.toFixed(2)}
          {pred.unit && <span className="ml-1 text-xs font-normal text-gray-400">{pred.unit}</span>}
        </p>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[10px] text-gray-500">
        <Target className="h-3 w-3 text-teal-600" />
        <span>Input snapshot -&gt; output nilai/status saat ini</span>
      </div>
    </div>
  );
}

function ForecastDetailChart({
  pred,
  interval,
}: {
  pred: SensorPred;
  interval: ForecastInterval;
}) {
  const data = useMemo(() => buildIntervalForecast(pred, interval), [pred, interval]);
  const futureData = data.slice(1);
  const last = data[data.length - 1];
  const averageConfidence = Math.round(
    futureData.reduce((total, point) => total + point.confidence, 0) / futureData.length
  );
  const firstAlert = futureData.find((point) => point.status !== "Normal");
  const delta = last.value - pred.currentValue;
  const deltaPercent = pred.currentValue === 0 ? 0 : (delta / pred.currentValue) * 100;

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-gray-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-semibold text-gray-800">Chart Forecast Time-Series - {pred.sensorLabel}</h3>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Proyeksi masa depan ditampilkan setiap {FORECAST_INTERVALS.find((item) => item.value === interval)?.label.toLowerCase()} selama horizon 12 jam.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full border px-3 py-1 text-[11px] font-bold ${statusBg(last.status)}`}>
            Status +12j: {last.status}
          </span>
          <span className="rounded-full border border-gray-100 bg-gray-50 px-3 py-1 text-[11px] font-semibold text-gray-600">
            {data.length - 1} titik forecast
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 px-5 pt-4 sm:grid-cols-4">
        {[
          { label: "Nilai Dasar (t0)", value: `${pred.currentValue.toFixed(2)} ${pred.unit}` },
          { label: "Forecast +12 Jam", value: `${last.value.toFixed(2)} ${pred.unit}` },
          { label: "Perubahan", value: `${delta >= 0 ? "+" : ""}${deltaPercent.toFixed(1)}%` },
          { label: "Rata-rata Confidence", value: `${averageConfidence}%` },
        ].map((metric) => (
          <div key={metric.label} className="rounded-xl bg-gray-50 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{metric.label}</p>
            <p className="mt-1 text-base font-bold text-gray-800">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="h-[290px] px-2 pb-2 pt-5 sm:px-5">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 14, bottom: 8, left: 0 }}>
            <defs>
              <linearGradient id={`forecast-${pred.sensorKey}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={pred.color} stopOpacity={0.2} />
                <stop offset="100%" stopColor={pred.color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#f1f5f9" strokeDasharray="4 4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 10, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
              width={44}
              domain={["auto", "auto"]}
            />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 10, borderColor: "#e2e8f0" }}
              labelFormatter={(label) => `Waktu: ${label}`}
              formatter={(value, _name, item) => {
                const point = item.payload as IntervalForecastPoint;
                return [
                  `${Number(value ?? 0).toFixed(2)} ${pred.unit} | Confidence ${point.confidence}% | ${point.status}`,
                  pred.sensorLabel,
                ];
              }}
            />
            <ReferenceLine
              x="Saat ini"
              stroke="#94a3b8"
              strokeDasharray="3 3"
              label={{ value: "Mulai", fill: "#64748b", fontSize: 10 }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={pred.color}
              strokeWidth={2.5}
              fill={`url(#forecast-${pred.sensorKey})`}
              dot={interval >= 120 ? { r: 3, fill: pred.color, strokeWidth: 0 } : false}
              activeDot={{ r: 5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="border-t border-gray-100 px-5 py-3">
        <p className="text-[11px] text-gray-500">
          {firstAlert
            ? `Status non-normal pertama pada horizon tampilan: ${firstAlert.status} di ${firstAlert.label}.`
            : "Tidak ada perubahan ke status Warning atau Danger sepanjang horizon forecast ini."}
          {" "}Interval di bawah 2 jam merupakan interpolasi dari titik time-series model per 2 jam.
        </p>
      </div>
    </section>
  );
}

// ── Rekomendasi Tab ────────────────────────────────────────────────────────
function RekomendasiTab({ role, visiblePonds }: { role: UserRole; visiblePonds: ManagedPond[] }) {
  const [riskFilter, setRiskFilter] = useState<RiskLevel | "all">("all");
  const [pondFilter, setPondFilter] = useState("all");

  const RISK_FILTERS: { label: string; value: RiskLevel | "all" }[] = [
    { label: "Semua",   value: "all"     },
    { label: "Tinggi",  value: "Tinggi"  },
    { label: "Sedang",  value: "Sedang"  },
    { label: "Rendah",  value: "Rendah"  },
    { label: "Normal",  value: "Normal"  },
  ];

  const visible = MOCK_RECOMMENDATIONS.flatMap((recommendation) => {
    const pond = visiblePonds.find((item) => item.id === recommendation.pondId);
    return pond ? [{ ...recommendation, pondName: pond.name }] : [];
  });
  const filtered = visible.filter((r) => {
    const pondMatch   = pondFilter === "all" || r.pondId === pondFilter;
    const riskMatch   = riskFilter === "all" || r.riskLevel === riskFilter;
    return pondMatch && riskMatch;
  });

  const stats = {
    tinggi: visible.filter((r) => r.riskLevel === "Tinggi").length,
    sedang:  visible.filter((r) => r.riskLevel === "Sedang").length,
    rendah:  visible.filter((r) => r.riskLevel === "Rendah").length,
    normal:  visible.filter((r) => r.riskLevel === "Normal").length,
  };

  return (
    <div className="space-y-5">
      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {([
          { label: "Risiko Tinggi", count: stats.tinggi, icon: <AlertTriangle className="w-5 h-5" />, status: "Danger"  as const },
          { label: "Risiko Sedang", count: stats.sedang,  icon: <Zap           className="w-5 h-5" />, status: "Warning" as const },
          { label: "Risiko Rendah", count: stats.rendah,  icon: <Info          className="w-5 h-5" />, status: "Warning" as const },
          { label: "Normal / Aman", count: stats.normal,  icon: <CheckCircle   className="w-5 h-5" />, status: "Normal"  as const },
        ]).map((s) => (
          <div key={s.label} className={`rounded-2xl border p-4 ${statusBg(s.status)}`}>
            <div className={`mb-2 ${statusColor(s.status)}`}>{s.icon}</div>
            <div className={`text-3xl font-bold ${statusColor(s.status)}`}>{s.count}</div>
            <div className="text-xs text-gray-500 mt-0.5 font-medium">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-gray-400 shrink-0" />
          <span className="text-xs font-semibold text-gray-500">Risiko:</span>
          {RISK_FILTERS.map((f) => (
            <button key={f.value} onClick={() => setRiskFilter(f.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                riskFilter === f.value ? "bg-teal-600 text-white shadow-sm" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {role === "admin" && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-gray-500">Tambak:</span>
            <button onClick={() => setPondFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${pondFilter === "all" ? "bg-teal-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >Semua</button>
            {visiblePonds.map((p) => (
              <button key={p.id} onClick={() => setPondFilter(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${pondFilter === p.id ? "bg-teal-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              >{p.name}</button>
            ))}
          </div>
        )}
      </div>

      {/* Cards */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Brain className="w-4 h-4 text-purple-600" />
          <h2 className="text-sm font-semibold text-gray-700">{filtered.length} Rekomendasi AI Ditemukan</h2>
        </div>
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
            <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
            <p className="text-sm text-gray-500">Tidak ada rekomendasi untuk filter yang dipilih.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filtered.map((rec) => <RecommendationCard key={rec.id} rec={rec} />)}
          </div>
        )}
      </div>

      {/* How AI works */}
      <div className="bg-linear-to-br from-purple-50 to-indigo-50 rounded-2xl border border-purple-100 p-5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-purple-100 rounded-xl flex items-center justify-center shrink-0">
            <Brain className="w-4 h-4 text-purple-600" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-purple-800 mb-1">Cara Kerja Rekomendasi AI</h3>
            <p className="text-xs text-purple-700 leading-relaxed">
              AI EBII menganalisis data 8 sensor secara real-time, mendeteksi pola perubahan yang mengindikasikan risiko,
              lalu menghasilkan rekomendasi tindakan terstruktur berdasarkan standar budidaya udang yang telah dikalibrasi.
              Tingkat risiko mencerminkan urgensi intervensi yang diperlukan.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Prediksi Tab ───────────────────────────────────────────────────────────
function PrediksiTab({ visiblePonds }: { visiblePonds: ManagedPond[] }) {
  const [selectedPond, setSelectedPond] = useState(visiblePonds[0]?.id ?? "pond-001");
  const activePond = visiblePonds.find((pond) => pond.id === selectedPond) ?? visiblePonds[0];

  const pred = useMemo(
    () => activePond ? getPredictionForPond(activePond.id, activePond) : undefined,
    [activePond]
  );

  if (!pred) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
        <PondSelector ponds={visiblePonds} selected="" onChange={setSelectedPond} />
      </div>
    );
  }

  const currentStatuses = pred.sensors.map((sensor) => sensor.currentStatus);
  const currentStatus: PredStatus = currentStatuses.includes("Danger")
    ? "Danger"
    : currentStatuses.includes("Warning")
    ? "Warning"
    : "Normal";
  const attentionSensors = pred.sensors.filter((sensor) => sensor.currentStatus !== "Normal");

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3">
        <PondSelector ponds={visiblePonds} selected={activePond?.id ?? ""} onChange={setSelectedPond} />
      </div>

      <ModelConceptTable focus="prediksi" />

      <div className={`rounded-2xl border p-5 ${
        currentStatus === "Danger"  ? "bg-red-50 border-red-100"
      : currentStatus === "Warning" ? "bg-amber-50 border-amber-100"
      : "bg-emerald-50 border-emerald-100"
      }`}>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              currentStatus === "Danger"  ? "bg-red-100"
            : currentStatus === "Warning" ? "bg-amber-100"
            : "bg-emerald-100"
            }`}>
              <Cpu className={`w-5 h-5 ${statusColor(currentStatus)}`} />
            </div>
            <div>
              <p className={`text-sm font-bold ${statusColor(currentStatus)}`}>
                Hasil Prediksi Kondisi Saat Ini: {currentStatus}
              </p>
              <p className="text-xs text-gray-600">
                Model mengevaluasi satu baris fitur dari {pred.pondName}; keluaran ini merepresentasikan nilai dan kelas status pada waktu observasi aktif, bukan kondisi masa depan.
              </p>
            </div>
          </div>
          <span className={`text-[11px] font-bold px-3 py-1.5 rounded-full border ${statusBg(currentStatus)}`}>
            Output t0: {currentStatus}
          </span>
        </div>
      </div>

      {attentionSensors.length > 0 && (
        <div className="space-y-2">
          {attentionSensors.map((sensor) => (
            <div key={sensor.sensorKey} className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
              sensor.currentStatus === "Danger"
                ? "bg-red-50 border-red-100 text-red-800"
                : "bg-amber-50 border-amber-100 text-amber-800"
            }`}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold">{sensor.sensorLabel}:</span>
              <span>nilai estimasi saat ini {sensor.currentValue.toFixed(2)} {sensor.unit} diklasifikasikan sebagai {sensor.currentStatus}.</span>
            </div>
          ))}
        </div>
      )}

      <div>
        <div className="flex items-center gap-2 mb-3">
          <Target className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm font-semibold text-gray-700">Output Prediksi Nilai Saat Ini</h3>
          <span className="text-[11px] text-gray-400">({pred.sensors.length} target sensor)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {pred.sensors.map((sensor) => <CurrentPredictionCard key={sensor.sensorKey} pred={sensor} />)}
        </div>
      </div>

      <div className="bg-linear-to-br from-teal-50 to-cyan-50 rounded-2xl border border-teal-100 p-5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-teal-100 rounded-xl flex items-center justify-center shrink-0">
            <Target className="w-4 h-4 text-teal-600" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-teal-800 mb-1">Cara Kerja Prediksi</h3>
            <p className="text-xs text-teal-700 leading-relaxed">
              Prediction pada proyek ini bekerja pada satu snapshot data sensor saat ini. Fitur seperti ammonia, nitrite,
              nitrate, pH, suhu, alkali, acid, dan sinyal diperlakukan sebagai atribut dalam satu baris observasi; model
              memetakan fitur tersebut menjadi estimasi nilai atau kelas status saat ini. Karena tidak memodelkan urutan
              waktu, baris pelatihan dapat diacak dan algoritma seperti Linear Regression, Random Forest, atau XGBoost sesuai digunakan.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Peramalan Tab ──────────────────────────────────────────────────────────
function PeramalanTab({ role, visiblePonds }: { role: UserRole; visiblePonds: ManagedPond[] }) {
  const [selectedPond, setSelectedPond] = useState(visiblePonds[0]?.id ?? "pond-001");
  const [selectedDay, setSelectedDay] = useState(0);
  const [selectedForecastSensorKey, setSelectedForecastSensorKey] = useState("ammonia");
  const [forecastInterval, setForecastInterval] = useState<ForecastInterval>(60);
  const [systemTablePage, setSystemTablePage] = useState(1);
  const activePond = visiblePonds.find((pond) => pond.id === selectedPond) ?? visiblePonds[0];

  const pondForecast = useMemo(
    () => activePond ? getForecastForPond(activePond.id, activePond) : undefined,
    [activePond]
  );
  const intradayForecast = useMemo(
    () => activePond ? getPredictionForPond(activePond.id, activePond) : undefined,
    [activePond]
  );
  const visibleSystemForecasts = useMemo(() => getForecastsForPonds(visiblePonds), [visiblePonds]);
  const systemSummary = useMemo(() => getSystemForecastSummary(visibleSystemForecasts), [visibleSystemForecasts]);
  const dayDetail: DayForecast | undefined = pondForecast?.forecast[selectedDay];
  const selectedForecastSensor = intradayForecast?.sensors.find((sensor) => sensor.sensorKey === selectedForecastSensorKey)
    ?? intradayForecast?.sensors[0];
  const systemTablePageSize = 2;
  const activeSystemTablePage = Math.min(systemTablePage, Math.max(1, Math.ceil(visibleSystemForecasts.length / systemTablePageSize)));
  const pagedSystemForecasts = visibleSystemForecasts.slice(
    (activeSystemTablePage - 1) * systemTablePageSize,
    activeSystemTablePage * systemTablePageSize,
  );

  const trendLabelForecast = (t: string) =>
    t === "improving" ? "Membaik" : t === "worsening" ? "Memburuk" : "Stabil";

  const riskBadge = (r: string) =>
    r === "Danger"  ? "bg-red-100 text-red-700 border-red-200"
  : r === "Warning" ? "bg-amber-100 text-amber-700 border-amber-200"
  : "bg-emerald-100 text-emerald-700 border-emerald-200";

  const defaultActions: Record<string, string[]> = {
    Danger:  ["Tingkatkan aerasi segera", "Kurangi pakan 30–40%", "Ganti air 20% volume kolam", "Monitor setiap 2 jam"],
    Warning: ["Pantau parameter lebih sering", "Kurangi pakan 10–15%", "Pastikan aerator optimal"],
    Normal:  ["Pertahankan jadwal pakan", "Lanjutkan probiotik mingguan", "Jadwalkan pengecekan rutin"],
  };

  return (
    <div className="space-y-5">

      {/* System overview — all ponds × all days (admin only) */}
      {role === "admin" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-gray-700">Ringkasan Sistem — 6 Hari ke Depan</h3>
          </div>
          <div className="overflow-x-auto scrollbar-hide">
            <table className="w-full text-xs min-w-[520px]">
              <thead>
                <tr>
                  <th className="text-left py-2 pr-4 text-gray-400 font-semibold uppercase tracking-wide text-[10px]">Tambak</th>
                  {systemSummary.map((d) => (
                    <th key={d.date} className="text-center py-2 px-2 text-gray-500 font-semibold">{d.date}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pagedSystemForecasts.map((pf) => (
                  <tr key={pf.pondId} className="border-t border-gray-50">
                    <td className="py-2.5 pr-4 font-semibold text-gray-700 whitespace-nowrap">{pf.pondName}</td>
                    {pf.forecast.map((day, i) => (
                      <td key={i} className="py-2 px-2 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${riskBadge(day.riskLevel)}`}>
                          {day.riskLevel}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={activeSystemTablePage}
            pageSize={systemTablePageSize}
            totalItems={visibleSystemForecasts.length}
            onPageChange={setSystemTablePage}
          />
          {/* Day danger/warning counts */}
          <div className="mt-3 grid grid-cols-6 gap-2">
            {systemSummary.map((d) => (
              <div key={d.date} className="text-center">
                <p className="text-[9px] text-gray-400 mb-1">{d.date}</p>
                <div className="flex flex-col gap-0.5">
                  {d.dangerCount  > 0 && <span className="text-[9px] font-bold text-red-600">{d.dangerCount}× Danger</span>}
                  {d.warningCount > 0 && <span className="text-[9px] font-bold text-amber-600">{d.warningCount}× Warning</span>}
                  {d.normalCount  > 0 && <span className="text-[9px] font-bold text-emerald-600">{d.normalCount}× Normal</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pond selector */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3">
        <PondSelector ponds={visiblePonds} selected={activePond?.id ?? ""} onChange={(id) => { setSelectedPond(id); setSelectedDay(0); }} />
      </div>

      <ModelConceptTable focus="peramalan" />

      {intradayForecast && selectedForecastSensor && (
        <>
          <section className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-indigo-900">Forecast Intrahari - Time-Series 12 Jam</h3>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-indigo-700">
                  Setiap titik adalah proyeksi waktu mendatang yang bergantung pada urutan historis. Pilih target sensor dan interval tampilan chart.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-3 py-1 text-[11px] font-bold ${statusBg(intradayForecast.overallStatus12h)}`}>
                    Status +12j: {intradayForecast.overallStatus12h}
                  </span>
                  <span className={trendBadge(intradayForecast.overallTrend)}>
                    Tren {trendLabel(intradayForecast.overallTrend)}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-500">Interval:</span>
                {FORECAST_INTERVALS.map((interval) => (
                  <button
                    key={interval.value}
                    onClick={() => setForecastInterval(interval.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      forecastInterval === interval.value
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-white text-indigo-600 hover:bg-indigo-100"
                    }`}
                  >
                    {interval.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-500">Target Forecast:</span>
              {intradayForecast.sensors.map((sensor) => (
                <button
                  key={sensor.sensorKey}
                  onClick={() => setSelectedForecastSensorKey(sensor.sensorKey)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                    selectedForecastSensor.sensorKey === sensor.sensorKey
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-indigo-100 bg-white text-gray-600 hover:border-teal-200 hover:bg-teal-50"
                  }`}
                >
                  {sensor.sensorLabel}
                </button>
              ))}
            </div>
          </section>

          <ForecastDetailChart pred={selectedForecastSensor} interval={forecastInterval} />

          {intradayForecast.sensors.some((sensor) => sensor.alertNote) && (
            <div className="space-y-2">
              {intradayForecast.sensors.filter((sensor) => sensor.alertNote).map((sensor) => (
                <div key={sensor.sensorKey} className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
                  sensor.alertType === "Normal"
                    ? "border-emerald-100 bg-emerald-50 text-emerald-800"
                    : sensor.alertType === "Danger"
                    ? "border-red-100 bg-red-50 text-red-800"
                    : "border-amber-100 bg-amber-50 text-amber-800"
                }`}>
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-semibold">{sensor.sensorLabel}:</span>
                  <span>{sensor.alertNote}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* 6-day forecast strip */}
      {pondForecast && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <CalendarDays className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-gray-700">Forecast Harian - Time-Series 6 Hari - {pondForecast.pondName}</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {pondForecast.forecast.map((day, i) => {
              const isSelected = selectedDay === i;
              const trendArrow =
                day.trend === "improving" ? <TrendingUp   className="w-3 h-3 text-emerald-500" />
              : day.trend === "worsening" ? <TrendingDown className="w-3 h-3 text-red-500" />
              : <Minus className="w-3 h-3 text-gray-400" />;

              return (
                <button
                  key={i}
                  onClick={() => setSelectedDay(i)}
                  className={`rounded-2xl border p-3.5 text-left transition-all ${
                    isSelected
                      ? "border-teal-400 bg-teal-50 shadow-sm ring-2 ring-teal-200"
                      : "bg-white border-gray-100 hover:border-gray-200 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className={`text-[10px] font-bold uppercase tracking-wide ${isSelected ? "text-teal-600" : "text-gray-400"}`}>{day.day}</p>
                    {trendArrow}
                  </div>
                  <p className="text-xs text-gray-500 mb-2">{day.date}</p>
                  <span className={`inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full border ${riskBadge(day.riskLevel)}`}>
                    {day.riskLevel}
                  </span>
                  <div className="mt-2 space-y-0.5">
                    <p className="text-[10px] text-gray-500">NH₃ <span className={`font-semibold ${day.ammonia > 0.5 ? "text-amber-600" : "text-gray-700"}`}>{day.ammonia} mg/L</span></p>
                    <p className="text-[10px] text-gray-500">pH <span className="text-gray-700 font-semibold">{day.ph}</span></p>
                    <p className="text-[10px] text-gray-500">Suhu <span className="text-gray-700 font-semibold">{day.temperature}°C</span></p>
                  </div>
                  <div className="mt-2 h-1 rounded-full overflow-hidden bg-gray-100">
                    <div
                      className={`h-full rounded-full ${day.ammoniaConf >= 85 ? "bg-emerald-400" : day.ammoniaConf >= 70 ? "bg-amber-400" : "bg-red-400"}`}
                      style={{ width: `${day.ammoniaConf}%` }}
                    />
                  </div>
                  <p className="text-[9px] text-gray-400 mt-0.5">Confidence {day.ammoniaConf}%</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected day detail */}
      {dayDetail && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* Detail panel */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className={`px-5 py-4 border-b ${
              dayDetail.riskLevel === "Danger"  ? "bg-red-50 border-red-100"
            : dayDetail.riskLevel === "Warning" ? "bg-amber-50 border-amber-100"
            : "bg-emerald-50 border-emerald-100"
            }`}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${riskBadge(dayDetail.riskLevel)}`}>
                      {dayDetail.riskLevel}
                    </span>
                    <span className={`text-[10px] font-semibold ${trendBadge(dayDetail.trend as PredTrend)}`}>
                      {trendLabelForecast(dayDetail.trend)}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-gray-800 mt-1">{dayDetail.day} — {dayDetail.date}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-gray-500">Confidence Forecast</p>
                  <p className="text-lg font-bold text-gray-700">{dayDetail.ammoniaConf}%</p>
                </div>
              </div>
              <p className="text-xs text-gray-600 mt-2 leading-relaxed">{dayDetail.note}</p>
            </div>

            {/* Sensor values grid */}
            <div className="p-5">
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Nilai Sensor Peramalan</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {FORECAST_SENSORS.map((sc) => {
                  const val = dayDetail[sc.key as keyof DayForecast] as number;
                  return (
                    <div key={sc.key} className="bg-gray-50 rounded-xl p-3">
                      <div className="flex items-center gap-1.5 mb-1">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: sc.color }} />
                        <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">{sc.label}</p>
                      </div>
                      <p className="text-lg font-bold text-gray-800">
                        {val.toFixed(2)}
                        {sc.unit && <span className="text-xs font-normal text-gray-400 ml-1">{sc.unit}</span>}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recommended actions */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-semibold text-gray-800">Tindakan yang Dianjurkan</h3>
            </div>
            <div className="space-y-2.5">
              {(defaultActions[dayDetail.riskLevel] ?? defaultActions.Normal).map((action, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-white text-[10px] font-bold mt-0.5 ${
                    dayDetail.riskLevel === "Danger"  ? "bg-red-500"
                  : dayDetail.riskLevel === "Warning" ? "bg-amber-500"
                  : "bg-emerald-500"
                  }`}>{i + 1}</div>
                  <p className="text-xs text-gray-700 leading-relaxed">{action}</p>
                </div>
              ))}
            </div>

            {/* Risk trend across 6 days */}
            {pondForecast && (
              <div className="mt-5 pt-4 border-t border-gray-100">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2.5">Tren Risiko 6 Hari</p>
                <div className="space-y-1.5">
                  {pondForecast.forecast.map((d, i) => (
                    <div key={i} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      selectedDay === i ? "bg-teal-50 border border-teal-100" : "hover:bg-gray-50"
                    }`} onClick={() => setSelectedDay(i)}>
                      <div className={`w-2 h-2 rounded-full shrink-0 ${statusDot(d.riskLevel)}`} />
                      <span className="text-[10px] text-gray-500 font-medium w-14 shrink-0">{d.day}</span>
                      <span className="text-[10px] text-gray-400">{d.date}</span>
                      <span className={`ml-auto text-[10px] font-bold ${statusColor(d.riskLevel)}`}>{d.riskLevel}</span>
                      {selectedDay === i && <ChevronRight className="w-3 h-3 text-teal-500 shrink-0" />}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* How forecasting works */}
      <div className="bg-linear-to-br from-indigo-50 to-purple-50 rounded-2xl border border-indigo-100 p-5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-indigo-100 rounded-xl flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-indigo-800 mb-1">Cara Kerja Peramalan</h3>
            <p className="text-xs text-indigo-700 leading-relaxed">
              Forecasting memerlukan data sensor yang dipertahankan urut berdasarkan waktu karena nilai sebelumnya
              menjadi konteks untuk nilai mendatang. Forecast intrahari menampilkan proyeksi 12 jam dengan pilihan
              interval, sedangkan forecast harian merangkum risiko sampai 6 hari. Model time-series seperti ARIMA,
              Prophet, atau LSTM dapat menangkap tren dan pola musiman; confidence menurun saat horizon makin jauh.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Workspace ─────────────────────────────────────────────────────────
export default function AIWorkspace({ activeTab }: { activeTab: ActiveTab }) {
  const [role, setRole] = useState<UserRole>("petambak");
  const [activeUserId, setActiveUserId] = useState("");
  const managedPonds = useManagedPonds();

  useEffect(() => {
    const r = getRoleFromStorage();
    const currentUser = getCurrentUserFromStorage();
    // The selected role is persisted in browser storage and is unavailable during SSR.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (r) setRole(r);
    if (r === "petambak") setActiveUserId(currentUser?.id ?? PETAMBAK_DEMO_USER_ID);
  }, []);

  const visiblePonds = useMemo(() => getMonitoringPonds(managedPonds, role, activeUserId), [managedPonds, role, activeUserId]);
  const selectedModule = AI_MODULES.find((module) => module.key === activeTab) ?? AI_MODULES[0];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-teal-100 bg-linear-to-r from-teal-50 via-white to-indigo-50 p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-teal-700">
              <Brain className="h-3.5 w-3.5" />
              Modul AI EBII
            </span>
            <h1 className="mt-3 text-xl font-bold text-gray-900">{selectedModule.title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{selectedModule.purpose}</p>
          </div>
          <div className="grid min-w-0 grid-cols-2 gap-3 sm:min-w-[350px]">
            <div className="rounded-xl border border-white bg-white/80 p-3 shadow-sm">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Horizon Analisis</p>
              <p className="mt-1 text-sm font-semibold text-gray-800">{selectedModule.horizon}</p>
            </div>
            <div className="rounded-xl border border-white bg-white/80 p-3 shadow-sm">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Keluaran Utama</p>
              <p className="mt-1 text-sm font-semibold text-gray-800">{selectedModule.output}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Each AI outcome is a distinct feature and route. */}
      <nav aria-label="Fitur AI" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {AI_MODULES.map((module) => (
          <Link
            key={module.key}
            href={module.href}
            aria-current={activeTab === module.key ? "page" : undefined}
            className={`rounded-2xl border p-4 transition-all ${
              activeTab === module.key
                ? "border-teal-500 bg-teal-600 text-white shadow-sm"
                : "border-gray-100 bg-white text-gray-600 shadow-sm hover:border-teal-200 hover:bg-teal-50"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              {module.icon}
              {module.label}
            </div>
            <p className={`mt-2 text-xs font-medium ${activeTab === module.key ? "text-teal-50" : "text-gray-400"}`}>
              {module.horizon}
            </p>
            <p className={`mt-1 text-xs leading-relaxed ${activeTab === module.key ? "text-white/90" : "text-gray-500"}`}>
              {module.output}
            </p>
          </Link>
        ))}
      </nav>

      {activeTab === "rekomendasi" && (
        <RekomendasiTab role={role} visiblePonds={visiblePonds} />
      )}
      {activeTab === "prediksi" && (
        <PrediksiTab visiblePonds={visiblePonds} />
      )}
      {activeTab === "peramalan" && (
        <PeramalanTab role={role} visiblePonds={visiblePonds} />
      )}
    </div>
  );
}
