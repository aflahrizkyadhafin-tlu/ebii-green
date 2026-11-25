import type { AppUser } from "@/data/mockUsers";
import type { WhatsAppDelivery, WhatsAppDeliveryContext } from "./whatsapp-delivery";

export type Metric =
  | "ammonia"
  | "nitrite"
  | "nitrate"
  | "ph"
  | "alkali"
  | "acid"
  | "temperature"
  | "signalStrength"
  | "signalDbm"
  | "do"
  | "salinity"
  | "voltage"
  | "current"
  | "power"
  | "energy"
  | "powerFactor"
  | "frequently";
export const METRICS: Record<
  Metric,
  { label: string; unit: string; min: number; max: number }
> = {
  ammonia: { label: "Ammonia", unit: "mg/L", min: 0, max: 1000 },
  nitrite: { label: "Nitrite", unit: "mg/L", min: 0, max: 1000 },
  nitrate: { label: "Nitrate", unit: "mg/L", min: 0, max: 10000 },
  ph: { label: "pH", unit: "", min: 0, max: 14 },
  alkali: { label: "Alkalinitas", unit: "mg/L CaCO₃", min: 0, max: 10000 },
  acid: { label: "Keasaman", unit: "mg/L CaCO₃", min: 0, max: 10000 },
  temperature: { label: "Temp", unit: "°C", min: -10, max: 60 },
  // Preserve the original percentage field; it is not interchangeable with RSSI.
  signalStrength: { label: "Sinyal lama (persen)", unit: "%", min: 0, max: 100 },
  signalDbm: { label: "Signal", unit: "dBm", min: -200, max: 0 },
  do: { label: "DO", unit: "mg/L", min: 0, max: 30 },
  salinity: { label: "Salinitas", unit: "ppt", min: 0, max: 100 },
  voltage: { label: "Tegangan", unit: "V", min: 0, max: 1000 },
  current: { label: "Arus", unit: "A", min: 0, max: 1000 },
  power: { label: "Daya aktif", unit: "W", min: 0, max: 1000000 },
  energy: { label: "Meter kumulatif", unit: "kWh", min: 0, max: 1000000000 },
  powerFactor: { label: "Faktor daya", unit: "", min: 0, max: 1 },
  frequently: { label: "Frekuensi listrik", unit: "Hz", min: 0, max: 1000 },
};
export const OPTIONAL_THRESHOLD_METRICS = [
  "signalDbm",
  "ammonia",
  "nitrite",
  "nitrate",
  "salinity",
  "alkali",
  "acid",
] as const;
export interface Partner {
  id: string;
  name: string;
  kind: "bumdes" | "company" | "other";
  address: string;
  createdAt: string;
}
export interface Pond {
  id: string;
  partnerId?: string;
  kind?: "kolam" | "tambak";
  name: string;
  location: string;
  area: string;
  owner: string;
  userId: string;
  monitoringEnabled: boolean;
  createdAt: string;
  doMin: number;
  doMax: number;
  phMin: number;
  phMax: number;
  temperatureMin: number;
  temperatureMax: number;
  qualityLimits?: Partial<Record<Metric, { min: number; max: number }>>;
}
export interface Device {
  id: string;
  mqttClientId?: string;
  mqttUsername?: string;
  pondId: string;
  name: string;
  kind: "water" | "aerator";
  enabled: boolean;
  brushEnabled?: boolean;
  createdAt: string;
  lastReceivedAt?: string;
  lastMeasuredAt?: string;
  staleAfterSeconds: number;
  offlineAfterSeconds: number;
  baselineW: number;
  minPowerW: number;
  maxPowerW: number;
  expectedOn: boolean;
  anomalySeconds: number;
  calibration: Partial<
    Record<Metric, { scale: number; offset: number; at: string }>
  >;
  nitrogen?: {
    ammoniaForm: "nh3" | "tan" | "unknown";
    zeroReference?: number;
    referenceVerified?: boolean;
    updatedAt: string;
    updatedBy: string;
  };
}
export interface Reading {
  id: string;
  pondId: string;
  deviceId?: string;
  timestamp: string;
  receivedAt: string;
  source: "device" | "manual";
  values: Partial<Record<Metric, number>>;
  rawValues?: Partial<Record<Metric, number>>;
  running?: boolean;
  note?: string;
  recordedBy?: string;
  nitrogen?: {
    ammoniaForm: "nh3" | "tan" | "unknown";
    temporary: boolean;
    verified?: boolean;
    ruleAt: string;
  };
}
export interface Alarm {
  id: string;
  pondId: string;
  deviceId?: string;
  code: string;
  title: string;
  severity: "warning" | "critical";
  active: boolean;
  createdAt: string;
  updatedAt: string;
  clearedAt?: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  assignedTo?: string;
  assignedName?: string;
  actions: { at: string; by: string; note: string }[];
}
export interface Cycle {
  id: string;
  pondId: string;
  name: string;
  species: string;
  startAt: string;
  endAt?: string;
  status: "active" | "closed";
  stockedCount: number;
  initialBiomassKg: number;
  createdAt: string;
}
export type JournalKind =
  | "feed"
  | "water"
  | "mortality"
  | "sampling"
  | "harvest"
  | "expense"
  | "action";
