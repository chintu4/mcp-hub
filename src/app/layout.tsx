import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MCP Hub — Connect & Manage Your MCP Servers",
  description:
    "Composio-style Model Context Protocol dashboard to add, connect, disconnect, and test remote MCP servers on Vercel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
