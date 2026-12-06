import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { JetBrains_Mono } from "next/font/google";
import { SITE_URL, sitePath } from "@/lib/site";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
});

const ORGANIZATION_NAME = "RezaLabs";
const ORGANIZATION_URL = "https://rezalabs.com";
const CANONICAL_URL = `${SITE_URL}/`;
const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;

export const metadata: Metadata = {
  metadataBase: new URL(CANONICAL_URL),
  title: "decurl | cURL to Code Converter",
  description:
    "Convert cURL commands into Node.js, Python, Go, and Rust snippets instantly. All conversion happens in your browser - nothing is sent to a server.",
  keywords: [
    "decurl",
    "curl converter",
    "curl to code",
    "curl to python",
    "curl to go",
    "curl to rust",
    "curl to nodejs",
    "axios generator",
    "requests generator"
  ],
  authors: [{ name: ORGANIZATION_NAME, url: ORGANIZATION_URL }],
  creator: ORGANIZATION_NAME,
  publisher: ORGANIZATION_NAME,
  alternates: { canonical: CANONICAL_URL },
  openGraph: {
    title: "decurl | cURL to Code Converter",
    description: "Convert cURL commands into production-ready code snippets in seconds.",
    url: CANONICAL_URL,
    siteName: "decurl",
    type: "website",
    locale: "en_US",
    images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "decurl - cURL to Code Converter" }]
  },
  twitter: {
    card: "summary_large_image",
    title: "decurl | cURL to Code Converter",
    description: "Convert cURL commands into code snippets instantly.",
    images: [OG_IMAGE_URL]
  },
  icons: {
    icon: sitePath("/icon.svg"),
    shortcut: sitePath("/icon.svg"),
    apple: sitePath("/apple-touch-icon.png")
  },
  manifest: sitePath("/manifest.json"),
  other: { "application-name": "decurl" }
};

export const viewport: Viewport = {
  themeColor: "#0B0B0D"
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "decurl",
  description: "Convert cURL commands into Node.js, Python, Go, and Rust code snippets instantly.",
  url: CANONICAL_URL,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  creator: { "@type": "Organization", name: ORGANIZATION_NAME, url: ORGANIZATION_URL },
  featureList: [
    "cURL to Node.js conversion",
    "cURL to Python conversion",
    "cURL to Go conversion",
    "cURL to Rust conversion",
    "Instant code generation",
    "Client-side, no data sent to server"
  ]
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={jetbrainsMono.variable}>
      <head>
        <Script id="jsonld" type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
