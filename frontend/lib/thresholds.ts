"use client";

import { useSyncExternalStore } from "react";

export type StatusLevel = "Normal" | "Warning" | "Danger" | "Good" | "Medium" | "Poor";
export type SensorThresholdKey = "ammonia" | "nitrite" | "nitrate" | "ph" | "alkali" | "acid" | "temperature" | "signalStrength";

export interface ThresholdSettings {
  ammonia_normal: number;
  ammonia_warning: number;
  nitrite_normal: number;
  nitrite_warning: number;
  nitrate_normal: number;
  nitrate_warning: number;
  ph_warning_min: number;
  ph_normal_min: number;
  ph_normal_max: number;
  ph_warning_max: number;
  alkali_warning_min: number;
  alkali_normal_min: number;
  alkali_normal_max: number;
  alkali_warning_max: number;
  acid_warning_min: number;
  acid_normal_min: number;
  acid_normal_max: number;
  acid_warning_max: number;
  temp_warning_min: number;
  temp_normal_min: number;
  temp_normal_max: number;
  temp_warning_max: number;
  signal_warning: number;
  signal_good: number;
}

export interface ThresholdText {
  normal: string;
  warning: string;
  danger: string;
}

export interface ThresholdReferenceLine {
  value: number;
  severity: "normal" | "danger";
  label: string;
}

export interface ThresholdRegistry {
  global: ThresholdSettings;
  byPond: Record<string, ThresholdSettings>;
}

export const DEFAULT_THRESHOLD_SETTINGS: ThresholdSettings = {
  ammonia_normal: 0.5,
  ammonia_warning: 1.0,
  nitrite_normal: 0.2,
  nitrite_warning: 0.5,
  nitrate_normal: 20,
  nitrate_warning: 40,
  ph_warning_min: 6.5,
  ph_normal_min: 6.8,
  ph_normal_max: 8.2,
  ph_warning_max: 8.5,
  alkali_warning_min: 6.5,
  alkali_normal_min: 7.0,
  alkali_normal_max: 8.5,
  alkali_warning_max: 9.0,
  acid_warning_min: 6.0,
  acid_normal_min: 6.5,
  acid_normal_max: 7.5,
  acid_warning_max: 8.0,
  temp_warning_min: 24,
  temp_normal_min: 26,
  temp_normal_max: 32,
  temp_warning_max: 34,
  signal_warning: 50,
  signal_good: 75,
};

const DEFAULT_THRESHOLD_REGISTRY: ThresholdRegistry = {
  global: DEFAULT_THRESHOLD_SETTINGS,
  byPond: {},
};

const STORAGE_KEY = "ebii_thresholds";
const CHANGE_EVENT = "ebii:thresholds-changed";
let cachedRaw: string | null = null;
let cachedRegistry = DEFAULT_THRESHOLD_REGISTRY;

function withThresholdDefaults(settings: unknown): ThresholdSettings {
  if (!settings || typeof settings !== "object") return DEFAULT_THRESHOLD_SETTINGS;
  return { ...DEFAULT_THRESHOLD_SETTINGS, ...(settings as Partial<ThresholdSettings>) };
}

function parseRegistry(raw: string | null): ThresholdRegistry {
  if (!raw) return DEFAULT_THRESHOLD_REGISTRY;
  try {
    const stored = JSON.parse(raw) as Partial<ThresholdRegistry> & Partial<ThresholdSettings>;
    if ("global" in stored || "byPond" in stored) {
      const byPond = Object.fromEntries(
        Object.entries(stored.byPond ?? {}).map(([pondId, settings]) => [pondId, withThresholdDefaults(settings)]),
      );
      return { global: withThresholdDefaults(stored.global), byPond };
    }
    // Configuration written before scoped thresholds existed becomes the global default.
    return { global: withThresholdDefaults(stored), byPond: {} };
  } catch {
    return DEFAULT_THRESHOLD_REGISTRY;
  }
}

export function getThresholdRegistrySnapshot(): ThresholdRegistry {
  if (typeof window === "undefined") return DEFAULT_THRESHOLD_REGISTRY;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedRegistry = parseRegistry(raw);
  }
  return cachedRegistry;
}

export function getThresholdSnapshot(pondId?: string): ThresholdSettings {
  const registry = getThresholdRegistrySnapshot();
  return pondId ? registry.byPond[pondId] ?? registry.global : registry.global;
}

function subscribe(onStoreChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onStoreChange();
  };
  const handleChange = () => onStoreChange();
  window.addEventListener("storage", handleStorage);
  window.addEventListener(CHANGE_EVENT, handleChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CHANGE_EVENT, handleChange);
  };
}

function persistRegistry(registry: ThresholdRegistry): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(registry));
  cachedRaw = null;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useThresholdRegistry(): ThresholdRegistry {
  return useSyncExternalStore(subscribe, getThresholdRegistrySnapshot, () => DEFAULT_THRESHOLD_REGISTRY);
}

