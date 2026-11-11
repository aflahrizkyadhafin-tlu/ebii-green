import { METRICS, deviceHealth } from "./operations-types";
import type { AIRun, ForecastPair, Metric, Pond, Reading, Snapshot } from "./operations-types";

export type AnalysisPoint = { timestamp: string; value: number };
export const ANALYSIS_REASONS = {
  missing: "Belum ada pengukuran valid dari sumber ini.",
  disabled: "Monitoring kolam atau perangkat sedang nonaktif.",
  stale: "Pembacaan parameter sudah tidak segar. Perbarui pengukuran sebelum analisis.",
  temporary: "Amonia memakai nilai sementara aplikasi. Analisis menunggu pengukuran alat yang tersedia.",
  samples: "Analisis memerlukan sedikitnya 6 titik waktu dari sumber yang sama.",
  span: "Rentang pengukuran minimal 5 menit agar tren dapat dinilai.",
  validation: "Riwayat belum cukup untuk menguji horizon ini. Pilih horizon lebih pendek atau tunggu data tambahan.",
} as const;
type Reason = keyof typeof ANALYSIS_REASONS;
export type SensorSeries = {
  points: AnalysisPoint[];
  rawCount: number;
  sampleMinutes: number;
  reason?: Reason;
};
export function metricRange(pond: Pond, metric: Metric) {
  return metric === "ph" ? { min: pond.phMin, max: pond.phMax } :
    metric === "do" ? { min: pond.doMin, max: pond.doMax } :
    metric === "temperature" ? { min: pond.temperatureMin, max: pond.temperatureMax } : pond.qualityLimits?.[metric];
}
export function rangeStatus(value: number, range?: { min: number; max: number }) {
  return !range ? "Belum ada batas" : value < range.min || value > range.max ? "Danger" : "Normal";
}

export function sensorSeries(
  data: Pick<Snapshot, "ponds" | "devices" | "readings">,
  pondId: string, sourceId: string, metric: Metric, now: number,
  segment: "latest" | "longest" = "latest",
): SensorSeries {
  const pond = data.ponds.find((p) => p.id === pondId);
  const device = data.devices.find((d) => d.id === sourceId && d.pondId === pondId);
  const latestAmmonia = metric === "ammonia" ? data.readings.filter((r) => r.pondId === pondId &&
    (r.deviceId ?? "manual") === sourceId && r.values.ammonia !== undefined && Date.parse(r.timestamp) <= now)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0] : undefined;
  if (latestAmmonia?.nitrogen?.temporary && segment === "latest")
    return { points: [], rawCount: 0, sampleMinutes: 1, reason: "temporary" };
  const raw = data.readings.filter((r) => {
    const at = Date.parse(r.timestamp), value = r.values[metric];
    if (metric === "ammonia" && r.nitrogen?.temporary) return false;
    const calibrationAt = metric === "nitrite" ? device?.calibration?.nitrite?.at ?? device?.nitrogen?.updatedAt : device?.nitrogen?.updatedAt;
    if ((metric === "ammonia" || metric === "nitrite") && calibrationAt && r.timestamp < calibrationAt) return false;
    return r.pondId === pondId && (r.deviceId ?? "manual") === sourceId &&
      at <= now && at >= now - 24 * 3600000 && typeof value === "number" &&
      Number.isFinite(value) && value >= METRICS[metric].min && value <= METRICS[metric].max;
  }).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const result: SensorSeries = { points: [], rawCount: raw.length, sampleMinutes: 1 };
  if (!pond || !raw.length) return { ...result, reason: "missing" };
  const firstAt = Date.parse(raw[0].timestamp), lastAt = Date.parse(raw.at(-1)!.timestamp);
  const bucketMs = Math.max(60000, Math.ceil((lastAt - firstAt) / 240 / 60000) * 60000);
  result.sampleMinutes = bucketMs / 60000;
  const buckets = new Map<number, AnalysisPoint>();
  for (const reading of raw)
    buckets.set(Math.floor((Date.parse(reading.timestamp) - firstAt) / bucketMs),
      { timestamp: reading.timestamp, value: reading.values[metric]! });
  result.points = [...buckets.values()];
  // Never fit across an outage; retrospective evaluation can use an earlier continuous segment.
  const gapMs = Math.max(3 * bucketMs, (device?.offlineAfterSeconds ?? 900) * 1000);
  const segments: AnalysisPoint[][] = [];
  for (const point of result.points) {
    const previous = segments.at(-1)?.at(-1);
    if (!previous || Date.parse(point.timestamp) - Date.parse(previous.timestamp) > gapMs) segments.push([]);
    segments.at(-1)!.push(point);
  }
  result.points = segment === "longest" ? segments.reduce((best, item) => item.length >= best.length ? item : best, []) : segments.at(-1)!;
  const selectedLastAt = Date.parse(result.points.at(-1)!.timestamp);
  if (!pond.monitoringEnabled || (sourceId !== "manual" && !device?.enabled)) result.reason = "disabled";
  else if (now - selectedLastAt > (device?.staleAfterSeconds ?? 900) * 1000 ||
      (device && deviceHealth(device, now) !== "online")) result.reason = "stale";
  else if (result.points.length < 6) result.reason = "samples";
  else if (selectedLastAt - Date.parse(result.points[0].timestamp) < 5 * 60000) result.reason = "span";
  return result;
}

