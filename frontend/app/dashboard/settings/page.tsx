"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Gauge,
  Globe2,
  MapPin,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Thermometer,
  Wifi,
} from "lucide-react";
import {
  getAcidStatus,
  getAlkaliStatus,
  getAmmoniaStatus,
  getNitrateStatus,
  getNitriteStatus,
  getPhStatus,
  getSignalStatus,
  getTemperatureStatus,
  getThresholdText,
  resetThresholdSettings,
  saveThresholdSettings,
  useThresholdRegistry,
  validateThresholdSettings,
} from "@/lib/thresholds";
import type { SensorThresholdKey, StatusLevel, ThresholdSettings } from "@/lib/thresholds";
import { getEditableThresholdPonds, useManagedPonds } from "@/lib/pondRegistry";
import { PETAMBAK_DEMO_USER_ID } from "@/lib/pondRegistry";
import { getCurrentUserFromStorage } from "@/lib/authSession";
import { getRoleFromStorage } from "@/lib/roleAccess";
import type { UserRole } from "@/lib/roleAccess";

interface FieldDefinition {
  key: keyof ThresholdSettings;
  label: string;
  step: number;
  unit?: string;
}

interface SensorDefinition {
  key: SensorThresholdKey;
  title: string;
  code: string;
  model: string;
  description: string;
  sampleValue: number;
  sampleUnit: string;
  icon: React.ReactNode;
  theme: string;
  fields: FieldDefinition[];
  status: (value: number, settings: ThresholdSettings) => StatusLevel;
}

const SENSOR_DEFINITIONS: SensorDefinition[] = [
  {
    key: "ammonia",
    title: "Ammonia",
    code: "NH3",
    model: "Batas maksimum",
    description: "Kadar limbah organik terlarut; peningkatan memerlukan intervensi aerasi dan pakan.",
    sampleValue: 0.42,
    sampleUnit: "mg/L",
    icon: <Droplets className="h-4 w-4" />,
    theme: "bg-amber-50 text-amber-600",
    status: getAmmoniaStatus,
    fields: [
      { key: "ammonia_normal", label: "Normal Maks", step: 0.01, unit: "mg/L" },
      { key: "ammonia_warning", label: "Warning Maks", step: 0.01, unit: "mg/L" },
    ],
  },
  {
    key: "nitrite",
    title: "Nitrite",
    code: "NO2",
    model: "Batas maksimum",
    description: "Toksisitas nitrogen menengah; nilai tinggi mengindikasikan proses nitrifikasi terganggu.",
    sampleValue: 0.18,
    sampleUnit: "mg/L",
    icon: <Activity className="h-4 w-4" />,
    theme: "bg-red-50 text-red-600",
    status: getNitriteStatus,
    fields: [
      { key: "nitrite_normal", label: "Normal Maks", step: 0.01, unit: "mg/L" },
      { key: "nitrite_warning", label: "Warning Maks", step: 0.01, unit: "mg/L" },
    ],
  },
  {
    key: "nitrate",
    title: "Nitrate",
    code: "NO3",
    model: "Batas maksimum",
    description: "Akumulasi hasil akhir nitrifikasi yang dipantau untuk kestabilan kualitas air jangka panjang.",
    sampleValue: 12.5,
    sampleUnit: "mg/L",
    icon: <Activity className="h-4 w-4" />,
    theme: "bg-violet-50 text-violet-600",
    status: getNitrateStatus,
    fields: [
      { key: "nitrate_normal", label: "Normal Maks", step: 1, unit: "mg/L" },
      { key: "nitrate_warning", label: "Warning Maks", step: 1, unit: "mg/L" },
    ],
  },
  {
    key: "ph",
    title: "pH Air",
    code: "pH",
    model: "Rentang optimal",
    description: "Keasaman air harus tetap berada di zona seimbang; terlalu rendah atau tinggi sama-sama berisiko.",
    sampleValue: 7.6,
    sampleUnit: "",
    icon: <Gauge className="h-4 w-4" />,
    theme: "bg-blue-50 text-blue-600",
    status: getPhStatus,
    fields: [
      { key: "ph_warning_min", label: "Danger Min", step: 0.1 },
      { key: "ph_normal_min", label: "Normal Min", step: 0.1 },
      { key: "ph_normal_max", label: "Normal Max", step: 0.1 },
      { key: "ph_warning_max", label: "Danger Max", step: 0.1 },
    ],
  },
  {
    key: "alkali",
    title: "Alkali",
    code: "ALK",
    model: "Rentang optimal",
    description: "Indikator kapasitas penyangga air terhadap perubahan keasaman mendadak.",
    sampleValue: 7.6,
    sampleUnit: "",
    icon: <Gauge className="h-4 w-4" />,
    theme: "bg-teal-50 text-teal-600",
    status: getAlkaliStatus,
    fields: [
      { key: "alkali_warning_min", label: "Danger Min", step: 0.1 },
      { key: "alkali_normal_min", label: "Normal Min", step: 0.1 },
      { key: "alkali_normal_max", label: "Normal Max", step: 0.1 },
      { key: "alkali_warning_max", label: "Danger Max", step: 0.1 },
    ],
  },
  {
    key: "acid",
    title: "Acid",
    code: "ACD",
    model: "Rentang optimal",
    description: "Parameter keasaman tambahan untuk melihat pergeseran lingkungan air sebelum menjadi kritis.",
    sampleValue: 7.0,
    sampleUnit: "",
    icon: <Gauge className="h-4 w-4" />,
    theme: "bg-orange-50 text-orange-600",
    status: getAcidStatus,
    fields: [
      { key: "acid_warning_min", label: "Danger Min", step: 0.1 },
      { key: "acid_normal_min", label: "Normal Min", step: 0.1 },
      { key: "acid_normal_max", label: "Normal Max", step: 0.1 },
      { key: "acid_warning_max", label: "Danger Max", step: 0.1 },
    ],
  },
  {
    key: "temperature",
    title: "Suhu Air",
    code: "TEMP",
    model: "Rentang optimal",
    description: "Suhu memengaruhi metabolisme dan oksigen; alarm bekerja pada ekstrem rendah maupun tinggi.",
    sampleValue: 29.4,
    sampleUnit: "°C",
    icon: <Thermometer className="h-4 w-4" />,
    theme: "bg-rose-50 text-rose-600",
    status: getTemperatureStatus,
    fields: [
      { key: "temp_warning_min", label: "Danger Min", step: 0.5, unit: "°C" },
      { key: "temp_normal_min", label: "Normal Min", step: 0.5, unit: "°C" },
      { key: "temp_normal_max", label: "Normal Max", step: 0.5, unit: "°C" },
      { key: "temp_warning_max", label: "Danger Max", step: 0.5, unit: "°C" },
    ],
  },
  {
    key: "signalStrength",
    title: "Sinyal IoT",
    code: "RSSI",
    model: "Batas minimum",
    description: "Kualitas konektivitas alat; nilai lebih tinggi berarti transmisi sensor lebih andal.",
    sampleValue: 87,
    sampleUnit: "%",
    icon: <Wifi className="h-4 w-4" />,
    theme: "bg-cyan-50 text-cyan-600",
    status: getSignalStatus,
    fields: [
      { key: "signal_warning", label: "Lemah di Bawah", step: 1, unit: "%" },
      { key: "signal_good", label: "Baik Mulai", step: 1, unit: "%" },
    ],
  },
];