export function useThresholdSettings(pondId?: string): ThresholdSettings {
  const registry = useThresholdRegistry();
  return pondId ? registry.byPond[pondId] ?? registry.global : registry.global;
}

export function hasPondThresholdOverride(pondId: string, registry = getThresholdRegistrySnapshot()): boolean {
  return Boolean(registry.byPond[pondId]);
}

export function saveThresholdSettings(settings: ThresholdSettings, pondId?: string): void {
  const registry = getThresholdRegistrySnapshot();
  if (pondId) {
    persistRegistry({ ...registry, byPond: { ...registry.byPond, [pondId]: settings } });
    return;
  }
  persistRegistry({ ...registry, global: settings });
}

export function resetThresholdSettings(pondId?: string): void {
  const registry = getThresholdRegistrySnapshot();
  if (pondId) {
    const byPond = { ...registry.byPond };
    delete byPond[pondId];
    persistRegistry({ ...registry, byPond });
    return;
  }
  persistRegistry({ ...registry, global: DEFAULT_THRESHOLD_SETTINGS });
}

export function validateThresholdSettings(settings: ThresholdSettings): string[] {
  const issues: string[] = [];
  const upperLimits: [string, number, number][] = [
    ["Ammonia", settings.ammonia_normal, settings.ammonia_warning],
    ["Nitrite", settings.nitrite_normal, settings.nitrite_warning],
    ["Nitrate", settings.nitrate_normal, settings.nitrate_warning],
  ];
  upperLimits.forEach(([label, normal, warning]) => {
    if (normal < 0 || warning < 0) issues.push(`${label}: threshold tidak boleh bernilai negatif.`);
    if (normal >= warning) issues.push(`${label}: batas Normal harus lebih kecil dari batas Danger.`);
  });

  const ranges: [string, number, number, number, number][] = [
    ["pH Air", settings.ph_warning_min, settings.ph_normal_min, settings.ph_normal_max, settings.ph_warning_max],
    ["Alkali", settings.alkali_warning_min, settings.alkali_normal_min, settings.alkali_normal_max, settings.alkali_warning_max],
    ["Acid", settings.acid_warning_min, settings.acid_normal_min, settings.acid_normal_max, settings.acid_warning_max],
    ["Suhu Air", settings.temp_warning_min, settings.temp_normal_min, settings.temp_normal_max, settings.temp_warning_max],
  ];
  ranges.forEach(([label, warningMin, normalMin, normalMax, warningMax]) => {
    if (!(warningMin < normalMin && normalMin < normalMax && normalMax < warningMax)) {
      issues.push(`${label}: urutan harus Danger Min < Normal Min < Normal Max < Danger Max.`);
    }
  });

  if (settings.signal_warning < 0 || settings.signal_good > 100) {
    issues.push("Sinyal IoT: threshold harus berada pada rentang 0 sampai 100%.");
  }
  if (settings.signal_warning >= settings.signal_good) {
    issues.push("Sinyal IoT: batas sinyal lemah harus lebih kecil dari batas sinyal baik.");
  }
  return issues;
}

export function getAmmoniaStatus(value: number, settings = getThresholdSnapshot()): StatusLevel {
  if (value <= settings.ammonia_normal) return "Normal";
  if (value <= settings.ammonia_warning) return "Warning";
  return "Danger";
}

export function getNitriteStatus(value: number, settings = getThresholdSnapshot()): StatusLevel {
  if (value <= settings.nitrite_normal) return "Normal";
  if (value <= settings.nitrite_warning) return "Warning";
  return "Danger";
}

export function getNitrateStatus(value: number, settings = getThresholdSnapshot()): StatusLevel {
  if (value <= settings.nitrate_normal) return "Normal";
  if (value <= settings.nitrate_warning) return "Warning";
  return "Danger";
}

function getRangeStatus(value: number, warningMin: number, normalMin: number, normalMax: number, warningMax: number): StatusLevel {
  if (value >= normalMin && value <= normalMax) return "Normal";
  if (value >= warningMin && value <= warningMax) return "Warning";
  return "Danger";
}

export function getPhStatus(value: number, settings = getThresholdSnapshot()): StatusLevel {
  return getRangeStatus(value, settings.ph_warning_min, settings.ph_normal_min, settings.ph_normal_max, settings.ph_warning_max);
}

export function getAlkaliStatus(value: number, settings = getThresholdSnapshot()): StatusLevel {
  return getRangeStatus(value, settings.alkali_warning_min, settings.alkali_normal_min, settings.alkali_normal_max, settings.alkali_warning_max);
}

export function getAcidStatus(value: number, settings = getThresholdSnapshot()): StatusLevel {
  return getRangeStatus(value, settings.acid_warning_min, settings.acid_normal_min, settings.acid_normal_max, settings.acid_warning_max);
}

