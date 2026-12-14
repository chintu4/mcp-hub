import type { Metadata } from "next";
import { Instrument_Sans, Plus_Jakarta_Sans, Source_Code_Pro } from "next/font/google";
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

export const metadata: Metadata = {
  title: "Vidhak · Yantra — Connect & Manage Your MCP Servers",
  description:
    "Vidhak Yantra MCP Hub — Connect, disconnect, and inspect all your Model Context Protocol servers.",
  applicationName: "Vidhak Yantra",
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
