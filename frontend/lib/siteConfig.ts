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
  title: "EBII Green System | Monitoring Kolam/Tambak Cerdas Berbasis IoT dan AI",
  description: "Platform monitoring kualitas air kolam/tambak berbasis IoT dan AI untuk prediksi kondisi, peramalan, efisiensi energi, dan pengurangan emisi karbon.",
  locale: "id_ID",
  language: "id-ID",
  url: resolveSiteUrl(),
};

export function absoluteSiteUrl(path = "/"): string {
  return new URL(path, `${SITE_CONFIG.url}/`).toString();
}
