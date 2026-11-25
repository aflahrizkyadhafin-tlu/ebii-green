import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "IoT Sensors, AI & Energy Technology",
  description: "Water quality sensors, aerator electricity meters, 30-second MQTT WSS & HTTPS telemetry, calibration audit, AI MAE validation, and CO₂e estimation on EBII Green System.",
  alternates: { canonical: "/teknologi" },
};

export default function TeknologiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