export const JOURNAL_LABELS: Record<JournalKind, string> = {
  feed: "Pemberian pakan",
  water: "Penggantian air",
  mortality: "Kematian",
  sampling: "Sampling bobot",
  harvest: "Panen",
  expense: "Biaya lainnya",
  action: "Tindakan lapangan",
};
export interface Journal {
  id: string;
  pondId: string;
  cycleId: string;
  kind: JournalKind;
  timestamp: string;
  quantity: number;
  cost: number;
  note: string;
  by: string;
  createdAt: string;
}
export interface Maintenance {
  id: string;
  pondId: string;
  deviceId: string;
  kind: "calibration" | "cleaning" | "service";
  dueAt: string;
  status: "planned" | "done";
  completedAt?: string;
  note: string;
  by: string;
  metric?: Metric;
  scale?: number;
  offset?: number;
  cost: number;
}
export interface ForecastPair {
  originAt: string;
  targetAt: string;
  actualAt: string;
  predicted: number;
  actual: number;
  baseline?: number;
}
export interface AIRun {
  id: string;
  pondId: string;
  deviceId?: string;
  metric: Metric;
  createdAt: string;
  targetAt: string;
  horizonMinutes: number;
  predicted: number;
  latest: number;
  count: number;
  mae: number;
  rmse?: number;
  validationPairs?: ForecastPair[];
  baselineMae: number;
  slopePerHour: number;
  model: string;
  modelKind?: "linear" | "persistence";
  linearMae?: number;
  validationCount?: number;
  rawCount?: number;
  sampleMinutes?: number;
  trainingFrom?: string;
  trainingTo?: string;
  rawPredicted?: number;
  points?: { timestamp: string; value: number }[];
  limits?: { min: number; max: number };
  actual?: number;
  actualAt?: string;
  error?: number;
  feedback?: "helpful" | "unhelpful" | "applied";
  note?: string;
  feedbackBy?: string;
}
// Archived legacy records are preserved in SQLite; active delivery uses whatsapp_outbox.
export interface Notification {
  id: string;
  alarmId: string;
  pondId: string;
  channel: "telegram" | "whatsapp";
  status: "pending" | "sending" | "sent" | "failed" | "unconfigured";
  createdAt: string;
  lastAttemptAt?: string;
  attempts: number;
  error?: string;
}
export interface Settings {
  tariffPerKwh: number;
  carbonFactor: number | null;
  carbonSource: string;
  carbonYear: string;
  carbonRegion: string;
  notificationCooldownMinutes: number;
}
export interface OperationsState {
  partners: Partner[];
  ponds: Pond[];
  devices: Device[];
  readings: Reading[];
  alarms: Alarm[];
  cycles: Cycle[];
  journals: Journal[];
  maintenance: Maintenance[];
  aiRuns: AIRun[];
  notifications: Notification[];
  settings: Settings;
  violations: Record<string, { since: string; last: string }>;
}
export interface Snapshot extends Omit<OperationsState, "violations" | "notifications"> {
  user: AppUser;
  users: AppUser[];
  now: string;
  channels: { whatsapp: boolean; iot?: boolean };
  notifications: WhatsAppDelivery[];
  whatsapp: WhatsAppDeliveryContext;
  totalReadings: number;
}
export const DASHBOARD_QUALITY_METRICS = [
  "temperature", "ph", "ammonia", "nitrate", "nitrite", "do", "salinity",
] as const;
export const ENERGY_METRICS = ["voltage", "current", "power", "energy", "powerFactor", "frequently"] as const;
export const DASHBOARD_SENSOR_METRICS = [
  "signalDbm", ...DASHBOARD_QUALITY_METRICS,
] as const;
export const TELEMETRY_METRICS = [...DASHBOARD_SENSOR_METRICS, ...ENERGY_METRICS] as const;

