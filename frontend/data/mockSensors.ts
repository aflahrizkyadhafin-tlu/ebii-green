export interface SensorReading {
  pondId: string;
  pondName: string;
  timestamp: string;
  ammonia: number;
  nitrite: number;
  nitrate: number;
  alkali: number;
  acid: number;
  signalStrength: number;
  temperature: number;
  ph: number;
  aeratorStatus: "ON" | "OFF";
  riskStatus: "Normal" | "Warning" | "Danger";
}

export interface PondInfo {
  id: string;
  name: string;
  location: string;
  area: string;
  owner: string;
  userId: string;
}

export const PONDS: PondInfo[] = [
  { id: "pond-001", name: "Tambak Sekuro A", location: "Jepara, Jawa Tengah", area: "2.5 ha", owner: "Budi Santoso",  userId: "user-002" },
  { id: "pond-002", name: "Tambak Sekuro B", location: "Jepara, Jawa Tengah", area: "1.8 ha", owner: "Siti Rahayu",   userId: "user-003" },
  { id: "pond-003", name: "Tambak Sekuro C", location: "Jepara, Jawa Tengah", area: "3.1 ha", owner: "Ahmad Fauzi",   userId: "user-004" },
];

function makeReading(
  pondId: string,
  pondName: string,
  hoursAgo: number,
  ammonia: number,
  nitrite: number,
  nitrate: number,
  alkali: number,
  acid: number,
  signal: number,
  temp: number,
  ph: number,
  aerator: "ON" | "OFF",
  risk: "Normal" | "Warning" | "Danger"
): SensorReading {
  const d = new Date("2026-05-26T08:00:00");
  d.setHours(d.getHours() - hoursAgo);
  return {
    pondId, pondName,
    timestamp: d.toISOString(),
    ammonia, nitrite, nitrate, alkali, acid,
    signalStrength: signal,
    temperature: temp,
    ph,
    aeratorStatus: aerator,
    riskStatus: risk,
  };
}

