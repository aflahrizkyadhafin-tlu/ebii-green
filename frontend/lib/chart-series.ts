import type { Metric, Reading } from "./operations-types";

/** Keep real extrema across the entire period; never average away a sensor spike. */
export function chartSeries(readings: Reading[], pondId: string, sourceId: string, metric: Metric, view: "realtime" | "history", range?: [number, number]) {
  const sorted = readings.filter((row) => row.pondId === pondId && (row.deviceId ?? "manual") === sourceId &&
    Number.isFinite(row.values[metric]) && Number.isFinite(Date.parse(row.timestamp)) &&
    (!range || Date.parse(row.timestamp) >= range[0] && Date.parse(row.timestamp) <= range[1]))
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

export function metricChartRows(readings: Reading[], pondId: string, sourceId: string, metrics: Metric[], view: "realtime" | "history", range: [number, number]) {
  const selected = metrics.flatMap((metric) => chartSeries(readings, pondId, sourceId, metric, view, range).rows);
  const unique = [...new Map(selected.map((row) => [row.id, row])).values()]
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) || a.receivedAt.localeCompare(b.receivedAt));
  const rows: Record<string, number>[] = [];
  for (const reading of unique) {
    const at = Date.parse(reading.timestamp);
    let row = rows.at(-1);
    const conflict = row && metrics.some((metric) => Number.isFinite(reading.values[metric]) && row![metric] !== undefined && row![metric] !== reading.values[metric]);
    // Join simultaneous parameter fragments, but retain conflicting original measurements as separate points.
    if (!row || row.at !== at || conflict) { row = { at }; rows.push(row); }
    for (const metric of metrics) if (Number.isFinite(reading.values[metric])) row[metric] = reading.values[metric]!;
  }
  return rows;
}
