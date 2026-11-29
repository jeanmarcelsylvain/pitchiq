import type { Metadata, Viewport } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pathways — U.S. National Team Development Atlas",
  description: "Where senior USMNT and USWNT players were actually developed: raw production, talent efficiency, and development pathways.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f1d3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
