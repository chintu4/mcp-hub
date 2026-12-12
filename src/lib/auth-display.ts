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
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    description: "Open endpoint — no credentials required",
  },
  bearer: {
    label: "Bearer Token / API Key",
    shortLabel: "Bearer / API Key",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    description: "Sends Authorization: Bearer <token> on every request",
  },
  "custom-headers": {
    label: "Custom Headers",
    shortLabel: "Custom Headers",
    badgeClass: "border-violet-200 bg-violet-50 text-violet-700",
    description: "Sends custom HTTP headers (e.g. X-API-Key) on every request",
  },
};

export function getAuthDisplay(authType: McpAuthType | undefined): AuthDisplayInfo {
  return AUTH_DISPLAY_MAP[authType ?? "none"] ?? AUTH_DISPLAY_MAP.none;
}