function fit(points: AnalysisPoint[]) {
  const origin = Date.parse(points[0].timestamp);
  const xs = points.map((p) => (Date.parse(p.timestamp) - origin) / 3600000);
  const mx = xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const my = points.reduce((sum, p) => sum + p.value, 0) / points.length;
  const denominator = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
  const slope = denominator ? xs.reduce((sum, x, i) => sum + (x - mx) * (points[i].value - my), 0) / denominator : 0;
  return { slope, predict: (at: number) => my + slope * ((at - origin) / 3600000 - mx) };
}
export type Projection = {
  predicted: number;
  rawPredicted: number;
  latest: number;
  modelKind: "linear" | "persistence";
  mae: number;
  rmse: number;
  validationPairs: ForecastPair[];
  linearMae: number;
  baselineMae: number;
  validationCount: number;
  slopePerHour: number;
  predict: (at: number) => number;
};
function project(series: SensorSeries, metric: Metric, targetAt: number, horizonMs: number): Projection | undefined {
  if (series.reason) return;
  const points = series.points, tolerance = series.sampleMinutes * 60000 * 1.5;
  const times = points.map((point) => Date.parse(point.timestamp));
  const origins: { index: number; target: AnalysisPoint }[] = [];
  let nearest = 4;
  for (let i = 3; i < points.length - 1; i++) {
    const expected = times[i] + horizonMs;
    if (expected > times.at(-1)!) continue;
    nearest = Math.max(nearest, i + 1);
    while (nearest + 1 < times.length && Math.abs(times[nearest + 1] - expected) < Math.abs(times[nearest] - expected)) nearest++;
    if (Math.abs(times[nearest] - expected) <= tolerance) origins.push({ index: i, target: points[nearest] });
  }
  const tests = origins.slice(-12);
  if (tests.length < 3) return;
  const conf = METRICS[metric];
  const bound = (value: number) => Math.max(conf.min, Math.min(conf.max, value));
  let linearError = 0, baselineError = 0;
  const results: (ForecastPair & { linear: number })[] = [];
  for (const { index, target } of tests) {
    const train = points.slice(Math.max(0, index - 59), index + 1);
    const linear = bound(fit(train).predict(times[index] + horizonMs)), baseline = train.at(-1)!.value;
    linearError += Math.abs(linear - target.value);
    baselineError += Math.abs(baseline - target.value);
    results.push({ originAt: points[index].timestamp, targetAt: new Date(times[index] + horizonMs).toISOString(),
      actualAt: target.timestamp, predicted: linear, actual: target.value, baseline, linear });
  }
  const linearMae = linearError / tests.length, baselineMae = baselineError / tests.length;
  const modelKind = linearMae < baselineMae ? "linear" : "persistence";
  const validationPairs = results.map(({ linear, ...pair }) => ({ ...pair, predicted: modelKind === "linear" ? linear : pair.baseline! }));
  const rmse = Math.sqrt(validationPairs.reduce((sum, pair) => sum + (pair.predicted - pair.actual) ** 2, 0) / validationPairs.length);
  const model = fit(points.slice(-60)), latest = points.at(-1)!.value;
  const predict = (at: number) => modelKind === "linear" ? model.predict(at) : latest;
  const rawPredicted = predict(targetAt);
  return { predicted: bound(rawPredicted), rawPredicted, latest, modelKind, linearMae, baselineMae, rmse, validationPairs,
    mae: modelKind === "linear" ? linearMae : baselineMae, validationCount: tests.length, slopePerHour: model.slope,
    predict: (at) => bound(predict(at)) };
}