function displayStatus(status: StatusLevel): { label: string; className: string } {
  if (status === "Normal" || status === "Good") {
    return { label: "Normal", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  }
  if (status === "Warning" || status === "Medium") {
    return { label: "Warning", className: "border-amber-200 bg-amber-50 text-amber-700" };
  }
  return { label: "Danger", className: "border-red-200 bg-red-50 text-red-700" };
}

function NumberInput({
  field,
  value,
  onChange,
}: {
  field: FieldDefinition;
  value: number;
  onChange: (key: keyof ThresholdSettings, value: number) => void;
}) {
  return (
    <label className="text-[11px] font-semibold text-gray-500">
      {field.label}
      <div className="mt-1 flex items-center gap-1.5">
        <input
          type="number"
          step={field.step}
          value={value}
          onChange={(event) => onChange(field.key, Number(event.target.value))}
          className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-sm font-semibold text-gray-700 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
        />
        {field.unit && <span className="shrink-0 text-[10px] font-medium text-gray-400">{field.unit}</span>}
      </div>
    </label>
  );
}

function SensorRuleCard({
  sensor,
  settings,
  onChange,
}: {
  sensor: SensorDefinition;
  settings: ThresholdSettings;
  onChange: (key: keyof ThresholdSettings, value: number) => void;
}) {
  const rule = getThresholdText(sensor.key, settings);
  const sampleStatus = displayStatus(sensor.status(sensor.sampleValue, settings));

  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${sensor.theme}`}>{sensor.icon}</div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-gray-800">{sensor.title}</h3>
              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-400">{sensor.code}</span>
            </div>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-600">{sensor.model}</p>
          </div>
        </div>
        <span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${sampleStatus.className}`}>
          Sample: {sampleStatus.label}
        </span>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-gray-500">{sensor.description}</p>
      <div className={`mt-4 grid gap-3 ${sensor.fields.length > 2 ? "grid-cols-2" : "grid-cols-2"}`}>
        {sensor.fields.map((field) => (
          <NumberInput key={field.key} field={field} value={settings[field.key]} onChange={onChange} />
        ))}
      </div>
      <div className="mt-4 space-y-1.5 rounded-xl bg-gray-50 p-3 text-[10px]">
        <p className="flex gap-2 text-emerald-700"><span className="w-14 font-bold">Normal</span><span>{rule.normal}</span></p>
        <p className="flex gap-2 text-amber-700"><span className="w-14 font-bold">Warning</span><span>{rule.warning}</span></p>
        <p className="flex gap-2 text-red-700"><span className="w-14 font-bold">Danger</span><span>{rule.danger}</span></p>
      </div>
      <p className="mt-3 text-[10px] text-gray-400">
        Nilai contoh: {sensor.sampleValue} {sensor.sampleUnit} diklasifikasikan menggunakan draft saat ini.
      </p>
    </section>
  );
}

