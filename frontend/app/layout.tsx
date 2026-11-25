import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SITE_CONFIG } from "@/lib/siteConfig";
import { cookies } from "next/headers";
import PreferencesProvider from "@/components/PreferencesProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.url),
  title: {
    default: SITE_CONFIG.title,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.description,
  applicationName: SITE_CONFIG.name,
  keywords: [
    "monitoring kolam/tambak",
    "kolam/tambak cerdas",
    "sensor kualitas air",
    "IoT aquaculture",
    "AI aquaculture",
    "prediksi kualitas air",
    "peramalan kolam/tambak",
    "efisiensi energi aerator",
    "reduksi emisi karbon",
  ],
  authors: [{ name: SITE_CONFIG.company }],
  creator: SITE_CONFIG.company,
  publisher: SITE_CONFIG.company,
  category: "Aquaculture Technology",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: SITE_CONFIG.locale,
    url: "/",
    siteName: SITE_CONFIG.name,
    title: SITE_CONFIG.title,
    description: SITE_CONFIG.description,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "EBII Green System by PT Sivia Teknologi Indonesia - IoT and AI smart aquaculture monitoring",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_CONFIG.title,
    description: SITE_CONFIG.description,
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  manifest: "/manifest.webmanifest",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const preferences = await cookies();
  const theme = preferences.get("ebii_theme")?.value === "dark" ? "dark" : "light";
  const language = preferences.get("ebii_language")?.value === "id" ? "id" : "en";
  return (
    <html
      lang={language}
      data-theme={theme}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><PreferencesProvider initialTheme={theme} initialLanguage={language}>{children}</PreferencesProvider></body>
    </html>
  );
}
