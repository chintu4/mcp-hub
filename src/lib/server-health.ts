import type { McpConnectionStatus } from "@/types/mcp";

type HealthTone = "ok" | "warning" | "error" | "neutral";

interface HealthNote {
  label: string;
  tone: HealthTone;
  title: string;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function formatRemaining(ms: number): string {
  if (ms >= DAY) return `${Math.floor(ms / DAY)}d`;
  if (ms >= HOUR) return `${Math.floor(ms / HOUR)}h`;
  return `${Math.max(1, Math.floor(ms / MINUTE))}m`;
}

/**
 * The dashboard never showed `tokenExpiresAt`, so an access token died silently
 * and the next tool call failed with a bare 401. Returns null when the server
 * does not publish an expiry.
 */
export function describeTokenExpiry(
  tokenExpiresAt?: number | null,
  now: number = Date.now(),
): HealthNote | null {
  if (
    typeof tokenExpiresAt !== "number" ||
    !Number.isFinite(tokenExpiresAt) ||
    tokenExpiresAt <= 0
  ) {
    return null;
  }
  const remaining = tokenExpiresAt - now;
  if (remaining <= 0) {
    return {
      label: "Token expired",
      tone: "error",
      title: "The access token has expired. Reconnect this server to keep using its tools.",
    };
  }
  const soon = remaining < 10 * MINUTE;
  return {
    label: `Token expires in ${formatRemaining(remaining)}`,
    tone: soon ? "warning" : "neutral",
    title: soon
      ? "The access token expires in under 10 minutes. Reconnect to avoid a failed tool call."
      : "When this token expires the hub refreshes it, or asks you to reconnect.",
  };
}

/**
 * One sentence for the badge, so "disconnected" or a raw "error" no longer
 * leaves the user guessing what to do.
 */
export function describeServerStatus(
  status: McpConnectionStatus | undefined,
  credentialsUnreadable?: boolean,
): HealthNote {
  if (credentialsUnreadable) {
    return {
      label: "Credentials unreadable",
      tone: "error",
      title:
        "Saved credentials could not be decrypted because the hub's encryption key changed. Reconnect this server.",
    };
  }
  switch (status) {
    case "connected":
      return {
        label: "Connected",
        tone: "ok",
        title: "The hub can reach this server and its tools.",
      };
    case "connecting":
      return { label: "Connecting", tone: "warning", title: "Opening a session with this server." };
    case "error":
      return {
        label: "Needs attention",
        tone: "error",
        title: "The last attempt failed. The reason is shown under the server name.",
      };
    default:
      return {
        label: "Not connected",
        tone: "neutral",
        title: "Saved but idle. Connect to list its tools, or call a saved tool directly.",
      };
  }
}

const DESTRUCTIVE_TOOL_RE =
  /(^|[_.-])(delete|remove|drop|destroy|revoke|purge|truncate|reset|refund|transfer|deactivate|archive)([_.-]|$)/i;

/** Tools that change or remove data, so the user can see the risk before running one. */
export function isDestructiveTool(toolName: string): boolean {
  return DESTRUCTIVE_TOOL_RE.test(String(toolName || ""));
}
