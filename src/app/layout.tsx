import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="en">
      <body className="min-h-screen bg-white text-zinc-900 antialiased">{children}</body>
    </html>
  );
}
