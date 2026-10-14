import type { Metric, Reading } from "./operations-types";
export const NITROGEN: Metric[] = ["ammonia", "nitrate", "nitrite"];
export const WATER_CONDITIONS: Metric[] = ["temperature", "ph", "do", "salinity"];
export const ELECTRICAL_LOAD: Metric[] = ["current", "power"];
export const ELECTRICAL_CONDITIONS: Metric[] = ["voltage", "powerFactor", "frequently"];

export function separateNitrate(readings: Reading[]) {
  const maximum = (metric: Metric) => readings.reduce((max, row) => Number.isFinite(row.values[metric]) ? Math.max(max, Math.abs(row.values[metric]!)) : max, 0);
  const small = Math.max(maximum("ammonia"), maximum("nitrite"));
  return maximum("nitrate") > 0 && (small === 0 || maximum("nitrate") > small * 10);
}
export type EnergyBucket = { at: number; kwh: number; coveredHours: number; estimated: boolean };
export function meterConsumption(readings: Reading[], pondId: string, sourceId: string, from: number, to: number, period: "hour" | "day") {
  const step = period === "hour" ? 3600000 : 86400000, offset = 7 * 3600000;
  const start = (at: number) => Math.floor((at + offset) / step) * step - offset;
  const valid = readings.filter((row) => row.pondId === pondId && (row.deviceId ?? "manual") === sourceId &&
    Number.isFinite(row.values.energy) && row.values.energy! >= 0 && Number.isFinite(Date.parse(row.timestamp)))
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.receivedAt.localeCompare(b.receivedAt));
  const unique = new Map(valid.map((row) => [Date.parse(row.timestamp), row]));
  const rows = [...unique.values()].filter((row) => Date.parse(row.timestamp) >= from && Date.parse(row.timestamp) <= to);
  const buckets = new Map<number, EnergyBucket>();
  let total = 0, resets = 0, coveredHours = 0, estimatedIntervals = 0;
  for (let i = 1; i < rows.length; i++) {
    const a = Date.parse(rows[i - 1].timestamp), b = Date.parse(rows[i].timestamp);
    const delta = rows[i].values.energy! - rows[i - 1].values.energy!;
    if (delta < 0) { resets++; continue; }
    if (b <= a) continue;
    total += delta; coveredHours += (b - a) / 3600000;
    const estimated = start(a) !== start(b - 1);
    if (estimated) estimatedIntervals++;
    for (let cursor = a; cursor < b;) {
      const at = start(cursor), end = Math.min(b, at + step);
      const bucket = buckets.get(at) ?? { at, kwh: 0, coveredHours: 0, estimated: false };
      // Cumulative readings prove the interval total; cross-boundary timing requires an explicit allocation assumption.
      bucket.kwh += delta * (end - cursor) / (b - a);
      bucket.coveredHours += (end - cursor) / 3600000; bucket.estimated ||= estimated;
      buckets.set(at, bucket); cursor = end;
    }
  }
  return { buckets: [...buckets.values()], total, coveredHours, resets, estimatedIntervals, latest: rows.at(-1) };
}
