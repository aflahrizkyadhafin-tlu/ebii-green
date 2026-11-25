const FALLBACK_SITE_URL = "http://localhost:8094";

function resolveSiteUrl(): string {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL ?? FALLBACK_SITE_URL;
  try {
    return new URL(configuredUrl).origin;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

export const SITE_CONFIG = {
  name: "EBII Green System",
  shortName: "EBII",
  company: "PT Sivia Teknologi Indonesia",
  title: "EBII Green System | IoT & AI Smart Aquaculture Monitoring",
  description: "EBII Green System by PT Sivia Teknologi Indonesia: IoT and AI aquaculture water quality monitoring for condition forecasting, aerator energy efficiency, and carbon reduction.",
  locale: "en_US",
  language: "en",
  url: resolveSiteUrl(),
};

export function absoluteSiteUrl(path = "/"): string {
  return new URL(path, `${SITE_CONFIG.url}/`).toString();
}
