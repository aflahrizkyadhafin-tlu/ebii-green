"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AreaChart as AreaChartIcon,
  BarChart3,
  Battery,
  CalendarRange,
  Clock3,
  Download,
  FileText,
  Filter,
  Leaf,
  LineChart as LineChartIcon,
  TrendingDown,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CARBON_FACTOR_KG_PER_KWH, EnergyReading, generateEnergyHistory } from "@/data/mockEnergy";
import TablePagination from "@/components/TablePagination";
import { getRoleFromStorage, UserRole } from "@/lib/roleAccess";
import { getCurrentUserFromStorage } from "@/lib/authSession";
import { getMonitoringPonds, PETAMBAK_DEMO_USER_ID, useManagedPonds } from "@/lib/pondRegistry";

type TimeRange = "24h" | "7d" | "30d" | "custom";
type ChartType = "area" | "line" | "bar";
type EnergyMetric = "consumption" | "saving" | "carbon" | "aerator";
type IntervalHours = 1 | 6 | 24;

interface TimelinePoint {
  timestamp: string;
  label: string;
  conventional: number;
  optimized: number;
  saving: number;
  carbon: number;
  aerator: number;
}

interface PondReportRow {
  pondName: string;
  optimized: number;
  saving: number;
  savingPct: number;
  carbon: number;
  aerator: number;
}

const REF_NOW = new Date("2026-05-26T08:00:00");
const PERIOD_OPTIONS: { key: TimeRange; label: string; interval: IntervalHours }[] = [
  { key: "24h", label: "24 Jam", interval: 1 },
  { key: "7d", label: "7 Hari", interval: 6 },
  { key: "30d", label: "30 Hari", interval: 24 },
  { key: "custom", label: "Kustom", interval: 6 },
];
const INTERVAL_OPTIONS: { value: IntervalHours; label: string }[] = [
  { value: 1, label: "Per Jam" },
  { value: 6, label: "Per 6 Jam" },
  { value: 24, label: "Per Hari" },
];
const METRICS: { key: EnergyMetric; label: string; unit: string; description: string }[] = [
  { key: "consumption", label: "Konsumsi Energi", unit: "kWh", description: "Baseline dibanding optimasi AI" },
  { key: "saving", label: "Penghematan", unit: "kWh", description: "Energi yang berhasil dihemat" },
  { key: "carbon", label: "Karbon Dicegah", unit: "kg CO2", description: "Estimasi reduksi emisi" },
  { key: "aerator", label: "Jam Aerator", unit: "jam", description: "Durasi operasi terkontrol" },
];

function round(value: number, decimals = 2): number {
  return Number(value.toFixed(decimals));
}

