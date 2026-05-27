import type { MetadataRoute } from "next";
import { absoluteSiteUrl, SITE_CONFIG } from "@/lib/siteConfig";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: absoluteSiteUrl("/sitemap.xml"),
    host: SITE_CONFIG.url,
  };
}
