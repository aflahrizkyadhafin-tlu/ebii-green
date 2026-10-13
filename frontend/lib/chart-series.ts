import type { Metric, Reading } from "./operations-types";

/** Keep real extrema across the entire period; never average away a sensor spike. */
export function chartSeries(readings: Reading[], pondId: string, sourceId: string, metric: Metric, view: "realtime" | "history") {
  const sorted = readings.filter((row) => row.pondId === pondId && (row.deviceId ?? "manual") === sourceId &&
    Number.isFinite(row.values[metric]) && Number.isFinite(Date.parse(row.timestamp)))
    .map((row) => ({ row, at: Date.parse(row.timestamp) })).sort((a, b) => a.at - b.at);
  const rawCount = sorted.length;
  if (view === "realtime") return { rows: sorted.slice(-200).map((item) => item.row), rawCount };
  if (rawCount <= 400) return { rows: sorted.map((item) => item.row), rawCount };
  const first = sorted[0].at, span = sorted.at(-1)!.at - first;
  const buckets = new Map<number, { min: number; max: number }>();
  for (let i = 1; i < sorted.length - 1; i++) {
    const key = span ? Math.min(198, Math.floor((sorted[i].at - first) / span * 199)) : 0;
    const bucket = buckets.get(key);
    if (!bucket) buckets.set(key, { min: i, max: i });
    else {
      if (sorted[i].row.values[metric]! < sorted[bucket.min].row.values[metric]!) bucket.min = i;
      if (sorted[i].row.values[metric]! > sorted[bucket.max].row.values[metric]!) bucket.max = i;
    }
  }
  const indices = new Set([0, sorted.length - 1]);
  for (const bucket of buckets.values()) { indices.add(bucket.min); indices.add(bucket.max); }
  return { rows: [...indices].sort((a, b) => a - b).map((index) => sorted[index].row), rawCount };
}