export default function SettingsPage() {
  const registry = useThresholdRegistry();
  const managedPonds = useManagedPonds();
  const [role, setRole] = useState<UserRole | null>(null);
  const [activeUserId, setActiveUserId] = useState("");
  const [requestedScope, setRequestedScope] = useState("global");
  const [draftOverride, setDraftOverride] = useState<{ scope: string; settings: ThresholdSettings } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const editablePonds = useMemo(
    () => role ? getEditableThresholdPonds(managedPonds, role, activeUserId) : [],
    [managedPonds, role, activeUserId],
  );
  const isGlobalScope = role === "admin" && requestedScope === "global";
  const selectedPond = editablePonds.find((pond) => pond.id === requestedScope) ?? editablePonds[0];
  const pondId = isGlobalScope ? undefined : selectedPond?.id;
  const scopeKey = isGlobalScope ? "global" : pondId ?? "unavailable";
  const persistedSettings = pondId ? registry.byPond[pondId] ?? registry.global : registry.global;
  const settings = draftOverride?.scope === scopeKey ? draftOverride.settings : persistedSettings;
  const issues = useMemo(() => validateThresholdSettings(settings), [settings]);
  const isDirty = draftOverride?.scope === scopeKey;
  const hasOverride = Boolean(pondId && registry.byPond[pondId]);
  const canEditScope = isGlobalScope || Boolean(pondId);
  const scopeName = isGlobalScope ? "Semua Tambak" : selectedPond?.name ?? "Tambak belum tersedia";

  useEffect(() => {
    const storedRole = getRoleFromStorage();
    const currentUser = getCurrentUserFromStorage();
    // Role is read from browser storage after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRole(storedRole === "admin" ? "admin" : "petambak");
    if (storedRole !== "admin") setActiveUserId(currentUser?.id ?? PETAMBAK_DEMO_USER_ID);
  }, []);

  function update(key: keyof ThresholdSettings, value: number) {
    if (!canEditScope) return;
    setDraftOverride((current) => ({
      scope: scopeKey,
      settings: {
        ...(current?.scope === scopeKey ? current.settings : persistedSettings),
        [key]: value,
      },
    }));
    setSavedNotice(false);
  }

  function handleSave() {
    if (!canEditScope || issues.length > 0) return;
    saveThresholdSettings(settings, pondId);
    setDraftOverride(null);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  }

  function handleReset() {
    if (!canEditScope) return;
    resetThresholdSettings(pondId);
    setDraftOverride(null);
    setSavedNotice(false);
  }

  function changeScope(scope: string) {
    setRequestedScope(scope);
    setDraftOverride(null);
    setSavedNotice(false);
  }

  if (!role) {
    return <div className="rounded-2xl border border-gray-100 bg-white p-8 text-sm text-gray-500">Memuat hak akses threshold...</div>;
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-teal-100 bg-linear-to-r from-teal-700 to-emerald-600 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-100">
              {role === "admin" ? "Admin Control Center" : "Pengaturan Tambak Anda"}
            </p>
            <h2 className="mt-2 text-xl font-bold">Manajemen Threshold Sensor</h2>
            <p className="mt-2 text-sm leading-relaxed text-teal-50">
              {role === "admin"
                ? "Atur default untuk seluruh tambak atau buat aturan khusus per tambak. Status badge, alert, garis chart, tren, dan laporan otomatis menggunakan aturan yang berlaku."
                : "Atur batas delapan sensor untuk tambak milik Anda. Perubahan hanya berlaku pada monitoring tambak yang Anda kelola."}
            </p>
          </div>
          <div className="rounded-xl border border-white/20 bg-white/10 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-5 w-5 text-emerald-200" />
              Validasi Keselamatan
            </div>
            <p className="mt-2 text-xs text-teal-50">
              {issues.length === 0 ? "Semua aturan memiliki urutan threshold yang valid." : `${issues.length} aturan perlu diperbaiki sebelum disimpan.`}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-gray-400">Cakupan Threshold</p>
            <h3 className="mt-1 text-base font-bold text-gray-800">Terapkan aturan sesuai tambak</h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-gray-500">
              {role === "admin"
                ? "Aturan Semua Tambak menjadi default. Override per tambak menggantikan default hanya untuk tambak tersebut."
                : "Anda dapat membuat override pada tambak sendiri. Reset akan mengembalikan threshold tambak ke default dari admin."}
            </p>
          </div>
          <div className="rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-xs text-teal-700">
            <p className="font-bold">{scopeName}</p>
            <p className="mt-0.5">
              {isGlobalScope ? "Default seluruh tambak" : hasOverride ? "Override khusus aktif" : "Mengikuti default semua tambak"}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {role === "admin" && (
            <button
              type="button"
              onClick={() => changeScope("global")}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                isGlobalScope ? "border-teal-500 bg-teal-600 text-white" : "border-gray-100 bg-gray-50 text-gray-600 hover:border-teal-200"
              }`}
            >
              <Globe2 className="h-4 w-4" />
              Semua Tambak
            </button>
          )}
          {editablePonds.map((pond) => {
            const active = !isGlobalScope && pondId === pond.id;
            const custom = Boolean(registry.byPond[pond.id]);
            return (
              <button
                type="button"
                key={pond.id}
                onClick={() => changeScope(pond.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  active ? "border-teal-500 bg-teal-600 text-white" : "border-gray-100 bg-gray-50 text-gray-600 hover:border-teal-200"
                }`}
              >
                <MapPin className="h-4 w-4" />
                {pond.name}
                {custom && <span className={`rounded-full px-2 py-0.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-violet-100 text-violet-700"}`}>Override</span>}
              </button>
            );
          })}
        </div>
        {editablePonds.length === 0 && role !== "admin" && (
          <p className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs text-amber-700">
            Belum ada tambak yang terhubung ke akun ini. Hubungi admin untuk penugasan tambak.
          </p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Sensor Dikelola", value: "8", note: "parameter operasional", icon: <Settings className="h-5 w-5" /> },
          { label: "Model Maksimum", value: "3", note: "NH3, NO2, NO3", icon: <Activity className="h-5 w-5" /> },
          { label: "Model Rentang", value: "4", note: "pH, alkali, acid, suhu", icon: <Gauge className="h-5 w-5" /> },
          { label: "Kualitas Koneksi", value: "1", note: "sinyal IoT", icon: <Wifi className="h-5 w-5" /> },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">{card.icon}</div>
            <p className="text-2xl font-bold text-gray-800">{card.value}</p>
            <p className="text-xs font-semibold text-gray-600">{card.label}</p>
            <p className="mt-0.5 text-[10px] text-gray-400">{card.note}</p>
          </div>
        ))}
      </div>

      {issues.length > 0 ? (
        <section className="rounded-xl border border-red-100 bg-red-50 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-red-700">
            <AlertTriangle className="h-4 w-4" />
            Konfigurasi belum dapat disimpan
          </div>
          <div className="space-y-1">
            {issues.map((issue) => <p key={issue} className="text-xs text-red-600">{issue}</p>)}
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-xs text-emerald-700">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4" />
            Konfigurasi valid. Setiap zona status dapat digunakan oleh sistem monitoring.
          </div>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        {SENSOR_DEFINITIONS.map((sensor) => (
          <SensorRuleCard key={sensor.key} sensor={sensor} settings={settings} onChange={update} />
        ))}
      </div>

      <section className="sticky bottom-4 rounded-2xl border border-gray-100 bg-white/95 p-4 shadow-lg backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-gray-800">Terapkan Threshold ke Sistem</p>
            <p className="text-xs text-gray-500">
              {isDirty
                ? `Ada perubahan draft untuk ${scopeName}. Simpan agar monitoring membaca aturan baru.`
                : `${scopeName} sedang menggunakan ${isGlobalScope ? "default seluruh tambak" : hasOverride ? "override khusus" : "default semua tambak"}.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {savedNotice && <span className="text-xs font-semibold text-emerald-600">Pengaturan berhasil diterapkan.</span>}
            <button
              type="button"
              onClick={handleReset}
              disabled={!canEditScope}
              className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-4 w-4" />
              {isGlobalScope ? "Reset Default" : "Ikuti Default"}
            </button>
            <button
              type="button"
              disabled={!canEditScope || issues.length > 0 || !isDirty}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Save className="h-4 w-4" />
              Simpan &amp; Terapkan
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