export function historicalValidation(series: SensorSeries, metric: Metric, horizonMinutes?: number) {
  if (series.points.length < 7 || (series.reason && !["stale", "disabled"].includes(series.reason))) return;
  const points = horizonMinutes === undefined ? series.points.slice(0, -1) : series.points;
  const latestAt = Date.parse(points.at(-1)!.timestamp);
  const horizon = horizonMinutes === undefined
    ? Date.parse(series.points.at(-1)!.timestamp) - latestAt : horizonMinutes * 60000;
  if (!Number.isFinite(horizon) || horizon <= 0 || (horizonMinutes !== undefined && (!Number.isInteger(horizonMinutes) || horizonMinutes < 15 || horizonMinutes > 360))) return;
  return project({ ...series, points, reason: undefined }, metric, latestAt + horizon, horizon);
}

export function evaluatePairs(pairs: Pick<ForecastPair, "predicted" | "actual">[], tolerance?: number) {
  const errors = pairs.filter((pair) => Number.isFinite(pair.predicted) && Number.isFinite(pair.actual))
    .map((pair) => ({ error: Math.abs(pair.predicted - pair.actual), scale: Math.max(1, Math.abs(pair.predicted), Math.abs(pair.actual)) }))
    .filter((pair) => Number.isFinite(pair.error));
  const count = errors.length;
  const hasTolerance = tolerance !== undefined && Number.isFinite(tolerance) && tolerance >= 0;
  const hits = hasTolerance ? errors.filter((pair) => pair.error <= tolerance! + Number.EPSILON * pair.scale * 4).length : undefined;
  return { count, mae: count ? errors.reduce((sum, pair) => sum + pair.error, 0) / count : undefined,
    rmse: count ? Math.sqrt(errors.reduce((sum, pair) => sum + pair.error ** 2, 0) / count) : undefined,
    hits, accuracy: count >= 3 && hits !== undefined ? hits / count * 100 : undefined };
}

export function defaultAccuracyTolerance(limits?: { min: number; max: number }) {
  return limits && Number.isFinite(limits.min) && Number.isFinite(limits.max) && limits.max > limits.min
    ? Number(((limits.max - limits.min) * 0.1).toPrecision(12)) : undefined;
}

export function forecastOutcomePair(run: AIRun): ForecastPair | undefined {
  const created = Date.parse(run.createdAt), target = Date.parse(run.targetAt), actual = Date.parse(run.actualAt ?? "");
  const windowMinutes = run.sampleMinutes ?? 15;
  if (!Number.isFinite(run.actual) || !Number.isFinite(run.predicted) || !Number.isFinite(created) || !Number.isFinite(target) ||
      !Number.isFinite(windowMinutes) || windowMinutes <= 0 || !Number.isFinite(actual) || target <= created || actual < target ||
      actual - target > Math.min(900, Math.max(60, windowMinutes * 60)) * 1000) return;
  return { originAt: run.createdAt, targetAt: run.targetAt, actualAt: run.actualAt!, predicted: run.predicted, actual: run.actual!, baseline: run.latest };
}

export function currentEstimate(series: SensorSeries, metric: Metric) {
  if (series.reason || series.points.length < 7) return;
  const latest = series.points.at(-1)!;
  const history = { ...series, points: series.points.slice(0, -1) };
  const interval = Date.parse(latest.timestamp) - Date.parse(history.points.at(-1)!.timestamp);
  const estimate = project(history, metric, Date.parse(latest.timestamp), interval);
  return estimate ? { ...estimate, timestamp: latest.timestamp, actual: latest.value, error: Math.abs(estimate.predicted - latest.value) } : undefined;
}

