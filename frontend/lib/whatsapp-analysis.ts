import { DASHBOARD_QUALITY_METRICS, DASHBOARD_SENSOR_METRICS, METRICS } from "./operations-types";
import type { Metric, OperationsState, Pond } from "./operations-types";
import { ANALYSIS_REASONS, METRIC_ADVICE, currentEstimate, defaultAccuracyTolerance, evaluatePairs, metricRange, sensorForecast, sensorSeries } from "./sensor-analysis";

const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
const siteOrigin = rawSiteUrl && /^https:\/\/[^/\s?#]+$/.test(rawSiteUrl) ? rawSiteUrl : "https://ebii.sivia.id";

const clean = (value: string) => value.replace(/[\r\n\t]/g, " ").slice(0, 70);
const num = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 4 });
const time = (value: string | number) => new Date(value).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + " WIB";
export function forecastHorizon(text: string): number | null {
  if (/besok|lusa|pukul|malam|sore|pagi|\bhari\b|\bminggu\b|\bbulan\b|\btahun\b/i.test(text) ||
    /(?:^|\s)-\s*\d+(?:[.,]\d+)?\s*(?:menit|mnt|minutes?|jam|hours?)\b/i.test(text)) return null;
  const durations = [...text.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(menit|mnt|minutes?|jam|hours?)\b/gi)];
  if (!durations.length) return 60;
  if (durations.length !== 1) return null;
  const minutes = Number(durations[0][1].replace(",", ".")) * (/jam|hour/i.test(durations[0][2]) ? 60 : 1);
  return Number.isInteger(minutes) && minutes >= 15 && minutes <= 360 ? minutes : null;
}

