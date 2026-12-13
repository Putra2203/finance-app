import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { readTheme } from "@/modules/account/settings/theme";
import "./globals.css";
import { PwaRuntime } from "@/modules/pwa/runtime";

export const metadata: Metadata = {
  title: { default: "Compound", template: "%s · Compound" },
  description: "Keuangan pribadi, selangkah demi selangkah.",
  applicationName: "Compound",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/compound-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Compound", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B3D2E",
  colorScheme: "light dark",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-theme={await readTheme()} className={GeistSans.variable}>
      <body>{children}<PwaRuntime /></body>
    </html>
  );
}
