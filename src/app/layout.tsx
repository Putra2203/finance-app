import type { Metadata, Viewport } from "next";
import { Instrument_Serif } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { PwaRuntime } from "@/modules/pwa/runtime";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Compound", template: "%s · Compound" },
  description: "Personal finance, one deliberate step at a time.",
  applicationName: "Compound",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/compound-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Compound", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#171513",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" className={`${GeistSans.variable} ${instrumentSerif.variable}`}>
      <body className="b-wallet">
        {children}
        <PwaRuntime />
      </body>
    </html>
  );
}