export function latestMetricReading(
  readings: Reading[], pondId: string, sourceId: string, metric: Metric,
): Reading | undefined {
  let latest: Reading | undefined;
  for (const reading of readings) {
    if (reading.pondId !== pondId || (reading.deviceId ?? "manual") !== sourceId ||
        !Number.isFinite(reading.values[metric]) || !Number.isFinite(Date.parse(reading.timestamp))) continue;
    if (!latest || Date.parse(reading.timestamp) > Date.parse(latest.timestamp)) latest = reading;
  }
  return latest;
}

export function dashboardMetricStatus(
  data: Snapshot, pondId: string, sourceId: string, metric: Metric,
  now = Date.parse(data.now),
): "Belum ada data" | "Data lama" | "Belum ada batas" | "Nilai sementara" | "Danger" | "Normal" {
  const pond = data.ponds.find((p) => p.id === pondId);
  const reading = latestMetricReading(data.readings, pondId, sourceId, metric);
  if (!pond || !reading) return "Belum ada data";
  const device = data.devices.find((d) => d.id === sourceId && d.pondId === pondId);
  if (now - Date.parse(reading.timestamp) > (device?.staleAfterSeconds ?? 900) * 1000 ||
      (sourceId !== "manual" && (!device || deviceHealth(device, now) !== "online")))
    return "Data lama";
  if (metric === "ammonia" && reading.nitrogen?.temporary && !reading.nitrogen.verified) return "Nilai sementara";
  const range = metric === "ph" ? { min: pond.phMin, max: pond.phMax } :
    metric === "temperature" ? { min: pond.temperatureMin, max: pond.temperatureMax } :
    metric === "do" ? { min: pond.doMin, max: pond.doMax } : pond.qualityLimits?.[metric];
  if (!range) return "Belum ada batas";
  const value = reading.values[metric]!;
  return value < range.min || value > range.max ? "Danger" : "Normal";
}

export function dashboardSourceStatus(
  data: Snapshot, pondId: string, sourceId: string, now = Date.parse(data.now),
): "Belum ada data" | "Data lama" | "Data belum lengkap" | "Perlu perhatian" | "Normal" {
  const statuses = DASHBOARD_QUALITY_METRICS.map((metric) =>
    dashboardMetricStatus(data, pondId, sourceId, metric, now));
  if (statuses.every((status) => status === "Belum ada data")) return "Belum ada data";
  if (statuses.includes("Danger")) return "Perlu perhatian";
  if (statuses.includes("Data lama")) return "Data lama";
  if (statuses.some((status) => status !== "Normal")) return "Data belum lengkap";
  return "Normal";
}