export const SENSOR_HISTORY: SensorReading[] = [
  // ── Tambak Sekuro A (12 jam terakhir) — kondisi normal menuju sedikit waspada ──
  makeReading("pond-001", "Tambak Sekuro A", 11, 0.32, 0.12, 10.5, 7.8, 7.0, 89, 28.2, 7.5, "ON",  "Normal"),
  makeReading("pond-001", "Tambak Sekuro A", 10, 0.35, 0.14, 11.2, 7.8, 7.0, 87, 28.5, 7.6, "ON",  "Normal"),
  makeReading("pond-001", "Tambak Sekuro A",  9, 0.38, 0.15, 12.0, 7.7, 7.0, 88, 28.8, 7.6, "ON",  "Normal"),
  makeReading("pond-001", "Tambak Sekuro A",  8, 0.41, 0.16, 12.4, 7.7, 7.1, 86, 29.1, 7.6, "ON",  "Normal"),
  makeReading("pond-001", "Tambak Sekuro A",  7, 0.42, 0.18, 12.5, 7.6, 7.1, 87, 29.4, 7.6, "ON",  "Normal"),
  makeReading("pond-001", "Tambak Sekuro A",  6, 0.45, 0.19, 13.1, 7.6, 7.1, 85, 29.7, 7.7, "ON",  "Normal"),
  makeReading("pond-001", "Tambak Sekuro A",  5, 0.48, 0.20, 13.8, 7.5, 7.2, 84, 30.0, 7.7, "ON",  "Normal"),
  makeReading("pond-001", "Tambak Sekuro A",  4, 0.52, 0.22, 14.5, 7.4, 7.2, 83, 30.2, 7.8, "ON",  "Warning"),
  makeReading("pond-001", "Tambak Sekuro A",  3, 0.58, 0.24, 15.2, 7.3, 7.3, 83, 30.5, 7.8, "ON",  "Warning"),
  makeReading("pond-001", "Tambak Sekuro A",  2, 0.55, 0.21, 14.8, 7.4, 7.2, 85, 30.1, 7.7, "ON",  "Warning"),
  makeReading("pond-001", "Tambak Sekuro A",  1, 0.48, 0.19, 13.5, 7.5, 7.1, 86, 29.8, 7.7, "ON",  "Normal"),
  makeReading("pond-001", "Tambak Sekuro A",  0, 0.42, 0.18, 12.5, 7.6, 7.0, 87, 29.4, 7.6, "ON",  "Normal"),

  // ── Tambak Sekuro B (12 jam terakhir) — kondisi memburuk, bahaya ──
  makeReading("pond-002", "Tambak Sekuro B", 11, 0.55, 0.22, 18.5, 7.1, 6.9, 72, 27.5, 7.3, "ON",  "Warning"),
  makeReading("pond-002", "Tambak Sekuro B", 10, 0.60, 0.25, 19.2, 7.0, 6.8, 70, 27.8, 7.2, "ON",  "Warning"),
  makeReading("pond-002", "Tambak Sekuro B",  9, 0.68, 0.28, 20.5, 6.9, 6.7, 68, 28.2, 7.1, "OFF", "Warning"),
  makeReading("pond-002", "Tambak Sekuro B",  8, 0.75, 0.31, 22.0, 6.8, 6.6, 67, 28.5, 7.0, "OFF", "Warning"),
  makeReading("pond-002", "Tambak Sekuro B",  7, 0.82, 0.35, 24.5, 6.7, 6.5, 65, 28.8, 7.0, "OFF", "Warning"),
  makeReading("pond-002", "Tambak Sekuro B",  6, 0.90, 0.38, 26.0, 6.6, 6.4, 63, 29.1, 6.9, "OFF", "Warning"),
  makeReading("pond-002", "Tambak Sekuro B",  5, 0.98, 0.42, 27.5, 6.5, 6.3, 62, 29.3, 6.8, "ON",  "Warning"),
  makeReading("pond-002", "Tambak Sekuro B",  4, 1.05, 0.45, 28.2, 6.4, 6.2, 60, 29.5, 6.7, "ON",  "Danger"),
  makeReading("pond-002", "Tambak Sekuro B",  3, 1.12, 0.48, 29.0, 6.3, 6.1, 58, 29.7, 6.6, "ON",  "Danger"),
  makeReading("pond-002", "Tambak Sekuro B",  2, 1.05, 0.43, 27.8, 6.4, 6.2, 60, 29.4, 6.7, "ON",  "Danger"),
  makeReading("pond-002", "Tambak Sekuro B",  1, 0.95, 0.38, 25.5, 6.6, 6.4, 63, 29.0, 6.9, "ON",  "Warning"),
  makeReading("pond-002", "Tambak Sekuro B",  0, 0.88, 0.35, 24.0, 6.8, 6.5, 65, 28.6, 7.0, "ON",  "Warning"),

  // ── Tambak Sekuro C (12 jam terakhir) — kondisi prima ──
  makeReading("pond-003", "Tambak Sekuro C", 11, 0.25, 0.10,  8.5, 8.0, 7.2, 92, 27.0, 7.8, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C", 10, 0.26, 0.11,  8.8, 8.0, 7.2, 91, 27.2, 7.8, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  9, 0.28, 0.11,  9.0, 8.1, 7.3, 93, 27.5, 7.9, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  8, 0.29, 0.12,  9.2, 8.1, 7.3, 92, 27.8, 7.9, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  7, 0.30, 0.12,  9.5, 8.2, 7.3, 91, 28.0, 8.0, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  6, 0.31, 0.13,  9.8, 8.2, 7.4, 90, 28.2, 8.0, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  5, 0.32, 0.13, 10.0, 8.3, 7.4, 90, 28.5, 8.0, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  4, 0.33, 0.14, 10.2, 8.3, 7.4, 89, 28.7, 8.0, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  3, 0.34, 0.14, 10.5, 8.4, 7.4, 89, 28.9, 8.1, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  2, 0.33, 0.13, 10.2, 8.3, 7.4, 90, 28.7, 8.0, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  1, 0.31, 0.13,  9.8, 8.2, 7.3, 91, 28.4, 8.0, "ON",  "Normal"),
  makeReading("pond-003", "Tambak Sekuro C",  0, 0.30, 0.12,  9.5, 8.2, 7.3, 92, 28.2, 8.0, "ON",  "Normal"),
];

export function getLatestByPond(ponds: PondInfo[] = PONDS): Record<string, SensorReading> {
  const pondNames = Object.fromEntries(ponds.map((pond) => [pond.id, pond.name]));
  const result: Record<string, SensorReading> = {};
  for (const reading of SENSOR_HISTORY) {
    if (pondNames[reading.pondId] && (!result[reading.pondId] || reading.timestamp > result[reading.pondId].timestamp)) {
      result[reading.pondId] = { ...reading, pondName: pondNames[reading.pondId] };
    }
  }
  for (const pond of ponds) {
    if (!result[pond.id]) {
      result[pond.id] = _synthetic(pond.id, pond.name, new Date("2026-05-26T08:00:00"));
    }
  }
  return result;
}

export function getHistoryForPond(pondId: string, pondOverride?: PondInfo): SensorReading[] {
  const baseRows = SENSOR_HISTORY.filter((r) => r.pondId === pondId).sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  if (baseRows.length > 0) {
    return pondOverride ? baseRows.map((row) => ({ ...row, pondName: pondOverride.name })) : baseRows;
  }
  if (!pondOverride) return [];
  return generateHistory(
    pondId,
    new Date("2026-05-25T21:00:00"),
    new Date("2026-05-26T08:00:00"),
    1,
    pondOverride,
  );
}

// ── Extended synthetic history generator ──────────────────────────────
// Generates deterministic readings for any date range without importing
// from other modules. Uses sin-based noise keyed to timestamp hours.

function _clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }
function _r(v: number, dp: number) { return parseFloat(v.toFixed(dp)); }
function _dn(t: number, freq: number, amp: number) { return Math.sin(t * freq) * amp; }

