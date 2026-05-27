import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Demo Monitoring Tambak Cerdas",
  description: "Jelajahi demo EBII Green System untuk monitoring sensor kualitas air, insight AI, efisiensi energi, dan dampak karbon tambak.",
  alternates: {
    canonical: "/guest",
  },
  openGraph: {
    title: "Demo Monitoring Tambak Cerdas | EBII Green System",
    description: "Lihat demo publik sensor IoT, insight AI, energi, dan karbon pada platform tambak cerdas EBII.",
    url: "/guest",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "EBII Green System - Demo monitoring tambak cerdas",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Demo Monitoring Tambak Cerdas | EBII Green System",
    description: "Lihat demo publik sensor IoT, insight AI, energi, dan karbon pada platform tambak cerdas EBII.",
    images: ["/opengraph-image"],
  },
};

export default function GuestLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
