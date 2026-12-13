import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Compound",
    short_name: "Compound",
    description: "Keuangan pribadi, selangkah demi selangkah.",
    lang: "id",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#F2F4EF",
    theme_color: "#0B3D2E",
    icons: [
      { src: "/icons/compound-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/compound-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/compound-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
