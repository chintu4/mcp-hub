import type { McpAuthType } from "@/types/mcp";

interface AuthDisplayInfo {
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

const AUTH_SHORT: Record<McpAuthType, string> = {
  none: "No auth",
  bearer: "API key",
  "custom-headers": "Custom headers",
  oauth: "OAuth",
};

/**
 * "OAuth or API key" — the vendor's documented sign-in methods, so the badge
 * answers "how does this MCP server authenticate" instead of naming a product.
 */
export function describeAuthModes(
  modes: McpAuthType[] | undefined,
  fallback: McpAuthType | undefined,
): string {
  const source = modes && modes.length > 0 ? modes : [fallback ?? "none"];
  const labels = [...new Set(source.map((mode) => AUTH_SHORT[mode] ?? "No auth"))];
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(", ")} or ${labels[labels.length - 1]}`;
}
