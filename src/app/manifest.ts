import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Compound",
    short_name: "Compound",
    description: "Personal finance, one deliberate step at a time.",
    lang: "en",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#171513",
    theme_color: "#171513",
    icons: [
      { src: "/icons/compound-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/compound-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/compound-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
