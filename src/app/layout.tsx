import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vidhak · Yantra — Connect & Manage Your MCP Servers",
  description:
    "Vidhak Yantra MCP Hub — Connect, disconnect, and inspect all your Model Context Protocol servers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-zinc-900 antialiased">
        {children}
      </body>
    </html>
  );
}
