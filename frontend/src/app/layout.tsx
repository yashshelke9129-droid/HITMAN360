import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "HITMAN 360 | Rohit Sharma Career Intelligence",
  description:
    "Explore Rohit Sharma's recorded cricket career through a premium, interactive analytics dashboard with format breakdowns, match history and performance trends.",
  applicationName: "HITMAN 360",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050b14",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
