import type { Metadata } from "next";
import React from "react";
import { Providers } from "@/components/providers";
import "./globals.css";
import "@/styles/design-system.css";

export const metadata: Metadata = {
  title: "gitConsistent · Habitual, Mental, Physical & Spiritual Telemetry",
  description:
    "A calm, editorial operating system for daily habits, 64-state emotional granularity, reflective journaling, therapeutic dialogue, nutrition and step sync, and stillness.",
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('theme');
    var mode = (saved === 'paper' || saved === 'carbon') ? saved : 'carbon';
    document.documentElement.setAttribute('data-theme', mode);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'carbon');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="carbon" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
