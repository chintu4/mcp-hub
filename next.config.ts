import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/mcp",
        destination: "/api/mcp-server",
      },
      {
        source: "/.well-known/oauth-protected-resource",
        destination: "/api/oauth/protected-resource",
      },
      {
        source: "/.well-known/oauth-protected-resource/mcp",
        destination: "/api/oauth/protected-resource",
      },
      {
        source: "/.well-known/oauth-authorization-server",
        destination: "/api/oauth/metadata",
      },
      {
        source: "/.well-known/openid-configuration",
        destination: "/api/oauth/metadata",
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "vidhak",
  project: "yantra",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // Pass the auth token for source map uploads
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Upload a larger set of source maps for prettier stack traces
  widenClientFileUpload: true,
});
