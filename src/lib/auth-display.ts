import type { McpAuthType } from "@/types/mcp";

export interface AuthDisplayInfo {
  label: string;
  shortLabel: string;
  badgeClass: string;
  description: string;
}

const AUTH_DISPLAY_MAP: Record<McpAuthType, AuthDisplayInfo> = {
  none: {
    label: "No Authentication",
    shortLabel: "No Auth",
    badgeClass: "border-success/30 bg-success/10 text-success",
    description: "Open endpoint — no credentials required",
  },
  bearer: {
    label: "Bearer Token / API Key",
    shortLabel: "Bearer / API Key",
    badgeClass: "border-warning/30 bg-warning/10 text-warning",
    description: "Sends Authorization: Bearer <token> on every request",
  },
  "custom-headers": {
    label: "Custom Headers",
    shortLabel: "Custom Headers",
    badgeClass: "border-info/30 bg-info/10 text-info",
    description: "Sends custom HTTP headers (e.g. X-API-Key) on every request",
  },
  oauth: {
    label: "OAuth 2.1 (Auto-Discover)",
    shortLabel: "OAuth 2.1",
    badgeClass: "border-light-primary/30 bg-light-secondary-container text-light-primary",
    description:
      "One-click OAuth 2.1 + PKCE login (supports Cloudflare MCP and standard OAuth servers)",
  },
};

export function getAuthDisplay(authType: McpAuthType | undefined): AuthDisplayInfo {
  return AUTH_DISPLAY_MAP[authType ?? "none"] ?? AUTH_DISPLAY_MAP.none;
}
