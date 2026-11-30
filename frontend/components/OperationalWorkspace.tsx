"use client";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import DashboardSelect from "./DashboardSelect";
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Download,
  Droplets,
  Gauge,
  Thermometer,
  Brain,
  Wifi,
  RefreshCw,
  Plus,
  X,
  Pencil,
  KeyRound,
  Eye,
  ClipboardPenLine,
  Database,
  Trash2,
} from "lucide-react";
import Trend from "./MeasuredTrend";
import GraphAnalytics from "./GraphAnalytics";
import type { MeasuredChartType } from "./MeasuredTrend";
import { useOperations } from "@/lib/operations-context";
import {
  METRICS,
  JOURNAL_LABELS,
  cycleSummary,
  deviceHealth,
  energySummary,
  DASHBOARD_QUALITY_METRICS,
  DASHBOARD_SENSOR_METRICS,
  ENERGY_METRICS,
  TELEMETRY_METRICS,
  latestMetricReading,
  dashboardMetricStatus,
  dashboardSourceStatus,
} from "@/lib/operations-types";
import type { AIRun, Device, ForecastPair, Metric, Reading, Snapshot } from "@/lib/operations-types";
import Table from "./DataTable";
import DateRangeFilter, { useDateRange } from "./DateRangeFilter";
import { canAccessPond } from "@/lib/pond-access";
import type { AppUser } from "@/data/mockUsers";
import SensorCard from "./SensorCard";
import NitrogenPanel from "./NitrogenPanel";
import { formatDashboardTimestamp, formatMetricValue } from "@/lib/utils";
import BrushControls from "./BrushControls";
import DeviceConnectionGuide from "./DeviceConnectionGuide";
import ForecastChart from "./ForecastChart";
import EnergySimulationChart from "./EnergySimulationChart";
import { ENERGY_SIMULATION, generateEnergySimulation } from "@/lib/energy-simulation";
import { ANALYSIS_REASONS, METRIC_ADVICE, currentEstimate, defaultAccuracyTolerance, evaluatePairs, forecastOutcomePair,
  historicalValidation, metricRange, rangeStatus, sensorForecast, sensorSeries } from "@/lib/sensor-analysis";
import type { SensorSeries } from "@/lib/sensor-analysis";
import { usePetambakMode } from "@/lib/petambakModeContext";
import { usePetambakExperience } from "./PetambakExperience";
import WhatsAppNotificationSettings from "./WhatsAppNotificationSettings";
import { alarmWhatsAppDelivery, WHATSAPP_DELIVERY_LABELS, whatsappDeliveryNote } from "@/lib/whatsapp-delivery";

export type OperationMode =
  | "overview"
  | "devices"
  | "alerts"
  | "aerators"
  | "logbook"
  | "costs"
  | "maintenance"
  | "ai"
  | "ai-recommendation"
  | "ai-prediction"
  | "ai-forecast"
  | "sensors"
  | "graphs"
  | "ponds"
  | "settings"
  | "users"
  | "account";
const TITLES: Record<OperationMode, [string, string]> = {
  graphs: ["Grafik Gabungan", "Bandingkan senyawa nitrogen, kondisi air, beban dan kondisi listrik, konsumsi energi, serta konektivitas alat dalam satu halaman."],
  overview: ["Dashboard Kolam/Tambak", "Pantau kualitas air termasuk DO dan salinitas, sinyal perangkat, serta pembacaan energy meter berdasarkan data server."],
  devices: [
    "Perangkat & Integrasi IoT",
    "Daftarkan perangkat, atur interval kesehatan, lalu kirim telemetri melalui HTTPS dengan API key khusus perangkat.",
  ],
  alerts: [
    "Pusat Alarm & Tindak Lanjut",
    "Bedakan kondisi yang masih aktif, alarm yang sudah diterima petugas, dan kondisi yang telah pulih.",
  ],
  aerators: [
    "Aerator Intelligence",
    "Pantau beban listrik dan penyimpangan operasional dengan bukti pembacaan. Status jadwal bukan perintah untuk menyalakan perangkat.",
  ],
  logbook: [
    "Logbook & Siklus Budidaya",
    "Catat kegiatan lapangan, pakan, kematian, sampling, dan panen. Indikator kinerja dihitung dari catatan siklus.",
  ],
  costs: [
    "Biaya Operasional, Energi & Karbon",
    "Energi aktual dihitung dari selisih meter kumulatif. Baseline daya merupakan estimasi yang dikonfigurasi, bukan bukti penghematan terverifikasi.",
  ],
  maintenance: [
    "Kalibrasi & Perawatan",
    "Jadwalkan pekerjaan, simpan hasil dan biaya, serta gunakan koreksi sensor untuk pembacaan baru. Riwayat lama tetap utuh.",
  ],
  ai: [
    "Peramalan, Rekomendasi & Evaluasi Model",
    "Model regresi linier lokal memakai pengukuran nyata, validasi kronologis, dan pembanding nilai terakhir. Hasil adalah bantuan keputusan yang perlu diperiksa.",
  ],
  "ai-recommendation": ["Rekomendasi Operasional", "Prioritas pemeriksaan berdasarkan pengukuran segar, batas kolam, dan kondisi perangkat."],
  "ai-prediction": ["Prediksi Saat Ini", "Bandingkan estimasi dari riwayat sebelumnya dengan pengukuran terbaru, status, dan tren setiap parameter."],
  "ai-forecast": ["Peramalan Kualitas Air", "Proyeksi dari riwayat sumber yang sama, dengan validasi sesuai horizon dan pembanding nilai terakhir."],
  sensors: [
    "Monitoring Sensor & Riwayat",
    "Nilai terukur, sumber pengukuran, waktu pengambilan, dan waktu diterima server ditampilkan bersama.",
  ],
  ponds: [
    "Manajemen Mitra & Kolam/Tambak",
    "Satu mitra dapat memiliki beberapa kolam/tambak dan beberapa akun Petambak. Akun yang terhubung mitra dapat mengakses unit mitra tersebut.",
  ],
  settings: [
    "Threshold Kualitas Air",
    "Atur batas Signal, Temp, pH, Ammonia, Nitrate, Nitrite, DO, dan Salinitas per kolam/tambak sesuai SOP mitra.",
  ],
  users: [
    "Pengguna & Cakupan Akses",
    "Kelola akun dan mitra pengguna. Satu mitra dapat memiliki beberapa akun Petambak dengan akses ke kolam/tambak mitra tersebut.",
  ],
  account: [
    "Keamanan Akun",
    "Password disimpan sebagai hash dan sesi memakai cookie HttpOnly. Mengganti password mengakhiri sesi lain pada akun ini.",
  ],
};
const HEALTH: Record<string, string> = {
  online: "Online",
  stale: "Data terlambat",
  offline: "Offline",
  waiting: "Menunggu telemetri",
  disabled: "Nonaktif",
};
const fmt = (value: number | null | undefined, digits = 2) =>
  value === null || value === undefined
    ? "Belum tersedia"
    : value.toLocaleString("id-ID", { maximumFractionDigits: digits });
const money = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
const timeFormat = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });
const time = (value?: string) => value ? timeFormat.format(new Date(value)) + " WIB" : "Belum ada";
const localNow = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const inputStyle =
  "dashboard-field";
const buttonStyle =
  "dashboard-button dashboard-button-primary";