function formatNumber(value: number, decimals = 1): string {
  return value.toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function toInputDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getRange(range: TimeRange, customFrom: string, customTo: string): [Date, Date] {
  if (range === "custom") {
    const first = new Date(customFrom);
    const second = new Date(customTo);
    if (Number.isNaN(first.getTime()) || Number.isNaN(second.getTime())) {
      return [new Date(REF_NOW.getTime() - 7 * 24 * 3_600_000), REF_NOW];
    }
    return first <= second ? [first, second] : [second, first];
  }

  const hours = range === "24h" ? 24 : range === "7d" ? 24 * 7 : 24 * 30;
  return [new Date(REF_NOW.getTime() - hours * 3_600_000), REF_NOW];
}

function formatAxisLabel(timestamp: string, interval: IntervalHours): string {
  const date = new Date(timestamp);
  if (interval === 24) {
    return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  }
  if (interval === 6) {
    return `${date.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} ${date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
  }
  return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function periodLabel(from: Date, to: Date): string {
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  };
  return `${from.toLocaleString("id-ID", options)} - ${to.toLocaleString("id-ID", options)}`;
}

function buildTimeline(rows: EnergyReading[], interval: IntervalHours): TimelinePoint[] {
  const map = new Map<string, TimelinePoint>();
  const firstTimestamp = new Date(rows[0]?.timestamp ?? REF_NOW).getTime();
  const bucketDuration = interval * 3_600_000;

  for (const row of rows) {
    const elapsed = new Date(row.timestamp).getTime() - firstTimestamp;
    const bucketTimestamp = new Date(firstTimestamp + Math.floor(elapsed / bucketDuration) * bucketDuration).toISOString();
    const current = map.get(bucketTimestamp) ?? {
      timestamp: bucketTimestamp,
      label: formatAxisLabel(bucketTimestamp, interval),
      conventional: 0,
      optimized: 0,
      saving: 0,
      carbon: 0,
      aerator: 0,
    };
    current.conventional += row.conventionalKwh;
    current.optimized += row.optimizedKwh;
    current.saving += row.conventionalKwh - row.optimizedKwh;
    current.carbon += (row.conventionalKwh - row.optimizedKwh) * CARBON_FACTOR_KG_PER_KWH;
    current.aerator += row.aeratorHours;
    map.set(bucketTimestamp, current);
  }

  return [...map.values()].map((point) => ({
    ...point,
    conventional: round(point.conventional),
    optimized: round(point.optimized),
    saving: round(point.saving),
    carbon: round(point.carbon),
    aerator: round(point.aerator),
  }));
}

function buildPondReport(rows: EnergyReading[]): PondReportRow[] {
  const grouped = new Map<string, PondReportRow & { conventional: number }>();
  for (const row of rows) {
    const current = grouped.get(row.pondId) ?? {
      pondName: row.pondName,
      conventional: 0,
      optimized: 0,
      saving: 0,
      savingPct: 0,
      carbon: 0,
      aerator: 0,
    };
    current.conventional += row.conventionalKwh;
    current.optimized += row.optimizedKwh;
    current.saving += row.conventionalKwh - row.optimizedKwh;
    current.aerator += row.aeratorHours;
    current.carbon += (row.conventionalKwh - row.optimizedKwh) * CARBON_FACTOR_KG_PER_KWH;
    grouped.set(row.pondId, current);
  }

  return [...grouped.values()].map((row) => ({
    pondName: row.pondName,
    optimized: round(row.optimized),
    saving: round(row.saving),
    savingPct: row.conventional ? round((row.saving / row.conventional) * 100, 1) : 0,
    carbon: round(row.carbon),
    aerator: round(row.aerator),
  }));
}

function EnergyChart({
  data,
  chartType,
  metric,
}: {
  data: TimelinePoint[];
  chartType: ChartType;
  metric: EnergyMetric;
}) {
  const definition = METRICS.find((item) => item.key === metric) ?? METRICS[0];
  const isConsumption = metric === "consumption";
  const dataKey = metric === "saving" ? "saving" : metric === "carbon" ? "carbon" : "aerator";
  const mainColor = metric === "saving" ? "#10b981" : metric === "carbon" ? "#059669" : "#f59e0b";
  const tooltip = (
    <Tooltip
      contentStyle={{ fontSize: 12, borderRadius: 12, borderColor: "#e5e7eb" }}
      formatter={(value, name) => [`${formatNumber(Number(value), 2)} ${definition.unit}`, String(name)]}
    />
  );
  const axes = (
    <>
      <CartesianGrid stroke="#eef2f7" strokeDasharray="4 4" vertical={false} />
      <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} minTickGap={25} />
      <YAxis tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} width={44} />
      {tooltip}
      {isConsumption && <Legend wrapperStyle={{ fontSize: 11 }} />}
    </>
  );

  if (chartType === "bar") {
    return (
      <BarChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
        {axes}
        {isConsumption ? (
          <>
            <Bar dataKey="conventional" name="Konvensional" fill="#fda4af" radius={[4, 4, 0, 0]} maxBarSize={34} />
            <Bar dataKey="optimized" name="Dengan Optimasi AI" fill="#14b8a6" radius={[4, 4, 0, 0]} maxBarSize={34} />
          </>
        ) : (
          <Bar dataKey={dataKey} name={definition.label} fill={mainColor} radius={[4, 4, 0, 0]} maxBarSize={38} />
        )}
      </BarChart>
    );
  }

  if (chartType === "line") {
    return (
      <LineChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
        {axes}
        {isConsumption ? (
          <>
            <Line type="monotone" dataKey="conventional" name="Konvensional" stroke="#fb7185" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="optimized" name="Dengan Optimasi AI" stroke="#0d9488" strokeWidth={2.5} dot={false} />
          </>
        ) : (
          <Line type="monotone" dataKey={dataKey} name={definition.label} stroke={mainColor} strokeWidth={2.5} dot={false} />
        )}
      </LineChart>
    );
  }

  return (
    <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
      {axes}
      {isConsumption ? (
        <>
          <Area type="monotone" dataKey="conventional" name="Konvensional" stroke="#fb7185" fill="#fecdd3" fillOpacity={0.5} strokeWidth={2} />
          <Area type="monotone" dataKey="optimized" name="Dengan Optimasi AI" stroke="#0d9488" fill="#99f6e4" fillOpacity={0.5} strokeWidth={2} />
        </>
      ) : (
        <Area type="monotone" dataKey={dataKey} name={definition.label} stroke={mainColor} fill={mainColor} fillOpacity={0.15} strokeWidth={2.5} />
      )}
    </AreaChart>
  );
}

export default function EnergyPage() {
  const [role, setRole] = useState<UserRole>("petambak");
  const [activeUserId, setActiveUserId] = useState("");
  const [selectedPond, setSelectedPond] = useState("all");
  const [timeRange, setTimeRange] = useState<TimeRange>("7d");
  const [customFrom, setCustomFrom] = useState("2026-05-19T00:00");
  const [customTo, setCustomTo] = useState(toInputDateTime(REF_NOW));
  const [interval, setInterval] = useState<IntervalHours>(6);
  const [metric, setMetric] = useState<EnergyMetric>("consumption");
  const [chartType, setChartType] = useState<ChartType>("area");
  const [creatingReport, setCreatingReport] = useState(false);
  const [reportPage, setReportPage] = useState(1);
  const [intervalTablePage, setIntervalTablePage] = useState(1);

  useEffect(() => {
    const storedRole = getRoleFromStorage();
    const currentUser = getCurrentUserFromStorage();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (storedRole) setRole(storedRole);
    if (storedRole === "petambak") setActiveUserId(currentUser?.id ?? PETAMBAK_DEMO_USER_ID);
  }, []);

  const managedPonds = useManagedPonds();
  const monitoringPonds = useMemo(() => getMonitoringPonds(managedPonds, role, activeUserId), [managedPonds, role, activeUserId]);
  const activeSelectedPond = selectedPond === "all" || monitoringPonds.some((pond) => pond.id === selectedPond)
    ? selectedPond
    : "all";
  const [from, to] = useMemo(() => getRange(timeRange, customFrom, customTo), [timeRange, customFrom, customTo]);
  const scopedPonds = useMemo(
    () => activeSelectedPond === "all" ? monitoringPonds : monitoringPonds.filter((pond) => pond.id === activeSelectedPond),
    [activeSelectedPond, monitoringPonds],
  );
  const rawData = useMemo(
    () => generateEnergyHistory(scopedPonds, from, to, 1),
    [scopedPonds, from, to],
  );
  const timeline = useMemo(() => buildTimeline(rawData, interval), [rawData, interval]);
  const pondReport = useMemo(() => buildPondReport(rawData), [rawData]);
  const reportPageSize = 2;
  const intervalTablePageSize = 8;
  const activeReportPage = Math.min(reportPage, Math.max(1, Math.ceil(pondReport.length / reportPageSize)));
  const activeIntervalTablePage = Math.min(intervalTablePage, Math.max(1, Math.ceil(timeline.length / intervalTablePageSize)));
  const pagedPondReport = pondReport.slice((activeReportPage - 1) * reportPageSize, activeReportPage * reportPageSize);
  const reversedTimeline = [...timeline].reverse();
  const pagedTimeline = reversedTimeline.slice(
    (activeIntervalTablePage - 1) * intervalTablePageSize,
    activeIntervalTablePage * intervalTablePageSize,
  );
  const scopeLabel = activeSelectedPond === "all"
    ? "Semua Tambak Aktif"
    : scopedPonds[0]?.name ?? "Tidak ada tambak aktif";
  const rangeText = periodLabel(from, to);

  const summary = useMemo(() => {
    const conventional = rawData.reduce((total, row) => total + row.conventionalKwh, 0);
    const optimized = rawData.reduce((total, row) => total + row.optimizedKwh, 0);
    const saving = conventional - optimized;
    const carbon = saving * CARBON_FACTOR_KG_PER_KWH;
    const aerator = rawData.reduce((total, row) => total + row.aeratorHours, 0);
    return {
      conventional: round(conventional),
      optimized: round(optimized),
      saving: round(saving),
      savingPct: conventional ? round((saving / conventional) * 100, 1) : 0,
      carbon: round(carbon),
      aerator: round(aerator),
    };
  }, [rawData]);

  const topSavingPond = [...pondReport].sort((first, second) => second.savingPct - first.savingPct)[0];
  const savingStatus = summary.savingPct >= 35 ? "Efisien" : summary.savingPct >= 25 ? "Cukup Efisien" : "Perlu Optimasi";
  const recommendation = summary.savingPct >= 35
    ? "Pertahankan jadwal kontrol aerator; penghematan sudah berada di atas target 35%."
    : summary.savingPct >= 25
    ? "Evaluasi jam puncak operasi aerator untuk mengejar target penghematan 35%."
    : "Tinjau kembali pola aktivasi aerator dan konsumsi beban tinggi pada periode terpilih.";
  const carbonPie = [
    { name: "CO2 Dicegah", value: summary.carbon, color: "#10b981" },
    { name: "Emisi Operasional", value: round(summary.optimized * CARBON_FACTOR_KG_PER_KWH), color: "#e2e8f0" },
  ];

  function choosePeriod(key: TimeRange, suggestedInterval: IntervalHours) {
    setTimeRange(key);
    setInterval(suggestedInterval);
    setReportPage(1);
    setIntervalTablePage(1);
  }

  function choosePond(pondId: string) {
    setSelectedPond(pondId);
    setReportPage(1);
    setIntervalTablePage(1);
  }

  function chooseInterval(selectedInterval: IntervalHours) {
    setInterval(selectedInterval);
    setIntervalTablePage(1);
  }

  function exportCSVReport() {
    const lines = [
      ["EBII Green System - Laporan Energi dan Karbon"],
      ["Cakupan", scopeLabel],
      ["Periode", rangeText],
      ["Interval", `${interval} jam`],
      [],
      ["Ringkasan"],
      ["Konsumsi Konvensional (kWh)", summary.conventional],
      ["Konsumsi Optimasi AI (kWh)", summary.optimized],
      ["Penghematan (kWh)", summary.saving],
      ["Penghematan (%)", summary.savingPct],
      ["CO2 Dicegah (kg)", summary.carbon],
      ["Jam Operasi Aerator", summary.aerator],
      [],
      ["Rincian Tambak", "Optimasi AI (kWh)", "Hemat (kWh)", "Hemat (%)", "CO2 Dicegah (kg)", "Aerator (jam)"],
      ...pondReport.map((row) => [row.pondName, row.optimized, row.saving, row.savingPct, row.carbon, row.aerator]),
    ];
    const content = lines.map((row) => row.map((value) => `"${value ?? ""}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `ebii_energi_karbon_${activeSelectedPond}_${from.toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function exportPDFReport() {
    setCreatingReport(true);
    try {
      const { jsPDF } = await import("jspdf");
      const { autoTable } = await import("jspdf-autotable");
      const document = new jsPDF({ unit: "mm", format: "a4" });
      const teal: [number, number, number] = [13, 148, 136];
      const margin = 14;
      const pageWidth = document.internal.pageSize.getWidth();

      document.setFillColor(...teal);
      document.rect(0, 0, pageWidth, 42, "F");
      document.setTextColor(255, 255, 255);
      document.setFont("helvetica", "bold");
      document.setFontSize(19);
      document.text("EBII Green System", margin, 17);
      document.setFontSize(11);
      document.setFont("helvetica", "normal");
      document.text("Laporan Energi dan Karbon", margin, 26);
      document.setFontSize(8.5);
      document.text(`${scopeLabel} | ${rangeText} | Interval ${interval} jam`, margin, 35);

      document.setTextColor(35, 45, 60);
      document.setFont("helvetica", "bold");
      document.setFontSize(11);
      document.text("Ringkasan Performa", margin, 53);
      autoTable(document, {
        startY: 57,
        head: [["Indikator", "Nilai"]],
        body: [
          ["Konsumsi setelah optimasi AI", `${formatNumber(summary.optimized, 2)} kWh`],
          ["Energi dihemat", `${formatNumber(summary.saving, 2)} kWh (${formatNumber(summary.savingPct, 1)}%)`],
          ["Emisi CO2 dicegah", `${formatNumber(summary.carbon, 2)} kg CO2`],
          ["Jam operasi aerator", `${formatNumber(summary.aerator, 2)} jam`],
          ["Status efisiensi", savingStatus],
        ],
        margin: { left: margin, right: margin },
        headStyles: { fillColor: teal },
        alternateRowStyles: { fillColor: [240, 253, 250] },
        styles: { fontSize: 9, cellPadding: 3 },
      });

      document.setFont("helvetica", "bold");
      document.text("Rincian per Tambak", margin, 106);
      autoTable(document, {
        startY: 110,
        head: [["Tambak", "Energi AI (kWh)", "Hemat (%)", "CO2 (kg)", "Aerator (jam)"]],
        body: pondReport.map((row) => [
          row.pondName,
          formatNumber(row.optimized, 2),
          `${formatNumber(row.savingPct, 1)}%`,
          formatNumber(row.carbon, 2),
          formatNumber(row.aerator, 2),
        ]),
        margin: { left: margin, right: margin },
        headStyles: { fillColor: teal },
        styles: { fontSize: 8.5, cellPadding: 3 },
      });

      document.setFont("helvetica", "bold");
      document.text("Rekomendasi Operasional", margin, 150);
      document.setFont("helvetica", "normal");
      document.setFontSize(9);
      document.text(document.splitTextToSize(recommendation, pageWidth - margin * 2), margin, 157);
      document.save(`ebii_laporan_energi_${activeSelectedPond}_${from.toISOString().slice(0, 10)}.pdf`);
    } finally {
      setCreatingReport(false);
    }
  }

  const cards = [
    {
      label: "Energi Operasional",
      value: `${formatNumber(summary.optimized)} kWh`,
      detail: `Baseline ${formatNumber(summary.conventional)} kWh`,
      icon: <Battery className="h-5 w-5" />,
      theme: "bg-teal-50 text-teal-700 border-teal-100",
    },
    {
      label: "Energi Dihemat",
      value: `${formatNumber(summary.saving)} kWh`,
      detail: `${formatNumber(summary.savingPct)}% dari baseline`,
      icon: <TrendingDown className="h-5 w-5" />,
      theme: "bg-emerald-50 text-emerald-700 border-emerald-100",
    },
    {
      label: "CO2 Dicegah",
      value: `${formatNumber(summary.carbon)} kg`,
      detail: `Faktor ${CARBON_FACTOR_KG_PER_KWH} kg CO2/kWh`,
      icon: <Leaf className="h-5 w-5" />,
      theme: "bg-green-50 text-green-700 border-green-100",
    },
    {
      label: "Operasi Aerator",
      value: `${formatNumber(summary.aerator)} jam`,
      detail: `${scopeLabel} pada periode aktif`,
      icon: <Zap className="h-5 w-5" />,
      theme: "bg-amber-50 text-amber-700 border-amber-100",
    },
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-teal-100 bg-linear-to-r from-teal-600 to-emerald-600 p-5 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-100">Energy & Carbon Analytics</p>
            <h2 className="mt-2 text-xl font-bold">Kinerja energi aerator dan dampak karbon</h2>
            <p className="mt-1 max-w-2xl text-sm text-teal-50">
              Analisis konsumsi, penghematan, dan emisi berdasarkan tambak serta periode waktu yang Anda pilih.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-4 py-3">
            <Activity className="h-5 w-5 text-emerald-200" />
            <div>
              <p className="text-[10px] font-semibold uppercase text-teal-100">Status Efisiensi</p>
              <p className="text-base font-bold">{savingStatus}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Filter className="h-4 w-4 text-teal-600" />
          <div>
            <h3 className="text-sm font-semibold text-gray-800">Filter Analisis</h3>
            <p className="text-[11px] text-gray-400">Semua ringkasan, chart, dan report mengikuti filter berikut.</p>
          </div>
        </div>
        <div className="grid gap-4 xl:grid-cols-[1.1fr_1.2fr_1fr]">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Cakupan Tambak</p>
            <div className="flex flex-wrap gap-2">
              {[{ id: "all", name: "Semua Tambak Aktif" }, ...monitoringPonds].map((pond) => (
                <button
                  key={pond.id}
                  onClick={() => choosePond(pond.id)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    activeSelectedPond === pond.id ? "bg-teal-600 text-white shadow-sm" : "border border-gray-100 bg-gray-50 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {pond.name.replace("Tambak Sekuro ", "Tambak ")}
                </button>
              ))}
              {monitoringPonds.length === 0 && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
                  Tidak ada tambak aktif untuk analitik.
                </p>
              )}
            </div>
          </div>
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Periode Cepat</p>
            <div className="flex flex-wrap gap-2">
              {PERIOD_OPTIONS.map((period) => (
                <button
                  key={period.key}
                  onClick={() => choosePeriod(period.key, period.interval)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    timeRange === period.key ? "bg-teal-600 text-white shadow-sm" : "border border-gray-100 bg-gray-50 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {period.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Interval Chart</p>
            <div className="flex gap-2">
              {INTERVAL_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  onClick={() => chooseInterval(item.value)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    interval === item.value ? "bg-indigo-600 text-white shadow-sm" : "border border-gray-100 bg-gray-50 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        {timeRange === "custom" && (
          <div className="mt-4 grid gap-3 rounded-xl border border-teal-100 bg-teal-50/50 p-4 sm:grid-cols-2 lg:max-w-2xl">
            <label className="text-xs font-semibold text-gray-600">
              Dari Tanggal dan Waktu
              <input
                type="datetime-local"
                value={customFrom}
                max={customTo}
                onChange={(event) => {
                  setCustomFrom(event.target.value);
                  setReportPage(1);
                  setIntervalTablePage(1);
                }}
                className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
              />
            </label>
            <label className="text-xs font-semibold text-gray-600">
              Sampai Tanggal dan Waktu
              <input
                type="datetime-local"
                value={customTo}
                min={customFrom}
                max={toInputDateTime(REF_NOW)}
                onChange={(event) => {
                  setCustomTo(event.target.value);
                  setReportPage(1);
                  setIntervalTablePage(1);
                }}
                className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
              />
            </label>
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <section key={card.label} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl border ${card.theme}`}>{card.icon}</div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{card.label}</p>
            <p className="mt-1 text-xl font-bold text-gray-900">{card.value}</p>
            <p className="mt-1 text-[11px] text-gray-500">{card.detail}</p>
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-800">
              Chart {METRICS.find((item) => item.key === metric)?.label}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
              <CalendarRange className="h-3.5 w-3.5" />
              <span>{rangeText}</span>
              <span className="text-gray-300">|</span>
              <Clock3 className="h-3.5 w-3.5" />
              <span>{timeline.length} titik data</span>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-wrap gap-1.5">
              {METRICS.map((item) => (
                <button
                  key={item.key}
                  title={item.description}
                  onClick={() => setMetric(item.key)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    metric === item.key ? "bg-teal-600 text-white" : "bg-gray-50 text-gray-500 hover:bg-gray-100"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5 rounded-xl bg-gray-50 p-1">
              {[
                { key: "area" as ChartType, icon: <AreaChartIcon className="h-4 w-4" />, label: "Area" },
                { key: "line" as ChartType, icon: <LineChartIcon className="h-4 w-4" />, label: "Line" },
                { key: "bar" as ChartType, icon: <BarChart3 className="h-4 w-4" />, label: "Bar" },
              ].map((item) => (
                <button
                  key={item.key}
                  aria-label={`Tampilkan chart ${item.label}`}
                  onClick={() => setChartType(item.key)}
                  className={`rounded-lg p-2 ${chartType === item.key ? "bg-white text-teal-600 shadow-sm" : "text-gray-400 hover:text-gray-600"}`}
                >
                  {item.icon}
                </button>
              ))}
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={315}>
          <EnergyChart data={timeline} chartType={chartType} metric={metric} />
        </ResponsiveContainer>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.45fr_0.85fr]">
        <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-800">Report Energi dan Karbon</h3>
              <p className="mt-1 text-[11px] text-gray-500">{scopeLabel} | {rangeText}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={exportCSVReport}
                className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                onClick={exportPDFReport}
                disabled={creatingReport}
                className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
              >
                <FileText className="h-3.5 w-3.5" />
                {creatingReport ? "Membuat..." : "Laporan PDF"}
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-xs">
              <thead className="bg-gray-50 text-left text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="px-5 py-3">Tambak</th>
                  <th className="px-4 py-3 text-right">Energi AI</th>
                  <th className="px-4 py-3 text-right">Dihemat</th>
                  <th className="px-4 py-3 text-right">Reduksi</th>
                  <th className="px-4 py-3 text-right">CO2 Dicegah</th>
                  <th className="px-5 py-3 text-right">Aerator</th>
                </tr>
              </thead>
              <tbody>
                {pagedPondReport.map((row) => (
                  <tr key={row.pondName} className="border-t border-gray-50 text-gray-600">
                    <td className="px-5 py-3 font-semibold text-gray-800">{row.pondName}</td>
                    <td className="px-4 py-3 text-right">{formatNumber(row.optimized)} kWh</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-600">{formatNumber(row.saving)} kWh</td>
                    <td className="px-4 py-3 text-right">{formatNumber(row.savingPct)}%</td>
                    <td className="px-4 py-3 text-right">{formatNumber(row.carbon)} kg</td>
                    <td className="px-5 py-3 text-right">{formatNumber(row.aerator)} jam</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={activeReportPage}
            pageSize={reportPageSize}
            totalItems={pondReport.length}
            onPageChange={setReportPage}
          />
        </section>

        <section className="rounded-2xl border border-emerald-100 bg-linear-to-br from-emerald-50 to-teal-50 p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">Analisis Dampak</p>
              <h3 className="mt-1 text-sm font-bold text-emerald-900">{savingStatus}</h3>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <ResponsiveContainer width="42%" height={120}>
              <PieChart>
                <Pie data={carbonPie} dataKey="value" innerRadius={34} outerRadius={50} startAngle={90} endAngle={-270}>
                  {carbonPie.map((item) => <Cell key={item.name} fill={item.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 text-xs text-gray-600">
              <p><span className="font-bold text-emerald-700">{formatNumber(summary.carbon)} kg</span> CO2 dicegah.</p>
              {topSavingPond && (
                <p>Efisiensi terbaik: <span className="font-semibold text-gray-800">{topSavingPond.pondName}</span> ({formatNumber(topSavingPond.savingPct)}%).</p>
              )}
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-emerald-100 bg-white/70 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">Rekomendasi</p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800">{recommendation}</p>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-800">Data Interval</h3>
        <p className="mb-4 mt-1 text-[11px] text-gray-500">Riwayat titik pada chart aktif, diurutkan dari waktu terbaru untuk validasi report.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-xs">
            <thead className="bg-gray-50 text-left text-[10px] font-semibold uppercase tracking-wide text-gray-400">
              <tr>
                <th className="rounded-l-lg px-4 py-3">Waktu</th>
                <th className="px-4 py-3 text-right">Baseline</th>
                <th className="px-4 py-3 text-right">Optimasi AI</th>
                <th className="px-4 py-3 text-right">Hemat</th>
                <th className="px-4 py-3 text-right">CO2</th>
                <th className="rounded-r-lg px-4 py-3 text-right">Aerator</th>
              </tr>
            </thead>
            <tbody>
              {pagedTimeline.map((row) => (
                <tr key={row.timestamp} className="border-b border-gray-50 text-gray-600">
                  <td className="px-4 py-3 font-medium text-gray-700">{row.label}</td>
                  <td className="px-4 py-3 text-right">{formatNumber(row.conventional, 2)} kWh</td>
                  <td className="px-4 py-3 text-right">{formatNumber(row.optimized, 2)} kWh</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-600">{formatNumber(row.saving, 2)} kWh</td>
                  <td className="px-4 py-3 text-right">{formatNumber(row.carbon, 2)} kg</td>
                  <td className="px-4 py-3 text-right">{formatNumber(row.aerator, 2)} jam</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={activeIntervalTablePage}
          pageSize={intervalTablePageSize}
          totalItems={timeline.length}
          onPageChange={setIntervalTablePage}
        />
      </section>
    </div>
  );
}
