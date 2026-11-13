import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Smart Aquaculture Monitoring Demo",
  description: "Explore the EBII Green System demo by PT Sivia Teknologi Indonesia for water quality IoT sensor monitoring, AI insights, aerator energy efficiency, and carbon tracking.",
  alternates: {
    canonical: "/guest",
  },
  openGraph: {
    title: "Smart Aquaculture Monitoring Demo | EBII Green System",
    description: "Explore the public demo of IoT sensors, AI insights, energy efficiency, and carbon impact on EBII Green System.",
    url: "/guest",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "EBII Green System - Smart aquaculture monitoring demo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Smart Aquaculture Monitoring Demo | EBII Green System",
    description: "Explore the public demo of IoT sensors, AI insights, energy efficiency, and carbon impact on EBII Green System.",
    images: ["/opengraph-image"],
  },
};

export default function GuestLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
