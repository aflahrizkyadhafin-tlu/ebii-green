"use client";

import { useState } from "react";
import Link from "next/link";
import { Droplets, Activity, Wifi, Thermometer, Gauge, AlertTriangle, Zap, Power, TrendingDown, Brain, RefreshCw, Leaf, ArrowRight } from "lucide-react";
import SensorCard from "@/components/SensorCard";
import StatusBadge from "@/components/StatusBadge";
import MeasuredTrend from "@/components/MeasuredTrend";
import SimpleDashboard from "@/components/SimpleDashboard";
import { useOperations } from "@/lib/operations-context";
import { usePetambakMode } from "@/lib/petambakModeContext";
import { METRICS, DASHBOARD_QUALITY_METRICS, latestMetricReading, dashboardMetricStatus, deviceHealth, energySummary as measuredEnergySummary } from "@/lib/operations-types";
import type { Snapshot, Metric, AIRun, Device } from "@/lib/operations-types";

const SENSOR_KEYS = ["ammonia", "nitrite", "nitrate", "ph", "alkali", "acid", "temperature", "signalStrength"] as const;
const SENSOR_LABELS = { ammonia: "Ammonia (NH₃)", nitrite: "Nitrite (NO₂)", nitrate: "Nitrate (NO₃)", ph: "pH Air", alkali: "Alkali", acid: "Acid", temperature: "Suhu", signalStrength: "Sinyal IoT" };
const formatNumber = (value: number | undefined, decimals = 2) => value === undefined ? "—" : value.toLocaleString("id-ID", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
const time = (value: string) => new Date(value).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

function ForecastStrip({ forecast }: { forecast: AIRun[] }) {
  return <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pb-1">
    {forecast.map((run, i) => <div key={run.id} className={`shrink-0 w-40 rounded-xl border p-3 bg-violet-50 border-violet-200 ${i === 0 ? "ring-2 ring-teal-400/60 ring-offset-2" : ""}`}>
      <p className="text-xs font-bold text-gray-800">{METRICS[run.metric].label}</p>
      <p className="text-[10px] text-gray-400 mt-0.5">{time(run.targetAt)} WIB</p>
      <span className="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-full my-2 bg-violet-100 text-violet-700">{run.horizonMinutes} menit</span>
      <div className="border-t border-black/5 pt-2 mb-1.5"><p className="text-sm font-bold text-gray-800 leading-none">{formatNumber(run.predicted)} <span className="text-[10px] font-normal text-gray-400">{METRICS[run.metric].unit}</span></p></div>
      <p className="text-[10px] text-gray-500 leading-relaxed">{run.actual === undefined ? "Menunggu pengukuran aktual" : `Aktual ${formatNumber(run.actual)} · galat ${formatNumber(run.error)} ${METRICS[run.metric].unit}`}</p>
    </div>)}
  </div>;
}

export default function DashboardPage() {
  const { data, error, refresh } = useOperations();
  if (!data) return <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">
    {error ? <><p role="alert">{error}</p><button onClick={() => void refresh()} className="mt-4 text-teal-600 font-semibold">Coba lagi</button></> : <p role="status">Memuat data tambak dari server…</p>}
  </div>;
  return <DashboardView data={data} error={error} refresh={refresh} />;
}

// Presentation restored from 2ec40cf; measurements, authorization, and energy remain server-backed.
function DashboardView({ data, error, refresh }: { data: Snapshot; error: string; refresh: () => Promise<void> }) {
  const { mode: petambakMode, toggle } = usePetambakMode();
  const [selectedPond, setSelectedPond] = useState("");
  const [selectedSource, setSelectedSource] = useState("");
  const [metric, setMetric] = useState<Metric>("ph");
  const role = data.user.role;
  const now = Date.parse(data.now);
  const managedPonds = data.ponds;
  const visiblePonds = managedPonds.filter((pond) => pond.monitoringEnabled);
  const selectedPondInfo = visiblePonds.find((pond) => pond.id === selectedPond) ?? visiblePonds[0];
  const activeSelectedPond = selectedPondInfo?.id ?? "";
  const waterDevices = data.devices.filter((d) => d.kind === "water" && visiblePonds.some((p) => p.id === d.pondId));
  const onlineDevices = waterDevices.filter((d) => deviceHealth(d, now) === "online");
  const sourcesFor = (pondId: string) => [...new Set([
    ...waterDevices.filter((d) => d.pondId === pondId).map((d) => d.id),
    ...data.readings.filter((r) => r.pondId === pondId && SENSOR_KEYS.some((key) => Number.isFinite(r.values[key]))).map((r) => r.deviceId ?? "manual"),
  ])];
  const sources = sourcesFor(activeSelectedPond);
  if (!sources.length) sources.push("manual");
  const source = sources.includes(selectedSource) ? selectedSource : sources[0];
  const sourceForPond = (id: string) => id === activeSelectedPond ? source : sourcesFor(id)[0] ?? "manual";
  const currentReadings = Object.fromEntries(visiblePonds.map((pond) => {
    const id = sourceForPond(pond.id);
    const statuses = DASHBOARD_QUALITY_METRICS.map((key) => dashboardMetricStatus(data, pond.id, id, key, now));
    const riskStatus = error ? "Data lama" : statuses.includes("Danger") ? "Danger" : statuses.includes("Data lama") ? "Data lama" :
      statuses.every((s) => s === "Normal") ? "Normal" : "Data belum lengkap";
    return [pond.id, { riskStatus }];
  }));
  const latest = currentReadings[activeSelectedPond];
  const sensorCards = SENSOR_KEYS.map((key) => {
    const reading = latestMetricReading(data.readings, activeSelectedPond, source, key);
    return { key, label: SENSOR_LABELS[key], reading, value: reading?.values[key], status: error && reading ? "Data lama" as const : dashboardMetricStatus(data, activeSelectedPond, source, key, now) };
  });
  const phValues = visiblePonds.flatMap((pond) => {
    const id = sourceForPond(pond.id);
    const status = dashboardMetricStatus(data, pond.id, id, "ph", now);
    const reading = latestMetricReading(data.readings, pond.id, id, "ph");
    return !error && reading && (status === "Normal" || status === "Danger") ? [reading.values.ph!] : [];
  });
  const avgPh = phValues.length ? phValues.reduce((a, b) => a + b, 0) / phValues.length : undefined;
  const activeAlarms = data.alarms.filter((a) => a.active && visiblePonds.some((p) => p.id === a.pondId));
  const alerts = activeAlarms.map((a) => ({ msg: `${visiblePonds.find((p) => p.id === a.pondId)?.name}: ${a.title}`, level: a.severity === "critical" ? "danger" : "warning" }));
  const dangerCount = activeAlarms.filter((a) => a.severity === "critical").length;
  const warningCount = activeAlarms.length - dangerCount;
  const isRealtime = !error;
  const forecastData = data.aiRuns.filter((run) => run.pondId === activeSelectedPond && (run.deviceId ?? "manual") === source && SENSOR_KEYS.some((key) => key === run.metric))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const allDevices = data.devices.filter((d) => visiblePonds.some((p) => p.id === d.pondId));
  const energy = measuredEnergySummary(data.readings, allDevices, now - 24 * 3600000, now);
  const hasEnergy = energy.coveredHours > 0;
  const hasFactor = data.settings.carbonFactor !== null && Number.isFinite(data.settings.carbonFactor) && data.settings.carbonFactor >= 0 &&
    Boolean(data.settings.carbonSource.trim() && /^20\d{2}$/.test(data.settings.carbonYear) && data.settings.carbonRegion.trim());
  const energySummary = {
    optimized: hasEnergy ? energy.kwh : undefined,
    saving: hasEnergy ? energy.savingKwh : undefined,
    carbon: hasEnergy && hasFactor ? energy.kwh * data.settings.carbonFactor! : undefined,
    aeratorHours: hasEnergy ? energy.runHours : undefined,
    byPond: visiblePonds.map((pond) => {
      const result = measuredEnergySummary(data.readings, allDevices.filter((d) => d.pondId === pond.id), now - 24 * 3600000, now);
      return { id: pond.id, name: pond.name, usage: result.coveredHours > 0 ? result.kwh : undefined,
        carbon: result.coveredHours > 0 && hasFactor ? result.kwh * data.settings.carbonFactor! : undefined };
    }),
  };
  const aeratorStatus = (device: Device) => {
    const reading = data.readings.filter((r) => r.deviceId === device.id && r.pondId === device.pondId).sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
    const fresh = reading && deviceHealth(device, now) === "online" && now - Date.parse(reading.timestamp) <= device.staleAfterSeconds * 1000;
    return { running: fresh ? reading.running : undefined,
      status: !device.enabled ? "Nonaktif" : !reading ? "Belum ada data" : !fresh ? "Data lama" : reading.running === true ? "Beroperasi" : reading.running === false ? "Tidak beroperasi" : "Status belum tersedia" };
  };
  const aeratorByPond = Object.fromEntries(visiblePonds.map((pond) => {
    const meters = allDevices.filter((d) => d.pondId === pond.id && d.kind === "aerator");
    const statuses = meters.map(aeratorStatus);
    const running = statuses.every((s) => s.running !== undefined) ? statuses.some((s) => s.running) : undefined;
    return [pond.id, meters.length ? { running,
      status: meters.length === 1 ? statuses[0].status : `${statuses.filter((s) => s.running === true).length} / ${meters.length} beroperasi; ${statuses.filter((s) => s.running === undefined).length} status belum terkonfirmasi` } : undefined];
  }));
  const actionTips = activeAlarms.filter((a) => a.pondId === activeSelectedPond).map((a) => a.title);
  if (!actionTips.length) actionTips.push("Belum ada rekomendasi tindakan berdasarkan alarm aktif. Periksa pengukuran terkini dan batas tambak.");
  if (role === "petambak" && petambakMode === "simple")
    return <SimpleDashboard onSwitchToDetail={toggle} data={data} pondId={activeSelectedPond} sourceId={source} error={error} />;
  return (
    <div data-testid="legacy-dashboard" className="space-y-5">
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error} Data yang tampil adalah snapshot terakhir.</p>}

      {/* ── Admin KPI Cards ──────────────────────────────────────────── */}
      {role === "admin" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Tambak Aktif",  value: visiblePonds.length,   sub: `dari ${managedPonds.length} tambak terdaftar`,
              icon: <Droplets className="w-5 h-5 text-teal-600" />,   iconBg: "bg-teal-50",
              badge: `${onlineDevices.length} online`,  badgeColor: "text-teal-600 bg-teal-50 border-teal-100",
            },
            {
              label: "Total Sensor",  value: waterDevices.length, sub: "perangkat sensor terdaftar",
              icon: <Activity className="w-5 h-5 text-blue-600" />,   iconBg: "bg-blue-50",
              badge: waterDevices.length ? "Terdaftar" : "Belum terhubung",         badgeColor: "text-blue-600 bg-blue-50 border-blue-100",
            },
            {
              label: "Rata-rata pH",  value: formatNumber(avgPh, 1), sub: "pengukuran pH terkini per tambak",
              icon: <Gauge className="w-5 h-5 text-indigo-600" />,    iconBg: "bg-indigo-50",
              badge: avgPh === undefined ? "Belum terukur" : "Lihat per tambak",
              badgeColor: avgPh !== undefined
                ? "text-emerald-600 bg-emerald-50 border-emerald-100"
                : "text-amber-600 bg-amber-50 border-amber-100",
            },
            {
              label: "Status Alert",  value: alerts.length,          sub: alerts.length > 0 ? "alert aktif" : "tidak ada alert aktif",
              icon: <AlertTriangle className={`w-5 h-5 ${alerts.length > 0 ? "text-red-500" : "text-emerald-500"}`} />,
              iconBg: alerts.length > 0 ? "bg-red-50" : "bg-emerald-50",
              badge: dangerCount > 0 ? `${dangerCount} Bahaya` : warningCount > 0 ? `${warningCount} Warning` : "Pantau data",
              badgeColor: dangerCount > 0
                ? "text-red-600 bg-red-50 border-red-100"
                : warningCount > 0
                ? "text-amber-600 bg-amber-50 border-amber-100"
                : "text-emerald-600 bg-emerald-50 border-emerald-100",
            },
          ].map((card) => (
            <Link key={card.label} href={{ "Tambak Aktif": "/dashboard/ponds", "Total Sensor": "/dashboard/devices", "Rata-rata pH": "/dashboard/sensors", "Status Alert": "/dashboard/alerts" }[card.label] ?? "/dashboard"} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-start justify-between mb-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.iconBg}`}>{card.icon}</div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${card.badgeColor}`}>{card.badge}</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{card.value}</p>
              <p className="text-xs font-medium text-gray-600 mt-0.5">{card.label}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">{card.sub}</p>
            </Link>
          ))}
        </div>
      )}

      {/* ── Pond Selector + Realtime Toggle ──────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3 flex items-center gap-3 flex-wrap">
        <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide shrink-0">Tambak:</span>
        {visiblePonds.map((pond) => {
          const data = currentReadings[pond.id];
          const dot = data?.riskStatus === "Danger" ? "bg-red-500" : data?.riskStatus === "Normal" ? "bg-emerald-500" : "bg-gray-400";
          return (
            <button
              key={pond.id}
              aria-pressed={activeSelectedPond === pond.id}
              onClick={() => { setSelectedPond(pond.id); setSelectedSource(""); }}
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
          <StatusBadge status={latest.riskStatus} size="sm" />
        )}

        {/* Realtime toggle button */}
        <button
          onClick={() => void refresh()}
          className={`ml-auto flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all border shrink-0 ${
            isRealtime
              ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-100"
              : "bg-gray-50 text-gray-600 border-gray-200 hover:border-teal-300 hover:text-teal-600"
          }`}
        >
          {isRealtime
            ? <><span className="w-2 h-2 bg-white rounded-full animate-pulse" /><span>Live</span></>
            : <><RefreshCw className="w-3.5 h-3.5" /><span>Perbarui</span></>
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
                  <span className="text-[11px] text-emerald-600 hidden sm:block">· data server diperbarui setiap 15 detik</span>
                </div>
              )}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                <span>Terakhir diperbarui {time(data.now)} WIB</span>
                <label>Sumber data
                  <select aria-label="Sumber data kualitas air" value={source} onChange={(event) => setSelectedSource(event.target.value)}
                    className="ml-2 rounded-lg border border-gray-200 bg-white px-2 py-1">
                    {sources.map((id) => <option key={id} value={id}>{id === "manual" ? "Pengukuran manual" : data.devices.find((d) => d.id === id)?.name ?? id}</option>)}
                  </select>
                </label>
              </div>
              <div aria-label="Kualitas Air Tambak" className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4 gap-3">
                {sensorCards.map(({ key, label, value, status, reading }) => (
                  <SensorCard key={key} label={label} value={formatNumber(value, key === "ph" || key === "temperature" ? 1 : 2)}
                    unit={METRICS[key].unit} status={status}
                    icon={key === "temperature" ? <Thermometer className="w-4 h-4" /> : key === "ph" ? <Gauge className="w-4 h-4" /> : key === "signalStrength" ? <Wifi className="w-4 h-4" /> : <Droplets className="w-4 h-4" />}
                    subtitle={reading ? time(reading.timestamp) : "Belum ada hasil ukur"} />
                ))}
              </div>
            </div>
          )}

          {/* AI 6-Day Forecast */}
          {(

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">
                  <Brain className="w-5 h-5 text-violet-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-800">Forecast AI - Hasil Peramalan</h3>
                  <p className="text-[11px] text-gray-400">Hasil model dari data terukur; horizon mengikuti hasil yang tersimpan</p>
                </div>
              </div>
              {forecastData.length ? <ForecastStrip forecast={forecastData} /> : <p className="text-xs leading-relaxed text-gray-500">Belum ada peramalan tersimpan untuk sumber ini. Buat peramalan setelah data pengukuran mencukupi.</p>}
              <Link href="/dashboard/ai-forecast" className="mt-3 inline-block text-xs font-semibold text-violet-600">Buka peramalan →</Link>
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
                    label: "Konsumsi Listrik",
                    value: `${formatNumber(energySummary.optimized, 3)} kWh`,
                    detail: "dari interval meter terukur",
                    icon: <Zap className="h-4 w-4" />,
                    theme: "bg-teal-50 text-teal-700",
                  },
                  {
                    label: "Selisih Baseline",
                    value: `${formatNumber(energySummary.saving, 3)} kWh`,
                    detail: "estimasi pembanding, bukan bukti penghematan",
                    icon: <TrendingDown className="h-4 w-4" />,
                    theme: "bg-emerald-50 text-emerald-700",
                  },
                  {
                    label: "Estimasi Emisi Listrik",
                    value: `${formatNumber(energySummary.carbon, 3)} kg`,
                    detail: "cakupan penggunaan listrik",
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
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Energi Per Tambak</p>
                    <span className="text-[10px] text-gray-400">{visiblePonds.length} tambak aktif</span>
                  </div>
                  <div className="space-y-3">
                    {energySummary.byPond.map((pond) => (
                      <div key={pond.id}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px]">
                          <p className="truncate font-semibold text-gray-700">{pond.name}</p>
                          <p className="shrink-0 text-gray-500">
                            <span className="font-bold text-emerald-600">{formatNumber(pond.usage, 3)} kWh</span>
                            {" "} | {formatNumber(pond.carbon, 3)} kg CO2
                          </p>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                          <div
                            className="h-full rounded-full bg-linear-to-r from-teal-500 to-emerald-400"
                            style={{ width: `${pond.usage === undefined || !energySummary.optimized ? 0 : Math.min(100, pond.usage / energySummary.optimized * 100)}%` }}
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
                    {formatNumber(energySummary.carbon, 3)}
                    <span className="ml-1 text-sm font-semibold">kg CO2</span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-700">
                    Estimasi emisi dari konsumsi listrik terukur, bukan seluruh emisi akuakultur atau bukti pengurangan emisi.
                  </p>
                  <div className="mt-3 rounded-lg bg-white/70 p-2.5 text-[10px] text-emerald-700">
                    {hasFactor ? `Faktor: ${data.settings.carbonFactor} kg CO2/kWh · ${data.settings.carbonRegion} · ${data.settings.carbonYear} · ${data.settings.carbonSource}` : "Faktor emisi bersumber, tahun, dan wilayah belum dikonfigurasi."}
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
              <h3 className="text-sm font-semibold text-gray-800">Status Aerator</h3>
            </div>
            <div className="space-y-2.5">
              {visiblePonds.map((pond) => {
                const aerator = aeratorByPond[pond.id];
                const isOn = aerator?.running === true;
                return (
                  <div key={pond.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-gray-700 truncate">{pond.name}</p>
                      <p className={`text-[11px] font-medium mt-0.5 ${isOn ? "text-emerald-600" : "text-gray-400"}`}>
                        {aerator?.status ?? "Belum ada aerator terdaftar"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span aria-label={`Status aerator ${pond.name}`} className={`relative block w-11 h-6 rounded-full ${aerator?.running === undefined ? "bg-gray-100" : isOn ? "bg-emerald-500" : "bg-gray-200"}`}><span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm ${isOn ? "translate-x-5" : ""}`} /></span>
                    </div>
                  </div>
                );
              })}
              <p className="text-[11px] text-gray-400 text-center pt-1">Status terukur; bukan tombol kendali perangkat.</p>
              <Link href="/dashboard/aerators" className="inline-block text-xs font-semibold text-teal-600">Detail aerator →</Link>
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
                  <p className="text-xs font-semibold text-emerald-700">Tidak Ada Alert Aktif</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">Kondisi air tetap mengikuti ketersediaan data dan batas.</p>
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
                  return (
                    <div key={pond.id} className="p-3 bg-gray-50 rounded-xl">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-xs font-semibold text-gray-700">{pond.name}</p>
                        {data && (
                          <StatusBadge
                            status={data.riskStatus}
                            size="sm"
                          />
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400">{pond.owner}</p>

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
                {actionTips.map((tip, i) => (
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
      {activeSelectedPond && !(role === "petambak" && petambakMode === "simple") && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">Analisis Tren Sensor</h3>
          <label className="mb-4 block text-xs font-semibold text-gray-500">Parameter grafik
            <select aria-label="Parameter grafik" value={metric} onChange={(event) => setMetric(event.target.value as Metric)}
              className="ml-2 rounded-lg border border-gray-200 px-3 py-2">
              {SENSOR_KEYS.map((key) => <option key={key} value={key}>{METRICS[key].label}</option>)}
            </select>
          </label>
          <MeasuredTrend key={`${activeSelectedPond}:${source}:${metric}`} data={data} pondId={activeSelectedPond} metric={metric} sourceId={source} />
        </div>
      )}
    </div>
  );
}
