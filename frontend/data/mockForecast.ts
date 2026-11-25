import type { PondInfo } from "@/data/mockSensors";

export interface DayForecast {
  day: string;        // "Hari ini", "Besok", etc.
  date: string;       // "26 Mei"
  ammonia: number;
  ammoniaConf: number; // confidence %
  ph: number;
  temperature: number;
  nitrate: number;
  alkali: number;
  acid: number;
  riskLevel: "Normal" | "Warning" | "Danger";
  trend: "improving" | "stable" | "worsening";
  note: string;
}

export interface PondForecast {
  pondId: string;
  pondName: string;
  forecast: DayForecast[];
}

// Generate dates relative to 2026-05-26
function date(offsetDays: number): string {
  const d = new Date("2026-05-26");
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

const DAY_LABELS = ["Hari ini", "Besok", "+2 Hari", "+3 Hari", "+4 Hari", "+5 Hari"];

export const POND_FORECASTS: PondForecast[] = [
  {
    pondId: "pond-001",
    pondName: "Tambak Sekuro A",
    forecast: [
      { day: DAY_LABELS[0], date: date(0), ammonia: 0.42, ammoniaConf: 95, ph: 7.6, temperature: 29.4, nitrate: 12.5, alkali: 7.6, acid: 7.0, riskLevel: "Normal",  trend: "stable",     note: "Kondisi stabil, aerator berjalan optimal." },
      { day: DAY_LABELS[1], date: date(1), ammonia: 0.47, ammoniaConf: 90, ph: 7.5, temperature: 29.8, nitrate: 13.2, alkali: 7.5, acid: 7.0, riskLevel: "Normal",  trend: "stable",     note: "Amonia sedikit meningkat, perlu pantau pakan." },
      { day: DAY_LABELS[2], date: date(2), ammonia: 0.54, ammoniaConf: 84, ph: 7.4, temperature: 30.2, nitrate: 14.8, alkali: 7.4, acid: 6.9, riskLevel: "Warning", trend: "worsening",  note: "Forecast menunjukkan amonia mendekati batas - kurangi pakan 10%." },
      { day: DAY_LABELS[3], date: date(3), ammonia: 0.49, ammoniaConf: 80, ph: 7.5, temperature: 30.0, nitrate: 13.9, alkali: 7.5, acid: 7.0, riskLevel: "Warning", trend: "improving",  note: "Jika intervensi dilakukan, forecast amonia menurun." },
      { day: DAY_LABELS[4], date: date(4), ammonia: 0.41, ammoniaConf: 76, ph: 7.6, temperature: 29.6, nitrate: 12.8, alkali: 7.6, acid: 7.1, riskLevel: "Normal",  trend: "improving",  note: "Kondisi kembali normal dengan tindakan tepat." },
      { day: DAY_LABELS[5], date: date(5), ammonia: 0.38, ammoniaConf: 71, ph: 7.7, temperature: 29.4, nitrate: 12.0, alkali: 7.7, acid: 7.1, riskLevel: "Normal",  trend: "stable",     note: "Forecast kondisi prima jika pola saat ini dipertahankan." },
    ],
  },
  {
    pondId: "pond-002",
    pondName: "Tambak Sekuro B",
    forecast: [
      { day: DAY_LABELS[0], date: date(0), ammonia: 0.88, ammoniaConf: 95, ph: 7.0, temperature: 28.6, nitrate: 24.0, alkali: 6.8, acid: 6.5, riskLevel: "Warning", trend: "worsening",  note: "Amonia dan acid di batas kritis — intervensi segera diperlukan." },
      { day: DAY_LABELS[1], date: date(1), ammonia: 1.15, ammoniaConf: 88, ph: 6.7, temperature: 29.1, nitrate: 26.5, alkali: 6.5, acid: 6.2, riskLevel: "Danger",  trend: "worsening",  note: "Tanpa tindakan, forecast amonia melebihi 1.0 mg/L." },
      { day: DAY_LABELS[2], date: date(2), ammonia: 0.95, ammoniaConf: 78, ph: 6.8, temperature: 29.0, nitrate: 24.8, alkali: 6.7, acid: 6.4, riskLevel: "Warning", trend: "improving",  note: "Dengan penggantian air 20%, proyeksi membaik." },
      { day: DAY_LABELS[3], date: date(3), ammonia: 0.72, ammoniaConf: 74, ph: 7.0, temperature: 28.8, nitrate: 22.0, alkali: 6.9, acid: 6.6, riskLevel: "Warning", trend: "improving",  note: "Tren perbaikan berlanjut jika aerasi dipertahankan 24 jam." },
      { day: DAY_LABELS[4], date: date(4), ammonia: 0.55, ammoniaConf: 69, ph: 7.2, temperature: 28.5, nitrate: 19.5, alkali: 7.1, acid: 6.8, riskLevel: "Warning", trend: "improving",  note: "Mendekati batas normal, pantau ketat." },
      { day: DAY_LABELS[5], date: date(5), ammonia: 0.42, ammoniaConf: 64, ph: 7.4, temperature: 28.2, nitrate: 17.0, alkali: 7.3, acid: 7.0, riskLevel: "Normal",  trend: "stable",     note: "Forecast kembali normal dalam 5-6 hari dengan intervensi." },
    ],
  },
  {
    pondId: "pond-003",
    pondName: "Tambak Sekuro C",
    forecast: [
      { day: DAY_LABELS[0], date: date(0), ammonia: 0.30, ammoniaConf: 96, ph: 8.0, temperature: 28.2, nitrate: 9.5, alkali: 8.2, acid: 7.3, riskLevel: "Normal", trend: "stable",    note: "Kondisi prima, pertahankan manajemen saat ini." },
      { day: DAY_LABELS[1], date: date(1), ammonia: 0.31, ammoniaConf: 93, ph: 8.0, temperature: 28.4, nitrate: 9.8, alkali: 8.2, acid: 7.3, riskLevel: "Normal", trend: "stable",    note: "Semua parameter dalam rentang optimal." },
      { day: DAY_LABELS[2], date: date(2), ammonia: 0.33, ammoniaConf: 88, ph: 7.9, temperature: 28.7, nitrate: 10.2, alkali: 8.1, acid: 7.2, riskLevel: "Normal", trend: "stable",   note: "Sedikit peningkatan nitrate, masih aman." },
      { day: DAY_LABELS[3], date: date(3), ammonia: 0.34, ammoniaConf: 83, ph: 7.9, temperature: 29.0, nitrate: 10.8, alkali: 8.0, acid: 7.2, riskLevel: "Normal", trend: "stable",   note: "Forecast menunjukkan pola stabil berlanjut." },
      { day: DAY_LABELS[4], date: date(4), ammonia: 0.36, ammoniaConf: 78, ph: 7.8, temperature: 29.2, nitrate: 11.2, alkali: 8.0, acid: 7.1, riskLevel: "Normal", trend: "stable",   note: "Tetap pantau suhu jika memasuki siang hari." },
      { day: DAY_LABELS[5], date: date(5), ammonia: 0.37, ammoniaConf: 73, ph: 7.8, temperature: 29.4, nitrate: 11.5, alkali: 7.9, acid: 7.1, riskLevel: "Normal", trend: "stable",   note: "Proyeksi jangka 5 hari tetap normal." },
    ],
  },
];

export function getForecastForPond(pondId: string, pond?: PondInfo): PondForecast | undefined {
  const existing = POND_FORECASTS.find((item) => item.pondId === pondId);
  if (existing) return pond ? { ...existing, pondName: pond.name } : existing;
  if (!pond) return undefined;
  return {
    pondId: pond.id,
    pondName: pond.name,
    forecast: POND_FORECASTS[2].forecast.map((day) => ({ ...day })),
  };
}

export function getForecastsForPonds(ponds: PondInfo[]): PondForecast[] {
  return ponds.map((pond) => getForecastForPond(pond.id, pond)).filter((forecast): forecast is PondForecast => Boolean(forecast));
}

// Aggregate: best/worst risk per day across all ponds
export function getSystemForecastSummary(forecasts: PondForecast[] = POND_FORECASTS): { date: string; dangerCount: number; warningCount: number; normalCount: number }[] {
  const days = 6;
  return Array.from({ length: days }, (_, i) => {
    const dayForecasts = forecasts.map((p) => p.forecast[i]).filter((day): day is DayForecast => Boolean(day));
    return {
      date: dayForecasts[0]?.date ?? "",
      dangerCount:  dayForecasts.filter((d) => d.riskLevel === "Danger").length,
      warningCount: dayForecasts.filter((d) => d.riskLevel === "Warning").length,
      normalCount:  dayForecasts.filter((d) => d.riskLevel === "Normal").length,
    };
  });
}
