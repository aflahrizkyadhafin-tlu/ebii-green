// Current prediction outputs plus intraday time-series forecast points.
// currentValue/currentStatus represent snapshot inference at t0; points represent
// chronological forecast output for the next 12 hours in 2-hour intervals.

import type { PondInfo } from "@/data/mockSensors";

export type PredStatus = "Normal" | "Warning" | "Danger";
export type PredTrend  = "improving" | "stable" | "worsening";

export interface PredPoint {
  hoursAhead: number;
  label:      string;     // "+2j", "+4j" …
  value:      number;
  confidence: number;     // %
  status:     PredStatus;
}

export interface SensorPred {
  sensorKey:     string;
  sensorLabel:   string;
  unit:          string;
  color:         string;
  currentValue:  number;
  currentStatus: PredStatus;
  points:        PredPoint[];   // Time-series forecast points (+2h ... +12h)
  trend:         PredTrend;
  changePercent: number;        // % change current → +12h
  alertHour?:    number;
  alertType?:    PredStatus;
  alertNote?:    string;
}

export interface PondPrediction {
  pondId:          string;
  pondName:        string;
  overallTrend:    PredTrend;
  overallStatus12h: PredStatus;
  nextAlertHour?:  number;
  nextAlertSensor?: string;
  sensors:         SensorPred[];
}

function cp(cur: number, fut: number): number {
  return parseFloat((((fut - cur) / cur) * 100).toFixed(1));
}