// Called only after formatBotReply has checked account membership and every requested pond ID.
export function formatBotAnalysis(state: OperationsState, ponds: Pond[], requested: Metric[], kind: "prediction" | "forecast", now: number, horizonMinutes: number | null) {
  if (kind === "forecast" && (horizonMinutes === null || !Number.isInteger(horizonMinutes) || horizonMinutes < 15 || horizonMinutes > 360))
    return "Peramalan tersedia untuk 15–360 menit ke depan. Contoh: Peramalan pH di Kolam 1 untuk 2 jam lagi. Horizon yang lebih panjang belum dapat dinilai dengan model ini.";
  const metrics: readonly Metric[] = requested.length ? requested : ["do", ...DASHBOARD_QUALITY_METRICS.filter((key) => key !== "do")];
  if (metrics.some((metric) => !DASHBOARD_SENSOR_METRICS.some((key) => key === metric)))
    return `Prediksi dan peramalan tersedia untuk suhu, pH, DO, salinitas, amonia, nitrat, nitrit, dan sinyal alat. Untuk pemakaian energi dan parameter lain, lihat ${siteOrigin}/dashboard.`;
  const data = { ...state, readings: state.readings.filter((reading) => !reading.deviceId?.startsWith("simulation-") && !/simulasi/i.test(reading.note ?? "")) };
  const sections = [kind === "prediction" ? "EBII · Prediksi saat ini\nEstimasi pada sampel terbaru, memakai riwayat sebelum sampel tersebut." :
    `EBII · Peramalan ${horizonMinutes} menit\nTarget ${time(now + horizonMinutes! * 60000)}. Proyeksi dari riwayat terbaru.`];
  const footer = `Akurasi adalah persentase uji historis dalam toleransi ±10% lebar batas kolam; bukan peluang hasil masa depan. MAE/RMSE adalah galat dalam satuan parameter (lebih kecil lebih baik). Konfirmasi kondisi dengan alat pembanding dan SOP sebelum penanganan.\nRincian: ${siteOrigin}/dashboard/ai-` + (kind === "prediction" ? "prediction" : "forecast");
  let included = 0, omitted = 0;
  for (const pond of ponds) for (const metric of metrics) {
    const conf = METRICS[metric], value = (n: number) => `${num(n)}${conf.unit ? " " + conf.unit : ""}`;
    const latestReading = data.readings.filter((reading) => reading.pondId === pond.id && Number.isFinite(reading.values[metric]) &&
      reading.values[metric]! >= conf.min && reading.values[metric]! <= conf.max && Date.parse(reading.timestamp) <= now)
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp) || Date.parse(b.receivedAt) - Date.parse(a.receivedAt))[0];
    const source = latestReading?.deviceId ?? "manual", device = data.devices.find((entry) => entry.id === source && entry.pondId === pond.id);
    const series = sensorSeries(data, pond.id, source, metric, now), latest = series.points.at(-1), limits = metricRange(pond, metric);
    const lines = [`${clean(pond.name)} · ${conf.label}${limits ? ` · batas ${num(limits.min)}–${value(limits.max)}` : " · batas belum ditetapkan"}`];
    const forecast = kind === "forecast" ? sensorForecast(series, metric, horizonMinutes!, now) : undefined;
    const result = kind === "prediction" ? currentEstimate(series, metric) : forecast?.result;
    if (!result) {
      lines.push("Belum dapat dihitung: " + (kind === "prediction" && !series.reason ? "Riwayat belum cukup untuk menguji estimasi sampel terbaru. Tunggu pengukuran tambahan." : ANALYSIS_REASONS[series.reason ?? forecast?.reason ?? "validation"]));
      if (latest) lines.push(`Terakhir tercatat ${value(latest.value)} · ${time(latest.timestamp)}.`);
    } else {
      const measured = latest!.value;
      const measuredBad = limits && (measured < limits.min || measured > limits.max);
      const projectedBad = limits && (result.predicted < limits.min || result.predicted > limits.max);
      if (kind === "prediction") lines.push(`Terukur ${value(measured)} · estimasi ${value(result.predicted)} · galat sampel ${value(Math.abs(measured - result.predicted))}.`);
      else lines.push(`Terukur ${value(measured)} → proyeksi ${value(result.predicted)}.`);
      if (result.predicted !== result.rawPredicted) lines.push("Estimasi dibatasi rentang sensor; tren mentah di luar rentang. Verifikasi data dan kondisi lapangan.");
      lines.push(!limits ? "Status belum dapat dinilai tanpa batas kolam." : measuredBad ? "PERLU PERIKSA: pengukuran terbaru di luar batas." :
        kind === "forecast" && projectedBad ? "POTENSI RISIKO: proyeksi target di luar batas." : kind === "forecast" ? "Terukur dan proyeksi target dalam batas." : "Pengukuran terbaru dalam batas.");
      const tolerance = defaultAccuracyTolerance(limits), evaluation = evaluatePairs(result.validationPairs, tolerance);
      lines.push(`Uji historis: MAE ${value(result.mae)} · RMSE ${value(result.rmse)} · ${evaluation.count} uji.`);
      lines.push(evaluation.accuracy === undefined ? "Akurasi belum tersedia: batas/toleransi belum ditetapkan." : `Akurasi ${num(evaluation.accuracy)}% dalam ±${value(tolerance!)}.`);
      lines.push(`${source === "manual" ? "Catatan manual" : clean(device?.name ?? source)} · ${time(latest!.timestamp)} · ${result.modelKind === "linear" ? "Regresi lokal" : "Model nilai terakhir"}.`);
      const advice = METRIC_ADVICE[metric];
      if (advice && limits && (measuredBad || projectedBad)) lines.push("Dasar pemeriksaan: " + ((measuredBad ? measured : result.predicted) < limits.min ? advice.low : advice.high));
    }
    const section = lines.join("\n");
    if (sections.join("\n\n").length + section.length + footer.length + 220 > 3600) { omitted++; continue; }
    sections.push(section); included++;
  }
  if (omitted) sections.push(`${omitted} rincian lainnya tersedia di dashboard. Tanyakan satu parameter/nama kolam, misalnya: Peramalan pH di ${clean(ponds[0]?.name ?? "Kolam 1")} untuk 1 jam lagi.`);
  if (!included) sections.push("Belum ada analisis yang dapat ditampilkan. Periksa data terbaru di dashboard.");
  sections.push(footer);
  return sections.join("\n\n");
}