export function sensorForecast(series: SensorSeries, metric: Metric, horizonMinutes: number, now: number) {
  if (series.reason) return { reason: series.reason };
  if (!Number.isInteger(horizonMinutes) || horizonMinutes < 15 || horizonMinutes > 360)
    return { reason: "validation" as const };
  const latestAt = Date.parse(series.points.at(-1)!.timestamp), target = now + horizonMinutes * 60000;
  const result = project(series, metric, target, target - latestAt);
  if (!result) return { reason: "validation" as const };
  const points = Array.from({ length: 7 }, (_, i) => {
    const at = i === 0 ? latestAt : now + horizonMinutes * 60000 * i / 6;
    return { timestamp: new Date(at).toISOString(), value: result.predict(at) };
  });
  return { result: { ...result, targetAt: new Date(target).toISOString(), points } };
}

export function matchesForecastActual(run: AIRun, reading: Reading) {
  if (run.metric === "ammonia" && reading.nitrogen?.temporary) return false;
  const at = Date.parse(reading.timestamp), target = Date.parse(run.targetAt);
  const distance = at - target;
  return reading.pondId === run.pondId && reading.deviceId === run.deviceId &&
    Number.isFinite(reading.values[run.metric]) && at > Date.parse(run.createdAt) &&
    distance >= 0 && distance <= Math.min(900, Math.max(60, (run.sampleMinutes ?? 15) * 60)) * 1000 &&
    (!run.actualAt || Date.parse(run.actualAt) < target || distance < Math.abs(Date.parse(run.actualAt) - target));
}

export const METRIC_ADVICE: Partial<Record<Metric, { low: string; high: string; check: string }>> = {
  do: { low: "Periksa aerasi, pasokan listrik, dan sirkulasi air segera sesuai SOP.", high: "Konfirmasi pembacaan DO dan kondisi aerasi dengan alat pembanding.", check: "Catat DO pagi dan sore serta perubahan perilaku ikan." },
  ph: { low: "Periksa pH pagi dan sore, sumber air, serta alkalinitas sebelum penanganan.", high: "Periksa kenaikan pH siang hari, kepadatan plankton, dan sumber air.", check: "Gunakan pH meter pembanding dan catat perubahan sesuai SOP." },
  temperature: { low: "Periksa suhu dengan termometer pembanding dan perubahan cuaca.", high: "Periksa suhu, kedalaman air, paparan matahari, dan kecukupan oksigen.", check: "Catat suhu pada beberapa waktu dan lokasi pengukuran." },
  ammonia: { low: "Konfirmasi kalibrasi dan hasil pengukuran nitrogen.", high: "Periksa sisa pakan, bahan organik, dan fungsi biofilter; evaluasi pakan bersama petugas.", check: "Pastikan alat melaporkan NH₃ atau TAN dan cocokkan dengan pH, suhu, serta batas SOP." },
  nitrite: { low: "Konfirmasi kalibrasi dan hasil pengukuran nitrogen.", high: "Periksa biofilter, beban pakan, dan DO; konfirmasi nitrit dengan uji pembanding.", check: "Pastikan satuan NO₂ atau NO₂-N sesuai SOP sebelum mengambil tindakan." },
  nitrate: { low: "Konfirmasi kalibrasi dan hasil pengukuran nitrogen.", high: "Periksa akumulasi limbah dan pengelolaan air atau biofilter sesuai SOP.", check: "Pastikan satuan NO₃ atau NO₃-N sesuai SOP dan catat tren beberapa pengukuran." },
  salinity: { low: "Periksa sumber air, hujan, dan perubahan salinitas terhadap SOP kolam.", high: "Cocokkan salinitas dengan strain nila, aklimatisasi, dan target SOP kolam.", check: "Konfirmasi dengan refraktometer atau alat pembanding; hindari perubahan salinitas mendadak." },
  signalDbm: { low: "Periksa posisi antena, jarak akses jaringan, catu daya, dan gangguan sinyal.", high: "Konfirmasi satuan RSSI dBm serta kalibrasi pembacaan logger.", check: "Periksa waktu paket terakhir dan stabilitas koneksi perangkat." },
};
