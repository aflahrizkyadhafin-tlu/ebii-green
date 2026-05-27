import type { PondInfo } from "@/data/mockSensors";

export const CARBON_FACTOR_KG_PER_KWH = 0.6;

export interface EnergyReading {
  pondId: string;
  pondName: string;
  timestamp: string;
  conventionalKwh: number;
  optimizedKwh: number;
  aeratorHours: number;
}

interface EnergyProfile {
  loadPerHour: number;
  savingRatio: number;
  runtimeRatio: number;
  phase: number;
}

const PROFILES: Record<string, EnergyProfile> = {
  "pond-001": { loadPerHour: 3.0, savingRatio: 0.37, runtimeRatio: 0.72, phase: 0.2 },
  "pond-002": { loadPerHour: 3.5, savingRatio: 0.30, runtimeRatio: 0.84, phase: 1.1 },
  "pond-003": { loadPerHour: 2.4, savingRatio: 0.41, runtimeRatio: 0.63, phase: 2.0 },
};

function getProfile(pondId: string): EnergyProfile {
  const existing = PROFILES[pondId];
  if (existing) return existing;
  const seed = [...pondId].reduce((total, char) => total + char.charCodeAt(0), 0);
  return {
    loadPerHour: 2.3 + (seed % 14) / 10,
    savingRatio: 0.3 + (seed % 10) / 100,
    runtimeRatio: 0.62 + (seed % 20) / 100,
    phase: (seed % 20) / 10,
  };
}

function round(value: number, decimals = 2): number {
  return Number(value.toFixed(decimals));
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

export function generateEnergyHistory(
  ponds: PondInfo[],
  fromDate: Date,
  toDate: Date,
  intervalHours: number,
): EnergyReading[] {
  const rows: EnergyReading[] = [];

  for (const pond of ponds) {
    const profile = getProfile(pond.id);

    const current = new Date(fromDate);
    while (current < toDate) {
      const hour = current.getHours();
      const epochHours = current.getTime() / 3_600_000;
      const activityCycle = 1 + Math.sin(((hour - 4) / 24) * Math.PI * 2 + profile.phase) * 0.14;
      const variation = Math.sin(epochHours * 0.31 + profile.phase) * 0.04;
      const conventionalKwh = profile.loadPerHour * intervalHours * (activityCycle + variation);
      const savingRatio = clamp(
        profile.savingRatio + Math.cos(epochHours * 0.21 + profile.phase) * 0.025,
        0.2,
        0.48,
      );
      const optimizedKwh = conventionalKwh * (1 - savingRatio);
      const aeratorHours = intervalHours * clamp(
        profile.runtimeRatio + Math.sin(epochHours * 0.22 + profile.phase) * 0.08,
        0.45,
        0.98,
      );

      rows.push({
        pondId: pond.id,
        pondName: pond.name,
        timestamp: current.toISOString(),
        conventionalKwh: round(conventionalKwh),
        optimizedKwh: round(optimizedKwh),
        aeratorHours: round(aeratorHours),
      });

      current.setHours(current.getHours() + intervalHours);
    }
  }

  return rows.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