export const POND_PREDICTIONS: PondPrediction[] = [
  // ── Tambak Sekuro A ──────────────────────────────────────────────────
  {
    pondId: "pond-001", pondName: "Tambak Sekuro A",
    overallTrend: "worsening", overallStatus12h: "Warning",
    nextAlertHour: 8, nextAlertSensor: "Ammonia (NH₃)",
    sensors: [
      {
        sensorKey: "ammonia", sensorLabel: "Ammonia (NH₃)", unit: "mg/L", color: "#f59e0b",
        currentValue: 0.42, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 0.43, confidence: 94, status: "Normal"  },
          { hoursAhead: 4,  label: "+4j",  value: 0.45, confidence: 91, status: "Normal"  },
          { hoursAhead: 6,  label: "+6j",  value: 0.48, confidence: 87, status: "Normal"  },
          { hoursAhead: 8,  label: "+8j",  value: 0.51, confidence: 83, status: "Warning" },
          { hoursAhead: 10, label: "+10j", value: 0.53, confidence: 78, status: "Warning" },
          { hoursAhead: 12, label: "+12j", value: 0.54, confidence: 73, status: "Warning" },
        ],
        trend: "worsening", changePercent: cp(0.42, 0.54),
        alertHour: 8, alertType: "Warning",
        alertNote: "Forecast melewati batas 0.5 mg/L dalam +8 jam",
      },
      {
        sensorKey: "nitrite", sensorLabel: "Nitrite (NO₂)", unit: "mg/L", color: "#ef4444",
        currentValue: 0.18, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 0.18, confidence: 95, status: "Normal"  },
          { hoursAhead: 4,  label: "+4j",  value: 0.19, confidence: 92, status: "Normal"  },
          { hoursAhead: 6,  label: "+6j",  value: 0.20, confidence: 88, status: "Normal"  },
          { hoursAhead: 8,  label: "+8j",  value: 0.20, confidence: 84, status: "Normal"  },
          { hoursAhead: 10, label: "+10j", value: 0.21, confidence: 79, status: "Warning" },
          { hoursAhead: 12, label: "+12j", value: 0.22, confidence: 74, status: "Warning" },
        ],
        trend: "worsening", changePercent: cp(0.18, 0.22),
        alertHour: 10, alertType: "Warning",
        alertNote: "Forecast melewati batas 0.2 mg/L dalam +10 jam",
      },
      {
        sensorKey: "nitrate", sensorLabel: "Nitrate (NO₃)", unit: "mg/L", color: "#8b5cf6",
        currentValue: 12.5, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 12.8, confidence: 95, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 13.2, confidence: 92, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 13.8, confidence: 88, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 14.2, confidence: 84, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 14.8, confidence: 79, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 15.2, confidence: 74, status: "Normal" },
        ],
        trend: "worsening", changePercent: cp(12.5, 15.2),
      },
      {
        sensorKey: "ph", sensorLabel: "pH Air", unit: "", color: "#3b82f6",
        currentValue: 7.6, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 7.6, confidence: 94, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 7.5, confidence: 91, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 7.5, confidence: 88, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 7.4, confidence: 84, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 7.3, confidence: 79, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 7.3, confidence: 74, status: "Normal" },
        ],
        trend: "worsening", changePercent: cp(7.6, 7.3),
      },
      {
        sensorKey: "alkali", sensorLabel: "Alkali", unit: "", color: "#14b8a6",
        currentValue: 7.6, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 7.6, confidence: 94, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 7.5, confidence: 91, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 7.5, confidence: 88, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 7.4, confidence: 84, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 7.3, confidence: 79, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 7.2, confidence: 74, status: "Normal" },
        ],
        trend: "worsening", changePercent: cp(7.6, 7.2),
      },
      {
        sensorKey: "acid", sensorLabel: "Acid", unit: "", color: "#f97316",
        currentValue: 7.0, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 7.1, confidence: 94, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 7.1, confidence: 91, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 7.2, confidence: 88, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 7.2, confidence: 84, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 7.3, confidence: 79, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 7.3, confidence: 74, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(7.0, 7.3),
      },
      {
        sensorKey: "temperature", sensorLabel: "Suhu Air", unit: "°C", color: "#ec4899",
        currentValue: 29.4, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 30.2, confidence: 93, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 31.5, confidence: 89, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 32.0, confidence: 85, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 31.8, confidence: 81, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 30.8, confidence: 76, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 29.8, confidence: 71, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(29.4, 29.8),
      },
      {
        sensorKey: "signalStrength", sensorLabel: "Sinyal IoT", unit: "%", color: "#22c55e",
        currentValue: 87, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 86, confidence: 95, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 85, confidence: 93, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 87, confidence: 91, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 88, confidence: 89, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 86, confidence: 87, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 85, confidence: 85, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(87, 85),
      },
    ],
  },

  // ── Tambak Sekuro B ──────────────────────────────────────────────────
  {
    pondId: "pond-002", pondName: "Tambak Sekuro B",
    overallTrend: "improving", overallStatus12h: "Warning",
    nextAlertHour: 6, nextAlertSensor: "Suhu Air",
    sensors: [
      {
        sensorKey: "ammonia", sensorLabel: "Ammonia (NH₃)", unit: "mg/L", color: "#f59e0b",
        currentValue: 0.88, currentStatus: "Warning",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 0.92, confidence: 91, status: "Warning" },
          { hoursAhead: 4,  label: "+4j",  value: 0.85, confidence: 87, status: "Warning" },
          { hoursAhead: 6,  label: "+6j",  value: 0.78, confidence: 82, status: "Warning" },
          { hoursAhead: 8,  label: "+8j",  value: 0.72, confidence: 77, status: "Warning" },
          { hoursAhead: 10, label: "+10j", value: 0.68, confidence: 72, status: "Warning" },
          { hoursAhead: 12, label: "+12j", value: 0.65, confidence: 67, status: "Warning" },
        ],
        trend: "improving", changePercent: cp(0.88, 0.65),
      },
      {
        sensorKey: "nitrite", sensorLabel: "Nitrite (NO₂)", unit: "mg/L", color: "#ef4444",
        currentValue: 0.35, currentStatus: "Warning",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 0.38, confidence: 90, status: "Warning" },
          { hoursAhead: 4,  label: "+4j",  value: 0.33, confidence: 86, status: "Warning" },
          { hoursAhead: 6,  label: "+6j",  value: 0.29, confidence: 81, status: "Warning" },
          { hoursAhead: 8,  label: "+8j",  value: 0.26, confidence: 76, status: "Warning" },
          { hoursAhead: 10, label: "+10j", value: 0.24, confidence: 71, status: "Warning" },
          { hoursAhead: 12, label: "+12j", value: 0.22, confidence: 66, status: "Warning" },
        ],
        trend: "improving", changePercent: cp(0.35, 0.22),
      },
      {
        sensorKey: "nitrate", sensorLabel: "Nitrate (NO₃)", unit: "mg/L", color: "#8b5cf6",
        currentValue: 24.0, currentStatus: "Warning",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 23.5, confidence: 90, status: "Warning" },
          { hoursAhead: 4,  label: "+4j",  value: 22.8, confidence: 86, status: "Warning" },
          { hoursAhead: 6,  label: "+6j",  value: 22.0, confidence: 81, status: "Warning" },
          { hoursAhead: 8,  label: "+8j",  value: 21.5, confidence: 76, status: "Warning" },
          { hoursAhead: 10, label: "+10j", value: 20.8, confidence: 71, status: "Warning" },
          { hoursAhead: 12, label: "+12j", value: 20.5, confidence: 66, status: "Warning" },
        ],
        trend: "improving", changePercent: cp(24.0, 20.5),
      },
      {
        sensorKey: "ph", sensorLabel: "pH Air", unit: "", color: "#3b82f6",
        currentValue: 7.0, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 7.1, confidence: 92, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 7.2, confidence: 88, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 7.3, confidence: 83, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 7.4, confidence: 78, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 7.5, confidence: 73, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 7.6, confidence: 68, status: "Normal" },
        ],
        trend: "improving", changePercent: cp(7.0, 7.6),
      },
      {
        sensorKey: "alkali", sensorLabel: "Alkali", unit: "", color: "#14b8a6",
        currentValue: 6.8, currentStatus: "Warning",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 6.9, confidence: 91, status: "Warning" },
          { hoursAhead: 4,  label: "+4j",  value: 7.0, confidence: 87, status: "Normal"  },
          { hoursAhead: 6,  label: "+6j",  value: 7.1, confidence: 82, status: "Normal"  },
          { hoursAhead: 8,  label: "+8j",  value: 7.2, confidence: 77, status: "Normal"  },
          { hoursAhead: 10, label: "+10j", value: 7.3, confidence: 72, status: "Normal"  },
          { hoursAhead: 12, label: "+12j", value: 7.5, confidence: 67, status: "Normal"  },
        ],
        trend: "improving", changePercent: cp(6.8, 7.5),
        alertHour: 4, alertType: "Normal",
        alertNote: "Forecast kembali ke rentang Normal dalam +4 jam",
      },
      {
        sensorKey: "acid", sensorLabel: "Acid", unit: "", color: "#f97316",
        currentValue: 6.5, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 6.6, confidence: 92, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 6.7, confidence: 88, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 6.8, confidence: 83, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 6.9, confidence: 78, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 7.0, confidence: 73, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 7.1, confidence: 68, status: "Normal" },
        ],
        trend: "improving", changePercent: cp(6.5, 7.1),
      },
      {
        sensorKey: "temperature", sensorLabel: "Suhu Air", unit: "°C", color: "#ec4899",
        currentValue: 28.6, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 29.5, confidence: 90, status: "Normal"  },
          { hoursAhead: 4,  label: "+4j",  value: 31.0, confidence: 85, status: "Normal"  },
          { hoursAhead: 6,  label: "+6j",  value: 32.5, confidence: 80, status: "Warning" },
          { hoursAhead: 8,  label: "+8j",  value: 33.5, confidence: 75, status: "Warning" },
          { hoursAhead: 10, label: "+10j", value: 33.0, confidence: 70, status: "Warning" },
          { hoursAhead: 12, label: "+12j", value: 31.5, confidence: 65, status: "Normal"  },
        ],
        trend: "worsening", changePercent: cp(28.6, 31.5),
        alertHour: 6, alertType: "Warning",
        alertNote: "Forecast melewati batas 32°C dalam +6 jam",
      },
      {
        sensorKey: "signalStrength", sensorLabel: "Sinyal IoT", unit: "%", color: "#22c55e",
        currentValue: 65, currentStatus: "Warning",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 64, confidence: 88, status: "Warning" },
          { hoursAhead: 4,  label: "+4j",  value: 63, confidence: 85, status: "Warning" },
          { hoursAhead: 6,  label: "+6j",  value: 65, confidence: 82, status: "Warning" },
          { hoursAhead: 8,  label: "+8j",  value: 67, confidence: 79, status: "Warning" },
          { hoursAhead: 10, label: "+10j", value: 68, confidence: 76, status: "Warning" },
          { hoursAhead: 12, label: "+12j", value: 70, confidence: 73, status: "Warning" },
        ],
        trend: "stable", changePercent: cp(65, 70),
      },
    ],
  },

  // ── Tambak Sekuro C ──────────────────────────────────────────────────
  {
    pondId: "pond-003", pondName: "Tambak Sekuro C",
    overallTrend: "stable", overallStatus12h: "Normal",
    sensors: [
      {
        sensorKey: "ammonia", sensorLabel: "Ammonia (NH₃)", unit: "mg/L", color: "#f59e0b",
        currentValue: 0.30, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 0.31, confidence: 96, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 0.32, confidence: 93, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 0.32, confidence: 90, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 0.33, confidence: 87, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 0.34, confidence: 84, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 0.35, confidence: 81, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(0.30, 0.35),
      },
      {
        sensorKey: "nitrite", sensorLabel: "Nitrite (NO₂)", unit: "mg/L", color: "#ef4444",
        currentValue: 0.12, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 0.12, confidence: 97, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 0.13, confidence: 94, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 0.13, confidence: 91, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 0.14, confidence: 88, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 0.14, confidence: 85, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 0.15, confidence: 82, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(0.12, 0.15),
      },
      {
        sensorKey: "nitrate", sensorLabel: "Nitrate (NO₃)", unit: "mg/L", color: "#8b5cf6",
        currentValue: 9.5, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value:  9.8, confidence: 96, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 10.0, confidence: 93, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 10.3, confidence: 90, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 10.5, confidence: 87, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 10.8, confidence: 84, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 11.0, confidence: 81, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(9.5, 11.0),
      },
      {
        sensorKey: "ph", sensorLabel: "pH Air", unit: "", color: "#3b82f6",
        currentValue: 8.0, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 8.0, confidence: 97, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 7.9, confidence: 94, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 7.9, confidence: 91, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 7.8, confidence: 88, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 7.8, confidence: 85, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 7.7, confidence: 82, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(8.0, 7.7),
      },
      {
        sensorKey: "alkali", sensorLabel: "Alkali", unit: "", color: "#14b8a6",
        currentValue: 8.2, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 8.2, confidence: 96, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 8.1, confidence: 93, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 8.1, confidence: 90, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 8.0, confidence: 87, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 8.0, confidence: 84, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 7.9, confidence: 81, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(8.2, 7.9),
      },
      {
        sensorKey: "acid", sensorLabel: "Acid", unit: "", color: "#f97316",
        currentValue: 7.3, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 7.3, confidence: 97, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 7.2, confidence: 94, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 7.2, confidence: 91, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 7.1, confidence: 88, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 7.1, confidence: 85, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 7.0, confidence: 82, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(7.3, 7.0),
      },
      {
        sensorKey: "temperature", sensorLabel: "Suhu Air", unit: "°C", color: "#ec4899",
        currentValue: 28.2, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 29.0, confidence: 95, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 30.5, confidence: 92, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 31.8, confidence: 89, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 31.5, confidence: 86, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 30.2, confidence: 83, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 29.0, confidence: 80, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(28.2, 29.0),
      },
      {
        sensorKey: "signalStrength", sensorLabel: "Sinyal IoT", unit: "%", color: "#22c55e",
        currentValue: 92, currentStatus: "Normal",
        points: [
          { hoursAhead: 2,  label: "+2j",  value: 91, confidence: 97, status: "Normal" },
          { hoursAhead: 4,  label: "+4j",  value: 92, confidence: 95, status: "Normal" },
          { hoursAhead: 6,  label: "+6j",  value: 91, confidence: 93, status: "Normal" },
          { hoursAhead: 8,  label: "+8j",  value: 90, confidence: 91, status: "Normal" },
          { hoursAhead: 10, label: "+10j", value: 92, confidence: 89, status: "Normal" },
          { hoursAhead: 12, label: "+12j", value: 91, confidence: 87, status: "Normal" },
        ],
        trend: "stable", changePercent: cp(92, 91),
      },
    ],
  },
];

export function getPredictionForPond(pondId: string, pond?: PondInfo): PondPrediction | undefined {
  const existing = POND_PREDICTIONS.find((item) => item.pondId === pondId);
  if (existing) return pond ? { ...existing, pondName: pond.name } : existing;
  if (!pond) return undefined;
  const template = POND_PREDICTIONS[2];
  return {
    ...template,
    pondId: pond.id,
    pondName: pond.name,
    sensors: template.sensors.map((sensor) => ({
      ...sensor,
      points: sensor.points.map((point) => ({ ...point })),
    })),
  };
}
