import { energySummary } from "./operations-types";
import type { Device, Reading } from "./operations-types";

export const ENERGY_SIMULATION = {
  days: 7, intervalMinutes: 15, baselineW: 180, initialKwh: 125.5,
  tariffPerKwh: 1500, carbonFactor: 0.8,
} as const;

/** Read-only demonstration data. Never submit these rows to telemetry or operational storage. */
export function generateEnergySimulation(pondId: string, now: string) {
  const at = Date.parse(now);
  if (!pondId || !Number.isFinite(at)) throw new Error("Kolam dan waktu simulasi tidak valid.");
  const end = Math.floor((at + 7 * 3600000) / 86400000) * 86400000 - 7 * 3600000;
  const start = end - ENERGY_SIMULATION.days * 86400000;
  const step = ENERGY_SIMULATION.intervalMinutes * 60000;
  const device: Device = {
    id: `simulation-energy-${pondId}`, pondId, name: "SIMULASI — Meter efisien",
    kind: "aerator", enabled: true, brushEnabled: false,
    createdAt: new Date(start).toISOString(), baselineW: ENERGY_SIMULATION.baselineW,
    staleAfterSeconds: 900, offlineAfterSeconds: 1800, minPowerW: 0, maxPowerW: 180,
    expectedOn: true, anomalySeconds: 120, calibration: {},
  };
  const readings: Reading[] = [];
  let meter = ENERGY_SIMULATION.initialKwh, previousPower = 0;
  for (let i = 0; i <= (end - start) / step; i++) {
    const phase = (i * step / 86400000) * 2 * Math.PI;
    const voltage = Number((220 + 2 * Math.sin(phase + 0.3)).toFixed(2));
    const powerFactor = Number((0.96 + 0.015 * Math.sin(phase + 1)).toFixed(3));
    const desiredPower = 120 + 10 * Math.sin(phase) + 3 * Math.sin(phase * 7);
    const current = Number((desiredPower / (voltage * powerFactor)).toFixed(4));
    const power = Number((voltage * current * powerFactor).toFixed(3));
    if (i) meter += (previousPower + power) / 2 / 1000 * step / 3600000;
    previousPower = power;
    const timestamp = new Date(start + i * step).toISOString();
    const values = { voltage, current, power, energy: Number(meter.toFixed(6)), powerFactor,
      frequently: Number((50 + 0.05 * Math.sin(phase + 2)).toFixed(3)) };
    readings.push({ id: `${device.id}-${i}`, pondId, deviceId: device.id,
      source: "device", timestamp, receivedAt: timestamp, values,
      running: true, note: "SIMULASI — data buatan, bukan pengukuran alat" });
  }
  const summary = energySummary(readings, [device], start, end);
  const daily = Array.from({ length: ENERGY_SIMULATION.days }, (_, day) => {
    const from = start + day * 86400000, to = from + 86400000;
    return { timestamp: new Date(from).toISOString(), ...energySummary(readings, [device], from, to) };
  });
  return { device, readings, start, end, summary, daily };
}
