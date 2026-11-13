import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Teknologi Sensor IoT, AI & Energi",
  description: "Spesifikasi sensor kualitas air, meter listrik aerator, protokol MQTT WSS & HTTPS 30 detik, kalibrasi, evaluasi MAE AI, dan estimasi karbon CO₂e EBII.",
  alternates: { canonical: "/teknologi" },
};

export default function TeknologiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
