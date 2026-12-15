import type { Metadata } from "next";
import { Instrument_Sans, Plus_Jakarta_Sans, Source_Code_Pro } from "next/font/google";
import { CANONICAL_SITE_URL, getAbsoluteAssetUrl, SEO_DEFAULTS } from "@/lib/seo";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-mono",
});

const ogImageUrl = getAbsoluteAssetUrl(SEO_DEFAULTS.ogImagePath);

export const metadata: Metadata = {
  metadataBase: new URL(CANONICAL_SITE_URL),
  title: SEO_DEFAULTS.title,
  description: SEO_DEFAULTS.description,
  applicationName: SEO_DEFAULTS.siteName,
  authors: [{ name: "Vidhak", url: "https://vidhak.com" }],
  creator: "Vidhak",
  publisher: "Vidhak",
  alternates: {
    canonical: CANONICAL_SITE_URL,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: SEO_DEFAULTS.siteName,
    locale: "en_US",
    url: CANONICAL_SITE_URL,
    title: SEO_DEFAULTS.title,
    description: SEO_DEFAULTS.description,
    images: [
      {
        url: ogImageUrl,
        width: SEO_DEFAULTS.ogImageWidth,
        height: SEO_DEFAULTS.ogImageHeight,
        alt: SEO_DEFAULTS.ogImageAlt,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: SEO_DEFAULTS.title,
    description: SEO_DEFAULTS.description,
    images: [
      {
        url: ogImageUrl,
        alt: SEO_DEFAULTS.ogImageAlt,
      },
    ],
  },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${instrumentSans.variable} ${sourceCodePro.variable}`}
    >
      <body className="min-h-screen bg-light-background font-body text-light-on-background antialiased">
        {children}
      </body>
    </html>
  );
}