function _synthetic(pondId: string, pondName: string, date: Date): SensorReading {
  const t   = date.getTime() / 3_600_000; // hours from Unix epoch
  const h   = date.getHours();
  const day = Math.floor(t / 24);
  // daily cycle: peaks around 14h
  const dc = Math.sin(((h - 2) / 24) * 2 * Math.PI);

  let ammonia: number, nitrite: number, nitrate: number,
      ph: number, alkali: number, acid: number,
      temperature: number, signalStrength: number;
  let aeratorStatus: "ON" | "OFF" = "ON";

  if (pondId === "pond-001") {
    const drift = Math.max(0, Math.sin(((day % 14) / 14) * Math.PI) * 0.12);
    ammonia      = _clamp(0.32 + dc * 0.07 + drift + _dn(t, 2.3, 0.02),  0.10, 2.0);
    nitrite      = _clamp(0.13 + dc * 0.03 + _dn(t, 3.1, 0.01),           0.01, 1.0);
    nitrate      = _clamp(10.5 + dc * 0.5  + (day * 0.08 % 2.5) + _dn(t, 1.7, 0.3), 5, 50);
    ph           = _clamp(7.75 - dc * 0.10 + _dn(t, 1.9, 0.05),           6.5, 9.0);
    alkali       = _clamp(7.60 + _dn(t, 2.7, 0.08),                        7.0, 9.0);
    acid         = _clamp(7.10 + _dn(t, 3.3, 0.05),                        6.5, 8.0);
    temperature  = _clamp(29.0 + dc * 1.5  + _dn(t, 1.1, 0.2),            26.0, 36.0);
    signalStrength = Math.round(_clamp(86 + _dn(t, 4.1, 4), 70, 100));
  } else if (pondId === "pond-002") {
    const crisis = (day % 7 === 3 || day % 7 === 6) ? 0.28 : 0;
    ammonia      = _clamp(0.75 + dc * 0.14 + crisis + _dn(t, 2.1, 0.05),  0.30, 2.5);
    nitrite      = _clamp(0.30 + dc * 0.05 + crisis * 0.2 + _dn(t, 3.7, 0.02), 0.10, 1.5);
    nitrate      = _clamp(22.0 + dc * 1.5  + crisis * 3   + _dn(t, 1.3, 0.8),  15, 55);
    ph           = _clamp(7.00 - dc * 0.20 - crisis * 0.28 + _dn(t, 2.3, 0.08), 6.2, 8.0);
    alkali       = _clamp(6.80 - crisis * 0.2 + _dn(t, 3.1, 0.10),         6.0, 8.5);
    acid         = _clamp(6.50 - crisis * 0.2 + _dn(t, 2.7, 0.08),         5.8, 7.5);
    temperature  = _clamp(28.5 + dc * 1.5  + _dn(t, 1.5, 0.2),            26.0, 36.0);
    signalStrength = Math.round(_clamp(65 + _dn(t, 5.1, 8), 40, 90));
    aeratorStatus  = ammonia > 0.90 ? "OFF" : "ON";
  } else {
    ammonia      = _clamp(0.28 + dc * 0.04 + _dn(t, 2.5, 0.015),          0.15, 0.60);
    nitrite      = _clamp(0.11 + dc * 0.02 + _dn(t, 3.3, 0.008),          0.05, 0.25);
    nitrate      = _clamp(9.50 + dc * 0.30 + _dn(t, 1.9, 0.2),            5.0,  18.0);
    ph           = _clamp(8.00 - dc * 0.08 + _dn(t, 2.1, 0.04),           7.5,  8.5);
    alkali       = _clamp(8.20 + _dn(t, 2.9, 0.06),                        7.8,  8.8);
    acid         = _clamp(7.30 + _dn(t, 3.7, 0.04),                        7.0,  7.7);
    temperature  = _clamp(28.0 + dc * 1.2  + _dn(t, 1.3, 0.15),           26.0, 34.0);
    signalStrength = Math.round(_clamp(91 + _dn(t, 4.3, 3), 85, 100));
  }

  const riskStatus: "Normal" | "Warning" | "Danger" =
    (ammonia > 1.0 || nitrite > 0.5 || ph < 6.5 || ph > 8.5) ? "Danger" :
    (ammonia > 0.5 || nitrite > 0.2 || ph < 6.8 || ph > 8.2 || alkali < 7.0 || acid < 6.5) ? "Warning" :
    "Normal";

  return {
    pondId, pondName,
    timestamp:     date.toISOString(),
    ammonia:       _r(ammonia, 2),
    nitrite:       _r(nitrite, 2),
    nitrate:       _r(nitrate, 1),
    ph:            _r(ph, 1),
    alkali:        _r(alkali, 1),
    acid:          _r(acid, 1),
    temperature:   _r(temperature, 1),
    signalStrength,
    aeratorStatus,
    riskStatus,
  };
}

export function generateHistory(
  pondId: string,
  fromDate: Date,
  toDate: Date,
  intervalHours = 1,
  pondOverride?: PondInfo,
): SensorReading[] {
  const pond = pondOverride ?? PONDS.find((p) => p.id === pondId);
  if (!pond) return [];
  const readings: SensorReading[] = [];
  const cur = new Date(fromDate);
  while (cur <= toDate) {
    readings.push(_synthetic(pondId, pond.name, new Date(cur)));
    cur.setHours(cur.getHours() + intervalHours);
  }
  return readings;
}