export function deviceHealth(
  device: Device,
  now = Date.now(),
): "online" | "stale" | "offline" | "waiting" | "disabled" {
  if (!device.enabled) return "disabled";
  if (!device.lastReceivedAt) return "waiting";
  const age = (now - new Date(device.lastReceivedAt).getTime()) / 1000;
  if (age > device.offlineAfterSeconds) return "offline";
  const measuredAge = device.lastMeasuredAt
    ? (now - new Date(device.lastMeasuredAt).getTime()) / 1000
    : Infinity;
  return age > device.staleAfterSeconds ||
    measuredAge > device.staleAfterSeconds
    ? "stale"
    : "online";
}
export function energySummary(
  readings: Reading[],
  devices: Device[],
  from: number,
  to: number,
) {
  let kwh = 0,
    baselineKwh = 0,
    runHours = 0,
    coveredHours = 0,
    resets = 0;
  const perDevice: {
    id: string;
    name: string;
    kwh: number;
    baselineKwh: number;
    runHours: number;
    coveredHours: number;
  }[] = [];
  // A combined water logger can carry a meter; never merge counters across device IDs.
  for (const device of devices.filter((d) => d.kind === "aerator" ||
    readings.some((r) => r.deviceId === d.id && r.pondId === d.pondId && r.source === "device" && r.values.energy !== undefined))) {
    const rows = readings
      .filter(
        (r) =>
          r.deviceId === device.id &&
          r.pondId === device.pondId &&
          r.source === "device" &&
          r.values.energy !== undefined,
      )
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const summary = {
      id: device.id,
      name: device.name,
      kwh: 0,
      baselineKwh: 0,
      runHours: 0,
      coveredHours: 0,
    };
    for (let i = 1; i < rows.length; i++) {
      const previous = rows[i - 1],
        current = rows[i];
      const a = new Date(previous.timestamp).getTime(),
        b = new Date(current.timestamp).getTime();
      // Only whole metered intervals in the requested window; never prorate an unknown boundary.
      if (a < from || b > to || b <= a) continue;
      const delta = current.values.energy! - previous.values.energy!;
      if (delta < 0) {
        resets++;
        continue;
      }
      const hours = (b - a) / 3600000;
      summary.kwh += delta;
      summary.coveredHours += hours;
      summary.baselineKwh += (device.baselineW * hours) / 1000;
      if (
        (b - a) / 1000 <= device.offlineAfterSeconds &&
        previous.running === true &&
        current.running === true
      )
        summary.runHours += hours;
    }
    kwh += summary.kwh;
    baselineKwh += summary.baselineKwh;
    runHours += summary.runHours;
    coveredHours += summary.coveredHours;
    perDevice.push(summary);
  }
  return {
    kwh,
    baselineKwh,
    runHours,
    coveredHours,
    resets,
    perDevice,
    savingKwh: baselineKwh - kwh,
  };
}
export function cycleSummary(cycle: Cycle, journals: Journal[]) {
  const rows = journals.filter((j) => j.cycleId === cycle.id);
  const sum = (kind: JournalKind) =>
    rows
      .filter((j) => j.kind === kind)
      .reduce((total, j) => total + j.quantity, 0);
  const feedKg = sum("feed"),
    mortality = sum("mortality"),
    harvestKg = sum("harvest");
  const latestSample = rows
    .filter((j) => j.kind === "sampling")
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
  const survivingCount = Math.max(0, cycle.stockedCount - mortality);
  // Partial harvest has no fish-count field, so remaining standing biomass cannot be inferred safely.
  const currentBiomassKg =
    latestSample && harvestKg === 0 && cycle.status === "active"
      ? (survivingCount * latestSample.quantity) / 1000
      : null;
  const gain =
    (cycle.status === "closed"
      ? harvestKg
      : currentBiomassKg === null
        ? 0
        : currentBiomassKg) - cycle.initialBiomassKg;
  return {
    feedKg,
    mortality,
    harvestKg,
    currentBiomassKg,
    survivingCount,
    estimatedSurvivalPct: (survivingCount / cycle.stockedCount) * 100,
    fcr: gain > 0 && feedKg > 0 ? feedKg / gain : null,
    recordedCost: rows.reduce((total, j) => total + j.cost, 0),
  };
}
