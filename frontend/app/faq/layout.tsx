import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Frequently Asked Questions (FAQ)",
  description: "Answers on EBII Green System by PT Sivia Teknologi Indonesia: IoT logger MQTT & HTTPS connections, missing data handling, water guides, AI MAE, and energy metrics.",
  alternates: { canonical: "/faq" },
};

export default function FaqLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