export function getTemperatureStatus(value: number, settings = getThresholdSnapshot()): StatusLevel {
  return getRangeStatus(value, settings.temp_warning_min, settings.temp_normal_min, settings.temp_normal_max, settings.temp_warning_max);
}

export function getSignalStatus(value: number, settings = getThresholdSnapshot()): StatusLevel {
  if (value >= settings.signal_good) return "Good";
  if (value >= settings.signal_warning) return "Medium";
  return "Poor";
}

function numberLabel(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function unitSuffix(unit: string): string {
  return unit ? ` ${unit}` : "";
}

export function getThresholdText(key: SensorThresholdKey, settings = getThresholdSnapshot()): ThresholdText {
  if (key === "ammonia" || key === "nitrite" || key === "nitrate") {
    const unit = "mg/L";
    const normal = key === "ammonia" ? settings.ammonia_normal : key === "nitrite" ? settings.nitrite_normal : settings.nitrate_normal;
    const warning = key === "ammonia" ? settings.ammonia_warning : key === "nitrite" ? settings.nitrite_warning : settings.nitrate_warning;
    return {
      normal: `<= ${numberLabel(normal)} ${unit}`,
      warning: `> ${numberLabel(normal)} sampai <= ${numberLabel(warning)} ${unit}`,
      danger: `> ${numberLabel(warning)} ${unit}`,
    };
  }
  if (key === "signalStrength") {
    return {
      normal: `>= ${numberLabel(settings.signal_good)}% (Baik)`,
      warning: `${numberLabel(settings.signal_warning)}% sampai < ${numberLabel(settings.signal_good)}%`,
      danger: `< ${numberLabel(settings.signal_warning)}%`,
    };
  }
  const values = key === "ph"
    ? [settings.ph_warning_min, settings.ph_normal_min, settings.ph_normal_max, settings.ph_warning_max, ""]
    : key === "alkali"
    ? [settings.alkali_warning_min, settings.alkali_normal_min, settings.alkali_normal_max, settings.alkali_warning_max, ""]
    : key === "acid"
    ? [settings.acid_warning_min, settings.acid_normal_min, settings.acid_normal_max, settings.acid_warning_max, ""]
    : [settings.temp_warning_min, settings.temp_normal_min, settings.temp_normal_max, settings.temp_warning_max, "°C"];
  const [warningMin, normalMin, normalMax, warningMax, unit] = values as [number, number, number, number, string];
  const suffix = unitSuffix(unit);
  return {
    normal: `${numberLabel(normalMin)} - ${numberLabel(normalMax)}${suffix}`,
    warning: `${numberLabel(warningMin)} - < ${numberLabel(normalMin)} / > ${numberLabel(normalMax)} - ${numberLabel(warningMax)}${suffix}`,
    danger: `< ${numberLabel(warningMin)} atau > ${numberLabel(warningMax)}${suffix}`,
  };
}

export function getThresholdReferenceLines(key: SensorThresholdKey, settings = getThresholdSnapshot()): ThresholdReferenceLine[] {
  if (key === "ammonia" || key === "nitrite" || key === "nitrate") {
    const normal = key === "ammonia" ? settings.ammonia_normal : key === "nitrite" ? settings.nitrite_normal : settings.nitrate_normal;
    const warning = key === "ammonia" ? settings.ammonia_warning : key === "nitrite" ? settings.nitrite_warning : settings.nitrate_warning;
    return [
      { value: normal, severity: "normal", label: "Batas Normal" },
      { value: warning, severity: "danger", label: "Batas Bahaya" },
    ];
  }
  if (key === "signalStrength") {
    return [
      { value: settings.signal_warning, severity: "danger", label: "Sinyal Lemah" },
      { value: settings.signal_good, severity: "normal", label: "Sinyal Baik" },
    ];
  }
  const values = key === "ph"
    ? [settings.ph_warning_min, settings.ph_normal_min, settings.ph_normal_max, settings.ph_warning_max]
    : key === "alkali"
    ? [settings.alkali_warning_min, settings.alkali_normal_min, settings.alkali_normal_max, settings.alkali_warning_max]
    : key === "acid"
    ? [settings.acid_warning_min, settings.acid_normal_min, settings.acid_normal_max, settings.acid_warning_max]
    : [settings.temp_warning_min, settings.temp_normal_min, settings.temp_normal_max, settings.temp_warning_max];
  return [
    { value: values[0], severity: "danger", label: "Min Bahaya" },
    { value: values[1], severity: "normal", label: "Min Normal" },
    { value: values[2], severity: "normal", label: "Max Normal" },
    { value: values[3], severity: "danger", label: "Max Bahaya" },
  ];
}

export const THRESHOLDS = DEFAULT_THRESHOLD_SETTINGS;