type Option = { value: string; label: string };
type Field = {
  name: string;
  label: string;
  type?:
    | "text"
    | "number"
    | "datetime-local"
    | "date"
    | "select"
    | "checkbox"
    | "textarea"
    | "password";
  value?: string | number | boolean;
  options?: Option[];
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  help?: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
};
type Execute = (
  input: Record<string, unknown>,
) => Promise<Record<string, unknown>>;
function Card({
  title,
  children,
  description,
}: {
  title: string;
  children: ReactNode;
  description?: string;
}) {
  return (
    <section data-dashboard-card className="dashboard-card dashboard-card-layout">
      <header className="dashboard-card-heading">
      <h2 className="text-base font-bold text-slate-900"><Text>{title}</Text></h2>
      {description && (
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          <Text>{description}</Text>
        </p>
      )}
      </header>
      <div className="dashboard-card-body"><Text>{children}</Text></div>
    </section>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="dashboard-empty">
      <Text>{children}</Text>
    </div>
  );
}
function IconAction({ label, onClick, children, disabled = false, dialog = false }: {
  label: string; onClick: () => void; children: ReactNode; disabled?: boolean; dialog?: boolean;
}) {
  const { t } = usePreferences();
  return <button type="button" onClick={onClick} disabled={disabled} aria-label={t(label)} title={t(label)}
    aria-haspopup={dialog ? "dialog" : undefined}
    className="dashboard-button dashboard-button-icon">
    {children}
  </button>;
}
const WorkspaceModalCloseContext = createContext<(() => void) | null>(null);
function WorkspaceModal({ title, description, pending = false, onClose, children }: {
  title: string; description?: string; pending?: boolean; onClose: () => void; children: ReactNode;
}) {
  const { t } = usePreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = previousOverflow; };
  }, []);
  const close = useCallback(() => { if (!pending) dialog.current?.close(); }, [pending]);
  // Strict Mode can queue a cleanup close before reopening the same dialog.
  return <dialog ref={dialog} data-workspace-modal onClose={() => { if (!dialog.current?.open) onClose(); }} onCancel={(event) => { if (pending) event.preventDefault(); }}
    aria-labelledby="workspace-modal-title" aria-describedby={description ? "workspace-modal-description" : undefined}
    className="dashboard-modal fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
    <div className="dashboard-modal-heading">
      <h2 id="workspace-modal-title" className="text-lg font-bold"><Text>{title}</Text></h2>
      <button type="button" onClick={close} disabled={pending} aria-label={t("Tutup")} className="dashboard-button dashboard-button-icon"><X className="h-5 w-5" aria-hidden="true" /></button>
    </div>
    {description && <p id="workspace-modal-description" className="mb-5 text-xs leading-relaxed text-slate-500"><Text>{description}</Text></p>}
    <WorkspaceModalCloseContext.Provider value={close}>{children}</WorkspaceModalCloseContext.Provider>
    <button type="button" onClick={close} disabled={pending} className="dashboard-button dashboard-modal-close mt-4"><Text>Tutup</Text></button>
  </dialog>;
}
function Badge({
  children,
  danger = false,
  good = false,
}: {
  children: ReactNode;
  danger?: boolean;
  good?: boolean;
}) {
  return (
    <span
      className={`dashboard-badge ${danger ? "dashboard-tone-danger" : good ? "dashboard-tone-success" : "dashboard-tone-warning"}`}
    >
      <Text>{children}</Text>
    </span>
  );
}
function Stats({
  items,
}: {
  items: { label: string; value: ReactNode; note?: ReactNode; icon?: ReactNode }[];
}) {
  return (
    <div className="dashboard-stats grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <section
          key={item.label}
          className="dashboard-stat dashboard-card"
        >
          <div className="dashboard-stat-head flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <Text>{item.label}</Text>
            <span className="dashboard-stat-icon">
              {item.icon ?? <Activity className="h-4 w-4" />}
            </span>
          </div>
          <p className="dashboard-stat-value mt-3 break-words text-2xl font-bold text-slate-900">
            <Text>{item.value}</Text>
          </p>
          {item.note && (
            <p className="mt-1 text-xs text-slate-500"><Text>{item.note}</Text></p>
          )}
        </section>
      ))}
    </div>
  );
}
function Form({
  fields,
  onSave,
  submit = "Simpan",
  reset = true,
  onPendingChange,
}: {
  fields: Field[];
  onSave: (values: Record<string, unknown>) => Promise<unknown>;
  submit?: string;
  reset?: boolean;
  onPendingChange?: (pending: boolean) => void;
}) {
  const { t } = usePreferences();
  const closeModal = useContext(WorkspaceModalCloseContext);
  const [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const entries = new FormData(form);
    const values: Record<string, unknown> = {};
    for (const field of fields) {
      const raw = entries.get(field.name);
      if (field.type === "select" && field.required !== false && !String(raw ?? "").trim()) {
        setError(`${t(field.label)} ${t("wajib dipilih.")}`);
        setSuccess("");
        return;
      }
      values[field.name] =
        field.type === "checkbox"
          ? entries.has(field.name)
          : field.type === "number"
            ? raw === ""
              ? undefined
              : Number(raw)
            : field.type === "datetime-local" || field.type === "date"
              ? raw
                ? new Date(String(raw)).toISOString()
                : undefined
              : String(raw ?? "");
    }
    setPending(true);
    onPendingChange?.(true);
    setError("");
    setSuccess("");
    try {
      await onSave(values);
      setSuccess("Data berhasil disimpan di server.");
      if (reset) form.reset();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Gagal menyimpan data.",
      );
    } finally {
      setPending(false);
      onPendingChange?.(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const FieldWrapper = field.type === "select" ? "div" : "label";
          return (
            <FieldWrapper
              className={`block min-w-0 ${field.type === "textarea" ? "sm:col-span-2" : ""}`}
              key={field.name}
            >
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                <Text>{field.label}</Text>
                <Text>{field.required !== false && field.type !== "checkbox"
                  ? " *"
                  : ""}</Text>
              </span>
              {field.type === "select" ? (
                <DashboardSelect
                  name={field.name}
                  ariaLabel={`${t(field.label)}${field.required !== false ? " *" : ""}`}
                  required={field.required !== false}
                  onChange={(nextValue) => field.onChange?.(nextValue)}
                  defaultValue={String(
                    field.value ?? field.options?.[0]?.value ?? "",
                  )}
                  options={(field.options ?? []).map((option) => ({
                    value: option.value,
                    label: field.name.endsWith("Id")
                      ? option.label
                      : t(option.label),
                  }))}
                />
              ) : field.type === "textarea" ? (
              <textarea
                name={field.name}
                className={inputStyle}
                rows={3}
                required={field.required !== false}
                maxLength={2000}
                defaultValue={String(field.value ?? "")}
              />
            ) : field.type === "checkbox" ? (
              <span className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  name={field.name}
                  defaultChecked={Boolean(field.value)}
                  className="h-4 w-4"
                />
                <span className="text-sm text-slate-500"><Text>Aktif</Text></span>
              </span>
            ) : (
              <input
                className={inputStyle}
                name={field.name}
                type={field.type ?? "text"}
                defaultValue={
                  typeof field.value === "boolean" ? undefined : field.value
                }
                required={field.required !== false}
                readOnly={field.readOnly}
                min={field.min}
                max={field.max}
                step={
                  field.type === "number" ? (field.step ?? "any") : undefined
                }
                maxLength={field.type === "password" ? 128 : 1000}
                autoComplete={
                  field.type === "password" ? "new-password" : undefined
                }
              />
            )}{" "}
            {field.help && (
              <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                <Text>{field.help}</Text>
              </span>
            )}
            </FieldWrapper>
          );
        })}
      </div>
      {error && (
        <p
          role="alert"
          className="dashboard-alert dashboard-tone-danger"
        >
          <Text>{error}</Text>
        </p>
      )}
      {success && (
        <p
          role="status"
          className="dashboard-alert dashboard-tone-success"
        >
          <Text>{success}</Text>
        </p>
      )}
      <div className="dashboard-modal-actions flex flex-row flex-wrap gap-2">
        <button className={`${buttonStyle} min-w-0 flex-1 sm:flex-none`} disabled={pending}>
          <Text>{pending ? "Menyimpan…" : submit}</Text>
        </button>
        {closeModal && (
          <button type="button" onClick={closeModal} disabled={pending} className="dashboard-button min-w-0 flex-1 sm:flex-none">
            <Text>Tutup</Text>
          </button>
        )}
      </div>
    </form>
  );
}
function ModalForm({ title, description, beforeForm, formKey, ...props }: {
  title: string; description?: string; beforeForm?: ReactNode; formKey?: string;
} & Parameters<typeof Form>[0]) {
  const [open, setOpen] = useState(false), [pending, setPending] = useState(false);
  return <>
    <button type="button" className={buttonStyle} aria-haspopup="dialog" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /><Text>{title}</Text></button>
    {open && <WorkspaceModal title={title} description={description} pending={pending} onClose={() => setOpen(false)}>
      {beforeForm}
      <Form {...props} key={formKey} onPendingChange={setPending} onSave={async (values) => { await props.onSave(values); setOpen(false); }} />
    </WorkspaceModal>}
  </>;
}
function PondSelect({
  data,
  value,
  onChange,
}: {
  data: Snapshot;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = usePreferences();
  const partnerId = data.ponds.find((p) => p.id === value)?.partnerId ?? "";
  const partners = (data.partners ?? []).filter((partner) => data.ponds.some((p) => p.partnerId === partner.id));
  const ponds = partners.length ? data.ponds.filter((p) => (p.partnerId ?? "") === partnerId) : data.ponds;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2.5" data-testid="partner-pond-select">
      {partners.length > 0 && (
        <DashboardSelect
          variant="blue"
          align="right"
          ariaLabel={t("Mitra")}
          prefix={t("Mitra")}
          value={partnerId}
          onChange={(nextPartnerId) =>
            onChange(
              data.ponds.find((p) => (p.partnerId ?? "") === nextPartnerId)
                ?.id ?? "",
            )
          }
          options={[
            ...(data.ponds.some((p) => !p.partnerId)
              ? [{ value: "", label: t("Belum terhubung mitra") }]
              : []),
            ...partners.map((partner) => ({
              value: partner.id,
              label: partner.name,
            })),
          ]}
        />
      )}
      <DashboardSelect
        variant="blue"
        align="right"
        ariaLabel={t("Kolam/Tambak")}
        prefix={t("Kolam/Tambak")}
        value={value}
        onChange={onChange}
        options={ponds.map((p) => ({
          value: p.id,
          label: `${p.name}${p.monitoringEnabled ? "" : t(" (monitoring nonaktif)")}`,
        }))}
      />
    </div>
  );
}
function DownloadReport({
  title,
  head,
  rows,
  rowCount,
  description = "Laporan berdasarkan data server; estimasi ditandai.",
}: {
  title: string;
  head: string[];
  rows: (string | number)[][] | (() => (string | number)[][]);
  rowCount?: number;
  description?: string;
}) {
  const [error, setError] = useState(""),
    [pending, setPending] = useState("");
  async function download(format: string) {
    setPending(format);
    setError("");
    try {
      const reportRows = typeof rows === "function" ? rows() : rows;
      const safe = (value: string | number) =>
        typeof value === "string" && /^[=+\-@\t\r]/.test(value)
          ? `'${value}`
          : value;
      const filename = `EBII-${title.replace(/[^a-zA-Z0-9-]/g, "-")}-${new Date().toISOString().slice(0, 10)}`;
      if (format === "CSV") {
        const csv = [head, ...reportRows]
          .map((row) =>
            row
              .map((value) => `"${String(safe(value)).replace(/"/g, '""')}"`)
              .join(","),
          )
          .join("\r\n");
        const url = URL.createObjectURL(
          new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = filename + ".csv";
        link.click();
        URL.revokeObjectURL(url);
      } else if (format === "Excel") {
        const XLSX = await import("xlsx");
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(
          workbook,
          XLSX.utils.aoa_to_sheet([head, ...reportRows.map((row) => row.map(safe))]),
          "EBII",
        );
        XLSX.writeFile(workbook, filename + ".xlsx");
      } else {
        const { jsPDF } = await import("jspdf"),
          { autoTable } = await import("jspdf-autotable");
        const pdf = new jsPDF({ orientation: "landscape" });
        pdf.setFontSize(14);
        pdf.text(`EBII Green System | ${title}`, 14, 16);
        pdf.setFontSize(9);
        pdf.text(
          `Dibuat ${time(new Date().toISOString())}. ${description}`,
          14,
          24,
        );
        autoTable(pdf, {
          startY: 30,
          head: [head],
          body: reportRows,
          styles: { fontSize: 8, overflow: "linebreak" },
          headStyles: { fillColor: [15, 118, 110] },
        });
        pdf.save(filename + ".pdf");
      }
    } catch {
      setError("Laporan gagal dibuat. Coba format lain atau ulangi.");
    } finally {
      setPending("");
    }
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {["CSV", "Excel", "PDF"].map((format) => (
          <button
            key={format}
            type="button"
            disabled={!(typeof rows === "function" ? rowCount : rows.length) || Boolean(pending)}
            onClick={() => void download(format)}
            className="dashboard-button dashboard-button-small"
          >
            <Download className="h-3.5 w-3.5" />
            <Text>{pending === format ? "Membuat…" : format}</Text>
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          <Text>{error}</Text>
        </p>
      )}
    </div>
  );
}
function SecondaryOverview({ compact, children }: { compact: boolean; children: ReactNode }) {
  if (!compact) return <>{children}</>;
  return <details className="dashboard-disclosure"><summary><Text>Lihat energi dan listrik</Text></summary><div className="mt-4 space-y-4">{children}</div></details>;
}
function Overview({ data, pondId, connectionError }: { data: Snapshot; pondId: string; connectionError: boolean }) {
  const time = formatDashboardTimestamp;
  const { t } = usePreferences();
  const { mode } = usePetambakMode();
  const [selectedSource, setSelectedSource] = useState("");
  const [selectedMeter, setSelectedMeter] = useState("");
  const [metric, setMetric] = useState<Metric>("ph");
  const pond = data.ponds.find((p) => p.id === pondId);
  const now = Date.parse(data.now);
  const range = useDateRange(data.now);
  const devices = data.devices.filter((d) => d.pondId === pondId);
  const waterDevices = devices.filter((d) => d.kind === "water");
  const qualityRows = data.readings.filter((r) => r.pondId === pondId &&
    DASHBOARD_SENSOR_METRICS.some((key) => Number.isFinite(r.values[key])));
  const sources = [...new Set([
    ...waterDevices.map((d) => d.id), ...qualityRows.map((r) => r.deviceId ?? "manual"),
  ])];
  if (!sources.length) sources.push("manual");
  const source = sources.includes(selectedSource) ? selectedSource : sources[0];
  const sourceDevice = devices.find((d) => d.id === source);
  const sourceName = source === "manual" ? t("Pengukuran manual") : sourceDevice?.name ?? source;
  const active = data.alarms.filter((a) => a.active && a.pondId === pondId);
  const online = devices.filter((d) => deviceHealth(d, now) === "online");
  const energy = energySummary(data.readings, devices, range.from, range.to);
  const hasEnergy = energy.coveredHours > 0;
  const meters = devices.filter((d) => d.kind === "aerator" || data.readings.some((r) =>
    r.deviceId === d.id && r.pondId === pondId && ENERGY_METRICS.some((key) => r.values[key] !== undefined)));
  const meterId = meters.some((d) => d.id === selectedMeter) ? selectedMeter : meters[0]?.id;
  const hasFactor = data.settings.carbonFactor !== null &&
    Number.isFinite(data.settings.carbonFactor) && data.settings.carbonSource.trim() &&
    /^20\d{2}$/.test(data.settings.carbonYear) && data.settings.carbonRegion.trim();
  const forecast = data.aiRuns.filter((r) => r.pondId === pondId &&
    (r.deviceId ?? "manual") === source &&
    DASHBOARD_QUALITY_METRICS.some((key) => key === r.metric))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!pond) return <Empty><Text>Belum ada kolam/tambak yang ditugaskan. Hubungi administrator.</Text></Empty>;

  const overall = connectionError ? "Koneksi terganggu" : dashboardSourceStatus(data, pondId, source, now);
  const cards = DASHBOARD_SENSOR_METRICS.map((key) => {
    const reading = latestMetricReading(data.readings, pondId, source, key);
    const value = reading?.values[key];
    const range = key === "ph" ? { min: pond.phMin, max: pond.phMax } :
      key === "temperature" ? { min: pond.temperatureMin, max: pond.temperatureMax } :
      key === "do" ? { min: pond.doMin, max: pond.doMax } :
      pond.qualityLimits?.[key];
    const status = connectionError && reading ? "Data lama" : dashboardMetricStatus(data, pondId, source, key, now);
    const form = reading?.nitrogen?.ammoniaForm;
    const label = key === "ammonia" && form === "nh3" ? "NH₃ bebas" : key === "ammonia" && form === "tan" ? "TAN · Amonia total" : METRICS[key].label;
    return { key, reading, value, status, label, range };
  });
  const qualityCards = cards.filter(card => DASHBOARD_QUALITY_METRICS.some(key => key === card.key));
  const normalCount = qualityCards.filter(card => card.status === "Normal").length;
  const dangerCount = qualityCards.filter(card => card.status === "Danger").length;
  const measuredCount = normalCount + dangerCount;
  return (
    <div data-testid="latest-dashboard" className="space-y-5">
      {data.user.role === "petambak" && mode === "simple" && (
        <section className="dashboard-farmer-hero">
          <div className="dashboard-farmer-hero-top">
            <div>
              <span className="dashboard-farmer-hero-eyebrow">
                <Text>Pemeriksaan harian</Text> · {pond.name}
              </span>
              <h2 className="dashboard-farmer-hero-title">
                {dangerCount > 0 ? (
                  <Text>Ada parameter yang perlu dicek</Text>
                ) : measuredCount > 0 ? (
                  <Text>Kondisi kolam terpantau stabil</Text>
                ) : (
                  <Text>Ringkasan kolam hari ini</Text>
                )}
              </h2>
            </div>
            <span className={`dashboard-farmer-hero-badge ${dangerCount > 0 ? "is-warn" : "is-ok"}`}>
              {dangerCount > 0 ? `${dangerCount} ` : ""}
              <Text>{dangerCount > 0 ? "Perlu perhatian" : "Kondisi baik"}</Text>
            </span>
          </div>

          <div className="dashboard-farmer-hero-stats">
            <div className="dashboard-farmer-stat">
              <span><Text>Parameter normal</Text></span>
              <strong>{normalCount} / {measuredCount || qualityCards.length}</strong>
            </div>
            <div className="dashboard-farmer-stat">
              <span><Text>Perangkat online</Text></span>
              <strong>{online.length} / {devices.length}</strong>
            </div>
            <div className="dashboard-farmer-stat">
              <span><Text>Peringatan aktif</Text></span>
              <strong>{active.length}</strong>
            </div>
          </div>

          <div className="dashboard-farmer-hero-actions">
            <Link href="/dashboard/alerts" className={`dashboard-button ${active.length ? "dashboard-tone-warning" : "dashboard-farmer-btn-ghost"}`}>
              {active.length} <Text>peringatan aktif</Text>
            </Link>
            <Link href="/dashboard/ai-recommendation" className="dashboard-button dashboard-farmer-btn-white">
              <Text>Saran tindakan</Text>
            </Link>
            <Link href="/dashboard/logbook" className="dashboard-button dashboard-farmer-btn-ghost">
              <Text>Catat harian</Text>
            </Link>
          </div>
        </section>
      )}
      {(data.user.role === "admin" || data.user.role === "petambak") && <Stats
        items={[
          {
            label: "Kolam/Tambak aktif",
            value: data.ponds.filter((p) => p.monitoringEnabled).length,
            note: "Dalam cakupan akun Anda",
            icon: <Droplets className="h-4 w-4" />,
          },
          {
            label: "Perangkat terhubung",
            value: `${online.length} / ${devices.length}`,
            note: "Pada kolam/tambak yang dipilih",
            icon: <Wifi className="h-4 w-4" />,
          },
          {
            label: "Peringatan aktif",
            value: active.length,
            note: "Pada kolam/tambak yang dipilih",
            icon: <AlertTriangle className="h-4 w-4" />,
          },
          {
            label: "Pengukuran tersimpan",
            value: data.readings.filter((r) => r.pondId === pondId).length,
            note: "Riwayat kolam/tambak yang dipilih",
            icon: <Database className="h-4 w-4" />,
          },
        ]}
      />}
      {/* Band 3: Full-Width Kualitas Air Kolam/Tambak */}
      <section data-guide="pond-condition" aria-label={t("Kualitas Air Kolam/Tambak")} className="dashboard-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-[var(--dashboard-heading)]">
              <Text>Kualitas Air Kolam/Tambak</Text> — {pond.name}
            </h2>
            <Badge good={overall === "Normal"} danger={overall === "Perlu perhatian"}>{overall}</Badge>
          </div>
          {sources.length > 1 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--dashboard-text)]">
              <span className="shrink-0 whitespace-nowrap"><Text>Sumber data</Text></span>
              <DashboardSelect
                className="!w-auto min-w-[165px]"
                triggerClassName="!min-h-[36px] !py-1.5"
                align="right"
                ariaLabel={t("Sumber data kualitas air")}
                value={source}
                onChange={setSelectedSource}
                options={sources.map((id) => ({
                  value: id,
                  label:
                    id === "manual"
                      ? t("Pengukuran manual")
                      : (devices.find((d) => d.id === id)?.name ?? id),
                }))}
              />
            </div>
          ) : (
            <span className="text-xs font-medium text-[var(--dashboard-text-muted)]">{source === "manual" ? t("Pengukuran manual") : sourceName}</span>
          )}
        </div>

        <div className="dashboard-sensor-grid grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4">
          {cards.map(({ key, reading, value, status, label, range }) => (
            <SensorCard key={key} label={label} value={value === undefined ? "—" : formatMetricValue(value, key, 3)}
              unit={METRICS[key].unit} status={status}
              icon={key === "temperature" ? <Thermometer className="h-4 w-4" /> : key === "ph" ? <Gauge className="h-4 w-4" /> : key === "signalDbm" ? <Wifi className="h-4 w-4" /> : <Droplets className="h-4 w-4" />}
              subtitle={reading ? `${time(reading.timestamp)}${range ? ` · ${t("Batas")} ${range.min}–${range.max}` : ""}` : "Belum ada data"} />
          ))}
        </div>

        <div data-testid="sensor-status" className="dashboard-blue-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5">
          <div data-testid="dashboard-condition-summary" className="flex flex-wrap items-center gap-3">
            <meter className="sr-only" min={0} max={qualityCards.length} value={measuredCount}>
              {measuredCount}/{qualityCards.length}
            </meter>
            <span className="inline-flex h-8 w-11 items-center justify-center rounded-xl bg-white text-xs font-bold text-[#007548]">WQI</span>
            <span className="text-base font-bold text-white">
              {measuredCount > 0 ? `${Math.round((normalCount / measuredCount) * 100)} / 100` : "— / 100"}
            </span>
            <span className="rounded-full border border-white/30 bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
              <Text>{overall}</Text>
            </span>
            <span className="text-xs text-emerald-100">
              {normalCount} <Text>Normal</Text> · {dangerCount} <Text>Bahaya</Text> · {measuredCount}/{qualityCards.length} <Text>Terukur</Text>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard/ai-recommendation" className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#007548] transition hover:bg-emerald-50"><Text>Saran tindakan</Text></Link>
            <Link href="/dashboard/sensors" className="text-xs font-semibold text-emerald-100 underline-offset-4 hover:text-white hover:underline"><Text>Riwayat pengukuran →</Text></Link>
          </div>
        </div>
      </section>

      {/* Band 4: Grafik Historis (65%) & Pusat Peringatan (35%) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {mode === "detail" && (
          <div className="min-w-0 lg:col-span-8">
            <Card title="Tren Kualitas Air">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--dashboard-text)]">
                  <span className="shrink-0 whitespace-nowrap"><Text>Parameter grafik</Text></span>
                  <DashboardSelect
                    className="!w-auto min-w-[160px]"
                    triggerClassName="!min-h-[36px] !py-1.5"
                    ariaLabel={t("Parameter grafik")}
                    value={metric}
                    onChange={(nextValue) => setMetric(nextValue as Metric)}
                    options={DASHBOARD_SENSOR_METRICS.map((key) => ({
                      value: key,
                      label: t(METRICS[key].label),
                    }))}
                  />
                </div>
              </div>
              <Trend key={`${pondId}:${source}:${metric}`} data={{ ...data, readings: data.readings.filter((reading) => range.contains(reading.timestamp)) }} pondId={pondId} metric={metric} sourceId={source} resetKey={range.key} />
            </Card>
          </div>
        )}
        <div className={mode === "detail" ? "min-w-0 lg:col-span-4" : "min-w-0 lg:col-span-12"}>
          <Card title="Pusat Peringatan & Notifikasi IoT">
            {active.length ? (
              <div className="space-y-2.5">
                {active.slice().reverse().slice(0, 4).map((a) => (
                  <div key={a.id} className={`dashboard-alert ${a.severity === "critical" ? "dashboard-tone-danger" : "dashboard-tone-warning"}`}>
                    <p className="font-semibold"><Text>{a.title}</Text></p>
                    <p className="mt-1 text-xs opacity-80">{time(a.updatedAt)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--dashboard-text)]"><Text>Tidak ada peringatan aktif saat ini.</Text></p>
            )}
            <Link href="/dashboard/alerts" className="dashboard-link mt-3 inline-block text-xs"><Text>Lihat semua peringatan →</Text></Link>
          </Card>
        </div>
      </div>

      {/* Band 5: Konversi Nitrogen (kiri) & Peramalan / Rekomendasi AI (kanan) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <NitrogenPanel data={data} pondId={pondId} sourceId={source} />
        </div>
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          <Card title="Peramalan Kualitas Air">
            <div className="flex items-start justify-between gap-3">
              <div>
                {forecast ? (
                  <>
                    <p className="text-xs text-[var(--dashboard-text)]"><Text>{METRICS[forecast.metric].label}</Text> · {sourceName}</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--dashboard-heading)]">
                      {formatMetricValue(forecast.predicted, forecast.metric, 3)}{" "}
                      <span className="text-xs font-medium text-[var(--dashboard-text)]">{METRICS[forecast.metric].unit}</span>
                    </p>
                    <p className="mt-2 text-xs text-[var(--dashboard-text)]"><Text>Target</Text> {time(forecast.targetAt)}</p>
                    <p className="mt-1 text-xs text-[var(--dashboard-text-muted)]">
                      <Text>{forecast.actual === undefined ? "Menunggu pengukuran aktual." : `Aktual ${formatMetricValue(forecast.actual, forecast.metric, 3)} · galat ${fmt(forecast.error, 3)} ${METRICS[forecast.metric].unit}`}</Text>
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[var(--dashboard-text)]"><Text>Belum ada data peramalan tersimpan untuk sumber ini.</Text></p>
                )}
              </div>
              <span className="dashboard-icon-tile dashboard-tone-primary shrink-0"><Brain className="h-4 w-4" /></span>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/dashboard/ai-forecast" className="dashboard-button dashboard-button-primary dashboard-button-small"><Text>Buka peramalan</Text></Link>
              <Link href="/dashboard/ai-recommendation" className="dashboard-button dashboard-button-small"><Text>Rekomendasi AI</Text></Link>
            </div>
          </Card>
          <BrushControls pondId={pondId} />
        </div>
      </div>

      {/* Band 6: Operasional & Energi (3 kolom seimbang) */}
      <SecondaryOverview key={mode} compact={data.user.role === "petambak" && mode === "simple"}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card title="Pembacaan Energy Meter">
            {meters.length > 0 && (
              <div className="mb-3 text-xs font-semibold text-[var(--dashboard-text)]">
                <span><Text>Sumber meter</Text></span>
                <DashboardSelect
                  className="mt-1"
                  ariaLabel={t("Sumber meter")}
                  value={meterId}
                  onChange={setSelectedMeter}
                  options={meters.map((d) => ({ value: d.id, label: d.name }))}
                />
              </div>
            )}
            <div data-testid="energy-meter-readings" className="grid grid-cols-2 gap-2.5">
              {ENERGY_METRICS.map((key) => {
                const reading = meterId ? latestMetricReading(data.readings, pondId, meterId, key) : undefined;
                const device = meters.find((d) => d.id === meterId);
                const fresh = !connectionError && reading && device && deviceHealth(device, now) === "online" && now - Date.parse(reading.timestamp) <= device.staleAfterSeconds * 1000;
                return (
                  <div key={key} className="dashboard-panel !p-2.5">
                    <p className="text-[11px] text-[var(--dashboard-text)]"><Text>{METRICS[key].label}</Text></p>
                    <p className="mt-0.5 text-sm font-bold text-[var(--dashboard-heading)]">{reading ? fmt(reading.values[key], 3) : "—"} {METRICS[key].unit}</p>
                    <p className="mt-0.5 text-[10.5px] text-[var(--dashboard-text-muted)]">
                      <Text>{!reading ? "Belum ada data" : fresh ? "Terbaru" : "Data lama"}</Text>
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="Energi & Karbon">
            <div className="mb-3"><DateRangeFilter range={range} label="Periode laporan" /></div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                ["Konsumsi listrik", hasEnergy ? `${fmt(energy.kwh, 3)} kWh` : "Belum tersedia"],
                ["Estimasi biaya", hasEnergy && data.settings.tariffPerKwh > 0 ? money(energy.kwh * data.settings.tariffPerKwh) : "Belum tersedia"],
                ["Emisi karbon", hasEnergy && hasFactor ? `${fmt(energy.kwh * data.settings.carbonFactor!, 3)} kg CO₂` : "Belum tersedia"],
                ["Operasi aktif", hasEnergy ? `${fmt(energy.runHours, 2)} jam` : "Belum tersedia"],
              ].map(([label, value]) => (
                <div key={label} className="dashboard-panel !p-2.5">
                  <p className="text-[11px] text-[var(--dashboard-text)]"><Text>{label}</Text></p>
                  <p className="mt-0.5 text-sm font-bold text-[var(--dashboard-heading)]">{value}</p>
                </div>
              ))}
            </div>
            {energy.resets > 0 && <p className="mt-2 text-xs text-amber-700">{energy.resets} <Text>interval reset meter tidak dihitung.</Text></p>}
            <Link href="/dashboard/energy" className="dashboard-link mt-3 inline-block text-xs"><Text>Lihat laporan energi →</Text></Link>
          </Card>

          <Card title="Status Aerator">
            {devices.some((d) => d.kind === "aerator") ? (
              <div className="space-y-2.5">
                {devices.filter((d) => d.kind === "aerator").map((device) => {
                  const reading = data.readings.filter((r) => r.deviceId === device.id && r.pondId === pondId).sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
                  const fresh = reading && deviceHealth(device, now) === "online" && now - Date.parse(reading.timestamp) <= device.staleAfterSeconds * 1000;
                  const status = !device.enabled ? "Nonaktif" : !reading ? "Belum ada data" : !fresh ? "Data lama" : reading.running === true ? "Beroperasi" : reading.running === false ? "Tidak beroperasi" : "Status belum tersedia";
                  return (
                    <div key={device.id} className="dashboard-panel flex items-center justify-between gap-2 !p-3">
                      <p className="text-sm font-semibold text-[var(--dashboard-heading)]">{device.name}</p>
                      <p className="text-xs font-medium text-[var(--dashboard-text)]">
                        {status}<Text>{fresh && reading.values.power !== undefined ? ` · ${fmt(reading.values.power)} W` : ""}</Text>
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[var(--dashboard-text)]"><Text>Belum ada aerator terdaftar pada kolam/tambak ini.</Text></p>
            )}
            <Link href="/dashboard/aerators" className="dashboard-link mt-3 inline-block text-xs"><Text>Lihat detail aerator →</Text></Link>
          </Card>
        </div>
      </SecondaryOverview>
    </div>
  );
}
function Devices({
  data,
  execute,
  pondId,
}: {
  data: Snapshot;
  execute: Execute;
  pondId: string;
}) {
  const { t } = usePreferences();
  const [modal, setModal] = useState<{ mode: "create" | "edit" | "password" | "nitrogen"; device?: Device } | null>(null),
    [secret, setSecret] = useState<{ id: string; key: string; clientId: string; username: string } | null>(null),
    [showPassword, setShowPassword] = useState(false),
    [pending, setPending] = useState(false);
  const editing = modal?.device;
  const admin = data.user.role === "admin";
  const guideDevice = data.devices.find((device) => device.pondId === pondId && device.enabled)
    ?? data.devices.find((device) => device.pondId === pondId);
  const fields: Field[] = [
    { name: "name", label: "Nama perangkat", value: editing?.name },
    { name: "deviceId", label: "Device ID", required: false, value: editing?.id, readOnly: !!editing,
      help: "Unik, huruf/angka/tanda hubung. Kosongkan untuk dibuat otomatis; tidak dapat diubah setelah registrasi." },
    { name: "mqttClientId", label: "Client ID / Username MQTT", required: false, value: editing?.mqttClientId ?? editing?.id,
      help: "Satu identitas digunakan sebagai Client ID dan username MQTT. Kosongkan untuk menggunakan Device ID." },
    { name: "password", label: "Password perangkat", type: "password", required: false,
      help: editing ? "Kosongkan untuk mempertahankan password. Isi 12–128 karakter untuk menggantinya; firmware harus diperbarui."
        : "Isi 12–128 karakter atau kosongkan untuk password acak. Password juga digunakan sebagai Bearer token HTTPS perangkat." },
    {
      name: "pondId",
      label: "Kolam/Tambak",
      type: "select",
      value: editing?.pondId ?? pondId,
      options: data.ponds.map((p) => ({ value: p.id, label: `${data.partners?.find((partner) => partner.id === p.partnerId)?.name ?? ""} · ${p.name}` })),
    },
    {
      name: "kind",
      label: "Jenis",
      type: "select",
      value: editing?.kind,
      options: [
        { value: "water", label: "Sensor air / gateway gabungan + meter" },
        { value: "aerator", label: "Meter mini aerator" },
      ],
    },
    {
      name: "staleAfterSeconds",
      label: "Data terlambat setelah (detik)",
      type: "number",
      min: 10,
      value: editing?.staleAfterSeconds ?? 120,
    },
    {
      name: "offlineAfterSeconds",
      label: "Offline setelah (detik)",
      type: "number",
      min: 20,
      value: editing?.offlineAfterSeconds ?? 600,
    },
    {
      name: "anomalySeconds",
      label: "Durasi penyimpangan minimum (detik)",
      type: "number",
      min: 10,
      value: editing?.anomalySeconds ?? 120,
      help: "Lonjakan singkat tidak langsung menjadi alarm beban.",
    },
    {
      name: "minPowerW",
      label: "Daya minimum beroperasi (W)",
      type: "number",
      min: 0,
      value: editing?.minPowerW ?? 1,
    },
    {
      name: "maxPowerW",
      label: "Daya maksimum normal (W)",
      type: "number",
      min: 0.01,
      value: editing?.maxPowerW ?? 1000,
    },
    {
      name: "baselineW",
      label: "Baseline daya pembanding (W)",
      type: "number",
      min: 0,
      value: editing?.baselineW ?? 0,
      help: "Isi sesuai pengukuran pembanding. Nilai 0 berarti belum ditetapkan.",
    },
    {
      name: "expectedOn",
      label: "Dijadwalkan beroperasi",
      type: "checkbox",
      value: editing?.expectedOn ?? true,
      help: "Metadata jadwal; tidak mengirim perintah sakelar.",
    },
    {
      name: "enabled",
      label: "Monitoring perangkat",
      type: "checkbox",
      value: editing?.enabled ?? true,
    },
    {
      name: "brushEnabled",
      label: "Aktifkan kontrol brush pada perangkat",
      type: "checkbox",
      value: editing?.brushEnabled ?? false,
      help: "Hanya aktifkan setelah firmware mendukung ACK, urutan perintah, kedaluwarsa, dan OFF otomatis maksimal 60 detik. Tidak menyalakan brush saat disimpan.",
    },
  ];
  function open(mode: "create" | "edit" | "password" | "nitrogen", device?: Device) {
    setSecret(null);
    setShowPassword(false);
    setModal({ mode, device });
  }
  function remember(result: Record<string, unknown>) {
    setShowPassword(false);
    if (result.apiKey) setSecret({ id: String(result.id), key: String(result.apiKey), clientId: String(result.clientId), username: String(result.username) });
  }
  const rows = data.devices
    .filter((d) => d.pondId === pondId)
    .map((d) => [
      d.name,
      <div key={`identity-${d.id}`} className="space-y-1 break-all text-xs"><p>Device ID: {d.id}</p>
        <p>{t("Client ID / Username MQTT")}: {d.mqttClientId ?? d.id}</p>
        {(d.mqttUsername ?? d.id) !== (d.mqttClientId ?? d.id) && <p>Username: {d.mqttUsername ?? d.id}</p>}</div>,
      d.kind === "aerator" ? "Aerator" : "Kualitas air",
      <Badge
        key={d.id}
        danger={deviceHealth(d, Date.parse(data.now)) === "offline"}
        good={deviceHealth(d, Date.parse(data.now)) === "online"}
      >
        {HEALTH[deviceHealth(d, Date.parse(data.now))]}
      </Badge>,
      time(d.lastReceivedAt),
      time(d.lastMeasuredAt),
      admin ? (
        <div key={d.id} className="flex gap-2">
          <IconAction label="Edit" dialog onClick={() => open("edit", d)}><Pencil className="h-4 w-4" aria-hidden="true" /></IconAction>
          <IconAction label="Ganti password" dialog onClick={() => open("password", d)}><KeyRound className="h-4 w-4" aria-hidden="true" /></IconAction>
          {d.kind === "water" && <IconAction label="Atur nitrogen" dialog onClick={() => open("nitrogen", d)}><Droplets className="h-4 w-4" aria-hidden="true" /></IconAction>}
        </div>
      ) : (
        <span title={t("Akses baca")}>—</span>
      ),
    ]);
  return (
    <>
      <Card title="Kesehatan perangkat">
        <Table
          head={[
            "Perangkat",
            "Identitas koneksi",
            "Jenis",
            "Status",
            "Diterima server",
            "Waktu pengukuran",
            "Aksi",
          ]}
          rows={rows}
        />
        {admin && data.ponds.length > 0 && <button type="button" className={`${buttonStyle} mt-4`} aria-haspopup="dialog" onClick={() => open("create")}><Plus className="h-4 w-4" aria-hidden="true" /><Text>Daftarkan perangkat</Text></button>}
      </Card>
      {admin && modal && <WorkspaceModal title={secret ? "Kredensial perangkat baru" : modal.mode === "nitrogen" ? "Atur nitrogen" : modal.mode === "password" ? "Ganti password perangkat" : modal.mode === "edit" ? "Edit perangkat" : "Daftarkan perangkat"}
        description={secret ? "Simpan sekarang dan berikan hanya kepada teknisi berwenang. Password tidak ditampilkan lagi pada pembacaan dashboard; server hanya menyimpan hash."
          : modal.mode === "nitrogen" ? "Aturan berlaku pada kiriman baru. Set pengali nitrit menjadi 1 setelah skala firmware diperbaiki. Nilai acuan amonia digunakan ketika pembacaan terkoreksi nol."
          : modal.mode === "password" ? "Password lama langsung tidak berlaku untuk MQTT dan HTTPS setelah disimpan; perbarui konfigurasi logger. Kosongkan password baru untuk membuat password acak."
          : "Sesuaikan rentang daya dan interval dengan spesifikasi serta hasil pengujian alat."}
        pending={pending} onClose={() => { setModal(null); setSecret(null); setShowPassword(false); }}>
        {editing && <p className="mb-4 break-words text-sm font-semibold">{editing.name}</p>}
        {!secret && (modal.mode === "create" || modal.mode === "edit") && <>
          {editing && (editing.mqttClientId ?? editing.id) !== (editing.mqttUsername ?? editing.id) && <p role="status" className="dashboard-alert dashboard-tone-warning mb-4"><Text>Identitas lama berbeda. Menyimpan formulir ini menyamakan username MQTT dengan Client ID; perbarui konfigurasi logger.</Text></p>}
          <Form
            key={modal.mode + (editing?.id ?? "new")}
            fields={fields}
            reset={false}
            onPendingChange={setPending}
            onSave={async (values) => {
              const mqttIdentity = String(values.mqttClientId ?? "").trim() || String(values.deviceId ?? "").trim();
              const result = await execute({
                action: "device.save",
                ...values,
                mqttClientId: mqttIdentity,
                mqttUsername: mqttIdentity,
                id: editing?.id,
              });
              remember(result);
              if (!result.apiKey) setModal(null);
            }}
          />
        </>}
        {modal.mode === "nitrogen" && editing && <Form reset={false} onPendingChange={setPending}
          fields={[
            { name: "ammoniaForm", label: "Jenis amonia yang dikirim", type: "select", value: editing.nitrogen?.ammoniaForm ?? "unknown",
              options: [{ value: "unknown", label: "Belum diketahui" }, { value: "nh3", label: "NH₃ bebas · mg NH₃/L" }, { value: "tan", label: "TAN · mg N/L" }] },
            { name: "nitriteScale", label: "Pengali nitrit NO₂", type: "number", min: 0.001, max: 100, value: editing.calibration.nitrite?.scale ?? 1,
              help: "Pengali 0,1 mengubah kiriman 0,1 menjadi 0,01. Gunakan 1 jika alat sudah mengirim skala yang benar." },
            { name: "temporary", label: "Gunakan nilai acuan saat amonia nol", type: "checkbox", value: editing.nitrogen?.zeroReference !== undefined },
            { name: "zeroReference", label: "Nilai acuan amonia (mg/L sesuai jenis)", type: "number", min: 0.000000001, max: 1000, value: editing.nitrogen?.zeroReference ?? 0.002,
              help: "Saat alat mengirim nilai nonnol, aplikasi mengikuti pengukuran tersebut." },
            { name: "referenceVerified", label: "Acuan telah diverifikasi melalui uji air", type: "checkbox", value: editing.nitrogen?.referenceVerified ?? false },
          ]}
          onSave={async (values) => { await execute({ action: "device.nitrogen", deviceId: editing.id, ...values }); setModal(null); }} />}
        {!secret && modal.mode === "password" && editing && <>
          <div className="mb-4 space-y-1 break-all text-xs text-slate-500"><p>Device ID: {editing.id}</p><p>{t("Client ID / Username MQTT")}: {editing.mqttClientId ?? editing.id}</p>
            {(editing.mqttClientId ?? editing.id) !== (editing.mqttUsername ?? editing.id) && <p>Username: {editing.mqttUsername ?? editing.id}</p>}</div>
          <Form fields={[{ name: "password", label: "Password perangkat baru", type: "password", required: false,
            help: "Isi 12–128 karakter atau kosongkan untuk password acak. Password juga digunakan sebagai Bearer token HTTPS perangkat." }]}
            submit="Ganti password" onPendingChange={setPending} onSave={async (values) => {
              remember(await execute({ action: "device.rotate", deviceId: editing.id, password: values.password }));
            }} />
        </>}
        {secret &&
          <div className="space-y-3">
            <p className="break-all text-xs text-slate-500"><Text>
              Device ID: </Text>{secret.id}
            </p>
            <p className="break-all text-xs text-slate-500">{t("Client ID / Username MQTT")}: {secret.clientId}</p>
            {secret.clientId !== secret.username && <p className="break-all text-xs text-slate-500">Username: {secret.username}</p>}
            <input
              aria-label={t("Password perangkat baru")}
              type={showPassword ? "text" : "password"}
              className={inputStyle}
              readOnly
              value={secret.key}
            />
            <button type="button" className="dashboard-link-button" onClick={() => setShowPassword(!showPassword)}><Text>{showPassword ? "Sembunyikan password" : "Tampilkan password"}</Text></button>
            <button type="button" className={buttonStyle} onClick={() => { setSecret(null); setModal(null); setShowPassword(false); }}><Text>
              Saya sudah menyimpan kredensial
            </Text></button>
          </div>}
      </WorkspaceModal>}
      <DeviceConnectionGuide deviceId={guideDevice?.id} clientId={guideDevice?.mqttClientId ?? guideDevice?.id}
        username={guideDevice?.mqttUsername ?? guideDevice?.id} pondId={pondId} deviceName={guideDevice?.name}
        staleAfterSeconds={guideDevice?.staleAfterSeconds} offlineAfterSeconds={guideDevice?.offlineAfterSeconds}
        brushEnabled={guideDevice?.brushEnabled} />
      <Card title="Kanal notifikasi">
        <div className="mt-3 flex gap-2">
          <Badge good={data.channels.whatsapp}><Text>
            WhatsApp</Text>{" "}
            <Text>{data.channels.whatsapp ? "terkonfigurasi" : "Layanan belum siap"}</Text>
          </Badge>
        </div>
      </Card>
      <BrushControls pondId={pondId} />
    </>
  );
}
function Alerts({
  data,
  execute,
  pondId,
}: {
  data: Snapshot;
  execute: Execute;
  pondId: string;
}) {
  const { t } = usePreferences();
  const [filter, setFilter] = useState("active"),
    [selected, setSelected] = useState(""), [pending, setPending] = useState(false);
  const range = useDateRange(data.now, "all");
  const alarms = data.alarms
    .filter(
      (a) =>
        a.pondId === pondId && range.contains(a.createdAt) &&
        (filter === "all" ||
          (filter === "active" && a.active) ||
          (filter === "unacknowledged" && !a.acknowledgedAt)),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const entry = data.alarms.find(
    (a) => a.id === selected && a.pondId === pondId,
  );
  return (
    <>
      <Stats
        items={[
          { label: "Aktif", value: alarms.filter((a) => a.active).length },
          {
            label: "Belum dikonfirmasi petugas",
            value: data.alarms.filter(
              (a) => a.pondId === pondId && range.contains(a.createdAt) && !a.acknowledgedAt,
            ).length,
          },
          {
            label: "Pulih",
            value: data.alarms.filter((a) => a.pondId === pondId && range.contains(a.createdAt) && !a.active)
              .length,
          },
          {
            label: "Pesan diterima WhatsApp",
            value: data.notifications.filter(
              (n) => n.pondIds.includes(pondId) && range.contains(n.createdAt) && n.status === "sent",
            ).length,
          },
        ]}
      />
      <Card title="Riwayat kejadian" description="Kondisi kolam, pengiriman WhatsApp, dan konfirmasi petugas dicatat terpisah. Pesan yang diterima WhatsApp belum berarti petugas sudah memeriksanya.">
        <div className="mb-4"><DateRangeFilter range={range} /></div>
        <div className="mb-4 max-w-sm text-xs font-semibold text-slate-600">
          <span><Text>Tampilkan</Text></span>
          <DashboardSelect
            className="mt-1"
            ariaLabel={t("Tampilkan")}
            value={filter}
            onChange={setFilter}
            options={[
              { value: "active", label: t("Kondisi aktif") },
              {
                value: "unacknowledged",
                label: t("Belum dikonfirmasi petugas"),
              },
              { value: "all", label: t("Semua kejadian") },
            ]}
          />
        </div>
        <Table
          resetKey={`${range.key}:${filter}`}
          head={[
            "Kejadian",
            "Urgensi",
            "Kondisi",
            "Pengiriman WhatsApp",
            "Petugas",
            "Waktu",
            "Detail",
          ]}
          rows={alarms.map((a) => {
            const delivery = alarmWhatsAppDelivery(a, data.notifications, data.whatsapp);
            return [
            a.title,
            <Badge key={a.id} danger={a.severity === "critical"}>
              <Text>{a.severity === "critical" ? "Bahaya" : "Perhatian"}</Text>
            </Badge>,
            <Badge key="condition" danger={a.active} good={!a.active}><Text>{a.active ? "Aktif" : "Pulih"}</Text></Badge>,
            <Badge key="delivery" good={delivery.good} danger={delivery.danger}><Text>{delivery.label}</Text></Badge>,
            <div key="staff"><p>{a.assignedName ?? data.users.find((u) => u.id === a.assignedTo)?.name ?? a.acknowledgedBy ?? <Text>Menunggu tindak lanjut</Text>}</p>
              <p className="mt-1 text-xs text-slate-500">{a.acknowledgedAt ? <><Text>Dikonfirmasi petugas</Text>: {a.acknowledgedBy} · {time(a.acknowledgedAt)}</> : <Text>Belum dikonfirmasi petugas</Text>}</p></div>,
            time(a.createdAt),
            <IconAction key={a.id} label="Buka" dialog onClick={() => setSelected(a.id)}><Eye className="h-4 w-4" aria-hidden="true" /></IconAction>,
          ]; })}
        />
      </Card>
      {entry && (
        <WorkspaceModal pending={pending} onClose={() => setSelected("")}
          title={entry.title}
          description={`Pulih: ${time(entry.clearedAt)}. Dikonfirmasi petugas: ${time(entry.acknowledgedAt)}.`}
        >
          <p className="mb-4 text-sm"><Text>Pengiriman WhatsApp</Text>: <Text>{alarmWhatsAppDelivery(entry, data.notifications, data.whatsapp).label}</Text></p>
          <div className="mb-5"><Table head={["Waktu", "Petugas", "Tindakan"]} rows={entry.actions.map((a) => [time(a.at), a.by, a.note])} /></div>
          <Form
            key={entry.id}
            onPendingChange={setPending}
            reset={false}
            fields={[
              {
                name: "acknowledge",
                label: "Terima alarm",
                type: "checkbox",
                value: !entry.acknowledgedAt,
              },
              {
                name: "assignedTo",
                label: "Penanggung jawab",
                type: "select",
                value: entry.assignedTo,
                options: data.users
                  .filter(
                    (u) =>
                      u.status === "Aktif" &&
                      data.ponds.some((p) => p.id === pondId && canAccessPond(u, p)),
                  )
                  .map((u) => ({ value: u.id, label: u.name })),
              },
              {
                name: "note",
                label: "Pemeriksaan atau tindakan yang dilakukan",
                type: "textarea",
              },
            ]}
            onSave={async (values) => { await execute({ action: "alarm.update", id: entry.id, ...values }); setSelected(""); }}
          />
        </WorkspaceModal>
      )}
      <Card
        title="Pengiriman notifikasi"
        description="Catatan pengiriman bot WhatsApp. Diterima WhatsApp berarti gateway memberikan ID pesan; konfirmasi petugas dicatat terpisah. Riwayat pengiriman tersedia selama 7 hari."
      >
        <Table
          resetKey={range.key}
          head={[
            "Pesan / Kejadian",
            "Penerima",
            "Status WhatsApp",
            "Waktu",
            "Keterangan",
          ]}
          rows={data.notifications
            .filter((n) => n.pondIds.includes(pondId) && range.contains(n.createdAt))
            .slice()
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((n) => [
              n.kind === "summary" ? "Ringkasan harian WhatsApp" : n.alarmIds.map((id) => data.alarms.find((a) => a.id === id)?.title).filter(Boolean).join(" · ") || "Peringatan kolam WhatsApp",
              <div key="recipient"><p>{n.recipientName}</p><p className="mt-1 text-xs text-slate-500">{n.phoneNumber}</p></div>,
              <Badge key="status" good={n.status === "sent"} danger={n.status === "failed" || n.status === "unknown"}><Text>{WHATSAPP_DELIVERY_LABELS[n.status]}</Text></Badge>,
              time(n.claimedAt ?? n.createdAt),
              <div key="note"><p className="break-words"><Text>{whatsappDeliveryNote(n)}</Text></p>
                {n.checkedAt && <p className="mt-1 text-xs text-slate-500"><Text>Dikonfirmasi melalui WhatsApp</Text> · {time(n.checkedAt)}</p>}
                {n.helpAt && <p className="mt-1 text-xs text-slate-500"><Text>Permintaan bantuan tercatat</Text> · {time(n.helpAt)}</p>}</div>,
            ])}
        />
      </Card>
    </>
  );
}
function Sensors({
  data,
  execute,
  pondId,
}: {
  data: Snapshot;
  execute: Execute;
  pondId: string;
}) {
  const { t } = usePreferences();
  const [metric, setMetric] = useState<Metric>("ph"),
    [chartType, setChartType] = useState<MeasuredChartType>("line"),
    [chartView, setChartView] = useState<"realtime" | "history">("history"),
    [selectedSource, setSelectedSource] = useState(""),
    [manualOpen, setManualOpen] = useState(false);
  const pond = data.ponds.find((p) => p.id === pondId);
  const range = useDateRange(data.now, "24", true);
  const { from, to, valid } = range;
  const pondReadings = useMemo(() => data.readings.filter((r) => r.pondId === pondId), [data.readings, pondId]);
  const filtered = useMemo(() => pondReadings.filter((r) => valid && Date.parse(r.timestamp) >= from && Date.parse(r.timestamp) <= to)
    .sort((a, b) => a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0),
    [pondReadings, from, to, valid]);
  const available = useMemo(() => filtered.filter((r) => r.values[metric] !== undefined), [filtered, metric]);
  const sources = useMemo(() => [...new Set([
    ...data.devices.filter((d) => d.pondId === pondId).map((d) => d.id),
    ...pondReadings.map((r) => r.deviceId ?? "manual"),
    "manual",
  ])], [data.devices, pondId, pondReadings]);
  const source = sources.includes(selectedSource) ? selectedSource : available[0]?.deviceId ?? (available.length ? "manual" : sources[0]);
  const rows = useMemo(() => available.filter((r) => (r.deviceId ?? "manual") === source), [available, source]);
  const latest = rows[0];
  const sensorHead = ["Waktu ukur", "Sumber", ...TELEMETRY_METRICS.map((key) => `${METRICS[key].label}${METRICS[key].unit ? ` (${METRICS[key].unit})` : ""}`), "Status"];
  const sensorRows = useMemo(() => filtered.filter((r) => TELEMETRY_METRICS.some((key) => r.values[key] !== undefined)), [filtered]);
  const sensorRow = (r: Reading) => [
      time(r.timestamp), r.deviceId ? data.devices.find((d) => d.id === r.deviceId)?.name ?? r.deviceId : "Manual",
      ...TELEMETRY_METRICS.map((key) => r.values[key] ?? ""),
      r.nitrogen?.temporary && !r.nitrogen.verified ? `${t("Nilai sementara")} · NH₃` : dashboardSourceStatus({ ...data, readings: [r] }, pondId, r.deviceId ?? "manual"),
    ];
  return (
    <>
      <Stats
        items={[
          {
            label: METRICS[metric].label,
            value: latest
              ? `${formatMetricValue(latest.values[metric], metric, 2)} ${METRICS[metric].unit}`
              : "Belum terukur",
            note: latest
              ? time(latest.timestamp)
              : "Tidak diisi dengan data simulasi",
          },
          {
            label: "Sumber terbaru",
            value:
              latest?.source === "device"
                ? "Perangkat"
                : latest
                  ? "Manual"
                  : "Belum tersedia",
            note: latest?.deviceId
              ? <span>{data.devices.find((d) => d.id === latest.deviceId)?.name}</span>
              : <span>{latest?.note}</span>,
          },
          {
            label: "Jumlah pembacaan",
            value: rows.length,
            note: "Sesuai periode yang dipilih",
          },
          {
            label: "Kesegaran data",
            value: latest &&
                  Date.parse(data.now) - Date.parse(latest.timestamp) < 900000
                ? "Terbaru"
                : "Perlu diperbarui",
            note: "Batas disesuaikan dengan SOP dan komoditas",
          },
        ]}
      />
      <Card title="Grafik riwayat sensor" description="Pilih sensor, jenis grafik, sumber data, dan periode. Ringkasan serta riwayat parameter mengikuti sumber yang dipilih.">
        <div className="mb-4 flex flex-wrap gap-2" aria-label={t("Tampilan grafik sensor")}>
          {(["history", "realtime"] as const).map((view) => <button key={view} type="button" aria-pressed={chartView === view}
            className={chartView === view ? buttonStyle : "dashboard-button"} onClick={() => setChartView(view)}>
            <Text>{view === "history" ? "Riwayat periode" : "Realtime terbaru"}</Text>
          </button>)}
        </div>
        <div data-guide="sensor-filters" className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="min-w-0 text-xs font-semibold text-slate-500">
              <span><Text>Sensor</Text></span>
              <DashboardSelect
                className="mt-1"
                ariaLabel={t("Sensor")}
                value={metric}
                onChange={(nextValue) => setMetric(nextValue as Metric)}
                options={TELEMETRY_METRICS.map((key) => ({
                  value: key,
                  label: `${t(METRICS[key].label)}${METRICS[key].unit ? ` (${METRICS[key].unit})` : ""}`,
                }))}
              />
            </div>
            <div className="min-w-0 text-xs font-semibold text-slate-500">
              <span><Text>Jenis grafik</Text></span>
              <DashboardSelect
                className="mt-1"
                ariaLabel={t("Jenis grafik")}
                value={chartType}
                onChange={(nextValue) =>
                  setChartType(nextValue as MeasuredChartType)
                }
                options={[
                  { value: "line", label: t("Garis") },
                  { value: "area", label: t("Area") },
                  { value: "bar", label: t("Batang") },
                ]}
              />
            </div>
            <div className="min-w-0 text-xs font-semibold text-slate-500">
              <span><Text>Sumber data</Text></span>
              <DashboardSelect
                className="mt-1"
                ariaLabel={t("Sumber data")}
                value={source}
                onChange={setSelectedSource}
                options={sources.map((id) => ({
                  value: id,
                  label:
                    id === "manual"
                      ? t("Pengukuran manual")
                      : (data.devices.find((d) => d.id === id)?.name ?? id),
                }))}
              />
            </div>
          <div className={range.selection.period === "custom" ? "sm:col-span-2 xl:col-span-4" : ""}><DateRangeFilter range={{ ...range,
            setSelection: (next) => { setChartView("history"); range.setSelection(next); },
          }} /></div>
        </div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-700"><Text>{METRICS[metric].label}</Text>{METRICS[metric].unit ? ` (${METRICS[metric].unit})` : ""}</p>
          <button data-guide="manual-reading" type="button" className={buttonStyle} onClick={() => setManualOpen(true)} aria-haspopup="dialog"><Plus className="h-4 w-4" /><Text>Input manual</Text></button>
        </div>
        <Trend data={{ ...data, readings: chartView === "history" ? filtered : pondReadings }} pondId={pondId} metric={metric} sourceId={source} chartType={chartType} view={chartView} resetKey={range.key} />
        {chartView === "realtime" && <p className="mt-2 text-xs text-slate-500"><Text>Grafik realtime memakai pembacaan terbaru. Ringkasan, tabel, dan ekspor tetap mengikuti periode yang dipilih.</Text></p>}
      </Card>
      <Card title="Data Sensor Kolam/Tambak" description="Signal dBm tidak dikonversi dari data sinyal persen lama. Status mengikuti kesegaran, kelengkapan, dan batas kualitas air saat halaman dibuka.">
        <div className="mb-4"><DownloadReport title="Data-Sensor-Kolam/Tambak" head={sensorHead} rowCount={sensorRows.length} rows={() => sensorRows.map(sensorRow)} /></div>
        <Table resetKey={range.key} head={sensorHead} rows={sensorRows} renderRow={(record) => sensorRow(record).map((cell, index) => index === sensorHead.length - 1 ? <Text key="status">{String(cell)}</Text> : typeof cell === "number" ? formatMetricValue(cell, TELEMETRY_METRICS[index - 2], 3) : cell || "—")} />
      </Card>
      {manualOpen && <ManualReadingModal pond={pond!} execute={execute} onClose={() => setManualOpen(false)} />}
      <Card title="Riwayat & ekspor">
        <div className="mb-4">
          <DownloadReport
            title={METRICS[metric].label}
            head={[
              "Kolam/Tambak",
              "Waktu ukur",
              "Diterima server",
              "Sumber",
              "Perangkat",
              "Parameter",
              "Nilai",
              "Satuan",
              "Catatan",
            ]}
            rowCount={rows.length}
            rows={() => rows.map((r) => [
              pond?.name ?? "",
              time(r.timestamp),
              time(r.receivedAt),
              r.source,
              r.deviceId ?? "Manual",
              METRICS[metric].label,
              r.values[metric]!,
              METRICS[metric].unit,
              r.nitrogen?.temporary && !r.nitrogen.verified && metric === "ammonia" ? `${r.note ?? ""} · ${t("Nilai sementara aplikasi")}` : r.note ?? "",
            ])}
          />
        </div>
        <Table
          head={["Waktu ukur", "Nilai", "Sumber", "Diterima server", "Catatan"]}
          resetKey={`${range.key}:${source}:${metric}`}
          rows={rows} renderRow={(r) => [
            time(r.timestamp),
            `${formatMetricValue(r.values[metric], metric, 2)} ${METRICS[metric].unit}`,
            r.source === "device"
              ? (data.devices.find((d) => d.id === r.deviceId)?.name ??
                "Perangkat")
              : "Manual",
            time(r.receivedAt),
            r.nitrogen?.temporary && !r.nitrogen.verified && metric === "ammonia" ? `${r.note ?? ""} · ${t("Nilai sementara aplikasi")}` : r.note ?? "—",
          ]}
        />
      </Card>
    </>
  );
}
function ManualReadingModal({ pond, execute, onClose }: { pond: Snapshot["ponds"][number]; execute: Execute; onClose: () => void }) {
  const { t } = usePreferences();
  const [pending, setPending] = useState(false);
  return <WorkspaceModal title="Catat hasil ukur manual" description="Isi parameter yang benar-benar diukur. Pengukuran manual ditandai dan tidak dianggap sebagai telemetri perangkat." pending={pending} onClose={onClose}>
    <p className="mb-4 text-sm text-slate-500">{pond.name}</p>
    <Form fields={[
      { name: "timestamp", label: "Waktu pengukuran (zona perangkat)", type: "datetime-local", value: localNow() },
      ...TELEMETRY_METRICS.map((key) => ({ name: key, label: `${t(METRICS[key].label)} (${METRICS[key].unit || t("tanpa satuan")})`, type: "number" as const, min: METRICS[key].min, max: METRICS[key].max, required: false })),
      { name: "note", label: "Alat ukur, lokasi sampling, dan catatan", type: "textarea" },
    ]} onSave={async (values) => {
      setPending(true);
      try {
        const metrics: Partial<Record<Metric, number>> = {};
        for (const key of TELEMETRY_METRICS) if (values[key] !== undefined) metrics[key] = values[key] as number;
        return await execute({ action: "reading.manual", pondId: pond.id, timestamp: values.timestamp, note: values.note, values: metrics });
      } finally { setPending(false); }
    }} />
  </WorkspaceModal>;
}
function Aerators({ data, pondId }: { data: Snapshot; pondId: string }) {
  const { t } = usePreferences();
  const range = useDateRange(data.now);
  const devices = data.devices.filter(
      (d) => d.pondId === pondId && d.kind === "aerator",
    ),
    [metric, setMetric] = useState<Metric>("power"),
    summary = energySummary(
      data.readings,
      devices,
      range.from,
      range.to,
    );
  return (
    <>
      <Stats
        items={[
          {
            label: "Aerator terdaftar",
            value: devices.length,
            icon: <BatteryCharging className="h-4 w-4" />,
          },
          {
            label: "Energi tercatat periode ini",
            value: summary.coveredHours > 0 ? `${fmt(summary.kwh, 4)} kWh` : "Belum tersedia",
            note: `${fmt(summary.coveredHours)} jam-perangkat terukur`,
          },
          {
            label: "Jam operasi terkonfirmasi",
            value: `${fmt(summary.runHours)} jam`,
            note: "Hanya interval dengan status running dan telemetri berkesinambungan",
          },
          {
            label: "Alarm aerator aktif",
            value: data.alarms.filter(
              (a) => a.active && devices.some((d) => d.id === a.deviceId),
            ).length,
          },
        ]}
      />
      <Card title="Status dan pembacaan terakhir">
        <Table
          head={[
            "Aerator",
            "Koneksi",
            "Daya",
            "Tegangan / arus",
            "Faktor daya",
            "Frekuensi listrik",
            "Operasi terukur",
            "Jadwal",
            "Rentang daya",
          ]}
          rows={devices.map((d) => {
            const reading = data.readings
              .filter((r) => r.deviceId === d.id)
              .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
            return [
              d.name,
              HEALTH[deviceHealth(d, Date.parse(data.now))],
              reading?.values.power === undefined
                ? "Belum tersedia"
                : `${fmt(reading.values.power)} W`,
              `${fmt(reading?.values.voltage)} V / ${fmt(reading?.values.current)} A`,
              fmt(reading?.values.powerFactor),
              reading?.values.frequently === undefined ? "Belum tersedia" : `${fmt(reading.values.frequently)} Hz`,
              reading?.running === undefined
                ? "Belum dikirim"
                : reading.running
                  ? "Beroperasi"
                  : "Tidak beroperasi",
              d.expectedOn ? "Diharapkan ON" : "Diharapkan OFF",
              `${d.minPowerW}–${d.maxPowerW} W`,
            ];
          })}
        />
        {!devices.length && (
          <Link href="/dashboard/devices" className={`${buttonStyle} mt-4`}><Text>
            Daftarkan meter aerator
          </Text></Link>
        )}
      </Card>
      <Card title="Tren listrik">
        <div className="mb-4"><DateRangeFilter range={range} label="Periode laporan" /></div>
        <div className="mb-4 max-w-sm text-xs font-semibold text-slate-500">
          <span><Text>Parameter</Text></span>
          <DashboardSelect
            className="mt-1"
            ariaLabel={t("Parameter")}
            value={metric}
            onChange={(nextValue) => setMetric(nextValue as Metric)}
            options={[
              "power",
              "voltage",
              "current",
              "energy",
              "powerFactor",
              "frequently",
            ].map((key) => ({
              value: key,
              label: t(METRICS[key as Metric].label),
            }))}
          />
        </div>
        <Trend data={{ ...data, readings: data.readings.filter((reading) => range.contains(reading.timestamp)) }} pondId={pondId} metric={metric} resetKey={range.key} />
      </Card>
      <Card title="Cara membaca anomali">
        <p className="text-sm leading-relaxed text-slate-600"><Text>
          Alarm beban rendah, beban tinggi, atau operasi di luar jadwal
          membutuhkan penyimpangan yang menetap sesuai durasi konfigurasi. Data
          lama dan paket duplikat tidak memicu alarm beban terkini. Perubahan
          listrik menunjukkan gejala operasional; pemeriksaan motor, diffuser,
          dan kondisi lapangan diperlukan untuk menetapkan penyebabnya.
        </Text></p>
        <Link
          href="/dashboard/alerts"
          className="dashboard-link mt-3 inline-flex text-sm"
        ><Text>
          Periksa riwayat alarm →
        </Text></Link>
      </Card>
    </>
  );
}
function Logbook({
  data,
  execute,
  pondId,
}: {
  data: Snapshot;
  execute: Execute;
  pondId: string;
}) {
  const { t } = usePreferences();
  const range = useDateRange(data.now, "all");
  const cycles = data.cycles.filter((c) => c.pondId === pondId),
    [selected, setSelected] = useState(""),
    [kind, setKind] = useState("feed"),
    active =
      cycles.find((c) => c.id === selected) ??
      cycles.find((c) => c.status === "active") ??
      cycles.at(-1),
    summary = active ? cycleSummary(active, data.journals) : null;
  const units: Record<string, string> = {
    feed: "kg pakan",
    water: "% air",
    mortality: "ekor",
    sampling: "gram per ekor",
    harvest: "kg panen",
    expense: "jumlah (opsional)",
    action: "jumlah (opsional)",
  };
  const rows = data.journals
    .filter((j) => j.cycleId === active?.id && range.contains(j.timestamp))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return (
    <>
      {summary && (
        <Stats
          items={[
            { label: "Pakan tercatat", value: `${fmt(summary.feedKg)} kg` },
            {
              label: "Estimasi kelangsungan hidup",
              value: `${fmt(summary.estimatedSurvivalPct)}%`,
              note: "Berdasarkan tebar dikurangi kematian tercatat; belum verifikasi jumlah panen",
            },
            {
              label: "FCR berbasis catatan",
              value: fmt(summary.fcr),
              note:
                active?.status === "closed"
                  ? "Pakan / pertambahan biomassa hasil panen"
                  : summary.harvestKg > 0
                    ? "Menunggu penutupan: jumlah ikan setelah panen parsial belum diketahui"
                    : "Estimasi memakai sampling bobot terakhir",
            },
            {
              label: "Panen kumulatif",
              value: `${fmt(summary.harvestKg)} kg`,
              note: `Biaya logbook ${money(summary.recordedCost)}`,
            },
          ]}
        />
      )}
      <Card title="Siklus budidaya">
        <div className="mb-4 max-w-sm text-xs font-semibold text-slate-500">
          <span><Text>Pilih siklus</Text></span>
          <DashboardSelect
            className="mt-1"
            ariaLabel={t("Pilih siklus")}
            value={active?.id ?? ""}
            onChange={setSelected}
            options={cycles.map((c) => ({
              value: c.id,
              label: `${c.name} · ${c.status === "active" ? t("Aktif") : t("Ditutup")}`,
            }))}
          />
        </div>
        <Table
          head={[
            "Siklus",
            "Komoditas",
            "Mulai",
            "Tebar",
            "Biomassa awal",
            "Status",
          ]}
          rows={cycles.map((c) => [
            c.name,
            c.species,
            time(c.startAt),
            `${fmt(c.stockedCount, 0)} ekor`,
            `${fmt(c.initialBiomassKg)} kg`,
            c.status === "active" ? "Aktif" : "Ditutup",
          ])}
        />
      </Card>
      {!cycles.some((c) => c.status === "active") && (
          <ModalForm title="Mulai siklus baru"
            fields={[
              { name: "name", label: "Nama siklus" },
              { name: "species", label: "Spesies / komoditas" },
              {
                name: "startAt",
                label: "Tanggal dan waktu tebar",
                type: "datetime-local",
                value: localNow(),
              },
              {
                name: "stockedCount",
                label: "Jumlah tebar (ekor)",
                type: "number",
                min: 1,
                step: 1,
              },
              {
                name: "initialBiomassKg",
                label: "Biomassa awal total (kg)",
                type: "number",
                min: 0,
                value: 0,
              },
            ]}
            onSave={(values) =>
              execute({ action: "cycle.create", pondId, ...values })
            }
          />
      )}
      {active?.status === "active" && (
        <ModalForm title="Catat kegiatan" formKey={kind + active.id} beforeForm={
          <div className="mb-4 max-w-sm text-xs font-semibold text-slate-500">
            <span><Text>Jenis kegiatan</Text></span>
            <DashboardSelect
              className="mt-1"
              ariaLabel={t("Jenis kegiatan")}
              value={kind}
              onChange={setKind}
              options={Object.entries(JOURNAL_LABELS).map(([key, label]) => ({
                value: key,
                label: t(label),
              }))}
            />
          </div>}
            fields={[
              {
                name: "timestamp",
                label: "Waktu kegiatan",
                type: "datetime-local",
                value: localNow(),
              },
              {
                name: "quantity",
                label: `Jumlah (${units[kind]})`,
                type: "number",
                min: 0,
                max: kind === "water" ? 100 : undefined,
                step: kind === "mortality" ? 1 : undefined,
                value: kind === "expense" || kind === "action" ? 0 : undefined,
              },
              {
                name: "cost",
                label: "Biaya kegiatan ini (Rp)",
                type: "number",
                min: 0,
                value: 0,
                help: "Catat satu kali. Biaya yang sama tidak perlu dimasukkan lagi sebagai biaya lainnya.",
              },
              {
                name: "note",
                label: "Catatan kegiatan / hasil pemeriksaan",
                type: "textarea",
              },
            ]}
            onSave={(values) =>
              execute({
                action: "journal.create",
                cycleId: active.id,
                kind,
                ...values,
              })
            }
          />
      )}
      <Card title="Catatan kegiatan & laporan">
        <div className="mb-4"><DateRangeFilter range={range} /></div>
        <div className="mb-4">
          <DownloadReport
            title="Logbook"
            head={[
              "Siklus",
              "Waktu",
              "Kegiatan",
              "Jumlah",
              "Satuan",
              "Biaya Rp",
              "Petugas",
              "Catatan",
            ]}
            rows={rows.map((j) => [
              active?.name ?? "",
              time(j.timestamp),
              JOURNAL_LABELS[j.kind],
              j.quantity,
              units[j.kind],
              j.cost,
              j.by,
              j.note,
            ])}
          />
        </div>
        <Table
          head={["Waktu", "Kegiatan", "Jumlah", "Biaya", "Petugas", "Catatan"]}
          resetKey={`${range.key}:${active?.id}`}
          rows={rows.map((j) => [
            time(j.timestamp),
            JOURNAL_LABELS[j.kind],
            `${fmt(j.quantity)} ${units[j.kind]}`,
            money(j.cost),
            j.by,
            j.note,
          ])}
        />
      </Card>
      {active?.status === "active" && (
        <ModalForm
          title="Tutup siklus"
          description="Lengkapi catatan panen dan biaya sebelum menutup siklus. Setelah ditutup, catatan siklus tidak dapat ditambah."
            formKey={active.id}
            fields={[
              {
                name: "endAt",
                label: "Waktu akhir siklus",
                type: "datetime-local",
                value: localNow(),
              },
            ]}
            submit="Tutup siklus budidaya"
            onSave={(values) => {
              return execute({
                action: "cycle.close",
                id: active.id,
                ...values,
              });
            }}
          />
      )}
    </>
  );
}
function Costs({ data, execute, pondId }: { data: Snapshot; execute: Execute; pondId: string }) {
  const { t } = usePreferences();
  const [source, setSource] = useState("operational");
  return <>
    <div className="dashboard-card">
      <div className="max-w-md text-xs font-semibold text-slate-500">
        <span><Text>Sumber laporan energi</Text></span>
        <DashboardSelect
          className="mt-1"
          ariaLabel={t("Sumber laporan energi")}
          value={source}
          onChange={setSource}
          options={[
            { value: "operational", label: t("Data operasional perangkat") },
            {
              value: "simulation",
              label: t("Simulasi efisien — data buatan"),
            },
          ]}
        />
      </div>
      <p className="mt-2 text-xs text-slate-500"><Text>Simulasi tersedia untuk demonstrasi energi dan karbon dengan asumsi yang ditampilkan.</Text></p>
    </div>
    {source === "simulation" ? <EnergySimulationView data={data} pondId={pondId} /> : <OperationalCosts data={data} execute={execute} pondId={pondId} />}
  </>;
}
function EnergySimulationView({ data, pondId }: { data: Snapshot; pondId: string }) {
  const { t } = usePreferences();
  const [metric, setMetric] = useState<(typeof ENERGY_METRICS)[number]>("power");
  const scenario = generateEnergySimulation(pondId, data.now);
  const { summary, readings, daily } = scenario, assumptions = ENERGY_SIMULATION;
  const pond = data.ponds.find((entry) => entry.id === pondId)!;
  const latest = readings.at(-1)!;
  const carbon = summary.kwh * assumptions.carbonFactor;
  const carbonSaving = summary.savingKwh * assumptions.carbonFactor;
  const percentage = summary.savingKwh / summary.baselineKwh * 100;
  const dailyHead = ["Sumber data", "Kolam/Tambak", "Tanggal WIB", "Konsumsi simulasi kWh", "Baseline simulasi kWh", "Selisih simulasi kWh", "Biaya simulasi Rp", "Emisi simulasi kg CO2e", "Selisih emisi simulasi kg CO2e", "Baseline W", "Tarif simulasi Rp/kWh", "Faktor emisi ilustratif kg CO2e/kWh"];
  const dailyRows = daily.map((day) => ["SIMULASI / SYNTHETIC", pond.name, new Date(Date.parse(day.timestamp) + 7 * 3600000).toISOString().slice(0, 10),
    day.kwh, day.baselineKwh, day.savingKwh, day.kwh * assumptions.tariffPerKwh,
    day.kwh * assumptions.carbonFactor, day.savingKwh * assumptions.carbonFactor,
    assumptions.baselineW, assumptions.tariffPerKwh, assumptions.carbonFactor]);
  const meterHead = ["Sumber data", "Kolam/Tambak", "Waktu WIB", ...ENERGY_METRICS.map((key) => `${METRICS[key].label} (${METRICS[key].unit || t("tanpa satuan")})`)];
  const meterRows = readings.map((reading) => ["SIMULASI / SYNTHETIC", pond.name, time(reading.timestamp), ...ENERGY_METRICS.map((key) => reading.values[key]!) ]);
  const exportDescription = "SIMULASI / SYNTHETIC - Data buatan untuk demonstrasi; bukan pengukuran alat atau penghematan terverifikasi.";
  return <div data-testid="energy-simulation" data-pond={pondId} className="space-y-5">
    <div role="status" className="dashboard-alert dashboard-tone-warning">
      <h2 className="font-bold text-amber-900"><Text>SIMULASI — Skenario energi efisien</Text></h2>
      <p className="mt-2 text-sm leading-relaxed text-amber-900"><Text>Seluruh angka pada tampilan ini adalah data buatan untuk demonstrasi. Selisih terhadap baseline merupakan hasil skenario, bukan penghematan alat yang telah diverifikasi.</Text></p>
      <p className="mt-2 text-xs text-amber-900">{pond.name} · {time(new Date(scenario.start).toISOString())} – {time(new Date(scenario.end).toISOString())}</p>
    </div>
    <Stats items={[
      { label: "Konsumsi simulasi", value: `${fmt(summary.kwh, 4)} kWh`, note: "7 hari penuh · 168 jam" },
      { label: "Selisih energi simulasi", value: `${fmt(summary.savingKwh, 4)} kWh`, note: `${fmt(percentage)}% · ${t("terhadap baseline simulasi")}` },
      { label: "Biaya listrik simulasi", value: money(summary.kwh * assumptions.tariffPerKwh), note: `${money(assumptions.tariffPerKwh)} / kWh · ${t("asumsi demonstrasi")}` },
      { label: "Emisi listrik simulasi", value: `${fmt(carbon, 4)} kg CO₂e`, note: `${assumptions.carbonFactor} kg CO₂e/kWh · ${t("faktor ilustratif")}` },
    ]} />
    <Card title="Asumsi dan konsistensi simulasi">
      <p className="text-sm leading-relaxed text-slate-600"><Text>Baseline konstan 180 W dibandingkan dengan beban simulasi sekitar 107–133 W. Daya aktif = tegangan × arus × faktor daya; kenaikan meter kWh mengikuti integral trapezoidal daya pada interval 15 menit.</Text></p>
      <p className="mt-2 text-xs leading-relaxed text-slate-500"><Text>Tarif Rp1.500/kWh dan faktor emisi 0,8 kg CO₂e/kWh adalah asumsi demonstrasi, bukan tarif tagihan atau faktor emisi resmi wilayah. Skenario tidak menyimpulkan kecukupan aerasi untuk ikan nila.</Text></p>
      <p className="dashboard-text-primary mt-3 text-sm font-semibold"><Text>Selisih biaya simulasi</Text>: {money(summary.savingKwh * assumptions.tariffPerKwh)} · <Text>Selisih emisi simulasi</Text>: {fmt(carbonSaving, 4)} kg CO₂e</p>
      <p className="mt-2 text-xs text-slate-500"><Text>Meter awal dan akhir simulasi</Text>: {fmt(readings[0].values.energy, 6)} – {fmt(latest.values.energy, 6)} kWh · {readings.length} <Text>titik simulasi</Text></p>
    </Card>
    <Card title="Pembacaan meter akhir simulasi">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {ENERGY_METRICS.map((key) => <div key={key} className="dashboard-panel"><p className="text-xs text-slate-500"><Text>{METRICS[key].label}</Text></p><p className="mt-2 font-bold">{fmt(latest.values[key], 4)} {METRICS[key].unit}</p><p className="mt-1 text-xs text-amber-700">SIMULASI</p></div>)}
      </div>
    </Card>
    <Card title="Konsumsi harian — simulasi">
      <EnergySimulationChart days={daily} />
      <div className="my-4"><DownloadReport title="SIMULASI-Energi-Karbon" head={dailyHead} rows={dailyRows} description={exportDescription} /></div>
      <Table head={["Tanggal WIB", "Konsumsi simulasi kWh", "Baseline simulasi kWh", "Biaya simulasi Rp", "Emisi simulasi kg CO2e"]}
        rows={dailyRows.map((row) => [row[2], fmt(Number(row[3]), 4), fmt(Number(row[4]), 4), money(Number(row[6])), fmt(Number(row[7]), 4)])} />
    </Card>
    <Card title="Grafik parameter meter — simulasi">
      <div className="mb-4 max-w-xs text-xs font-semibold text-slate-500">
        <span><Text>Parameter simulasi</Text></span>
        <DashboardSelect
          className="mt-1"
          ariaLabel={t("Parameter simulasi")}
          value={metric}
          onChange={(nextValue) => setMetric(nextValue as typeof metric)}
          options={ENERGY_METRICS.map((key) => ({
            value: key,
            label: `${t(METRICS[key].label)} (${METRICS[key].unit || t("tanpa satuan")})`,
          }))}
        />
      </div>
      <Trend data={{ ...data, readings, devices: [scenario.device] }} pondId={pondId} sourceId={scenario.device.id} metric={metric} />
    </Card>
    <Card title="Data meter — simulasi">
      <div className="mb-4"><DownloadReport title="SIMULASI-Meter-15-Menit" head={meterHead} rows={meterRows} description={exportDescription} /></div>
      <Table head={meterHead} rows={meterRows.map((row) => row.map((value) => typeof value === "number" ? fmt(value, 6) : value))} />
    </Card>
  </div>;
}
function OperationalCosts({
  data,
  execute,
  pondId,
}: {
  data: Snapshot;
  execute: Execute;
  pondId: string;
}) {
  const range = useDateRange(data.now, "720");
  const { from, to } = range;
  const
    devices = data.devices.filter((d) => d.pondId === pondId),
    summary = energySummary(data.readings, devices, from, to),
    settings = data.settings,
    energyCost = summary.kwh * settings.tariffPerKwh;
  const journals = data.journals.filter(
      (j) =>
        j.pondId === pondId &&
        range.contains(j.timestamp),
    ),
    otherCost = journals.reduce((sum, j) => sum + j.cost, 0),
    maintenanceCost = data.maintenance
      .filter(
        (m) =>
          m.pondId === pondId &&
          m.status === "done" &&
          range.contains(m.completedAt!),
      )
      .reduce((sum, m) => sum + m.cost, 0),
    harvestKg = journals
      .filter((j) => j.kind === "harvest")
      .reduce((sum, j) => sum + j.quantity, 0),
    totalCost = energyCost + otherCost + maintenanceCost;
  const rows = summary.perDevice.map((d) => [
    d.name,
    fmt(d.kwh, 4),
    fmt(d.coveredHours),
    fmt(d.baselineKwh),
    money(d.kwh * settings.tariffPerKwh),
  ]);
  return (
    <>
      <DateRangeFilter range={range} label="Periode laporan" />
      <Stats
        items={[
          {
            label: "Energi meter aktual",
            value: summary.coveredHours > 0 ? `${fmt(summary.kwh, 4)} kWh` : "Belum tersedia",
            note: `Cakupan ${fmt(summary.coveredHours)} jam-perangkat; ${summary.resets} reset meter dilewati`,
          },
          {
            label: "Biaya listrik",
            value: summary.coveredHours === 0 ? "Belum tersedia" : settings.tariffPerKwh
              ? money(energyCost) : "Tarif belum diatur",
            note: settings.tariffPerKwh
              ? `${money(settings.tariffPerKwh)} / kWh`
              : "Isi tarif sesuai tagihan / golongan pelanggan",
          },
          {
            label: "Biaya tercatat periode ini",
            value: money(totalCost),
            note: `Logbook ${money(otherCost)} · perawatan ${money(maintenanceCost)}`,
          },
          {
            label: "Biaya per kg panen",
            value:
              harvestKg > 0 && settings.tariffPerKwh
                ? money(totalCost / harvestKg)
                : "Belum dapat dihitung",
            note: `Panen tercatat ${fmt(harvestKg)} kg dalam periode yang sama`,
          },
        ]}
      />
      <Card
        title="Laporan perangkat"
        description={range.valid ? `${range.selection.period === "all" ? "Semua waktu" : `Periode ${time(new Date(from).toISOString())} sampai ${time(new Date(to).toISOString())}`}. Hanya interval meter dengan kedua titik berada dalam periode yang dihitung.` : range.error}
      >
        <div className="mb-4">
          <DownloadReport
            title="Energi-dan-Biaya"
            head={[
              "Aerator",
              "Energi aktual kWh",
              "Cakupan jam-perangkat",
              "Baseline estimasi kWh",
              "Biaya listrik",
              "Tarif Rp/kWh",
              "Sumber faktor karbon",
              "Tahun",
              "Wilayah",
            ]}
            rows={summary.perDevice.map((d) => [
              d.name,
              d.kwh,
              d.coveredHours,
              d.baselineKwh,
              d.kwh * settings.tariffPerKwh,
              settings.tariffPerKwh,
              settings.carbonSource,
              settings.carbonYear,
              settings.carbonRegion,
            ])}
          />
        </div>
        <Table
          head={[
            "Aerator",
            "kWh aktual",
            "Cakupan jam",
            "Baseline estimasi kWh",
            "Biaya",
          ]}
          rows={rows}
        />
      </Card>
      <Card title="Perbandingan baseline dan estimasi karbon">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500"><Text>
              Baseline daya konfigurasi × cakupan waktu
            </Text></p>
            <p className="mt-2 text-xl font-bold">
              {fmt(summary.baselineKwh)}<Text> kWh
            </Text></p>
          </div>
          <div>
            <p className="text-xs text-slate-500"><Text>
              Selisih estimasi baseline terhadap meter
            </Text></p>
            <p className="mt-2 text-xl font-bold">
              <Text>{summary.baselineKwh > 0
                ? `${fmt(summary.savingKwh)} kWh`
                : "Baseline belum diisi"}</Text>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500"><Text>
              Emisi penggunaan listrik terestimasi
            </Text></p>
            <p className="mt-2 text-xl font-bold">
              <Text>{summary.coveredHours === 0 ? "Belum tersedia" : settings.carbonFactor !== null
                ? `${fmt(summary.kwh * settings.carbonFactor)} kg CO₂e` : "Faktor belum diatur"}</Text>
            </p>
          </div>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          <Text>{settings.carbonFactor !== null
            ? `Faktor ${settings.carbonFactor} kg CO₂e/kWh · ${settings.carbonSource} · ${settings.carbonYear} · ${settings.carbonRegion}. `
            : ""}</Text><Text>
          Perbandingan ini belum merupakan verifikasi penghematan atau kredit
          karbon. Total biaya adalah biaya yang tercatat; lengkapi semua
          pengeluaran untuk menilai biaya produksi.
        </Text></p>
      </Card>
      <Card title="Kinerja per siklus" description="Ringkasan ini memakai seluruh durasi setiap siklus, bukan filter periode laporan di atas.">
        <Table
          head={[
            "Siklus",
            "Energi kWh",
            "Panen kg",
            "kWh/kg panen",
            "Biaya tercatat",
            "Status",
          ]}
          rows={data.cycles
            .filter((c) => c.pondId === pondId)
            .map((c) => {
              const end = Date.parse(c.endAt ?? data.now),
                energy = energySummary(
                  data.readings,
                  devices,
                  Date.parse(c.startAt),
                  end,
                ),
                cycle = cycleSummary(c, data.journals),
                service = data.maintenance
                  .filter(
                    (m) =>
                      m.pondId === pondId &&
                      m.status === "done" &&
                      Date.parse(m.completedAt!) >= Date.parse(c.startAt) &&
                      Date.parse(m.completedAt!) <= end,
                  )
                  .reduce((sum, m) => sum + m.cost, 0);
              return [
                c.name,
                fmt(energy.kwh, 4),
                fmt(cycle.harvestKg),
                cycle.harvestKg > 0
                  ? fmt(energy.kwh / cycle.harvestKg, 4)
                  : "Belum tersedia",
                money(
                  cycle.recordedCost +
                    service +
                    energy.kwh * settings.tariffPerKwh,
                ),
                c.status === "active" ? "Berjalan" : "Ditutup",
              ];
            })}
        />
      </Card>
      {data.user.role === "admin" && (
        <ModalForm
          title="Pengaturan tarif dan sumber faktor karbon"
          description="Pengaturan berlaku untuk seluruh kolam/tambak. Isi faktor hanya jika tersedia sumber yang sesuai wilayah dan tahun."
            reset={false}
            fields={[
              {
                name: "tariffPerKwh",
                label: "Tarif listrik (Rp/kWh)",
                type: "number",
                min: 0,
                value: settings.tariffPerKwh,
              },
              {
                name: "carbonFactor",
                label: "Faktor emisi (kg CO₂e/kWh)",
                type: "number",
                min: 0,
                max: 5,
                required: false,
                value: settings.carbonFactor ?? "",
              },
              {
                name: "carbonSource",
                label: "Sumber faktor / URL publikasi",
                required: false,
                value: settings.carbonSource,
              },
              {
                name: "carbonYear",
                label: "Tahun faktor (20xx)",
                required: false,
                value: settings.carbonYear,
              },
              {
                name: "carbonRegion",
                label: "Wilayah / sistem jaringan",
                required: false,
                value: settings.carbonRegion,
              },
              {
                name: "notificationCooldownMinutes",
                label: "Jeda notifikasi kejadian berulang (menit)",
                type: "number",
                min: 1,
                max: 1440,
                value: settings.notificationCooldownMinutes,
              },
            ]}
            onSave={(values) =>
              execute({
                action: "settings.save",
                ...values,
                carbonFactor: values.carbonFactor ?? null,
              })
            }
          />
      )}
    </>
  );
}
function MaintenanceView({
  data,
  execute,
  pondId,
}: {
  data: Snapshot;
  execute: Execute;
  pondId: string;
}) {
  const range = useDateRange(data.now, "all");
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState(""),
    devices = data.devices.filter((d) => d.pondId === pondId),
    rows = data.maintenance
      .filter((m) => m.pondId === pondId && range.contains(m.dueAt))
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
    entry = rows.find((m) => m.id === selected);
  return (
    <>
      <Stats
        items={[
          {
            label: "Pekerjaan terjadwal",
            value: rows.filter((m) => m.status === "planned").length,
          },
          {
            label: "Lewat jadwal",
            value: rows.filter(
              (m) => m.status === "planned" && m.dueAt < data.now,
            ).length,
          },
          {
            label: "Selesai",
            value: rows.filter((m) => m.status === "done").length,
          },
          {
            label: "Biaya perawatan tercatat",
            value: money(
              rows
                .filter((m) => m.status === "done")
                .reduce((sum, m) => sum + m.cost, 0),
            ),
          },
        ]}
      />
      <Card title="Jadwal dan hasil pekerjaan">
        <div className="mb-4"><DateRangeFilter range={range} /></div>
        <Table
          resetKey={range.key}
          head={[
            "Perangkat",
            "Pekerjaan",
            "Jadwal",
            "Status",
            "Biaya",
            "Hasil",
            "Aksi",
          ]}
          rows={rows.map((m) => [
            devices.find((d) => d.id === m.deviceId)?.name,
            m.kind === "calibration"
              ? "Kalibrasi"
              : m.kind === "cleaning"
                ? "Pembersihan"
                : "Servis",
            time(m.dueAt),
            m.status === "done"
              ? `Selesai ${time(m.completedAt)}`
              : m.dueAt < data.now
                ? "Lewat jadwal"
                : "Terjadwal",
            money(m.cost),
            <span key={m.id} className="whitespace-pre-wrap">
              {m.note}
              {m.status === "done" && m.by && <span className="mt-1 block text-xs text-slate-500">{m.by}</span>}
              <Text>{m.metric && DASHBOARD_SENSOR_METRICS.some((metric) => metric === m.metric)
                ? `\n${METRICS[m.metric].label}: raw × ${m.scale} + ${m.offset}`
                : ""}</Text>
            </span>,
            m.status === "planned" ? (
              <IconAction key={m.id} label="Catat hasil" dialog onClick={() => setSelected(m.id)}><ClipboardPenLine className="h-4 w-4" aria-hidden="true" /></IconAction>
            ) : (
              "—"
            ),
          ])}
        />
      </Card>
      {devices.length > 0 && (
          <ModalForm title="Jadwalkan pekerjaan"
            fields={[
              {
                name: "deviceId",
                label: "Perangkat",
                type: "select",
                options: devices.map((d) => ({ value: d.id, label: d.name })),
              },
              {
                name: "kind",
                label: "Pekerjaan",
                type: "select",
                options: [
                  { value: "calibration", label: "Kalibrasi sensor air" },
                  { value: "cleaning", label: "Pembersihan sensor / diffuser" },
                  { value: "service", label: "Servis aerator / gateway" },
                ],
              },
              {
                name: "dueAt",
                label: "Jadwal pekerjaan",
                type: "datetime-local",
                value: localNow(),
              },
              {
                name: "cost",
                label: "Biaya pekerjaan ini (Rp)",
                type: "number",
                min: 0,
                value: 0,
              },
              {
                name: "note",
                label: "Rencana dan metode pekerjaan",
                type: "textarea",
              },
            ]}
            onSave={(values) =>
              execute({ action: "maintenance.create", ...values })
            }
          />
      )}
      {entry?.status === "planned" && (
        <WorkspaceModal pending={pending} onClose={() => setSelected("")}
          title="Selesaikan pekerjaan"
          description="Koefisien hanya diterapkan pada pembacaan baru dari perangkat. Meter listrik dikalibrasi pada perangkat, bukan dengan koreksi aplikasi."
        >
          <Form
            key={entry.id}
            onPendingChange={setPending}
            fields={[
              ...(entry.kind === "calibration"
                ? [
                    {
                      name: "metric",
                      label: "Sensor air yang dikalibrasi",
                      type: "select" as const,
                      options: DASHBOARD_SENSOR_METRICS.map((value) => ({ value, label: METRICS[value].label })),
                    },
                    {
                      name: "scale",
                      label: "Pengali (scale)",
                      type: "number" as const,
                      min: 0.001,
                      max: 100,
                      value: 1,
                    },
                    {
                      name: "offset",
                      label: "Koreksi tambah (offset)",
                      type: "number" as const,
                      min: -1000,
                      max: 1000,
                      value: 0,
                    },
                  ]
                : []),
              {
                name: "note",
                label: "Hasil, alat referensi, dan petugas pemeriksa",
                type: "textarea",
              },
            ]}
            onSave={async (values) => {
              await execute({
                action: "maintenance.complete",
                id: entry.id,
                ...values,
              }); setSelected("");
            }}
          />
        </WorkspaceModal>
      )}
      <Card title="Koefisien kalibrasi aktif">
        <Table
          head={[
            "Perangkat",
            "Parameter",
            "Pengali",
            "Offset",
            "Diterapkan sejak",
          ]}
          rows={devices.flatMap((d) =>
            Object.entries(d.calibration).filter(([metric]) => DASHBOARD_SENSOR_METRICS.some((key) => key === metric)).map(([metric, cal]) => [
              d.name,
              METRICS[metric as Metric].label,
              cal.scale,
              cal.offset,
              time(cal.at),
            ]),
          )}
        />
      </Card>
    </>
  );
}
function AIAccuracy({ analyses, runs, kind, horizon, selected, onSelect }: {
  analyses: { key: Metric; series: SensorSeries; limits?: { min: number; max: number } }[];
  runs: AIRun[]; kind: "current" | "forecast"; horizon: number; selected: Metric; onSelect: (metric: Metric) => void;
}) {
  const { t } = usePreferences();
  const [display, setDisplay] = useState<"historical" | "actual">("historical");
  const actual = kind === "forecast" && display === "actual";
  const historical = useMemo(() => analyses.map((item) => ({ ...item,
    model: historicalValidation(item.series, item.key, kind === "current" ? undefined : horizon),
  })), [analyses, kind, horizon]);
  const entries = historical.map((item) => {
    const pairs: ForecastPair[] = actual ? runs.filter((run) => run.metric === item.key).flatMap((run) => {
      const pair = forecastOutcomePair(run); return pair ? [pair] : [];
    }) : item.model?.validationPairs ?? [];
    const tolerance = defaultAccuracyTolerance(item.limits);
    return { ...item, pairs, tolerance, evaluation: evaluatePairs(pairs, tolerance) };
  });
  const chosen = entries.find((item) => item.key === selected)!;
  const name = actual ? "Hasil aktual peramalan" : "Validasi historis model";
  const score = (item: typeof chosen) => item.evaluation.accuracy !== undefined ? `${fmt(item.evaluation.accuracy)}%`
    : item.evaluation.count < 3 ? t("Butuh 3 pasangan uji") : t("Belum ada batas");
  const head = ["Parameter", "Jenis evaluasi", "Pasangan uji", "MAE", "RMSE", "Toleransi galat", "Dalam toleransi", "Akurasi dalam toleransi"];
  const report = entries.map((item) => [METRICS[item.key].label, name, item.evaluation.count,
    item.evaluation.mae ?? "", item.evaluation.rmse ?? "", item.tolerance ?? "", item.evaluation.hits ?? "",
    item.evaluation.accuracy ?? "", METRICS[item.key].unit, kind === "current" ? "1 langkah" : `${horizon} menit`]);
  const pairRow = (pair: ForecastPair) => [time(pair.originAt), time(pair.targetAt), time(pair.actualAt),
    pair.predicted, pair.actual, Math.abs(pair.predicted - pair.actual),
    chosen.tolerance === undefined ? t("Belum ada batas") : evaluatePairs([pair], chosen.tolerance).hits ? t("Dalam toleransi") : t("Di luar toleransi"), METRICS[selected].unit || t("tanpa satuan")];
  return <Card title="Akurasi dan error per parameter" description="Evaluasi memakai pasangan prediksi dan pengukuran yang dapat diperiksa. Klik parameter untuk melihat setiap hasil uji.">
    <div data-testid="ai-accuracy" data-evaluation={actual ? "actual" : "historical"}>
      {kind === "forecast" && <div className="mb-4 flex flex-wrap gap-2">{(["historical", "actual"] as const).map((value) => <button key={value} type="button"
        aria-pressed={display === value} className={display === value ? buttonStyle : "dashboard-button"}
        onClick={() => setDisplay(value)}><Text>{value === "actual" ? "Hasil aktual peramalan" : "Validasi historis model"}</Text></button>)}</div>}
      <details className="dashboard-disclosure mb-4"><summary><Text>Metode evaluasi otomatis</Text></summary><div className="mt-3">
      <p className="mb-3 text-xs leading-relaxed text-slate-500"><Text>Akurasi dalam toleransi = jumlah error absolut yang tidak melebihi toleransi ÷ jumlah pasangan uji × 100%. Persentase ditampilkan setelah sedikitnya 3 pasangan uji; ini bukan probabilitas keberhasilan prediksi berikutnya.</Text></p>
      <p className="mb-4 text-xs leading-relaxed text-slate-500"><Text>Toleransi evaluasi dihitung otomatis dengan asumsi 10% dari lebar threshold kolam. Tidak perlu mengisi nilai validasi. Persentase bukan jaminan hasil ramalan berikutnya.</Text></p>
      <p className="mb-4 text-xs text-slate-500"><Text>{actual ? "Hasil aktual mengikuti periode dan horizon terpilih; hanya pengukuran setelah target yang memenuhi toleransi waktu pencocokan dihitung." : "Validasi historis dipakai untuk membandingkan model pada riwayat sumber yang sama; data lama tetap dapat dievaluasi secara historis."}</Text> · {kind === "current" ? t("Prediksi satu langkah") : `${horizon} ${t("menit")}`}</p>
      {!actual && <p className="mb-4 text-xs text-slate-500"><Text>Validasi historis memakai segmen data berkesinambungan terpanjang dalam 24 jam terakhir. Filter periode berlaku untuk peramalan tersimpan.</Text></p>}
      </div></details>
      <DownloadReport title={`Evaluasi-AI-${actual ? "Aktual" : "Historis"}`} head={[...head, "Satuan", "Horizon"]} rows={report} />
      <Table head={["Parameter", "Model terpilih", "Pasangan uji", "MAE", "RMSE", "Toleransi galat", "Dalam toleransi", "Akurasi dalam toleransi"]} rows={entries}
        renderRow={(item) => [<button key="parameter" type="button" className="dashboard-link-button underline" onClick={() => onSelect(item.key)}>{t(METRICS[item.key].label)}</button>,
          actual ? t("Peramalan tersimpan") : item.model ? t(item.model.modelKind === "linear" ? "Regresi lokal" : "Nilai terakhir") : "—",
          item.evaluation.count, item.evaluation.mae === undefined ? "—" : `${fmt(item.evaluation.mae, 4)} ${METRICS[item.key].unit}`,
          item.evaluation.rmse === undefined ? "—" : `${fmt(item.evaluation.rmse, 4)} ${METRICS[item.key].unit}`,
          <span key="tolerance" data-testid={`ai-tolerance-${item.key}`}>{item.tolerance === undefined ? "—" : `${fmt(item.tolerance, 4)} ${METRICS[item.key].unit || t("tanpa satuan")}`}</span>,
          item.evaluation.hits === undefined || !item.evaluation.count ? "—" : `${item.evaluation.hits} / ${item.evaluation.count}`, score(item)]} />
      <div className="mt-5" data-testid="ai-error-pairs">
        {!actual && chosen.series.points.length > 0 && <p className="mb-3 text-xs text-slate-500"><Text>Rentang riwayat evaluasi</Text>: {time(chosen.series.points[0].timestamp)} – {time(chosen.series.points.at(-1)!.timestamp)} · {chosen.series.points.length} <Text>titik waktu</Text></p>}
        <p className="mb-3 text-sm font-bold">{t(METRICS[selected].label)} ({METRICS[selected].unit || t("tanpa satuan")}) · <Text>{name}</Text></p>
        <DownloadReport title={`Pasangan-Evaluasi-AI-${METRICS[selected].label}`} head={["Dibuat dari riwayat sampai", "Target", "Waktu ukur", "Prediksi", "Terukur", "Galat absolut", "Hasil toleransi", "Satuan"]}
          rows={() => chosen.pairs.map(pairRow)} rowCount={chosen.pairs.length} />
        <Table resetKey={`${selected}:${actual}`} head={["Dibuat dari riwayat sampai", "Target", "Waktu ukur", "Prediksi", "Terukur", "Galat absolut", "Hasil toleransi", "Satuan"]}
          rows={chosen.pairs} renderRow={(pair) => pairRow(pair).map((value, index) => {
            if (typeof value !== "number") return value;
            return index === 3 || index === 4 ? formatMetricValue(value, selected) : fmt(value, 4);
          })} />
      </div>
    </div>
  </Card>;
}
function AIView({ data, execute, pondId, mode, connectionError }: {
  data: Snapshot; execute: Execute; pondId: string; mode: OperationMode; connectionError: boolean;
}) {
  const { t } = usePreferences();
  const range = useDateRange(data.now, "all");
  const [selected, setSelected] = useState("");
  const [selectedSource, setSelectedSource] = useState("");
  const [metric, setMetric] = useState<Metric>("ammonia");
  const [horizon, setHorizon] = useState(15);
  const [savingForecast, setSavingForecast] = useState(false), [forecastError, setForecastError] = useState("");
  const [clock, setClock] = useState(Date.parse(data.now));
  useEffect(() => {
    const start = Date.now(), server = Date.parse(data.now);
    const tick = () => setClock(server + Date.now() - start);
    const initial = setTimeout(tick, 0), interval = setInterval(tick, 15000);
    return () => { clearTimeout(initial); clearInterval(interval); };
  }, [data.now]);
  const now = Math.max(clock, Date.parse(data.now));
  const pond = data.ponds.find((p) => p.id === pondId);
  const devices = data.devices.filter((d) => d.pondId === pondId);
  const measuredSources = [...new Set([
    ...devices.filter((d) => d.kind === "water").map((d) => d.id),
    ...data.readings.filter((r) => r.pondId === pondId && DASHBOARD_SENSOR_METRICS.some((key) => Number.isFinite(r.values[key])))
      .map((r) => r.deviceId ?? "manual"),
  ])];
  const sources = measuredSources.length ? measuredSources : ["manual"];
  const source = sources.includes(selectedSource) ? selectedSource : sources[0];
  const sourceName = source === "manual" ? t("Pengukuran manual") : devices.find((d) => d.id === source)?.name ?? source;
  const analyses = DASHBOARD_SENSOR_METRICS.map((key) => {
    const series = sensorSeries(data, pondId, source, key, now);
    const latest = series.points.at(-1), limits = pond ? metricRange(pond, key) : undefined;
    const status = !latest ? "Belum ada data" : connectionError || series.reason === "stale" || series.reason === "disabled"
      ? "Data lama" : rangeStatus(latest.value, limits);
    return { key, series, historicalSeries: mode === "ai-recommendation" ? series : sensorSeries(data, pondId, source, key, now, "longest"),
      latest, limits, status, estimate: connectionError ? undefined : currentEstimate(series, key) };
  });
  const chosen = analyses.find((item) => item.key === metric)!;
  const preview = sensorForecast(chosen.series, metric, horizon, now);
  const projection = connectionError ? undefined : preview.result;
  const bad = analyses.filter((item) => item.status === "Danger")
    .sort((a, b) => (a.key === "do" ? -1 : 0) - (b.key === "do" ? -1 : 0));
  const incomplete = analyses.filter((item) => !["Normal", "Danger"].includes(item.status));
  const runs = data.aiRuns.filter((r) => r.pondId === pondId && (r.deviceId ?? "manual") === source && r.metric === metric && range.contains(r.createdAt))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const run = runs.find((r) => r.id === selected);
  const evaluated = runs.filter((r) => forecastOutcomePair(r));
  const showRecommendations = mode === "ai" || mode === "ai-recommendation";
  const showForecast = mode === "ai" || mode === "ai-forecast";
  const modelName = (kind?: string) => kind === "linear" ? t("Regresi lokal") : kind === "persistence" ? t("Nilai terakhir") : t("Belum cukup data");
  const archiveRows = runs.map((r) => [time(r.createdAt), METRICS[r.metric].label, time(r.targetAt),
    `${formatMetricValue(r.predicted, r.metric)} ${METRICS[r.metric].unit}`, `${fmt(r.mae, 4)} / ${fmt(r.baselineMae, 4)}`,
    r.actual === undefined ? t("Menunggu pengukuran target") : r.actualAt && r.actualAt >= r.targetAt
      ? `${formatMetricValue(r.actual, r.metric)} / ${fmt(r.error, 4)}` : t("Perlu tinjau evaluasi lama"), `${r.count} ${t("titik waktu")}`]);
  if (!pond) return null;
  return <div data-testid="ai-workspace" data-module={mode} data-source={source} className="space-y-5">
    <div className="dashboard-card flex flex-wrap gap-4">
      <div className="min-w-48 flex-1 text-xs font-semibold text-slate-500">
        <span><Text>Sumber analisis</Text></span>
        <DashboardSelect
          className="mt-1"
          ariaLabel={t("Sumber analisis")}
          value={source}
          onChange={setSelectedSource}
          options={sources.map((id) => ({
            value: id,
            label:
              id === "manual"
                ? t("Pengukuran manual")
                : (devices.find((d) => d.id === id)?.name ?? id),
          }))}
        />
      </div>
      {mode !== "ai-recommendation" && (
        <div className="min-w-40 flex-1 text-xs font-semibold text-slate-500">
          <span><Text>Parameter analisis</Text></span>
          <DashboardSelect
            className="mt-1"
            ariaLabel={t("Parameter analisis")}
            value={metric}
            onChange={(nextValue) => setMetric(nextValue as Metric)}
            options={DASHBOARD_SENSOR_METRICS.map((key) => ({
              value: key,
              label: `${t(METRICS[key].label)} (${METRICS[key].unit || t("tanpa satuan")})`,
            }))}
          />
        </div>
      )}
      <p className="w-full text-xs leading-relaxed text-slate-500"><Text>Analisis mengikuti sumber dan batas kolam yang dipilih. Paket manual dan perangkat dinilai terpisah.</Text></p>
    </div>
    {showRecommendations && <>
      <Stats items={[
        { label: "Prioritas kondisi", value: bad.length, note: "Parameter segar di luar batas" },
        { label: "Perlu verifikasi data", value: incomplete.length, note: "Data belum tersedia, lama, atau tanpa batas" },
        { label: "Dalam batas terukur", value: analyses.filter((item) => item.status === "Normal").length },
        { label: "Sumber pengukuran", value: sourceName },
      ]} />
      <Card title="Rekomendasi berbasis kondisi terukur" description="Prioritas mengikuti pembacaan terbaru yang segar. Tindakan lapangan perlu dikonfirmasi dengan alat pembanding dan SOP kolam.">
        {incomplete.length > 0 && <div data-testid="recommendation-data-quality" className="dashboard-alert dashboard-tone-warning mb-4">
          <p className="text-sm font-bold text-amber-900"><Text>Verifikasi data sebelum penanganan</Text></p>
          <p className="mt-2 text-xs text-amber-900">{incomplete.map((item) => `${t(METRICS[item.key].label)}: ${t(item.status)}`).join(" · ")}</p>
          <p className="mt-2 text-xs text-amber-900"><Text>Periksa catu daya, jaringan, waktu logger, kalibrasi, dan pengaturan batas untuk parameter yang belum dapat dinilai.</Text></p>
          <Link href="/dashboard/devices" className="dashboard-link mt-3 inline-block text-xs"><Text>Periksa perangkat →</Text></Link>
        </div>}
        <div className="grid gap-4 md:grid-cols-2">
          {bad.map(({ key, latest, limits, estimate }) => {
            const low = latest!.value < limits!.min, advice = METRIC_ADVICE[key]!;
            const alarm = data.alarms.find((a) => a.pondId === pondId && (a.deviceId ?? "manual") === source && a.code === key && a.active);
            return <div key={key} data-testid="recommendation-card" data-metric={key} className={`dashboard-alert ${key === "do" ? "dashboard-tone-danger" : "dashboard-tone-warning"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold"><Text>{METRICS[key].label}</Text> · <Text>{low ? "Di bawah batas" : "Di atas batas"}</Text></p><Badge danger={key === "do"}>{key === "do" ? "Prioritas segera" : "Perlu perhatian"}</Badge></div>
              <p className="mt-3 text-lg font-bold">{formatMetricValue(latest!.value, key)} {METRICS[key].unit}</p>
              <p className="mt-1 text-xs text-slate-600"><Text>Batas</Text> {limits!.min}–{limits!.max} {METRICS[key].unit} · {time(latest!.timestamp)}</p>
              {estimate && <p className="mt-1 text-xs text-slate-600"><Text>Tren per jam:</Text> {fmt(estimate.slopePerHour, 4)} {METRICS[key].unit}</p>}
              <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-700">
                <li><Text>{low ? advice.low : advice.high}</Text></li><li><Text>{advice.check}</Text></li>
                <li><Text>Catat hasil verifikasi, penanggung jawab, dan tindak lanjut; periksa kembali setelah tindakan.</Text></li>
              </ol>
              <p className="mt-3 text-xs text-slate-500"><Text>{alarm?.acknowledgedAt ? "Alarm sudah diterima petugas" : "Kondisi memerlukan tindak lanjut"}</Text></p>
              <Link href="/dashboard/alerts" className="dashboard-link mt-3 inline-flex text-xs"><Text>Catat tindak lanjut →</Text></Link>
            </div>;
          })}
        </div>
        {!bad.length && !incomplete.length && <Empty><Text>Semua parameter terukur berada dalam batas yang dikonfigurasi. Lanjutkan pemantauan dan pencatatan sesuai SOP.</Text></Empty>}
      </Card>
    </>}
    {mode === "ai-prediction" && <>
      <Card title="Estimasi pada sampel terbaru" description="Estimasi memakai riwayat sebelum sampel terbaru. Nilai terukur, estimasi, dan galat ditampilkan terpisah.">
        <Table head={["Parameter", "Terukur", "Status", "Estimasi saat ini", "Galat absolut", "Tren per jam", "Model terpilih", "Waktu ukur"]} rows={analyses.map((item) => [
          METRICS[item.key].label, item.latest ? `${formatMetricValue(item.latest.value, item.key)} ${METRICS[item.key].unit}` : "Belum ada data",
          <Badge key={item.key} danger={item.status === "Danger"} good={item.status === "Normal"}>{item.status}</Badge>,
          item.estimate ? `${formatMetricValue(item.estimate.predicted, item.key)} ${METRICS[item.key].unit}` : "Belum cukup data",
          item.estimate ? fmt(item.estimate.error, 4) : "—", item.estimate ? `${fmt(item.estimate.slopePerHour, 4)} ${METRICS[item.key].unit}` : "—",
          modelName(item.estimate?.modelKind), time(item.latest?.timestamp),
        ])} />
      </Card>
      <Card title="Penjelasan estimasi saat ini">
        <p className="text-sm font-semibold"><Text>{METRICS[metric].label}</Text> · {sourceName}</p>
        {chosen.estimate ? <>
          <Stats items={[
            { label: "Terukur", value: `${formatMetricValue(chosen.estimate.actual, metric)} ${METRICS[metric].unit}` },
            { label: "Estimasi saat ini", value: `${formatMetricValue(chosen.estimate.predicted, metric)} ${METRICS[metric].unit}` },
            { label: "Galat absolut", value: `${fmt(chosen.estimate.error, 4)} ${METRICS[metric].unit}` },
            { label: "Model terpilih", value: modelName(chosen.estimate.modelKind) },
          ]} />
          <p className="mt-4 text-xs text-slate-500"><Text>MAE validasi / pembanding:</Text> {fmt(chosen.estimate.mae, 4)} / {fmt(chosen.estimate.baselineMae, 4)} {METRICS[metric].unit} · {chosen.estimate.validationCount} <Text>uji kronologis</Text></p>
        </> : <Empty><Text>{connectionError ? "Koneksi terganggu. Perbarui data sebelum analisis." : ANALYSIS_REASONS[chosen.series.reason ?? "validation"]}</Text></Empty>}
        <p className="mt-3 text-xs text-slate-500"><Text>Status kondisi mengikuti nilai terukur dan batas kolam. Estimasi belum menggantikan pemeriksaan lapangan.</Text></p>
      </Card>
    </>}
    {(mode === "ai-prediction" || showForecast) && <AIAccuracy key={`${pondId}:${source}:${mode}`} analyses={analyses.map((item) => ({ ...item, series: item.historicalSeries }))}
      runs={data.aiRuns.filter((r) => r.pondId === pondId && (r.deviceId ?? "manual") === source && r.horizonMinutes === horizon && range.contains(r.createdAt))}
      kind={mode === "ai-prediction" ? "current" : "forecast"} horizon={horizon} selected={metric} onSelect={setMetric} />}
    {showForecast && <>
      <Card title="Pratinjau peramalan" description="Pratinjau dihitung otomatis dari riwayat yang tersedia. Simpan hasil untuk mencocokkannya dengan pengukuran setelah waktu target.">
        <div className="mb-4 max-w-xs text-xs font-semibold text-slate-500">
          <span><Text>Horizon peramalan</Text></span>
          <DashboardSelect
            className="mt-1"
            ariaLabel={t("Horizon peramalan")}
            value={String(horizon)}
            onChange={(nextValue) => setHorizon(Number(nextValue))}
            options={[15, 30, 60, 120, 180, 360].map((value) => ({
              value: String(value),
              label: `${value} ${t("menit")}`,
            }))}
          />
        </div>
        {projection ? <>
          <Stats items={[
            { label: "Proyeksi target", value: `${formatMetricValue(projection.predicted, metric)} ${METRICS[metric].unit}`, note: time(projection.targetAt) },
            { label: "Status proyeksi", value: rangeStatus(projection.predicted, chosen.limits) },
            { label: "Model terpilih", value: modelName(projection.modelKind) },
            { label: "MAE validasi", value: `${fmt(projection.mae, 4)} ${METRICS[metric].unit}`, note: `${projection.validationCount} ${t("uji kronologis")}` },
          ]} />
          <div className="mt-5"><ForecastChart history={chosen.series.points} points={projection.points} metric={metric} limits={chosen.limits} resetKey={`${source}:${horizon}`} /></div>
          <p className="mt-3 text-xs text-slate-600"><Text>{projection.modelKind === "linear" ? "Regresi dipilih karena galat validasinya lebih kecil pada horizon ini." : "Nilai terakhir dipakai karena regresi belum lebih akurat pada horizon ini."}</Text></p>
          <p className="mt-2 text-xs text-slate-500"><Text>MAE regresi / pembanding:</Text> {fmt(projection.linearMae, 4)} / {fmt(projection.baselineMae, 4)} {METRICS[metric].unit}.</p>
          <p className="mt-2 text-xs text-slate-500">{chosen.series.rawCount} <Text>paket dalam 24 jam</Text> · {Math.min(60, chosen.series.points.length)} <Text>titik waktu terbaru</Text> · {chosen.series.sampleMinutes} <Text>menit per titik</Text>.</p>
          {projection.predicted !== projection.rawPredicted && <p className="mt-2 text-xs text-amber-700"><Text>Proyeksi melampaui rentang pengukuran dan telah dibatasi pada batas fisik parameter.</Text></p>}
          <div className="mt-4"><Table head={["Waktu proyeksi", "Nilai", "Status"]} rows={projection.points.slice(1).map((point) => [time(point.timestamp), `${formatMetricValue(point.value, metric)} ${METRICS[metric].unit}`, rangeStatus(point.value, chosen.limits)])} /></div>
          <p className="mt-3 text-xs text-slate-500"><Text>Pratinjau belum tersimpan. Hasil mengikuti data saat ini dan dapat berubah saat pengukuran baru masuk.</Text></p>
        </> : <Empty><Text>{connectionError ? "Koneksi terganggu. Perbarui data sebelum analisis." : ANALYSIS_REASONS[preview.reason ?? "validation"]}</Text></Empty>}
      </Card>
      {mode === "ai" ? <ModalForm title="Buat peramalan dari data terbaru" description="Gunakan sumber yang sama dan horizon yang mempunyai sedikitnya tiga uji historis. Data terbaru harus masih segar."
        formKey={`${source}:${metric}:${horizon}`}
        fields={[
          { name: "deviceId", label: "Sumber pengukuran", type: "select", required: false, value: source === "manual" ? "" : source,
            options: [{ value: "", label: t("Pengukuran manual") }, ...devices.map((d) => ({ value: d.id, label: d.name }))] },
          { name: "metric", label: "Parameter", type: "select", value: metric,
            options: DASHBOARD_SENSOR_METRICS.map((value) => ({ value, label: `${t(METRICS[value].label)} (${METRICS[value].unit || t("tanpa satuan")})` })) },
          { name: "horizonMinutes", label: "Horizon (menit)", type: "number", min: 15, max: 360, step: 1, value: horizon },
        ]}
        onSave={async (values) => {
          const result = await execute({ action: "ai.forecast", pondId, ...values });
          setMetric(values.metric as Metric); setSelectedSource(String(values.deviceId || "manual"));
          setHorizon(Number(values.horizonMinutes)); return result;
        }} /> : <div>
          <button type="button" className={buttonStyle} disabled={savingForecast || !projection} onClick={async () => {
            if (savingForecast || !projection) return;
            setSavingForecast(true); setForecastError("");
            try { await execute({ action: "ai.forecast", pondId, deviceId: source === "manual" ? "" : source, metric, horizonMinutes: horizon }); }
            catch (error) { setForecastError(error instanceof Error ? error.message : "Gagal menyimpan data."); }
            finally { setSavingForecast(false); }
          }}><Brain className="h-4 w-4" /><Text>{savingForecast ? "Menyimpan…" : "Simpan peramalan terbaru"}</Text></button>
          {forecastError && <p role="alert" className="mt-2 text-xs text-red-600">{forecastError}</p>}
        </div>}
      <Card title="Validasi dan hasil peramalan">
        <div className="mb-4"><DateRangeFilter range={range} /></div>
        <Stats items={[
          { label: "Peramalan tersimpan", value: runs.length }, { label: "Tercocokkan dengan pengukuran", value: evaluated.length },
          { label: "MAE aktual", value: evaluated.length ? `${fmt(evaluatePairs(evaluated.map((r) => forecastOutcomePair(r)!)).mae!, 4)} ${METRICS[metric].unit}` : "Belum tersedia" },
          mode === "ai" ? { label: "Umpan balik petambak", value: runs.filter((r) => r.feedback).length }
            : { label: "RMSE aktual", value: evaluated.length ? `${fmt(evaluatePairs(evaluated.map((r) => forecastOutcomePair(r)!)).rmse!, 4)} ${METRICS[metric].unit}` : "Belum tersedia" },
        ]} />
        <p className="my-4 text-xs text-slate-500"><Text>Riwayat dan galat hanya untuk parameter serta sumber yang dipilih. Pengukuran sebelum target tidak dihitung sebagai hasil aktual.</Text></p>
        <DownloadReport title={`Peramalan-${METRICS[metric].label}`} head={["Dibuat", "Parameter", "Target", "Prediksi", "MAE validasi / pembanding", "Aktual / kesalahan", "Data"]} rows={archiveRows} />
        <Table resetKey={`${range.key}:${source}:${metric}`} head={["Dibuat", "Parameter", "Target", "Prediksi", "MAE validasi / pembanding", "Aktual / kesalahan", "Data", "Detail"]}
          rows={runs.map((r, index) => [...archiveRows[index], <IconAction key={r.id} label={mode === "ai" ? "Evaluasi" : "Detail peramalan"} dialog onClick={() => setSelected(r.id)}><ClipboardPenLine className="h-4 w-4" aria-hidden="true" /></IconAction>])} />
      </Card>
    </>}
    {run && <AIDetail run={run} execute={execute} readOnly={mode !== "ai"} onClose={() => setSelected("")} />}
  </div>;
}
function AIDetail({ run, execute, onClose, readOnly }: { run: AIRun; execute: Execute; onClose: () => void; readOnly: boolean }) {
  const [pending, setPending] = useState(false);
  return <WorkspaceModal title={readOnly ? "Detail peramalan" : "Penjelasan dan umpan balik"} description={run.model} pending={pending} onClose={onClose}>
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      <p><Text>Nilai terakhir:</Text> <strong>{formatMetricValue(run.latest, run.metric)} {METRICS[run.metric].unit}</strong></p>
      <p><Text>Proyeksi target</Text>: <strong>{formatMetricValue(run.predicted, run.metric)} {METRICS[run.metric].unit}</strong></p>
      <p><Text>Target</Text>: {time(run.targetAt)}</p>
      <p><Text>Tren per jam:</Text> {fmt(run.slopePerHour, 4)} {METRICS[run.metric].unit}</p>
      <p><Text>MAE validasi / pembanding:</Text> {fmt(run.mae, 4)} / {fmt(run.baselineMae, 4)} {METRICS[run.metric].unit}</p>
      <p><Text>RMSE validasi</Text>: {run.rmse === undefined ? "—" : `${fmt(run.rmse, 4)} ${METRICS[run.metric].unit}`}</p>
      <p>{run.count} <Text>titik waktu</Text> · {run.validationCount ?? "—"} <Text>uji kronologis</Text></p>
    </div>
    {run.trainingFrom && <p className="mt-3 text-xs text-slate-500"><Text>Rentang pengukuran</Text>: {time(run.trainingFrom)} – {time(run.trainingTo)} · {run.rawCount} <Text>paket dalam 24 jam</Text></p>}
    {run.points && <div className="mt-4"><ForecastChart history={[]} points={run.points} metric={run.metric} limits={run.limits} resetKey={run.id} /></div>}
    <p className="mt-3 text-xs text-slate-600"><Text>{run.actual === undefined ? "Menunggu pengukuran setelah target." : run.actualAt && run.actualAt >= run.targetAt ? "Pengukuran setelah target telah tersedia." : "Perlu tinjau evaluasi lama"}</Text>
      {run.actual !== undefined && <> {formatMetricValue(run.actual, run.metric)} {METRICS[run.metric].unit} · {time(run.actualAt)} · <Text>Galat absolut</Text> {fmt(run.error, 4)}</>}
    </p>
    <p className="my-4 text-xs leading-relaxed text-slate-500"><Text>Model memperpanjang pola lokal. Perubahan pakan, cuaca, aerasi, atau kondisi biologis dapat mengubah hasil; evaluasi pengukuran target diperlukan.</Text></p>
    {readOnly && run.note && <p className="mt-3 text-sm text-slate-600">{run.note}</p>}
    {!readOnly && <Form key={run.id} onPendingChange={setPending} reset={false} fields={[
      { name: "feedback", label: "Penilaian petambak", type: "select", value: run.feedback,
        options: [{ value: "helpful", label: "Membantu" }, { value: "unhelpful", label: "Belum membantu" }, { value: "applied", label: "Digunakan dalam tindakan" }] },
      { name: "note", label: "Alasan, tindakan, dan hasil yang diamati", type: "textarea", value: run.note },
    ]} onSave={async (values) => { await execute({ action: "ai.feedback", id: run.id, ...values }); onClose(); }} />}
  </WorkspaceModal>;
}
function Ponds({ data, execute }: { data: Snapshot; execute: Execute }) {
  const [selected, setSelected] = useState(""), [selectedPartner, setSelectedPartner] = useState("");
  const [modal, setModal] = useState<"partner" | "pond" | null>(null), [pending, setPending] = useState(false);
  const [ownerPartner, setOwnerPartner] = useState("");
  const pond = data.ponds.find((p) => p.id === selected), partners = data.partners ?? [];
  const partner = partners.find((p) => p.id === selectedPartner);
  const partnerKinds = [{ value: "bumdes", label: "BUMDes" }, { value: "company", label: "Perusahaan" }, { value: "other", label: "Mitra lainnya" }];
  return (
    <>
      <Card title="Daftar mitra" description="Satu mitra dapat memiliki beberapa kolam/tambak dan beberapa akun Petambak. Akun yang terhubung mitra dapat mengakses unit mitra tersebut.">
        <button type="button" className={`${buttonStyle} mb-4`} aria-haspopup="dialog" onClick={() => { setSelectedPartner(""); setModal("partner"); }}><Plus className="h-4 w-4" /><Text>Tambah mitra</Text></button>
        <Table head={["Mitra", "Jenis mitra", "Alamat mitra", "Kolam/Tambak", "Aksi"]}
          rows={partners.map((entry) => [entry.name, partnerKinds.find((kind) => kind.value === entry.kind)?.label ?? entry.kind,
            entry.address || "Belum diisi", data.ponds.filter((p) => p.partnerId === entry.id).length,
            <IconAction key={entry.id} label="Edit mitra" dialog onClick={() => { setSelectedPartner(entry.id); setModal("partner"); }}><Pencil className="h-4 w-4" aria-hidden="true" /></IconAction>])} />
      </Card>
      {data.user.role === "admin" && modal === "partner" && <WorkspaceModal title={partner ? `Edit ${partner.name}` : "Tambah mitra"} pending={pending} onClose={() => setModal(null)}>
        <Form key={partner?.id ?? "new-partner"} reset={!partner}
          onPendingChange={setPending}
          fields={[{ name: "name", label: "Nama mitra", value: partner?.name },
            { name: "kind", label: "Jenis mitra", type: "select", value: partner?.kind, options: partnerKinds },
            { name: "address", label: "Alamat mitra", value: partner?.address, required: false }]}
          onSave={async (values) => { await execute({ action: "partner.save", id: partner?.id, ...values }); setModal(null); }} />
      </WorkspaceModal>}
      <Card title="Daftar kolam/tambak">
        <button type="button" className={`${buttonStyle} mb-4`} aria-haspopup="dialog" onClick={() => { setSelected(""); setOwnerPartner(partners[0]?.id ?? ""); setModal("pond"); }}><Plus className="h-4 w-4" /><Text>Tambah kolam/tambak</Text></button>
        <Table
          head={["Mitra", "Kolam/Tambak", "Jenis unit", "Lokasi", "Luas", "Penanggung jawab", "Monitoring", "Aksi"]}
          rows={data.ponds.map((p) => [
            partners.find((entry) => entry.id === p.partnerId)?.name ?? "Belum terhubung mitra",
            p.name,
            p.kind === "kolam" ? "Kolam" : "Tambak",
            p.location,
            p.area || "Belum diisi",
            p.owner,
            p.monitoringEnabled ? "Aktif" : "Nonaktif",
            <IconAction key={p.id} label="Edit" dialog onClick={() => { setSelected(p.id); setOwnerPartner(p.partnerId ?? partners[0]?.id ?? ""); setModal("pond"); }}><Pencil className="h-4 w-4" aria-hidden="true" /></IconAction>,
          ])}
        />
      </Card>
      {data.user.role === "admin" && modal === "pond" && (
        <WorkspaceModal title={pond ? `Edit ${pond.name}` : "Tambah kolam/tambak"} pending={pending} onClose={() => setModal(null)}>
          <Form
            key={pond?.id ?? "new"}
            onPendingChange={setPending}
            reset={!pond}
            fields={[
              { name: "partnerId", label: "Mitra pemilik", type: "select", value: pond?.partnerId,
                onChange: setOwnerPartner,
                options: partners.filter((entry) => !pond?.partnerId || entry.id === pond.partnerId).map((entry) => ({ value: entry.id, label: entry.name })),
                help: "Kolam/tambak yang sudah terkait mitra tidak dapat dipindah mitra; riwayat tetap terkait identitas asal." },
              { name: "name", label: "Nama kolam/tambak", value: pond?.name },
              { name: "kind", label: "Jenis unit", type: "select", value: pond?.kind ?? (pond ? "tambak" : "kolam"),
                options: [{ value: "kolam", label: "Kolam" }, { value: "tambak", label: "Tambak" }] },
              {
                name: "location",
                label: "Lokasi / alamat",
                value: pond?.location,
              },
              {
                name: "area",
                label: "Luas (ha)",
                type: "number",
                min: 0.0001,
                required: false,
                value: pond?.area ? parseFloat(pond.area) : undefined,
                help: "Isi luas yang sudah diketahui; kosongkan jika belum dikonfirmasi.",
              },
              {
                name: "userId",
                label: "Petambak penanggung jawab",
                type: "select",
                value: pond?.userId,
                options: data.users
                  .filter((u) => u.role === "petambak" && u.status === "Aktif" && (!u.partnerId || u.partnerId === ownerPartner))
                  .map((u) => ({ value: u.id, label: u.name })),
              },
              {
                name: "monitoringEnabled",
                label: "Monitoring kolam/tambak",
                type: "checkbox",
                value: pond?.monitoringEnabled ?? true,
              },
            ]}
            onSave={async (values) => { await execute({ action: "pond.save", id: pond?.id, ...values, area: values.area ?? null }); setModal(null); }}
          />
        </WorkspaceModal>
      )}
    </>
  );
}
function Thresholds({
  data,
  execute,
  pondId,
}: {
  data: Snapshot;
  execute: Execute;
  pondId: string;
}) {
  const { t } = usePreferences();
  const pond = data.ponds.find((p) => p.id === pondId);
  if (!pond) return null;
  const optionalMetrics = DASHBOARD_SENSOR_METRICS.filter((metric) => metric !== "temperature" && metric !== "ph" && metric !== "do");
  return (
    <Card
      title={`${t("Batas kualitas air")} · ${pond.name}`}
      description="Tetapkan batas kualitas air sesuai spesies, fase budidaya, karakter kolam, dan SOP mitra. Signal memakai RSSI dBm: angka yang lebih negatif berarti sinyal lebih lemah. Signal, Ammonia, Nitrate, Nitrite, dan Salinitas bersifat opsional: isi kedua batas untuk mengaktifkan alarm, atau kosongkan keduanya untuk menonaktifkan. Nilai tepat pada batas termasuk normal."
    >
      <Table head={["Parameter", "Batas bawah", "Batas atas", "Satuan"]} rows={DASHBOARD_SENSOR_METRICS.map((metric) => {
        const limits = metric === "do" ? { min: pond.doMin, max: pond.doMax } : metric === "ph" ? { min: pond.phMin, max: pond.phMax } : metric === "temperature" ? { min: pond.temperatureMin, max: pond.temperatureMax } : pond.qualityLimits?.[metric];
        return [METRICS[metric].label, limits?.min ?? "Belum diatur", limits?.max ?? "Belum diatur", METRICS[metric].unit || "tanpa satuan"];
      })} />
      <div className="mt-4"><ModalForm title="Edit batas kualitas air"
        key={pond.id}
        reset={false}
        fields={[
          {
            name: "doMin",
            label: "DO minimum (mg/L)",
            type: "number",
            min: 0,
            max: 30,
            value: pond.doMin,
          },
          {
            name: "doMax",
            label: "DO maksimum (mg/L)",
            type: "number",
            min: 0,
            max: 30,
            value: pond.doMax,
          },
          {
            name: "phMin",
            label: "pH minimum",
            type: "number",
            min: 0,
            max: 14,
            value: pond.phMin,
          },
          {
            name: "phMax",
            label: "pH maksimum",
            type: "number",
            min: 0,
            max: 14,
            value: pond.phMax,
          },
          {
            name: "temperatureMin",
            label: "Temp minimum (°C)",
            type: "number",
            min: -10,
            max: 60,
            value: pond.temperatureMin,
          },
          {
            name: "temperatureMax",
            label: "Temp maksimum (°C)",
            type: "number",
            min: -10,
            max: 60,
            value: pond.temperatureMax,
          },
          ...optionalMetrics.flatMap((metric) => [
            {
              name: `${metric}Min`,
              label: `${METRICS[metric].label} minimum (${METRICS[metric].unit}) · opsional`,
              type: "number" as const,
              min: METRICS[metric].min,
              max: METRICS[metric].max,
              required: false,
              value: pond.qualityLimits?.[metric]?.min,
            },
            {
              name: `${metric}Max`,
              label: `${METRICS[metric].label} maksimum (${METRICS[metric].unit}) · opsional`,
              type: "number" as const,
              min: METRICS[metric].min,
              max: METRICS[metric].max,
              required: false,
              value: pond.qualityLimits?.[metric]?.max,
            },
          ]),
        ]}
        onSave={(values) => {
          const optional: Record<string, unknown> = {};
          for (const metric of optionalMetrics) {
            optional[`${metric}Min`] = values[`${metric}Min`] ?? null;
            optional[`${metric}Max`] = values[`${metric}Max`] ?? null;
          }
          return execute({
            action: "pond.threshold",
            pondId,
            doMin: pond.doMin,
            doMax: pond.doMax,
            ...values,
            ...optional,
          });
        }}
      /></div>
      <Link
        href="/dashboard/devices"
        className="dashboard-link mt-5 inline-flex text-sm"
      ><Text>
        Atur batas daya dan kesehatan perangkat →
      </Text></Link>
    </Card>
  );
}
function Users({ data, execute }: { data: Snapshot; execute: Execute }) {
  const [modal, setModal] = useState<"add" | "edit" | "delete" | null>(null);
  const [selected, setSelected] = useState<AppUser | null>(null), [pending, setPending] = useState(false);
  const [role, setRole] = useState("petambak");
  const open = (mode: "add" | "edit" | "delete", user: AppUser | null = null) => {
    setSelected(user); setRole(user?.role ?? "petambak"); setModal(mode);
  };
  const partnerId = selected?.partnerId ?? data.ponds.find((pond) => pond.userId === selected?.id)?.partnerId;
  return <Card title="Pengguna terdaftar" description="Satu mitra dapat memiliki beberapa akun Petambak. Admin memiliki akses seluruh mitra; Petambak terhubung hanya dapat mengakses kolam/tambak mitranya.">
    <button type="button" className={`${buttonStyle} mb-4`} aria-haspopup="dialog" onClick={() => open("add")}><Plus className="h-4 w-4" /><Text>Tambah pengguna</Text></button>
    <Table head={["Nama", "Kontak", "Peran", "Status", "Mitra", "Kolam/Tambak", "Aksi"]} rows={data.users.map((user) => [
      user.name, <span key="contact">{user.phoneNumber}<span className="block text-xs text-slate-500">{user.email}</span></span>,
      user.role === "admin" ? "Admin" : "Petambak", user.status,
      user.role === "admin" ? "Semua mitra" : data.partners.find((partner) => partner.id === user.partnerId)?.name ?? "Belum terhubung mitra",
      user.role === "admin" ? "Semua kolam/tambak (admin)" : data.ponds.filter((pond) =>
        user.partnerId ? pond.partnerId === user.partnerId : pond.userId === user.id).map((pond) => pond.name).join(", ") || "Belum ada penugasan",
      <div key="actions" className="flex gap-2">
        <IconAction label="Edit pengguna" dialog onClick={() => open("edit", user)}><Pencil className="h-4 w-4" aria-hidden="true" /></IconAction>
        <IconAction label="Hapus pengguna" dialog disabled={user.id === data.user.id} onClick={() => open("delete", user)}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconAction>
      </div>,
    ])} />
    {modal && <WorkspaceModal title={modal === "delete" ? "Hapus pengguna" : modal === "edit" ? "Edit pengguna" : "Tambah pengguna"}
      pending={pending} onClose={() => setModal(null)}
      description={modal === "delete" ? "Akses dan sesi login akan dicabut. Riwayat operasional tetap disimpan. Akun penanggung jawab kolam/tambak harus dialihkan terlebih dahulu." : "Pilih mitra untuk akun Petambak. Beberapa akun dapat memilih mitra yang sama. Perubahan akses akan mengakhiri sesi login akun terkait."}>
      {modal === "delete" ? <>
        <p className="mb-4 text-sm font-semibold">{selected?.name} · {selected?.phoneNumber}</p>
        <Form fields={[]} submit="Hapus pengguna" onPendingChange={setPending} onSave={async () => {
          await execute({ action: "user.delete", id: selected?.id }); setModal(null);
        }} />
      </> : <Form key={`${modal}:${selected?.id ?? "new"}`} reset={false} onPendingChange={setPending} fields={[
        { name: "name", label: "Nama pengguna", value: selected?.name },
        { name: "phoneNumber", label: "Nomor HP", value: selected?.phoneNumber },
        { name: "email", label: "Email", value: selected?.email, required: false },
        { name: "role", label: "Peran", type: "select", value: role, onChange: setRole,
          options: [{ value: "petambak", label: "Petambak" }, { value: "admin", label: "Admin" }] },
        ...(role === "petambak" ? [{ name: "partnerId", label: "Mitra pengguna", type: "select" as const,
          value: partnerId, options: [{ value: "", label: "Pilih mitra" }, ...data.partners.map((partner) => ({ value: partner.id, label: partner.name }))] }] : []),
        { name: "status", label: "Status akun", type: "select", value: selected?.status ?? "Aktif",
          options: [{ value: "Aktif", label: "Aktif" }, { value: "Nonaktif", label: "Nonaktif" }] },
        ...(selected?.id === data.user.id ? [] : [{ name: "password", label: selected ? "Password baru (opsional)" : "Password (10–128 karakter)",
          type: "password" as const, required: !selected, help: selected ? "Kosongkan untuk mempertahankan password saat ini." : "Minimal 10 karakter; simpan dan berikan langsung kepada pemilik akun." }]),
      ]} onSave={async (values) => { await execute({ action: "user.save", id: selected?.id, ...values }); setModal(null); }} />}
    </WorkspaceModal>}
  </Card>;
}
function Account() {
  return (
    <Card title="Ganti password">
      <ModalForm title="Ganti password akun"
        reset
        fields={[
          { name: "oldPassword", label: "Password saat ini", type: "password" },
          {
            name: "password",
            label: "Password baru (10–128 karakter)",
            type: "password",
          },
          {
            name: "confirmation",
            label: "Ulangi password baru",
            type: "password",
          },
        ]}
        onSave={async (values) => {
          if (values.password !== values.confirmation)
            throw new Error("Konfirmasi password belum sesuai.");
          const response = await fetch("/api/auth", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values),
          });
          const body = await response.json();
          if (!response.ok) throw new Error(body.error);
          return body;
        }}
      />
    </Card>
  );
}
export default function OperationalWorkspace({
  mode,
}: {
  mode: OperationMode;
}) {
  const {
    data,
    error,
    loading,
    refresh,
    execute,
    realtimeEnabled,
    realtimeError,
    selectedPond: sharedPond,
    setSelectedPond: setSharedPond,
  } = useOperations(),
    [localPond, setLocalPond] = useState("");
  const farmer = usePetambakExperience();
  const { mode: petambakMode } = usePetambakMode();
  const simpleFarmer = farmer && petambakMode === "simple";
  if (loading && !data)
    return (
      <div
        role="status"
        className="dashboard-card dashboard-loading"
      >
        <RefreshCw className="h-5 w-5 animate-spin" /><Text>
        Memuat data operasional dari server…
      </Text></div>
    );
  if (!data)
    return (
      <Card title="Data belum dapat dimuat">
        <p role="alert" className="mb-4 text-sm text-red-700">
          {error || "Server belum tersedia."}
        </p>
        <button className={buttonStyle} onClick={() => void refresh()}><Text>
          Coba lagi
        </Text></button>
      </Card>
    );
  const chosenPond = farmer?.selectedPond || sharedPond || localPond;
  const pondId =
      data.ponds.find((p) => p.id === chosenPond)?.id ??
      data.ponds[0]?.id ??
      "",
    [title] = TITLES[mode],
    scoped = !["ponds", "users", "account"].includes(mode);
  const handlePondChange = (id: string) => {
    setLocalPond(id);
    setSharedPond?.(id);
    farmer?.selectPond(id);
  };
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <section className="dashboard-workspace-head dashboard-blue-card flex flex-wrap items-center justify-between gap-4">
        <div className={simpleFarmer ? "min-w-0 flex-1" : "flex min-w-0 items-center gap-3.5"}>
          <span className="dashboard-blue-icon" aria-hidden="true">
            <Droplets className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-white sm:text-2xl"><Text>{simpleFarmer && mode === "overview" ? "Kondisi kolam Anda" : title}</Text></h1>
            <p className="mt-0.5 text-xs text-emerald-100">
              <Text>Terakhir diperbarui: </Text>{mode === "overview" ? formatDashboardTimestamp(data.now) : time(data.now)}
            </p>
          </div>
        </div>
        <div className="dashboard-workspace-controls flex flex-wrap items-center gap-2.5">
          {scoped && data.ponds.length > 0 && (
            <div data-guide="pond-select" className="dashboard-workspace-selects">
              <PondSelect data={data} value={pondId} onChange={handlePondChange} />
            </div>
          )}
          <button
            type="button"
            onClick={() => void refresh()}
            className="dashboard-workspace-refresh inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#007548] shadow-xs transition hover:bg-emerald-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /><span className={simpleFarmer ? "sr-only" : undefined}><Text>Perbarui</Text></span>
          </button>
        </div>
        {!simpleFarmer && realtimeEnabled && realtimeError && <p role="status" className="w-full text-xs text-amber-200"><Text>{realtimeError}</Text></p>}
      </section>
      {error && (
        <p
          role="alert"
          className="dashboard-alert dashboard-tone-danger"
        >
          <Text>{error}</Text><Text> Data yang masih tampil adalah snapshot terakhir; kesegarannya
          perlu diperiksa.
        </Text></p>
      )}
      {["alerts", "account", "users"].includes(mode) && data.user.role !== "tamu" && <WhatsAppNotificationSettings key={`${data.user.id}:${mode}`} />}
      {scoped && !pondId ? (
        <Empty><Text>
          Belum ada kolam/tambak yang ditugaskan kepada akun ini. Hubungi
          administrator.
        </Text></Empty>
      ) : (
        <div data-guide="workspace-content" key={scoped ? pondId : mode} className="space-y-5">
          {mode === "overview" && <Overview data={data} pondId={pondId} connectionError={Boolean(error)} />}
          {mode === "devices" && (
            <Devices data={data} execute={execute} pondId={pondId} />
          )}{" "}
          {mode === "alerts" && (
            <Alerts data={data} execute={execute} pondId={pondId} />
          )}{" "}
          {mode === "aerators" && <Aerators data={data} pondId={pondId} />}{" "}
          {mode === "sensors" && (
            <Sensors
              data={data}
              execute={execute}
              pondId={pondId}
            />
          )}{" "}
          {mode === "graphs" && <GraphAnalytics data={data} pondId={pondId} />}
          {mode === "logbook" && (
            <Logbook data={data} execute={execute} pondId={pondId} />
          )}{" "}
          {mode === "costs" && (
            <Costs data={data} execute={execute} pondId={pondId} />
          )}{" "}
          {mode === "maintenance" && (
            <MaintenanceView data={data} execute={execute} pondId={pondId} />
          )}{" "}
          {mode.startsWith("ai") && (
            <AIView data={data} execute={execute} pondId={pondId} mode={mode} connectionError={Boolean(error)} />
          )}{" "}
          {mode === "ponds" && <Ponds data={data} execute={execute} />}{" "}
          {mode === "settings" && (
            <Thresholds data={data} execute={execute} pondId={pondId} />
          )}{" "}
          {mode === "users" && <Users data={data} execute={execute} />}{" "}
          {mode === "account" && <Account />}
        </div>
      )}
    </div>
  );
}
