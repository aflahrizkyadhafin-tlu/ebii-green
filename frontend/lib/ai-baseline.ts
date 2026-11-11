import type { AnalysisPoint } from "./sensor-analysis";
import type { Metric } from "./operations-types";

export type BaselineMetric = Metric | "ammoniaUnionized";

export interface BaselineScores {
  samples: number;
  mae: number;
  rmse: number;
  bias: number;
  baselineMae: number;
  skill: number | null;
  coverage: number;
}

interface BaselineForecast {
  origin: string;
  at: string;
  observed: number;
  value: number;
  baseline: number;
  lower: number;
  upper: number;
  history: AnalysisPoint[];
  test: BaselineScores;
  comparison: { timestamp: string; observed: number; predicted: number }[];
}

interface BaselineModel {
  algorithm: string;
  trainSamples: number;
  validationSamples: number;
  validationMae: Record<string, number>;
  intervalWidth: number;
  test: BaselineScores;
  ponds: Record<string, BaselineForecast>;
}

export interface BaselineReport {
  schema: 1;
  runId: string;
  trainedAt: string;
  source: {
    url: string;
    kind: "SYNTHETIC";
    commodity: string;
    rows: number;
    columns: number;
    start: string;
    end: string;
    cadenceMinutes: number;
    sha256: string;
    quality: Record<string, number>;
    splits: Record<"train" | "validation" | "test", { rows: number; start: string; end: string }>;
  };
  ponds: string[];
  horizons: number[];
  metrics: { key: BaselineMetric; column: string; label: string; unit: string; group: string }[];
  models: Record<string, Record<string, BaselineModel>>;
  preview: {
    pond: string;
    timestamp: string;
    quality: string;
    status: string | null;
    ph: string | null;
    do: string | null;
    temperature: string | null;
    cycle: string;
  }[];
}
