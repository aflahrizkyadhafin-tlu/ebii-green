import type { MetadataRoute } from "next";
import { absoluteSiteUrl } from "@/lib/siteConfig";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: { path: string; priority: number }[] = [
    { path: "/", priority: 1.0 },
    { path: "/solusi", priority: 0.9 },
    { path: "/teknologi", priority: 0.9 },
    { path: "/panduan", priority: 0.9 },
    { path: "/tentang", priority: 0.8 },
    { path: "/faq", priority: 0.8 },
    { path: "/kontak", priority: 0.7 },
    { path: "/guest", priority: 0.8 },
  ];

  return routes.map(({ path, priority }) => ({
    url: absoluteSiteUrl(path),
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority,
  }));
}
