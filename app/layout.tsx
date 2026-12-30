import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { GeistPixelSquare } from "geist/font/pixel/square";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Rohit Kumar · Data Engineer", template: "%s · Rohit Kumar" },
  description:
    "Data Engineer portfolio of Rohit Kumar: Azure Databricks, PySpark, SQL, Delta Lake, Kafka and modern lakehouse architectures.",
  openGraph: { type: "website", siteName: "Rohit Kumar · Data Engineer" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0e0f15" },
    { media: "(prefers-color-scheme: light)", color: "#f5f5f1" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable} ${GeistPixelSquare.variable}`}>
      <body className="min-h-screen antialiased">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
