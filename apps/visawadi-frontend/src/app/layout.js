import {
  Commissioner,
  Geist_Mono,
  IBM_Plex_Mono,
  Instrument_Serif,
  Manrope,
} from "next/font/google";
import "./globals.css";
import Providers from "./Providers";
import { getBrand } from "@travel-suite/config";
import { buildRootMetadata } from "@travel-suite/frontend-shared/seo/metadata";

const brandSans = Commissioner({
  variable: "--font-brand",
  subsets: ["latin"],
  display: "swap",
  fallback: [
    "ui-sans-serif",
    "system-ui",
    "-apple-system",
    "Segoe UI",
    "sans-serif",
  ],
});

const dataMono = IBM_Plex_Mono({
  variable: "--font-data",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const homeSans = Manrope({
  variable: "--font-home",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  preload: false,
});

const homeSerif = Instrument_Serif({
  variable: "--font-home-serif",
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  display: "swap",
  preload: false,
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#254b8e",
};

const brand = getBrand("visawadi");

export const metadata = buildRootMetadata(brand, {
  title: { default: brand.seo.defaultTitle, template: brand.seo.titleTemplate },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon-2026.ico", sizes: "16x16 32x32 48x48" },
      { url: "/favicon-2026.png", type: "image/png", sizes: "300x300" },
    ],
    apple: "/apple-touch-icon-2026.png",
  },
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: brand.name },
  openGraph: {
    description:
      "Visa application support for UAE residents. Schengen, UK, US and Canada.",
  },
});

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${brandSans.variable} ${dataMono.variable} ${geistMono.variable} ${homeSans.variable} ${homeSerif.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
