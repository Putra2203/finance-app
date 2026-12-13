import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  logging: { incomingRequests: { ignore: [/\/api\/gmail\/callback(?:\?|$)/] } },
  async headers() {
    return [{
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Service-Worker-Allowed", value: "/" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'; connect-src 'self'" },
      ],
    }, {
      source: "/offline.html",
      headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; style-src 'self'; img-src 'self'; frame-ancestors 'none'" }],
    }];
  },
  turbopack: { root: process.cwd() },
};

export default config;
