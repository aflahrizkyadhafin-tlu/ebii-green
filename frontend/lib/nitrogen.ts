import type { Reading } from "./operations-types";

export function nitrogenValues(reading?: Pick<Reading, "values"> & { nitrogen?: Pick<NonNullable<Reading["nitrogen"]>, "ammoniaForm"> }) {
  const values = reading?.values ?? {};
  const result: {
    nitrateN?: number; nitriteN?: number; nh3?: number; nh3N?: number; tan?: number;
    fraction?: number; reason?: string; assumedFreshwater: boolean;
  } = { assumedFreshwater: values.salinity === undefined };
  if (values.nitrate !== undefined) result.nitrateN = values.nitrate * 14 / 62;
  if (values.nitrite !== undefined) result.nitriteN = values.nitrite * 14 / 46;
  const form = reading?.nitrogen?.ammoniaForm;
  if (values.ammonia === undefined || !form || form === "unknown") {
    result.reason = "Jenis amonia belum dikonfigurasi pada perangkat.";
    return result;
  }
  if (form === "nh3") {
    result.nh3 = values.ammonia;
    result.nh3N = values.ammonia * 14 / 17;
  } else result.tan = values.ammonia;
  const { ph, temperature, salinity = 0 } = values;
  if (ph === undefined || temperature === undefined) {
    result.reason = "pH dan suhu harus tersedia pada paket amonia yang sama.";
    return result;
  }
  const saline = salinity >= 5;
  if (ph < 6 || ph > 10 || temperature < 0 || temperature > 50 ||
      saline && (salinity > 35 || temperature < 5 || temperature > 35 || ph < 7.8 || ph > 8.3)) {
    result.reason = "pH, suhu, atau salinitas berada di luar rentang metode kesetimbangan.";
    return result;
  }
  // Florida DEP SOP, Appendix III. Nitrogen masses use the same basis throughout.
  const ionicStrength = 19.9273 * salinity / (1000 - 1.005109 * salinity);
  const pKa = 0.0901821 + 2729.92 / (273.2 + temperature) + (0.1552 - 0.0003142 * temperature) * ionicStrength;
  result.fraction = 1 / (1 + 10 ** (pKa - ph));
  if (form === "nh3") result.tan = result.nh3N! / result.fraction;
  else {
    result.nh3N = result.tan! * result.fraction;
    result.nh3 = result.nh3N * 17 / 14;
  }
  return result;
}
