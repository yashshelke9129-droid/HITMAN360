import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "HITMAN 360 | Rohit Sharma Career Intelligence",
  description:
    "A data-driven cricket career intelligence dashboard for Rohit Sharma, powered by historical match data and analytics.",
  applicationName: "HITMAN 360",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#07111f",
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
