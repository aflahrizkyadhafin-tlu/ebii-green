import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async redirects() {
    return [
      {
        source: "/:path*",
        destination: "https://ebii.sivia.id/:path*",
        permanent: true,
        has: [
          { type: "host", value: "ebii\\.sivia\\.id" },
          { type: "header", key: "x-forwarded-proto", value: "http" },
        ],
      },
      {
        source: "/:path*",
        destination: "https://ebii.sivia.id/:path*",
        permanent: true,
        has: [{ type: "host", value: "ebii\\.sivia\\.web\\.id" }],
      },
    ];
  },
  async rewrites() {
    // Also proxies WebSocket upgrades. The broker port remains Docker-internal.
    const broker = process.env.EBII_MQTT_WS_URL || "http://iot:8081";
    return [{ source: "/mqtt", destination: new URL("/mqtt", broker).toString() }];
  },
};

export default nextConfig;
